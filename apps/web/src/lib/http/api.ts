import type { ApiErrorBody } from '@easyfast-invoice/shared-types';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiRequestOptions = Omit<RequestInit, 'method' | 'body'> & {
  /** Request body. Plain objects/arrays are JSON-encoded. */
  body?: BodyInit | Record<string, unknown> | unknown[] | null;
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Browser calls go to the same origin; Next proxies /api/* to the Nest API. */
const API_BASE = '/api';

function prepareBody(body: ApiRequestOptions['body']): { body?: BodyInit; json: boolean } {
  if (body == null) return { json: false };
  if (
    typeof body === 'string' ||
    body instanceof Blob ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  ) {
    return { body: body as BodyInit, json: false };
  }
  return { body: JSON.stringify(body), json: true };
}

async function errorMessageFromResponse(response: Response): Promise<string> {
  try {
    const data = (await response.clone().json()) as Partial<ApiErrorBody>;
    if (typeof data.message === 'string' && data.message) return data.message;
  } catch {
    // not JSON
  }
  return response.statusText || `Request failed (${response.status})`;
}

async function send(method: HttpMethod, path: string, options: ApiRequestOptions = {}): Promise<Response> {
  const { body: rawBody, headers: initHeaders, ...rest } = options;
  const { body, json } = prepareBody(rawBody);
  const headers = new Headers(initHeaders);
  if (json && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
    ...rest,
    method,
    headers,
    body,
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new ApiError(await errorMessageFromResponse(response), response.status);
  }
  return response;
}

async function request<T>(method: HttpMethod, path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await send(method, path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get<T>(path: string, options?: ApiRequestOptions) {
    return request<T>('GET', path, options);
  },
  post<T>(path: string, body?: ApiRequestOptions['body'], options?: ApiRequestOptions) {
    return request<T>('POST', path, { ...options, body });
  },
  delete<T = void>(path: string, options?: ApiRequestOptions) {
    return request<T>('DELETE', path, options);
  },
  patch<T>(path: string, body?: ApiRequestOptions['body'], options?: ApiRequestOptions) {
    return request<T>('PATCH', path, { ...options, body });
  },
  /** POST that returns the response body as text (e.g. rendered HTML). */
  async postForText(path: string, body?: ApiRequestOptions['body'], options?: ApiRequestOptions): Promise<string> {
    return (await send('POST', path, { ...options, body })).text();
  },
};

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
