"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useApi } from "../../lib/api";
import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

const maxFileSize = 10 * 1024 * 1024;

function isSupportedResume(file: File) {
  return /\.(pdf|docx)$/i.test(file.name);
}

function formatFileSize(size: number) {
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResumeUploadStep({
  onBack,
  onContinue,
  onSkip,
}: OnboardingStepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const api = useApi();

  const chooseFile = (file: File | undefined) => {
    if (!file) {
      return;
    }

    if (!isSupportedResume(file)) {
      setError("Choose a PDF or DOCX file.");
      return;
    }

    if (file.size > maxFileSize) {
      setError("Your resume must be 10 MB or smaller.");
      return;
    }

    setSelectedFile(file);
    setError("");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    chooseFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  };

  const handleContinue = async () => {
    if (!selectedFile) {
      onContinue();
      return;
    }
    const mimeType = selectedFile.type || (selectedFile.name.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    setIsUploading(true);
    setError("");
    try {
      const upload = await api<{ resumeId: string; versionId: string; uploadUrl: string; headers: Record<string, string> }>("/api/v1/resumes/upload-url", {
        method: "POST",
        body: JSON.stringify({ fileName: selectedFile.name, mimeType, fileSize: selectedFile.size }),
      });
      const uploaded = await fetch(upload.uploadUrl, { method: "PUT", headers: upload.headers, body: selectedFile });
      if (!uploaded.ok) throw new Error("Resume upload failed");
      await api("/api/v1/resumes/confirm-upload", {
        method: "POST",
        body: JSON.stringify({ resumeId: upload.resumeId, versionId: upload.versionId }),
      });
      onContinue();
    } catch {
      setError("We couldn’t upload your resume. Check the storage setup and try again, or remove the file to continue without uploading.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]">
      <OnboardingHeader activeStep={5} onSkip={onSkip} />

      <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <OnboardingSidebar activeStep={5} />

        <main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Almost there <span className="px-1 text-[#C7D2FE]">/</span> 05
              </p>
              <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-tight tracking-[-0.035em] text-[#172554]">
                Add your resume
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
                Share a recent resume to help us understand your experience and
                suggest useful next steps.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.72fr)] xl:gap-12">
              <div className="min-w-0">
                <section aria-labelledby="resume-upload-heading">
                  <div>
                    <h2
                      id="resume-upload-heading"
                      className="text-base font-semibold tracking-tight text-[#172554]"
                    >
                      Upload a resume
                      <span className="ml-1.5 text-xs font-normal text-[#94A3B8]">
                        (optional)
                      </span>
                    </h2>
                    <p
                      id="resume-file-help"
                      className="mt-1.5 text-xs leading-5 text-[#64748B]"
                    >
                      PDF or DOCX, up to 10 MB. You can also add one later.
                    </p>
                  </div>

                  <div
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={(event) => {
                      const nextTarget = event.relatedTarget;
                      if (
                        !(nextTarget instanceof Node) ||
                        !event.currentTarget.contains(nextTarget)
                      ) {
                        setIsDragging(false);
                      }
                    }}
                    onDrop={handleDrop}
                    className={`mt-5 flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition-colors sm:min-h-72 ${
                      isDragging
                        ? "border-[#4F46E5] bg-[#EEF2FF]"
                        : "border-[#A5B4FC] bg-white"
                    }`}
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
                      <svg
                        aria-hidden="true"
                        className="h-7 w-7"
                        fill="none"
                        viewBox="0 0 28 28"
                      >
                        <path
                          d="M14 18V5m0 0L9.5 9.5M14 5l4.5 4.5M5 18.5v3A1.5 1.5 0 0 0 6.5 23h15a1.5 1.5 0 0 0 1.5-1.5v-3"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.7"
                        />
                      </svg>
                    </div>
                    <p className="mt-5 text-sm font-semibold text-[#172554]">
                      {isDragging
                        ? "Drop your resume to add it"
                        : "Drag and drop your resume here"}
                    </p>
                    <p className="mt-1.5 text-xs text-[#64748B]">
                      or browse files from your device
                    </p>

                    <input
                      ref={fileInputRef}
                      className="hidden"
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      aria-describedby="resume-file-help"
                      onChange={handleFileChange}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-5 inline-flex h-10 items-center justify-center rounded-lg border border-[#D9E1EC] bg-white px-4 text-xs font-semibold text-[#334155] transition-colors hover:border-[#A5B4FC] hover:text-[#3730A3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1]"
                    >
                      {selectedFile ? "Choose a different file" : "Browse files"}
                    </button>
                  </div>

                  {error && (
                    <p
                      aria-live="polite"
                      className="mt-3 text-xs font-medium text-[#B91C1C]"
                      role="alert"
                    >
                      {error}
                    </p>
                  )}

                  {selectedFile && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BBE4CC] bg-[#F0FDF4] px-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#15803D]">
                          <svg
                            aria-hidden="true"
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 20 20"
                          >
                            <path
                              d="M5.5 2.75h6l4 4v10.5H5.5a1 1 0 0 1-1-1v-12.5a1 1 0 0 1 1-1Z"
                              stroke="currentColor"
                              strokeLinejoin="round"
                              strokeWidth="1.4"
                            />
                            <path
                              d="M11.5 2.75v4h4m-8 4h5m-5 3h5"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="1.4"
                            />
                          </svg>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-[#172554]">
                            {selectedFile.name}
                          </span>
                          <span className="mt-1 block text-[10px] text-[#64748B]">
                            {formatFileSize(selectedFile.size)} · Ready to upload securely
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setError("");
                        }}
                        className="rounded-md px-2 py-1 text-xs font-semibold text-[#4F46E5] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1]"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </section>

                <section
                  aria-labelledby="resume-benefits-heading"
                  className="mt-8 border-t border-[#E2E8F0] pt-6"
                >
                  <h2
                    id="resume-benefits-heading"
                    className="text-sm font-semibold text-[#172554]"
                  >
                    What your resume helps with
                  </h2>
                  <ul className="mt-4 grid gap-3 text-xs leading-5 text-[#64748B] sm:grid-cols-2">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-[#4F46E5]">✓</span>
                      Identify strengths and experience
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-[#4F46E5]">✓</span>
                      Highlight skills to build next
                    </li>
                  </ul>
                </section>
              </div>

              <aside className="border-t border-[#D9E1EC] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                  Your privacy
                </p>
                <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#172554]">
                  You’re in control
                </h2>
                <p className="mt-2 text-xs leading-5 text-[#64748B]">
                  Your resume is for personalizing your SkillSync experience.
                  It won’t be shared with employers.
                </p>

                <dl className="mt-6 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">File types</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      PDF, DOCX
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">File size</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      Up to 10 MB
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Required</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      No, add it later
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 text-[10px] leading-5 text-[#94A3B8]">
                  You can update or remove your resume from your profile
                  settings later.
                </p>
              </aside>
            </div>

            <div className="mt-auto flex flex-col-reverse gap-4 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-[#64748B]">
                You can skip this step and add a resume later.
              </p>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[#D9E1EC] bg-white px-4 text-xs font-semibold text-[#475569] transition-colors hover:border-[#C7D2FE] hover:text-[#3730A3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleContinue()}
                  disabled={isUploading}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-5 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(79,70,229,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                >
                  {isUploading ? "Uploading…" : "Continue"}
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 20 20"
                  >
                    <path
                      d="M4 10h12m-5-5 5 5-5 5"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.7"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
