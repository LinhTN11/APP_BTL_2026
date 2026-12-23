import {
  Api,
  type Envelope,
  type ExploreTaxonomyResponse,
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
  options?: { topic?: string; vibe?: string; mbti?: string; music?: string },
) {
  const params = [`limit=${limit}`];
  if (cursor) {
    params.push(`cursor=${encodeURIComponent(cursor)}`);
  }
  if (options?.topic) {
    params.push(`topic=${encodeURIComponent(options.topic)}`);
  }
  if (options?.vibe) {
    params.push(`vibe=${encodeURIComponent(options.vibe)}`);
  }
  if (options?.mbti) {
    params.push(`mbti=${encodeURIComponent(options.mbti)}`);
  }
  if (options?.music) {
    params.push(`music=${encodeURIComponent(options.music)}`);
  }
  return api.request<Profile[]>(`/v1/discovery?${params.join('&')}`);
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
  input: { targetUserId: string; action: 'like' | 'pass'; gateAnswer?: string },
) {
  return api.request<SwipeResponse>('/v1/swipes', 'POST', input);
}

export type DiscoveryPage = Envelope<Profile[]>;

export async function getExploreTaxonomy(
  api: Api,
): Promise<ExploreTaxonomyResponse> {
  const res = await api.request<ExploreTaxonomyResponse>('/v1/explore/topics');
  return res.data;
}
