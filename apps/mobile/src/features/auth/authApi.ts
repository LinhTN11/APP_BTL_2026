import { Api, type Profile, type Session } from '../../shared/api';

export interface FirebaseAuthMethods {
  firebase:
  | {
    mode: 'real';
    config: {
      apiKey: string;
      appId: string;
      authDomain: string;
      projectId: string;
    };
  }
  | { mode: 'unavailable'; reason: string };
  email: { mode: 'real' | 'unavailable'; reason?: string };
  google: {
    mode: 'real' | 'unavailable';
    webClientId?: string;
    reason?: string;
  };
}

export interface GoogleSignInConfig {
  mode: 'real' | 'unavailable';
  webClientId?: string;
  reason?: string;
}

export function getAuthMethods(api: Api) {
  return api.request<FirebaseAuthMethods>('/v1/auth/methods');
}

export function getGoogleSignInConfig(api: Api) {
  return api.request<GoogleSignInConfig>('/v1/auth/google/config');
}

export function exchangeFirebaseToken(api: Api, idToken: string) {
  return api.request<Session>('/v1/auth/firebase', 'POST', { idToken });
}

export function getCurrentUser(api: Api) {
  return api.request<{ id: string; displayName: string }>('/v1/me');
}

export function getProfileForSetup(api: Api) {
  return api.request<Profile>('/v1/me/profile');
}

export function completeSetupProfile(
  api: Api,
  profile: Pick<Profile, 'displayName' | 'dateOfBirth' | 'gender'>,
) {
  return api.request<Profile>('/v1/me/profile', 'PATCH', profile);
}

export function revokeSession(api: Api) {
  return api.request<{ revoked: boolean }>('/v1/auth/logout', 'POST');
}

export interface OtpChallenge {
  challengeId: string;
  expiresAt: string;
  mode: 'demo';
  demoCode?: string;
}

export function requestOtp(api: Api, phone: string) {
  return api.request<OtpChallenge>('/v1/auth/otp/request', 'POST', { phone });
}

export function verifyOtp(api: Api, challengeId: string, code: string) {
  return api.request<Session>('/v1/auth/otp/verify', 'POST', {
    challengeId,
    code,
  });
}
