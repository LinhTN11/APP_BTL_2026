import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  Api,
  ApiError,
  type EntitlementSummary,
  type Match,
  type OwnLocationStatus,
  type Preferences,
  type Profile,
  type ProfileRequirement,
} from '../../../shared/api';
import { currentLocation } from '../../../shared/services/location';
import { showAppAlert, type Task } from '../../../shared/ui';
import { getOwnLocation, saveOwnLocation } from '../../location/locationApi';
import {
  getMyEntitlements,
  rewindLastPass,
  sendSuperLike,
} from '../../premium/premiumApi';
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
  const [entitlement, setEntitlement] = useState<EntitlementSummary | null>(
    null,
  );
  const [topic, setTopic] = useState<string>('');
  const [vibe, setVibe] = useState<string>('');
  const [mbti, setMbti] = useState<string>('');
  const [music, setMusic] = useState<string>('');
  const epoch = useRef(0);
  const filtersDirty = useRef(false);
  const preferencesRef = useRef<Preferences>(preferences);
  preferencesRef.current = preferences;

  const load = useCallback(
    async (
      next?: string,
      override?: {
        topic?: string;
        vibe?: string;
        mbti?: string;
        music?: string;
      },
    ) => {
      const requestEpoch = epoch.current;
      const activeTopic = override?.topic !== undefined ? override.topic : topic;
      const activeVibe = override?.vibe !== undefined ? override.vibe : vibe;
      const activeMbti = override?.mbti !== undefined ? override.mbti : mbti;
      const activeMusic = override?.music !== undefined ? override.music : music;
      const result = await getDiscoveryPage(api, next, 10, {
        ...(activeTopic ? { topic: activeTopic } : {}),
        ...(activeVibe ? { vibe: activeVibe } : {}),
        ...(activeMbti ? { mbti: activeMbti } : {}),
        ...(activeMusic ? { music: activeMusic } : {}),
      });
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
    [api, mbti, music, topic, vibe],
  );

  const refresh = useCallback(async () => {
    const requestEpoch = epoch.current;
    setLoaded(false);
    setCursor(null);
    try {
      const [result, location, nextEntitlement] = await Promise.all([
        getPreferences(api),
        getOwnLocation(api),
        getMyEntitlements(api).catch(() => null),
      ]);
      if (requestEpoch !== epoch.current) {
        return;
      }
      setAppliedPreferences(result.data);
      setLocationStatus(location.data);
      if (nextEntitlement) {
        setEntitlement(nextEntitlement);
      }
      if (!filtersDirty.current) {
        preferencesRef.current = result.data;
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
        showAppAlert({
          title: 'Đồng ý lưu vị trí riêng?',
          message: `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(
            5,
          )}. Chỉ dùng lọc khám phá.`,
          buttons: [
            { text: 'Hủy', style: 'cancel', onPress: () => resolve(false) },
            {
              text: 'Đồng ý lưu',
              style: 'default',
              onPress: () => resolve(true),
            },
          ],
          cancelable: true,
          onDismiss: () => resolve(false),
        });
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
    (action: 'like' | 'pass', gateAnswer?: string) =>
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
            ...(gateAnswer ? { gateAnswer } : {}),
          });
          if (requestEpoch !== epoch.current) {
            return;
          }
          setProfiles(value => value.filter(item => item.userId !== targetId));
          if (result.data.match) {
            onMatch(result.data.match);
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

  const superLike = useCallback(
    (gateAnswer?: string) =>
      task.run(async () => {
        if (!profile) {
          return;
        }
        const requestEpoch = epoch.current;
        const targetId = profile.userId;
        try {
          const result = await sendSuperLike(api, targetId, gateAnswer);
          if (requestEpoch !== epoch.current) {
            return;
          }
          setProfiles(value => value.filter(item => item.userId !== targetId));
          setEntitlement(prev =>
            prev
              ? {
                  ...prev,
                  superLikesRemaining: result.superLikesRemaining,
                }
              : prev,
          );
          if (result.match) {
            onMatch(result.match);
          } else {
            task.setNotice(
              `Đã gửi Super Like! Còn ${result.superLikesRemaining} lượt hôm nay.`,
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

  const rewind = useCallback(
    () =>
      task.run(async () => {
        await rewindLastPass(api);
        await load();
        task.setNotice('Đã hoàn tác lượt bỏ qua gần nhất.');
      }),
    [api, load, task],
  );

  const applyExploreFilter = useCallback(
    (
      nextTopic: string,
      nextVibe: string,
      nextMbti: string = mbti,
      nextMusic: string = music,
    ) =>
      task.run(async () => {
        setTopic(nextTopic);
        setVibe(nextVibe);
        setMbti(nextMbti);
        setMusic(nextMusic);
        await load(undefined, {
          topic: nextTopic,
          vibe: nextVibe,
          mbti: nextMbti,
          music: nextMusic,
        });
      }),
    [load, mbti, music, task],
  );

  const toggleGender = (value: string): Preferences => {
    filtersDirty.current = true;
    const previous = preferencesRef.current;
    const next: Preferences = {
      ...previous,
      genders: previous.genders.includes(value)
        ? previous.genders.filter(item => item !== value)
        : [...previous.genders, value],
    };
    preferencesRef.current = next;
    setPreferences(next);
    return next;
  };

  const setGenders = (genders: string[]): Preferences => {
    filtersDirty.current = true;
    const next: Preferences = { ...preferencesRef.current, genders };
    preferencesRef.current = next;
    setPreferences(next);
    return next;
  };

  const changePreferenceNumber = (
    key: 'minAge' | 'maxAge' | 'radiusKm',
    value: number,
  ): Preferences => {
    filtersDirty.current = true;
    const next: Preferences = { ...preferencesRef.current, [key]: value };
    preferencesRef.current = next;
    setPreferences(next);
    return next;
  };

  const changeAdvancedFilter = (
    patch: NonNullable<Preferences['advancedFilters']>,
  ): Preferences => {
    filtersDirty.current = true;
    const previous = preferencesRef.current;
    const next: Preferences = {
      ...previous,
      advancedFilters: {
        ...previous.advancedFilters,
        ...patch,
      },
    };
    preferencesRef.current = next;
    setPreferences(next);
    return next;
  };

  const savePreferences = async (override?: Preferences): Promise<boolean> => {
    if (!appliedPreferences) {
      return false;
    }
    const target = override ?? preferencesRef.current;
    if (!target.genders.length || target.minAge > target.maxAge) {
      return false;
    }
    const requestEpoch = epoch.current;
    const cleanedAdvanced = target.advancedFilters
      ? {
          datingGoal: target.advancedFilters.datingGoal || null,
          children: target.advancedFilters.children || null,
          minHeightCm:
            typeof target.advancedFilters.minHeightCm === 'number' &&
            Number.isFinite(target.advancedFilters.minHeightCm) &&
            target.advancedFilters.minHeightCm > 0
              ? Math.round(target.advancedFilters.minHeightCm)
              : null,
          maxHeightCm:
            typeof target.advancedFilters.maxHeightCm === 'number' &&
            Number.isFinite(target.advancedFilters.maxHeightCm) &&
            target.advancedFilters.maxHeightCm > 0
              ? Math.round(target.advancedFilters.maxHeightCm)
              : null,
          education: target.advancedFilters.education?.trim() || null,
          religion: target.advancedFilters.religion?.trim() || null,
          hometown: target.advancedFilters.hometown?.trim() || null,
        }
      : undefined;
    const saved = (
      await updatePreferences(api, {
        ...target,
        ...(entitlement?.features?.advancedFilters && cleanedAdvanced
          ? { advancedFilters: cleanedAdvanced }
          : {}),
      })
    ).data;
    if (requestEpoch !== epoch.current) {
      return false;
    }
    preferencesRef.current = saved;
    setPreferences(saved);
    setAppliedPreferences(saved);
    filtersDirty.current = false;
    await refresh();
    return requestEpoch === epoch.current;
  };

  const removeProfile = (userId: string) => {
    setProfiles(value => value.filter(item => item.userId !== userId));
  };

  const normalizeAdv = (adv?: Preferences['advancedFilters']) =>
    JSON.stringify({
      datingGoal: adv?.datingGoal || null,
      children: adv?.children || null,
      minHeightCm: adv?.minHeightCm ?? null,
      maxHeightCm: adv?.maxHeightCm ?? null,
      education: adv?.education?.trim() || null,
      religion: adv?.religion?.trim() || null,
      hometown: adv?.hometown?.trim() || null,
    });

  const draftDiffers =
    !!appliedPreferences &&
    (preferences.minAge !== appliedPreferences.minAge ||
      preferences.maxAge !== appliedPreferences.maxAge ||
      preferences.radiusKm !== appliedPreferences.radiusKm ||
      [...preferences.genders].sort().join(',') !==
        [...appliedPreferences.genders].sort().join(',') ||
      normalizeAdv(preferences.advancedFilters) !==
        normalizeAdv(appliedPreferences.advancedFilters));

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
    entitlement,
    topic,
    vibe,
    mbti,
    music,
    draftDiffers,
    load,
    refresh,
    updateLocation,
    swipe,
    superLike,
    rewind,
    applyExploreFilter,
    toggleGender,
    setGenders,
    changePreferenceNumber,
    changeAdvancedFilter,
    savePreferences,
    removeProfile,
  };
}
