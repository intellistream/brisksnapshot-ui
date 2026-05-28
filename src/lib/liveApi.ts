import type { LiveDemoState } from '../types';

function resolveLiveApiRoot(): string {
  const { hostname, protocol } = window.location;
  if (hostname === '[::1]' || hostname === '::1') {
    return 'http://[::1]:8765';
  }
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '') {
    return 'http://127.0.0.1:8765';
  }
  return `${protocol}//${hostname}:8765`;
}

export const LIVE_API_ROOT = resolveLiveApiRoot();

function tryParseLiveState(payload: unknown): LiveDemoState | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  if (typeof candidate.current_step !== 'number') {
    return null;
  }
  if (!Array.isArray(candidate.events)) {
    return null;
  }
  if (!candidate.run_result || typeof candidate.run_result !== 'object') {
    return null;
  }

  return candidate as unknown as LiveDemoState;
}

export async function fetchLiveState(): Promise<LiveDemoState> {
  const response = await fetch(`${LIVE_API_ROOT}/api/live/state`);
  if (!response.ok) {
    throw new Error(`live state http ${response.status}`);
  }
  const payload = tryParseLiveState(await response.json());
  if (!payload) {
    throw new Error('invalid live state payload');
  }
  return payload;
}

export async function postLiveCommand(
  path: '/api/live/start' | '/api/live/reset' | '/api/live/stop',
  payload: Record<string, unknown> = {},
): Promise<LiveDemoState> {
  const response = await fetch(`${LIVE_API_ROOT}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`live command http ${response.status}`);
  }
  const parsed = tryParseLiveState(await response.json());
  if (!parsed) {
    throw new Error('invalid live command payload');
  }
  return parsed;
}
