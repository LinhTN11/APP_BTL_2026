import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  Api,
  ApiError,
  type Match,
  type OwnLocationStatus,
  type Preferences,
  type Profile,
  type ProfileRequirement,
} from '../../../shared/api';
import { currentLocation } from '../../../shared/services/location';
import type { Task } from '../../../shared/ui';
import { getOwnLocation, saveOwnLocation } from '../../location/locationApi';
import {
  getDiscoveryPage,
  getPreferences,
  submitSwipe,
  updatePreferences,
} from '../discoveryApi';

export function useDiscovery({
  api,
  task,
  onMatch,
}: {
  api: Api;
  task: Task;
  onMatch: (match: Match) => void;
}) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<Preferences>({
    genders: [],
    minAge: 18,
    maxAge: 60,
    radiusKm: 50,
  });
  const [appliedPreferences, setAppliedPreferences] =
    useState<Preferences | null>(null);
  const [locationStatus, setLocationStatus] =
    useState<OwnLocationStatus | null>(null);
  const [radiusReason, setRadiusReason] = useState(
    'Chưa có dữ liệu vị trí từ máy chủ.',
  );
  const [ownProfileComplete, setOwnProfileComplete] = useState(true);
  const [missingRequirements, setMissingRequirements] = useState<
    ProfileRequirement[]
  >([]);
  const [emptyReason, setEmptyReason] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const epoch = useRef(0);
  const filtersDirty = useRef(false);

  const load = useCallback(
    async (next?: string) => {
      const requestEpoch = epoch.current;
      const result = await getDiscoveryPage(api, next);
      if (requestEpoch !== epoch.current) {
        return;
      }
      setProfiles(result.data);
      setLoaded(true);
      setEmptyReason(result.meta?.emptyReason ?? null);
      setOwnProfileComplete(result.meta?.ownProfileComplete !== false);
      setMissingRequirements(result.meta?.missingRequirements ?? []);
      setRadiusReason(
        result.meta?.reason ?? 'Máy chủ chưa báo tình trạng bộ lọc bán kính.',
      );
      setCursor(result.meta?.nextCursor ?? null);
    },
    [api],
  );

  const refresh = useCallback(async () => {
    const requestEpoch = epoch.current;
    setLoaded(false);
    setCursor(null);
    try {
      const [result, location] = await Promise.all([
        getPreferences(api),
        getOwnLocation(api),
      ]);
      if (requestEpoch !== epoch.current) {
        return;
      }
      setAppliedPreferences(result.data);
      setLocationStatus(location.data);
      if (!filtersDirty.current) {
        setPreferences(result.data);
      }
      await load();
    } catch (error) {
      if (requestEpoch === epoch.current) {
        setProfiles([]);
        setCursor(null);
        setEmptyReason(null);
      }
      throw error;
    }
  }, [api, load]);

  useEffect(() => {
    setProfiles([]);
    setLoaded(false);
    setAppliedPreferences(null);
    setLocationStatus(null);
    filtersDirty.current = false;
    void task.run(refresh);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void task.run(refresh);
      }
    });
    return () => {
      epoch.current += 1;
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);

  const updateLocation = () =>
    task.run(async () => {
      const requestEpoch = epoch.current;
      const location = await currentLocation();
      if (requestEpoch !== epoch.current) {
        return;
      }
      const consent = await new Promise<boolean>(resolve => {
        Alert.alert(
          'Đồng ý lưu vị trí riêng?',
          `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(
            5,
          )}. Chỉ dùng lọc khám phá.`,
          [
            { text: 'Hủy', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Đồng ý lưu', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      });
      if (!consent || requestEpoch !== epoch.current) {
        return;
      }
      await saveOwnLocation(api, { ...location, consent: true });
      if (requestEpoch !== epoch.current) {
        return;
      }
      await refresh();
      if (requestEpoch !== epoch.current) {
        return;
      }
      task.setNotice('Đã lưu vị trí riêng và tải lại khám phá.');
    });

  const profile = profiles[0];

  const swipe = useCallback(
    (action: 'like' | 'pass') =>
      task.run(async () => {
        if (!profile) {
          return;
        }
        const requestEpoch = epoch.current;
        const targetId = profile.userId;
        try {
          const result = await submitSwipe(api, {
            targetUserId: targetId,
            action,
          });
          if (requestEpoch !== epoch.current) {
            return;
          }
          setProfiles(value => value.filter(item => item.userId !== targetId));
          if (result.data.match) {
            onMatch(result.data.match);
          } else {
            task.setNotice(
              action === 'like'
                ? 'Đã ghi lượt thích. Chỉ ghép đôi khi người kia cũng thích bạn.'
                : 'Đã bỏ qua hồ sơ.',
            );
          }
        } catch (error) {
          if (requestEpoch === epoch.current && error instanceof ApiError) {
            if (error.code === 'PROFILE_INCOMPLETE') {
              setOwnProfileComplete(false);
            } else if (
              error.code === 'PROFILE_UNAVAILABLE' ||
              error.code === 'MATCH_ENDED' ||
              error.status === 404
            ) {
              setProfiles(value =>
                value.filter(item => item.userId !== targetId),
              );
            }
          }
          throw error;
        }
      }),
    [api, onMatch, profile, task],
  );

  const toggleGender = (value: string) => {
    filtersDirty.current = true;
    setPreferences(previous => ({
      ...previous,
      genders: previous.genders.includes(value)
        ? previous.genders.filter(item => item !== value)
        : [...previous.genders, value],
    }));
  };

  const changePreferenceNumber = (
    key: 'minAge' | 'maxAge' | 'radiusKm',
    value: number,
  ) => {
    filtersDirty.current = true;
    setPreferences(previous => ({ ...previous, [key]: value }));
  };

  const savePreferences = async (): Promise<boolean> => {
    if (!appliedPreferences) {
      return false;
    }
    const requestEpoch = epoch.current;
    const saved = (await updatePreferences(api, preferences)).data;
    if (requestEpoch !== epoch.current) {
      return false;
    }
    setPreferences(saved);
    setAppliedPreferences(saved);
    filtersDirty.current = false;
    await refresh();
    return requestEpoch === epoch.current;
  };

  const removeProfile = (userId: string) => {
    setProfiles(value => value.filter(item => item.userId !== userId));
  };

  const draftDiffers =
    !!appliedPreferences &&
    (preferences.minAge !== appliedPreferences.minAge ||
      preferences.maxAge !== appliedPreferences.maxAge ||
      preferences.radiusKm !== appliedPreferences.radiusKm ||
      [...preferences.genders].sort().join(',') !==
        [...appliedPreferences.genders].sort().join(','));

  return {
    profiles,
    profile,
    cursor,
    preferences,
    appliedPreferences,
    locationStatus,
    radiusReason,
    ownProfileComplete,
    missingRequirements,
    emptyReason,
    loaded,
    draftDiffers,
    load,
    refresh,
    updateLocation,
    swipe,
    toggleGender,
    changePreferenceNumber,
    savePreferences,
    removeProfile,
  };
}
