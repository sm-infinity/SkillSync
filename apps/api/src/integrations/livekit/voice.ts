import { randomUUID } from 'node:crypto';
import { AccessToken, LiveKitAPI, TrackSource } from 'livekit-server-sdk';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http.js';
import { db } from '../../prisma/db.js';
import { hasCurrentVoiceTranscriptConsent } from '../../modules/interviews/policy.js';

function configured() {
  if (!env.livekitUrl || !env.livekitApiKey || !env.livekitApiSecret || !env.livekitAgentName) {
    throw new HttpError(503, 'VOICE_AGENT_NOT_CONFIGURED', 'Live voice practice is not configured yet');
  }
}

export async function createInterviewVoiceConnection(userId: string, sessionId: string) {
  configured();
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  if (session.status !== 'in_progress') throw new HttpError(409, 'INTERVIEW_STATE_CONFLICT', 'Start the interview before joining voice practice');
  const [questions, config] = await Promise.all([
    db.orm.public.InterviewQuestion.where({ sessionId }).all(),
    db.orm.public.InterviewConfiguration.where({ sessionId }).first(),
  ]);
  const transcriptConsents = await db.orm.public.UserConsent.where({
    userId,
    purpose: `mock_interview_voice_transcript:${sessionId}`,
  }).all();
  const saveTranscript = hasCurrentVoiceTranscriptConsent(transcriptConsents);
  if (saveTranscript && !env.interviewAgentCallbackSecret) {
    throw new HttpError(503, 'VOICE_TRANSCRIPT_SYNC_NOT_CONFIGURED', 'Voice transcript storage is not configured');
  }
  questions.sort((a, b) => a.sequence - b.sequence);
  const roomName = session.livekitRoom ?? `skillsync-${session.id}`;
  const apiHost = env.livekitUrl!.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
  const api = new LiveKitAPI({ host: apiHost, apiKey: env.livekitApiKey, secret: env.livekitApiSecret });

  if (!session.livekitRoom) {
    try {
      await api.room.createRoom({ name: roomName, emptyTimeout: 120, maxParticipants: 2 });
      await api.agentDispatch.createDispatch(roomName, env.livekitAgentName!, {
        metadata: JSON.stringify({
          sessionId,
          targetRole: session.targetRole,
          interviewType: session.type,
          difficulty: session.difficulty,
          focusAreas: config?.focusAreas ?? [],
          questions: questions.map(({ prompt }) => prompt),
          saveTranscript,
        }),
      });
      await db.orm.public.InterviewSession.where({ id: sessionId, userId }).update({ livekitRoom: roomName });
    } catch {
      await api.room.deleteRoom(roomName).catch(() => undefined);
      throw new HttpError(503, 'VOICE_AGENT_UNAVAILABLE', 'The interview voice agent could not be started');
    }
  }

  const identity = `candidate-${randomUUID()}`;
  const token = new AccessToken(env.livekitApiKey, env.livekitApiSecret, { identity, ttl: '10m' });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublishSources: [TrackSource.MICROPHONE],
    canSubscribe: true,
    canPublishData: false,
  });
  return { serverUrl: env.livekitUrl, participantToken: await token.toJwt(), roomName };
}
