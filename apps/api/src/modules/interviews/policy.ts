import { getFeatureProviderTargets } from '../../integrations/llm/gateway/provider-registry.js';

type VoiceTranscriptConsentRecord = {
  granted: boolean;
  policyVersion: string;
  recordedAt: Date;
  withdrawnAt: Date | null;
};

export function getVoiceTranscriptPolicyVersion(): string {
  const providers = [...new Set(getFeatureProviderTargets('interview_evaluation').map((target) => target.provider))];
  return `mock-interview-voice-transcript-v1:livekit-gemini-live:${providers.join(',') || 'unconfigured'}`;
}

export function hasCurrentVoiceTranscriptConsent(
  records: VoiceTranscriptConsentRecord[],
  currentPolicyVersion = getVoiceTranscriptPolicyVersion(),
): boolean {
  const latest = [...records].sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
  return Boolean(latest?.granted && !latest.withdrawnAt && latest.policyVersion === currentPolicyVersion);
}
