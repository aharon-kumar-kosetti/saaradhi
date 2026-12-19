import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiRequest, setAuthToken } from '@/lib/api';
import type { AuditEntry, AuthUser, LinkedElderly, LoginResponse } from '@/types/auth';

const SESSION_KEY = 'saaradhi.auth.v1';

export interface Session {
  token: string;
  user: AuthUser;
}

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (typeof parsed.token !== 'string' || !parsed.user || typeof parsed.user.role !== 'string') {
      return null;
    }
    setAuthToken(parsed.token);
    return { token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  const result = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(result.token);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ token: result.token, user: result.user }));
  return result.user;
}

export async function signOut(): Promise<void> {
  setAuthToken(null);
  await AsyncStorage.removeItem(SESSION_KEY);
}

/** Admin only. Other roles get a forbidden error from the API. */
export function fetchAudit(limit = 50): Promise<{ entries: AuditEntry[]; total: number }> {
  return apiRequest<{ entries: AuditEntry[]; total: number }>(`/audit?limit=${limit}`);
}

/** Family helper (or admin): the linked elderly user and their recent actions. */
export function fetchLinkedElderly(): Promise<{ elderly: LinkedElderly[] }> {
  return apiRequest<{ elderly: LinkedElderly[] }>('/helper/elderly');
}
