import { ApiErrorPayload, AuthResponse } from '../types/api';

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface ApiClientConfig {
  getToken: () => string | null;
  onUnauthorized?: () => void;
}

export function createApiClient(_config: ApiClientConfig) {
  return {
    async login(_email: string, _password: string): Promise<AuthResponse> {
      throw new Error('Not implemented');
    },
    async register(
      _name: string,
      _email: string,
      _password: string
    ): Promise<AuthResponse> {
      throw new Error('Not implemented');
    },
  };
}

export type { ApiErrorPayload };
