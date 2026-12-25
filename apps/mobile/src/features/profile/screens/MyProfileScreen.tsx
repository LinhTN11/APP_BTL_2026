import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle } from 'phosphor-react-native';
import {
  Api,
  type BoostStatus,
  type EntitlementSummary,
  type Profile,
} from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import {
  disableBiometricLock,
  enableBiometricLock,
  getSupportedBiometryLabel,
  isBiometricLockEnabled,
  type BiometryLabel,
} from '../../../shared/services/biometrics';
import { fonts } from '../../../shared/theme/typography';
import {
  Feedback,
  Page,
  Palette,
  SkeletonBox,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { getBoostStatus, getMyEntitlements } from '../../premium/premiumApi';
import { ProfileEditSheet } from '../components/ProfileEditSheet';
import { ProfileHeader } from '../components/ProfileHeader';
import { ProfilePhotosModal } from '../components/ProfilePhotosModal';
import { ProfilePhotoStrip } from '../components/ProfilePhotoStrip';
import { ProfilePremiumSection } from '../components/ProfilePremiumSection';
import { ProfilePreviewModal } from '../components/ProfilePreviewModal';
import {
  ProfilePromptsRail,
  type PersonalizationTab,
} from '../components/ProfilePromptsRail';
import { ProfileTagRail } from '../components/ProfileTagRail';
import type { ProfileSheetKey } from '../constants/profileOptions';
import { useProfileEditor } from '../hooks/useProfileEditor';

function ProfileNoticeToast({
  message,
  onDone,
}: {
  message: string;
  onDone: () => void;
}) {
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const [shownMessage, setShownMessage] = useState(message);
  const anim = useRef(new Animated.Value(0)).current;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!message) {
      return;
    }
    setShownMessage(message);
    let cancelled = false;
    anim.stopAnimation();

    if (reduceMotion) {
      anim.setValue(1);
      const timer = setTimeout(() => {
        if (!cancelled) {
          anim.setValue(0);
          onDoneRef.current();
        }
      }, 1500);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();

    const timer = setTimeout(() => {
      if (cancelled) {
        return;
      }
      Animated.timing(anim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start(({ finished }) => {
        if (finished && !cancelled) {
          onDoneRef.current();
        }
      });
    }, 1500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      anim.stopAnimation();
    };
  }, [anim, message, reduceMotion]);

  if (!message && !shownMessage) {
    return null;
  }

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 0],
  });
  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={styles.toastAnchor}
    >
      <Animated.View
        style={[
          styles.toastPill,
          {
            backgroundColor: isDark ? '#143326' : '#E6F7EE',
            opacity: anim,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        <CheckCircle
          size={15}
          weight="fill"
          color={isDark ? '#34D399' : '#16A34A'}
        />
        <Text
          style={[
            styles.toastText,
            { color: isDark ? '#D8F5E5' : '#0F5132' },
          ]}
        >
          {message || shownMessage}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function MyProfile({
  api,
  onSaved,
  onDirty,
  onLogout,
  onOpenFeatures,
  onOpenSafety,
  onOpenPremium,
  onOpenAiPractice,
  onOpenPersonalization,
  onUnblocked,
}: {
  api: Api;
  onSaved: (profile?: Profile) => void;
  onDirty: (value: boolean) => void;
  onLogout?: () => void;
  onOpenFeatures?: () => void;
  onOpenSafety?: () => void;
  onOpenPremium?: () => void;
  onOpenAiPractice?: () => void;
  onOpenPersonalization?: (tab?: PersonalizationTab) => void;
  onUnblocked?: () => void;
}) {
  const p = React.useContext(Palette);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ProfileSheetKey | null>(null);
  const [biometricLabel, setBiometricLabel] = useState<BiometryLabel | null>(
    null,
  );
  const [biometricOn, setBiometricOn] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [entitlement, setEntitlement] = useState<EntitlementSummary | null>(
    null,
  );
  const [boost, setBoost] = useState<BoostStatus | null>(null);
  const task = useTask();

  useEffect(() => {
    let active = true;
    void Promise.all([
      getSupportedBiometryLabel(),
      isBiometricLockEnabled(),
    ]).then(([label, enabled]) => {
      if (!active) return;
      setBiometricLabel(label);
      setBiometricOn(enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getMyEntitlements(api).catch(() => null),
      getBoostStatus(api).catch(() => null),
    ]).then(([ent, bst]) => {
      if (!active) return;
      if (ent) setEntitlement(ent);
      if (bst) setBoost(bst);
    });
    return () => {
      active = false;
    };
  }, [api]);

  const toggleBiometric = (next: 'on' | 'off') => {
    setBiometricBusy(true);
    void task
      .run(async () => {
        if (next === 'on') {
          const res = await enableBiometricLock();
          if (!res.ok) {
            throw new Error(
              res.message ??
                'Không thể bật sinh trắc học trên thiết bị hiện tại.',
            );
          }
          setBiometricOn(true);
          task.setNotice(
            `Đã bật khóa ứng dụng bằng ${biometricLabel ?? 'sinh trắc học'}.`,
          );
        } else {
          await disableBiometricLock();
          setBiometricOn(false);
          task.setNotice('Đã tắt khóa ứng dụng bằng sinh trắc học.');
        }
      })
      .finally(() => setBiometricBusy(false));
  };

  const editor = useProfileEditor({ api, task, onSaved, onDirty });
  const { profile, dirty } = editor;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <Page bottomInset={96}>
        <ProfileHeader
          api={api}
          profile={profile}
          onOpenPreview={() => setPreviewOpen(true)}
          onOpenPhotos={() => setActiveSheet('photos')}
          onOpenVerification={() => setActiveSheet('verification')}
          onOpenSettings={() => setActiveSheet('settings')}
        />

        <Feedback task={{ ...task, notice: '' }} />

        {!profile && !task.error && (
          <View style={styles.skeletonWrap}>
            <View style={styles.skeletonRow}>
              <SkeletonBox width={92} height={34} borderRadius={999} />
              <SkeletonBox width={108} height={34} borderRadius={999} />
              <SkeletonBox width={84} height={34} borderRadius={999} />
            </View>
            <View style={styles.skeletonRow}>
              <SkeletonBox
                width="31%"
                height={138}
                borderRadius={16}
                style={styles.skeletonTileFlex}
              />
              <SkeletonBox
                width="31%"
                height={138}
                borderRadius={16}
                style={styles.skeletonTileFlex}
              />
              <SkeletonBox
                width="31%"
                height={138}
                borderRadius={16}
                style={styles.skeletonTileFlex}
              />
            </View>
            <SkeletonBox width="100%" height={92} borderRadius={20} />
            <SkeletonBox width="100%" height={92} borderRadius={20} />
          </View>
        )}

        {profile && (
          <>
            <ProfileTagRail
              profile={profile}
              onSelectTag={sheet => setActiveSheet(sheet)}
            />

            <ProfilePhotoStrip
              api={api}
              media={profile.media}
              busy={task.busy}
              onUpload={() => {
                void editor.uploadMedia();
              }}
              onOpenPhotos={() => setActiveSheet('photos')}
            />

            <ProfilePromptsRail
              profile={profile}
              onEditBio={() => setActiveSheet('bio')}
              onOpenMusic={() => setActiveSheet('music')}
              onOpenPersonalization={tab => {
                if (tab === 'music') setActiveSheet('music');
                else if (tab === 'mood') setActiveSheet('mood');
                else if (tab === 'mbti') setActiveSheet('mbti');
                else if (tab === 'gate') setActiveSheet('gate');
                else onOpenPersonalization?.(tab);
              }}
            />
          </>
        )}

        <ProfilePremiumSection
          entitlement={entitlement}
          boost={boost}
          onOpenPremium={onOpenPremium}
        />
      </Page>

      <ProfileNoticeToast
        message={task.notice}
        onDone={() => task.setNotice('')}
      />

      <ProfileEditSheet
        activeSheet={activeSheet === 'photos' ? null : activeSheet}
        api={api}
        profile={profile}
        dirty={dirty}
        task={task}
        selfieCapability={editor.selfieCapability}
        verification={editor.verification}
        biometricLabel={biometricLabel}
        biometricOn={biometricOn}
        biometricBusy={biometricBusy}
        onClose={() => setActiveSheet(null)}
        onSelectSheet={sheet => setActiveSheet(sheet)}
        onEdit={editor.edit}
        onSave={editor.saveProfile}
        onReload={editor.load}
        onCheckVerification={editor.checkVerification}
        onSendSelfie={editor.sendSelfie}
        onSaveGps={editor.saveGpsLocation}
        onRevokeLocation={editor.revokeLocation}
        onToggleBiometric={toggleBiometric}
        onLogout={onLogout}
        onOpenSafety={onOpenSafety}
        onOpenAiPractice={onOpenAiPractice}
        onOpenFeatures={onOpenFeatures}
        onUnblocked={onUnblocked}
      />

      <ProfilePhotosModal
        visible={activeSheet === 'photos' && profile !== null}
        api={api}
        media={profile?.media ?? []}
        busy={task.busy}
        onClose={() => setActiveSheet(null)}
        onUpload={() => {
          void editor.uploadMedia();
        }}
        onDelete={editor.deleteMedia}
        onMoveFirst={id => {
          void editor.moveMediaFirst(id);
        }}
        onUpdateCaption={editor.updateMediaCaption}
        onReplace={editor.replaceMedia}
        onReorder={editor.reorderMedia}
      />

      <ProfilePreviewModal
        visible={previewOpen}
        api={api}
        profile={profile}
        onClose={() => setPreviewOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toastAnchor: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 60,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 10,
  },
  toastText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
    textAlign: 'center',
  },
  skeletonWrap: {
    gap: 14,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  skeletonTileFlex: {
    flex: 1,
  },
});
