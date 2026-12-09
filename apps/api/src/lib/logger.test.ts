import { describe, expect, test } from 'bun:test';
import { logEvent } from './logger.js';

describe('structured application logs', () => {
  test('writes parseable JSON with event fields', () => {
    const originalInfo = console.info;
    let line = '';
    console.info = (message?: unknown) => { line = String(message); };
    try {
      logEvent('info', 'test.completed', { requestId: 'request-123', durationMs: 12.5 });
    } finally {
      console.info = originalInfo;
    }

    const event = JSON.parse(line) as Record<string, unknown>;
    expect(event['level']).toBe('info');
    expect(event['event']).toBe('test.completed');
    expect(event['requestId']).toBe('request-123');
    expect(event['durationMs']).toBe(12.5);
    expect(typeof event['timestamp']).toBe('string');
  });
});
