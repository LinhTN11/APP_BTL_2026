import {
  canAddProfileMedia,
  MAX_PROFILE_MEDIA,
} from '../src/features/profile/services/profileMediaCapacity';

describe('profile media capacity', () => {
  test('uses a maximum of 9 profile media', () => {
    expect(MAX_PROFILE_MEDIA).toBe(9);
  });

  test.each([
    ['empty profile', 0, true],
    ['below the limit', 8, true],
    ['at the limit', 9, false],
    ['above the limit', 10, false],
  ])('%s: can add media = %s', (_case, totalMedia, expected) => {
    expect(canAddProfileMedia(totalMedia)).toBe(expected);
  });
});
