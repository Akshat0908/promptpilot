import { normalizeReport } from './reports.js';

/** Cancellation and timeouts share one request boundary. Neither path changes saved output. */
export async function requestRefinement(input, { signal, fetchImpl = fetch } = {}) {
  const combined = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(25_000)])
    : AbortSignal.timeout(25_000);
  let response;
  try {
    response = await fetchImpl('/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: combined,
    });
  } catch (error) {
    if (combined.aborted)
      throw new Error(
        signal?.aborted
          ? 'Refinement cancelled. Your local prompt is unchanged.'
          : 'AI request timed out. Your local prompt is unchanged.',
      );
    throw new Error('Could not reach the AI service. Your local prompt is unchanged.', {
      cause: error,
    });
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The service returned an unreadable response. Your local prompt is unchanged.');
  }
  if (!response.ok) {
    const message =
      typeof data?.error === 'string' ? data.error.slice(0, 500) : 'AI refinement failed.';
    throw new Error(response.status === 429 ? `${message} Please wait before retrying.` : message);
  }
  try {
    return normalizeReport(data);
  } catch {
    throw new Error(
      'The service returned an invalid prompt report. Your local prompt is unchanged.',
    );
  }
}
