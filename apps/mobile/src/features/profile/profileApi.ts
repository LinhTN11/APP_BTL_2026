import { Api, type Media, type Profile, type ProfilePatch } from '../../shared/api';

export interface VerificationStatus {
  status: 'not_submitted' | 'pending';
  mode: 'demo';
  submittedAt?: string;
}

export function getOwnProfile(api: Api) {
  return api.request<Profile>('/v1/me/profile');
}

export function getPublicProfile(api: Api, userId: string) {
  return api.request<Profile>(
    `/v1/profiles/${encodeURIComponent(userId)}`,
  );
}

export function updateOwnProfile(api: Api, changes: ProfilePatch) {
  return api.request<Profile>('/v1/me/profile', 'PATCH', changes);
}

export function uploadProfileMedia(api: Api, file: FormData) {
  return api.request<Media>('/v1/me/media', 'POST', file);
}

export function replaceProfileMedia(api: Api, mediaId: string, file: FormData) {
  return api.request<Media>(
    `/v1/me/media/${encodeURIComponent(mediaId)}`,
    'PUT',
    file,
  );
}

export function reorderProfileMedia(api: Api, mediaIds: string[]) {
  return api.request<Media[]>('/v1/me/media/order', 'PATCH', { mediaIds });
}

export function deleteProfileMedia(api: Api, mediaId: string) {
  return api.request<{ deleted: boolean }>(
    `/v1/me/media/${encodeURIComponent(mediaId)}`,
    'DELETE',
  );
}

export function updateProfileMediaCaption(
  api: Api,
  mediaId: string,
  caption: string | null,
) {
  return api.request<Media>(
    `/v1/me/media/${encodeURIComponent(mediaId)}`,
    'PATCH',
    { caption },
  );
}

export function getVerificationStatus(api: Api) {
  return api.request<VerificationStatus>('/v1/me/verification');
}

export function submitVerificationSelfie(api: Api, file: FormData) {
  return api.request<VerificationStatus>(
    '/v1/me/verification/selfie',
    'POST',
    file,
  );
}
