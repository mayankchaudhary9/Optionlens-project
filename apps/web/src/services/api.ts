import type {
  AuthResponse,
  LoginPayload,
  LogoutResponse,
  MeResponse,
  SignupPayload,
} from '@/types/auth.types';
import type {
  CsvRowValidationError,
  DeleteOptionChainResponse,
  OptionChainDetailResponse,
  OptionChainListResponse,
  UploadOptionChainResponse,
} from '@/types/option-chain.types';
import type {
  CalculateStrategyResponse,
  DeleteStrategyResponse,
  SaveStrategyPayload,
  SaveStrategyResponse,
  StrategyDetailResponse,
  StrategyListResponse,
  StrategyResultsResponse,
} from '@/types/strategy.types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly details?: string[];
  readonly rowErrors?: CsvRowValidationError[];

  constructor(
    message: string,
    status: number,
    details?: string[],
    rowErrors?: CsvRowValidationError[],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.rowErrors = rowErrors;
  }
}

interface NestErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
  errors?: CsvRowValidationError[];
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const isFormData =
    typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has('Content-Type')) {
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
    const rowErrors = Array.isArray(body.errors) ? body.errors : undefined;
    const message = Array.isArray(rawMessage)
      ? (rawMessage[0] ?? 'Request failed')
      : (rawMessage ?? body.error ?? 'Something went wrong');

    throw new ApiError(message, response.status, details, rowErrors);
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

export const optionChainApi = {
  upload(formData: FormData): Promise<UploadOptionChainResponse> {
    return request<UploadOptionChainResponse>('/option-chain/upload', {
      method: 'POST',
      body: formData,
    });
  },

  list(): Promise<OptionChainListResponse> {
    return request<OptionChainListResponse>('/option-chain', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  getById(id: string): Promise<OptionChainDetailResponse> {
    return request<OptionChainDetailResponse>(`/option-chain/${encodeURIComponent(id)}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },

  remove(id: string): Promise<DeleteOptionChainResponse> {
    return request<DeleteOptionChainResponse>(`/option-chain/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const strategiesApi = {
  create(payload: SaveStrategyPayload): Promise<SaveStrategyResponse> {
    return request<SaveStrategyResponse>('/strategies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  list(): Promise<StrategyListResponse> {
    return request<StrategyListResponse>('/strategies', {
      method: 'GET',
      cache: 'no-store',
    });
  },

  getById(id: string): Promise<StrategyDetailResponse> {
    return request<StrategyDetailResponse>(`/strategies/${encodeURIComponent(id)}`, {
      method: 'GET',
      cache: 'no-store',
    });
  },

  update(id: string, payload: SaveStrategyPayload): Promise<SaveStrategyResponse> {
    return request<SaveStrategyResponse>(`/strategies/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<DeleteStrategyResponse> {
    return request<DeleteStrategyResponse>(`/strategies/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  calculate(id: string): Promise<CalculateStrategyResponse> {
    return request<CalculateStrategyResponse>(
      `/strategies/${encodeURIComponent(id)}/calculate`,
      {
        method: 'POST',
      },
    );
  },

  getResults(id: string): Promise<StrategyResultsResponse> {
    return request<StrategyResultsResponse>(
      `/strategies/${encodeURIComponent(id)}/results`,
      {
        method: 'GET',
        cache: 'no-store',
      },
    );
  },
};
