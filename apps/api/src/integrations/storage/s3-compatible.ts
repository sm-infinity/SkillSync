import {
  DeleteObjectCommand,
  GetObjectCommand,
  GetBucketCorsCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
  type CORSRule,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http.js';

const maxResumeBytes = 10 * 1024 * 1024;
const allowedTypes = new Map([
  ['application/pdf', 'pdf'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
]);
let client: S3Client | undefined;
let corsVerifiedAt = 0;
let corsUpdate: Promise<void> | undefined;

export function getObjectStorage() {
  const { storageAccessKeyId, storageSecretAccessKey, storageEndpoint, storageRegion, storageBucket } = env;
  if (!storageAccessKeyId || !storageSecretAccessKey || !storageEndpoint || !storageRegion || !storageBucket) {
    throw new HttpError(503, 'OBJECT_STORAGE_NOT_CONFIGURED', 'S3-compatible object storage credentials and bucket are required for resume files');
  }
  let endpoint: URL;
  try { endpoint = new URL(storageEndpoint); } catch { throw new Error('AWS_ENDPOINT_URL_S3 must be a valid URL'); }
  if (endpoint.protocol !== 'https:') throw new Error('AWS_ENDPOINT_URL_S3 must use HTTPS');
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(storageBucket) || storageBucket.includes('..')) {
    throw new Error('NEON_STORAGE_BUCKET must be a valid S3 bucket name');
  }
  client ??= new S3Client({
    region: storageRegion,
    endpoint: endpoint.toString(),
    credentials: { accessKeyId: storageAccessKeyId, secretAccessKey: storageSecretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  return { client, bucket: storageBucket };
}

async function ensureBucketCors() {
  const { client: storage, bucket } = getObjectStorage();
  if (Date.now() - corsVerifiedAt < 5 * 60 * 1000) return;
  if (corsUpdate) return corsUpdate;
  corsUpdate = (async () => {
    let rules: CORSRule[] = [];
    try {
      const result = await storage.send(new GetBucketCorsCommand({ Bucket: bucket }));
      rules = result.CORSRules ?? [];
    } catch (error) {
      const code = (error as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } }).Code
        ?? (error as { name?: string }).name;
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (code !== 'NoSuchCORSConfiguration' && status !== 404) {
        throw new HttpError(503, 'OBJECT_STORAGE_UNAVAILABLE', 'The configured object storage could not be reached');
      }
    }

    const origins = env.storageCorsAllowedOrigins;
    const methods = ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'];
    const covered = origins.every((origin) => rules.some((rule) =>
      (rule.AllowedOrigins ?? []).some((allowed) => allowed === '*' || allowed === origin)
      && methods.every((method) => (rule.AllowedMethods ?? []).includes(method))
      && (rule.AllowedHeaders ?? []).some((header) => header === '*' || header.toLowerCase() === 'content-type'),
    ));
    if (!covered) {
      try {
        await storage.send(new PutBucketCorsCommand({
          Bucket: bucket,
          CORSConfiguration: {
            CORSRules: [...rules, {
              AllowedOrigins: origins,
              AllowedMethods: methods,
              AllowedHeaders: ['*'],
              ExposeHeaders: ['ETag', 'Location'],
              MaxAgeSeconds: 3000,
            }],
          },
        }));
      } catch {
        throw new HttpError(503, 'OBJECT_STORAGE_CORS_UNAVAILABLE', 'The object storage bucket CORS rules could not be updated');
      }
    }
    corsVerifiedAt = Date.now();
  })().finally(() => { corsUpdate = undefined; });
  return corsUpdate;
}

export function validateResumeUpload(fileName: string, mimeType: string, fileSize: number) {
  const safeName = fileName.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const extension = safeName?.split('.').at(-1)?.toLowerCase();
  const expectedExtension = allowedTypes.get(mimeType);
  if (!safeName || safeName.length > 180 || !expectedExtension || extension !== expectedExtension) {
    throw new HttpError(400, 'UNSUPPORTED_RESUME_FILE', 'Upload a PDF or DOCX file with its matching content type');
  }
  if (!Number.isInteger(fileSize) || fileSize < 1 || fileSize > maxResumeBytes) {
    throw new HttpError(400, 'INVALID_RESUME_SIZE', 'Resume files must be between 1 byte and 10 MB');
  }
  return { fileName: safeName, extension: expectedExtension };
}

export async function createResumeUploadUrl(input: { objectKey: string; mimeType: string }) {
  const { client: storage, bucket } = getObjectStorage();
  await ensureBucketCors();
  const command = new PutObjectCommand({ Bucket: bucket, Key: input.objectKey, ContentType: input.mimeType });
  const uploadUrl = await getSignedUrl(storage, command, { expiresIn: 300 });
  return { uploadUrl, expiresIn: 300, headers: { 'content-type': input.mimeType } };
}

export async function verifyResumeObject(input: { objectKey: string; mimeType: string; fileSize: number }) {
  const { client: storage, bucket } = getObjectStorage();
  try {
    const head = await storage.send(new HeadObjectCommand({ Bucket: bucket, Key: input.objectKey }));
    if (head.ContentLength !== input.fileSize || head.ContentType !== input.mimeType) {
      throw new HttpError(400, 'UPLOADED_FILE_MISMATCH', 'The uploaded file does not match its declared size or type');
    }
    const prefix = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: input.objectKey, Range: 'bytes=0-7' }));
    const bytes = Buffer.from(await prefix.Body?.transformToByteArray() ?? []);
    const isPdf = input.mimeType === 'application/pdf' && bytes.subarray(0, 5).toString('ascii') === '%PDF-';
    const isDocx = input.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (!isPdf && !isDocx) throw new HttpError(400, 'INVALID_RESUME_CONTENT', 'The uploaded file does not match the selected document type');
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'RESUME_UPLOAD_INCOMPLETE', 'The resume file was not uploaded. Please retry the upload');
  }
}

export async function createResumeDownloadUrl(objectKey: string, fileName: string, mimeType: string, expiresIn = 300) {
  if (!Number.isInteger(expiresIn) || expiresIn < 60 || expiresIn > 3_600) {
    throw new Error('Resume download URL expiry must be between 60 and 3600 seconds');
  }
  const { client: storage, bucket } = getObjectStorage();
  const encodedName = encodeURIComponent(fileName);
  const contentDisposition = `attachment; filename="resume"; filename*=UTF-8''${encodedName}`;
  return getSignedUrl(storage, new GetObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    ResponseContentType: mimeType,
    ResponseContentDisposition: contentDisposition,
  }), { expiresIn });
}

export async function createResumeProcessingUrl(objectKey: string) {
  const { client: storage, bucket } = getObjectStorage();
  return getSignedUrl(storage, new GetObjectCommand({ Bucket: bucket, Key: objectKey }), { expiresIn: 300 });
}

export async function deleteResumeObject(objectKey: string) {
  const { client: storage, bucket } = getObjectStorage();
  await storage.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
}

export const resumeFileMaxBytes = maxResumeBytes;
