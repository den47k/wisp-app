import { AxiosError } from 'axios';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: unknown,
    public retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class NetworkError extends Error {
  constructor(message = 'Network Error') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ApiValidationError extends Error {
  constructor(
    message: string,
    public errors: Record<string, string[]>,
    public status: number,
  ) {
    super(message);
    this.name = 'ApiValidationError';
  }
}

export class ApiResponseShapeError extends Error {
  constructor(
    public endpoint: string,
    public zodError: ZodError,
  ) {
    super(`Response shape mismatch at ${endpoint}: ${zodError.message}`);
    this.name = 'ApiResponseShapeError';
  }
}

const parseRetryAfter = (value: unknown): number | null => {
  if (value == null) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
  const date = Date.parse(String(value));
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - Date.now()) / 1000));
};

export const toApiError = (e: unknown): ApiError | ApiValidationError | NetworkError | Error => {
  if (e instanceof AxiosError && !e.response && e.code !== AxiosError.ERR_CANCELED) {
    return new NetworkError(e.message);
  }
  if (e instanceof AxiosError && e.response) {
    const status = e.response.status;
    const data = e.response.data as { message?: string; errors?: Record<string, string[]> };
    if (status === 422 && data?.errors) {
      return new ApiValidationError(data.message ?? 'Validation failed', data.errors, status);
    }
    return new ApiError(
      data?.message ?? e.message,
      status,
      data,
      parseRetryAfter(e.response.headers?.['retry-after']),
    );
  }
  return e instanceof Error ? e : new Error(String(e));
};
