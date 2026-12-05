import { Buffer } from 'buffer';
import { API_BASE_URL } from './config';

// The text travels in the URL (GET), so keep it short.
export const MAX_TEXT_LENGTH = 1000;

export class ApiError extends Error {}
export class AuthError extends ApiError {}
export class NetworkError extends ApiError {}

/** Value for the Authorization header (UTF-8 safe). */
export function basicAuth(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`, 'utf-8').toString('base64')}`;
}

async function get(path, authorization, params, timeoutMs = 15000) {
  const query = params
    ? '?' + Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')
    : '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}${query}`, {
      method: 'GET',
      headers: { Authorization: authorization, Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError(
      `Cannot reach the server at ${API_BASE_URL}. Is the API running and reachable from this device?`
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401 || response.status === 403) {
    throw new AuthError('Invalid username or password.');
  }
  if (!response.ok) {
    throw new ApiError(`Request failed (HTTP ${response.status}).`);
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError('The server returned an invalid response.');
  }
}

/** Validates the credentials and returns the user, e.g. { username: 'zak' }. */
export const getMe = (authorization) => get('/auth/me', authorization);

/** Translates text to Moroccan Darija. */
export async function translate(authorization, text) {
  const value = text.trim();

  if (!value) throw new ApiError('Type or paste some text first.');
  if (value.length > MAX_TEXT_LENGTH) {
    throw new ApiError(`Text is too long (maximum ${MAX_TEXT_LENGTH} characters).`);
  }

  const data = await get('/translator/translate', authorization, { text: value });

  if (typeof data?.output !== 'string' || !data.output) {
    throw new ApiError('The server returned an empty translation.');
  }
  return data.output;
}
