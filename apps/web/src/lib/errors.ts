import {
  ApiError,
  ApiResponseShapeError,
  ApiValidationError,
  NetworkError,
} from "@chat/api-client";

const GENERIC = "Something went wrong. Try again.";

export const isRateLimited = (e: unknown): e is ApiError =>
  e instanceof ApiError && e.status === 429;

export const isNotFound = (e: unknown): boolean => e instanceof ApiError && e.status === 404;

export const isNetworkError = (e: unknown): boolean => e instanceof NetworkError;

export const isRetryable = (e: unknown): boolean =>
  e instanceof NetworkError || (e instanceof ApiError && e.status >= 500);

const formatWait = (seconds: number): string =>
  seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const rateLimitMessage = (seconds: number | null, subject = "requests"): string =>
  seconds && seconds > 0
    ? `Too many ${subject}. Try again in ${formatWait(seconds)}.`
    : `Too many ${subject}. Try again in a moment.`;

export const errorMessage = (e: unknown, fallback = GENERIC): string => {
  if (isRateLimited(e)) return rateLimitMessage(e.retryAfter);
  if (e instanceof NetworkError) return "No connection. Check your network.";
  if (e instanceof ApiValidationError) {
    const first = Object.values(e.errors)[0]?.[0];
    return first ?? e.message ?? fallback;
  }
  if (e instanceof ApiResponseShapeError) return GENERIC;
  if (e instanceof ApiError) return e.status < 500 && e.message ? e.message : GENERIC;
  if (e instanceof Error && e.message) return e.message;
  return fallback;
};

export const isValidationError = (e: unknown): e is ApiValidationError =>
  e instanceof ApiValidationError;

export const requestErrorMessage = (e: unknown): string | null =>
  e && !isValidationError(e) ? errorMessage(e) : null;
