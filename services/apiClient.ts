import { setFaceAuthToken } from './facePlusService';

let inMemoryTenantToken: string | null = null;
let inMemoryPlatformToken: string | null = null;

export function setTenantAuthToken(token: string | null) {
  inMemoryTenantToken = token;
  setFaceAuthToken(token);
}

export function setPlatformAdminAuthToken(token: string | null) {
  inMemoryPlatformToken = token;
}

export function getTenantAuthToken(): string | null {
  return inMemoryTenantToken;
}

export function buildTenantHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'EduOS-Platform',
  };
  const bearer = inMemoryTenantToken || inMemoryPlatformToken;
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  return headers;
}

export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const mergedHeaders: Record<string, string> = {
    ...buildTenantHeaders(),
    ...((options.headers as Record<string, string>) || {}),
  };
  return fetch(url, {
    ...options,
    headers: mergedHeaders,
    credentials: 'include',
  });
}
