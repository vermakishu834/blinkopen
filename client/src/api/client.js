// The ONLY place that talks to the server.
//  - credentials: 'include' sends our httpOnly cookies (JS can't read them, which is the point)
//  - if the 15-minute access token expired (401) we quietly call /auth/refresh ONCE, then retry
//  - many requests failing at the same time share ONE refresh call
const BASE = import.meta.env?.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let refreshing = null;
let authFailureHandler = () => {};
// The auth store registers here, so this file never imports the store (no import cycle).
export const onAuthFailure = (fn) => { authFailureHandler = fn; };

const send = (path, { method = 'GET', body, formData } = {}) =>
  fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    // Never hang forever (a stuck call would block the cart queue). 60s because a free Render
    // server that was asleep needs 30-60s to wake up on the first request.
    signal: AbortSignal.timeout(60000),
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });

function refreshOnce() {
  refreshing ??= send('/auth/refresh', { method: 'POST' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function parse(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something went wrong', data?.details);
  return data;
}

// Defence in depth: refuse API paths that try to climb out with "../" (also encoded),
// so a bad value from the URL bar can never turn into a call to some other endpoint.
const UNSAFE_PATH = /(^|\/)\.{1,2}(\/|$)|%2e|%2f|%5c|\\/i;

export async function request(path, options) {
  if (UNSAFE_PATH.test(path.split('?')[0])) throw new ApiError(400, 'Invalid request');
  let res;
  try {
    res = await send(path, options);
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  // Expired access token? Refresh once and retry. (Never for /auth/* routes: a 401 on
  // login just means "wrong password", and refresh itself must not loop.)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await refreshOnce()) {
      res = await send(path, options);
    } else {
      authFailureHandler();
    }
  }
  return parse(res);
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData) => request(path, { method: 'POST', formData }),
};
