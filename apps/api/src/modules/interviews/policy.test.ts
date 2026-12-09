import { describe, expect, it } from 'bun:test';
import { hasCurrentVoiceTranscriptConsent } from './policy.js';

const policyVersion = 'mock-interview-voice-transcript-v1:livekit-gemini-live:gemini';
const granted = {
  granted: true,
  policyVersion,
  recordedAt: new Date('2026-12-09T10:00:00Z'),
  withdrawnAt: null,
};

describe('voice transcript consent', () => {
  it('accepts the latest grant for the current policy', () => {
    expect(hasCurrentVoiceTranscriptConsent([granted], policyVersion)).toBe(true);
  });

  it('honors a newer withdrawal even when an older grant exists', () => {
    expect(hasCurrentVoiceTranscriptConsent([
      granted,
      { ...granted, granted: false, recordedAt: new Date('2026-12-09T10:01:00Z'), withdrawnAt: new Date('2026-12-09T10:01:00Z') },
    ], policyVersion)).toBe(false);
  });

  it('requires consent for the current provider policy version', () => {
    expect(hasCurrentVoiceTranscriptConsent([granted], `${policyVersion}:changed`)).toBe(false);
  });

  it('rejects a withdrawn grant', () => {
    expect(hasCurrentVoiceTranscriptConsent([
      { ...granted, withdrawnAt: new Date('2026-12-09T10:01:00Z') },
    ], policyVersion)).toBe(false);
  });
});
