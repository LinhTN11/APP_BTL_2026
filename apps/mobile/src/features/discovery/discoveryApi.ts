import {
  Api,
  type Envelope,
  type Match,
  type Preferences,
  type Profile,
} from '../../shared/api';

export interface SwipeResponse {
  swipeId: string;
  match: Match | null;
}

export function getDiscoveryPage(
  api: Api,
  cursor?: string | null,
  limit = 10,
) {
  const query = `?limit=${limit}${
    cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
  }`;
  return api.request<Profile[]>(`/v1/discovery${query}`);
}

export function getPreferences(api: Api) {
  return api.request<Preferences>('/v1/me/preferences');
}

export function updatePreferences(
  api: Api,
  changes: Partial<Preferences>,
) {
  return api.request<Preferences>('/v1/me/preferences', 'PATCH', changes);
}

export function submitSwipe(
  api: Api,
  input: { targetUserId: string; action: 'like' | 'pass' },
) {
  return api.request<SwipeResponse>('/v1/swipes', 'POST', input);
}

export type DiscoveryPage = Envelope<Profile[]>;
