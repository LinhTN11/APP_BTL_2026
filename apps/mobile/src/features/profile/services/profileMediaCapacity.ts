export const MAX_PROFILE_MEDIA = 9;

export function canAddProfileMedia(totalMedia: number): boolean {
  if (totalMedia < MAX_PROFILE_MEDIA) {
    return true;
  }
  return false;
}