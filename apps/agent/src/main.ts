import {
  cli,
  defineAgent,
  inference,
  ServerOptions,
  voice,
  type JobContext,
} from '@livekit/agents';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Keep the worker's environment limited to its own LiveKit credentials.
dotenv.config();

type InterviewJob = {
  sessionId: string;
  targetRole: string;
  interviewType: string;
  difficulty: string;
  focusAreas: string[];
  questions: string[];
  saveTranscript: boolean;
};

function readJob(context: JobContext): InterviewJob {
  let metadata: unknown;
  try {
    metadata = JSON.parse(context.job.metadata || '{}');
  } catch {
    throw new Error('Interview dispatch metadata was invalid');
  }
  if (!metadata || typeof metadata !== 'object') throw new Error('Interview dispatch metadata was missing');
  const job = metadata as Partial<InterviewJob>;
  if (typeof job.sessionId !== 'string' || typeof job.targetRole !== 'string' || !Array.isArray(job.questions) || job.questions.some((item) => typeof item !== 'string')) {
    throw new Error('Interview dispatch metadata was incomplete');
  }
  return {
    sessionId: job.sessionId,
    targetRole: job.targetRole,
    interviewType: typeof job.interviewType === 'string' ? job.interviewType : 'mixed',
    difficulty: typeof job.difficulty === 'string' ? job.difficulty : 'intermediate',
    focusAreas: Array.isArray(job.focusAreas) ? job.focusAreas.filter((item): item is string => typeof item === 'string').slice(0, 10) : [],
    questions: job.questions.slice(0, 12),
    saveTranscript: job.saveTranscript === true,
  };
}

const agentName = process.env.LIVEKIT_AGENT_NAME || 'skillsync-interviewer';
const skillsyncApiUrl = (process.env.SKILLSYNC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const callbackSecret = process.env.INTERVIEW_AGENT_CALLBACK_SECRET;

export default defineAgent({
  entry: async (context: JobContext) => {
    const interview = readJob(context);
    const transcriptSyncEnabled = interview.saveTranscript && Boolean(skillsyncApiUrl && callbackSecret);
    if (interview.saveTranscript && !transcriptSyncEnabled) {
      throw new Error('Voice transcript sync is not configured for this consented session');
    }
    const prompts = interview.questions.map((question, index) => `${index + 1}. ${question}`).join('\n');
    const instructions = [
      'You are SkillSync, a professional and supportive mock interviewer.',
      `Conduct a ${interview.difficulty} ${interview.interviewType.replaceAll('_', ' ')} interview for the role of ${interview.targetRole}.`,
      interview.focusAreas.length ? `Focus areas: ${interview.focusAreas.join(', ')}.` : '',
      'Ask the supplied questions in order, one at a time. Read each question naturally, then listen without interrupting.',
      'You may ask one brief, relevant follow-up when an answer needs clarification. Keep the conversation respectful and do not make hiring decisions or promises.',
      'Do not reveal the remaining questions or give the expected answer before the candidate responds.',
      interview.saveTranscript
        ? 'After the final question, thank the candidate and explain that their consented spoken transcript is saved in SkillSync for interview feedback.'
        : 'After the final question, thank the candidate and tell them their written session report is available in SkillSync.',
      'Prepared questions:', prompts,
    ].filter(Boolean).join('\n');

    const session = new voice.AgentSession({
      llm: new inference.RealtimeModel({ model: 'google/gemini-3.8-live', voice: 'Puck' }),
    });
    let transcript: Array<{ speaker: 'interviewer' | 'candidate'; content: string }> = [];
    let syncChain = Promise.resolve();
    if (transcriptSyncEnabled) {
      session.on(voice.AgentSessionEventTypes.ConversationItemAdded, ({ item }) => {
        if (item.type !== 'message' || item.interrupted) return;
        const content = item.textContent?.trim();
        const speaker: 'interviewer' | 'candidate' | null = item.role === 'assistant' ? 'interviewer' : item.role === 'user' ? 'candidate' : null;
        if (!content || !speaker) return;
        transcript = [...transcript, { speaker, content: content.slice(0, 4_000) }].slice(-100);
        const entries = transcript;
        syncChain = syncChain.then(async () => {
          const response = await fetch(`${skillsyncApiUrl}/internal/v1/interviews/${interview.sessionId}/transcript`, {
            method: 'POST',
            headers: {
              authorization: `Bearer ${callbackSecret}`,
              'content-type': 'application/json',
            },
            body: JSON.stringify({ roomName: context.room.name, entries }),
            signal: AbortSignal.timeout(5_000),
          });
          if (!response.ok) throw new Error(`Transcript sync failed with HTTP ${response.status}`);
        }).catch((error: unknown) => {
          console.error(JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'error',
            event: 'interview.transcript_sync_failed',
            errorType: error instanceof Error ? error.name : 'UnknownError',
          }));
        });
      });
      session.on(voice.AgentSessionEventTypes.Close, () => void syncChain);
    }
    await session.start({
      agent: voice.Agent.create({ instructions }),
      room: context.room,
    });
    await context.connect();
    await session.generateReply({ instructions: 'Welcome the candidate and ask the first prepared interview question.' });
  },
});

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName }));
