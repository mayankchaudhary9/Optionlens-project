import type {
  AuthResponse,
  LoginPayload,
  LogoutResponse,
  MeResponse,
  SignupPayload,
} from '@/types/auth.types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly details?: string[];

  constructor(message: string, status: number, details?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface NestErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'Unable to reach the OptionLens server. Please check that the API is running.',
      0,
    );
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as NestErrorBody;
    const rawMessage = body.message;
    const details = Array.isArray(rawMessage) ? rawMessage : undefined;
    const message = Array.isArray(rawMessage)
      ? (rawMessage[0] ?? 'Request failed')
      : (rawMessage ?? body.error ?? 'Something went wrong');

    throw new ApiError(message, response.status, details);
  }

  return data as T;
}

export const authApi = {
  signup(payload: SignupPayload): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: LoginPayload): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<MeResponse> {
    return request<MeResponse>('/auth/me', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  logout(): Promise<LogoutResponse> {
    return request<LogoutResponse>('/auth/logout', {
      method: 'POST',
    });
  },
};
