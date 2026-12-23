import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler } from 'react-native';
import { Api, type Capability, type Profile } from '../../../shared/api';
import { currentLocation } from '../../../shared/services/location';
import { confirmAction, type Task } from '../../../shared/ui';
import { deleteOwnLocation, saveOwnLocation } from '../../location/locationApi';
import { getCapabilities } from '../../system/systemApi';
import {
  deleteProfileMedia,
  getOwnProfile,
  getVerificationStatus,
  reorderProfileMedia,
  submitVerificationSelfie,
  updateOwnProfile,
  uploadProfileMedia,
  type VerificationStatus,
} from '../profileApi';
import { captureSelfie, pickImage } from '../services/imagePicker';

export function useProfileEditor({
  api,
  task,
  onSaved,
  onDirty,
}: {
  api: Api;
  task: Task;
  onSaved: (profile?: Profile) => void;
  onDirty: (value: boolean) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selfieCapability, setSelfieCapability] = useState<Capability | null>(
    null,
  );
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const epoch = useRef(0);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const load = useCallback(async () => {
    const requestEpoch = epoch.current;
    const result = (await getOwnProfile(api)).data;
    if (requestEpoch !== epoch.current) {
      return;
    }
    setProfile(result);
    dirtyRef.current = false;
    setDirty(false);
    onSavedRef.current(result);
  }, [api]);

  const syncMediaOnly = useCallback(async () => {
    if (!dirtyRef.current) {
      await load();
      return;
    }
    const requestEpoch = epoch.current;
    const latest = (await getOwnProfile(api)).data;
    if (requestEpoch !== epoch.current) {
      return;
    }
    setProfile(previous =>
      previous
        ? {
            ...previous,
            media: latest.media,
            verification: latest.verification,
          }
        : latest,
    );
    onSavedRef.current();
  }, [api, load]);

  useEffect(() => {
    setProfile(null);
    dirtyRef.current = false;
    setDirty(false);
    void task.run(load);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !dirtyRef.current) {
        void task.run(load);
      }
    });
    return () => {
      epoch.current += 1;
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dirty) {
        return false;
      }
      confirmAction(
        'Bỏ thay đổi chưa lưu?',
        'Các thay đổi trong biểu mẫu sẽ bị bỏ.',
        () => {
          void task.run(load);
        },
      );
      return true;
    });
    return () => back.remove();
  }, [dirty, load, task]);

  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);

  const edit = (value: Partial<Profile>) => {
    setProfile(previous => (previous ? { ...previous, ...value } : null));
    epoch.current += 1;
    dirtyRef.current = true;
    setDirty(true);
  };

  const checkVerification = () =>
    task.run(async () => {
      const capabilities = (await getCapabilities(api)).data;
      const capability = capabilities.find(item => item.name === 'selfie');
      if (!capability) {
        throw new Error('API chưa trả trạng thái capability selfie.');
      }
      setSelfieCapability(capability);
      if (capability.mode === 'unavailable') {
        setVerification(null);
        return;
      }
      setVerification((await getVerificationStatus(api)).data);
    });

  const sendSelfie = () =>
    task.run(async () => {
      if (selfieCapability?.mode !== 'demo') {
        throw new Error('Quy trình selfie demo chưa được bật.');
      }
      const file = await captureSelfie();
      if (!file) {
        return;
      }
      const approved = await new Promise<boolean>(resolve => {
        Alert.alert(
          'Gửi ảnh selfie demo?',
          'Ảnh sẽ được gửi để kiểm tra luồng demo. Hệ thống không xác minh khuôn mặt thật.',
          [
            { text: 'Hủy', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Gửi ảnh', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      });
      if (!approved) {
        return;
      }
      const result = (await submitVerificationSelfie(api, file)).data;
      setVerification(result);
      await syncMediaOnly();
      task.setNotice(
        'Máy chủ đã nhận ảnh ở chế độ demo; khuôn mặt chưa được xác minh.',
      );
    });

  const saveProfile = () =>
    task.run(async () => {
      if (!profile) {
        return;
      }
      const requestEpoch = epoch.current;
      const {
        displayName,
        dateOfBirth,
        gender,
        bio,
        datingGoal,
        visibility,
        incognito,
        interests,
        lifestyle,
        advanced,
      } = profile;
      const uniqueInterests = [
        ...new Set(interests.map(item => item.trim()).filter(Boolean)),
      ];
      const savedProfile = (
        await updateOwnProfile(api, {
          displayName,
          dateOfBirth,
          gender,
          bio,
          datingGoal,
          ...(visibility ? { visibility } : {}),
          ...(typeof incognito === 'boolean' ? { incognito } : {}),
          interests: uniqueInterests,
          lifestyle: Object.fromEntries(
            Object.entries(lifestyle ?? {}).map(([key, value]) => [
              key,
              value?.trim() || null,
            ]),
          ),
          ...(advanced
            ? {
                advanced: {
                  children: advanced.children || null,
                  heightCm:
                    typeof advanced.heightCm === 'number' &&
                    Number.isFinite(advanced.heightCm) &&
                    advanced.heightCm > 0
                      ? Math.round(advanced.heightCm)
                      : null,
                  education: advanced.education?.trim() || null,
                  religion: advanced.religion?.trim() || null,
                  hometown: advanced.hometown?.trim() || null,
                },
              }
            : {}),
        })
      ).data;
      if (requestEpoch !== epoch.current) {
        return;
      }
      setProfile(savedProfile);
      dirtyRef.current = false;
      setDirty(false);
      onSaved(savedProfile);
      task.setNotice('Đã lưu hồ sơ trên máy chủ.');
    });

  const deleteMedia = (id: string) => {
    void task.run(async () => {
      await deleteProfileMedia(api, id);
      await syncMediaOnly();
    });
  };

  const moveMediaFirst = (id: string) =>
    task.run(async () => {
      if (!profile) {
        return;
      }
      await reorderProfileMedia(api, [
        id,
        ...profile.media.filter(item => item.id !== id).map(item => item.id),
      ]);
      await syncMediaOnly();
    });

  const uploadMedia = () =>
    task.run(async () => {
      const form = await pickImage();
      if (form) {
        await uploadProfileMedia(api, form);
        await syncMediaOnly();
      }
    });

  const saveGpsLocation = () =>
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
      onSavedRef.current();
      task.setNotice('Đã lưu vị trí riêng.');
    });

  const revokeLocation = () =>
    task.run(async () => {
      const requestEpoch = epoch.current;
      await deleteOwnLocation(api);
      if (requestEpoch !== epoch.current) {
        return;
      }
      onSavedRef.current();
      task.setNotice('Đã thu hồi vị trí riêng.');
    });

  return {
    profile,
    selfieCapability,
    verification,
    dirty,
    load,
    edit,
    checkVerification,
    sendSelfie,
    saveProfile,
    deleteMedia,
    moveMediaFirst,
    uploadMedia,
    saveGpsLocation,
    revokeLocation,
  };
}
