import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Api, type Profile } from '../../../shared/api';
import { ProfileCard } from '../../discovery/components/ProfileCard';
import {
  disableBiometricLock,
  enableBiometricLock,
  getSupportedBiometryLabel,
  isBiometricLockEnabled,
  type BiometryLabel,
} from '../../../shared/services/biometrics';
import { openLocationSettings } from '../../../shared/services/location';
import { AppearancePreference } from '../../../shared/theme';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Choice,
  Feedback,
  Label,
  Page,
  Palette,
  Panel,
  Title,
  confirmAction,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import { ProfileFormSections } from '../components/ProfileFormSections';
import { ProfileLocationSection } from '../components/ProfileLocationSection';
import { ProfileMediaSection } from '../components/ProfileMediaSection';
import { SelfieVerificationPanel } from '../components/SelfieVerificationPanel';
import { useProfileEditor } from '../hooks/useProfileEditor';

function computeCompletion(profile: Profile): number {
  let score = 25;
  if (profile.displayName.trim()) score += 20;
  if (profile.bio.trim()) score += 25;
  if (profile.media.length > 0) score += 20;
  if (profile.interests.length > 0) score += 10;
  return Math.min(100, score);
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
}: {
  api: Api;
  onSaved: (profile?: Profile) => void;
  onDirty: (value: boolean) => void;
  onLogout?: () => void;
  onOpenFeatures?: () => void;
  onOpenSafety?: () => void;
  onOpenPremium?: () => void;
  onOpenAiPractice?: () => void;
  onOpenPersonalization?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const appearance = React.useContext(AppearancePreference);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [section, setSection] = useState<'all' | 'edit' | 'settings' | 'verify'>(
    'all',
  );
  const [biometricLabel, setBiometricLabel] = useState<BiometryLabel | null>(
    null,
  );
  const [biometricOn, setBiometricOn] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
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
  const firstPhoto = profile?.media.find(item => item.kind === 'image');
  const completion = profile ? computeCompletion(profile) : 0;

  return (
    <Page>
      <Panel style={styles.hubCard}>
        <View style={styles.hubTopRow}>
          <Title>Hồ sơ của tôi</Title>
          <Button
            compact
            pill
            label="Tải lại hồ sơ"
            disabled={task.busy}
            onPress={() => {
              if (dirty) {
                confirmAction('Bỏ thay đổi?', 'Tải bản đã lưu từ máy chủ.', () => {
                  void task.run(editor.load);
                });
              } else {
                void task.run(editor.load);
              }
            }}
          />
        </View>

        {profile && (
          <View style={styles.hubAvatarBlock}>
            <View style={[styles.hubRing, { borderColor: p.accent }]}>
              {firstPhoto ? (
                <Image
                  source={api.mediaSource(firstPhoto.url)}
                  style={styles.hubAvatarImg}
                />
              ) : (
                <View
                  style={[
                    styles.hubAvatarFallback,
                    { backgroundColor: semantic.accentSoft },
                  ]}
                >
                  <Text style={[styles.hubInitial, { color: p.accent }]}>
                    {profile.displayName.trim().slice(0, 1).toUpperCase() || '?'}
                  </Text>
                </View>
              )}
            </View>
            <View style={[styles.pctPill, { backgroundColor: p.accent }]}>
              <Text style={[styles.pctText, { color: p.onPrimary }]}>
                {`${completion}% HOÀN THIỆN`}
              </Text>
            </View>
            <Text style={[styles.hubName, { color: p.ink }]}>
              {profile.displayName
                ? `${profile.displayName}, ${profile.age}`
                : 'Hồ sơ mới'}
            </Text>
          </View>
        )}

        <View style={styles.hubActionsRow}>
          {profile && (
            <View style={styles.hubActionCol}>
              <Button
                compact
                pill
                secondary={!previewOpen}
                primary={previewOpen}
                label={previewOpen ? 'Đóng xem trước' : 'Xem trước'}
                onPress={() => setPreviewOpen(v => !v)}
              />
            </View>
          )}
          <View style={styles.hubActionCol}>
            <Button
              compact
              pill
              secondary
              label="An toàn"
              onPress={() => onOpenSafety?.()}
            />
          </View>
          {onOpenPersonalization && (
            <View style={styles.hubActionCol}>
              <Button
                compact
                pill
                secondary
                label="Gu & MBTI"
                onPress={onOpenPersonalization}
              />
            </View>
          )}
          {onOpenPremium && (
            <View style={styles.hubActionCol}>
              <Button
                compact
                pill
                primary
                label="Plus / Gold"
                onPress={onOpenPremium}
              />
            </View>
          )}
        </View>

        {onOpenAiPractice && (
          <Button
            compact
            pill
            label="Phòng luyện tập AI"
            onPress={onOpenAiPractice}
          />
        )}
      </Panel>

      {previewOpen && profile && (
        <ProfileCard profile={profile} api={api} previewBadge="Xem trước" />
      )}

      <Feedback task={task} />

      <Choice
        label="Khu vực hồ sơ"
        value={section}
        options={[
          ['all', 'Tất cả'],
          ['edit', 'Sửa hồ sơ & Ảnh'],
          ['settings', 'Cài đặt'],
          ['verify', 'Xác minh & GPS'],
        ]}
        onChange={value =>
          setSection(value as 'all' | 'edit' | 'settings' | 'verify')
        }
      />

      {(section === 'all' || section === 'settings') && (
        <Panel style={styles.sectionCard}>
          <Title>Cài đặt &amp; quyền riêng tư</Title>
          <Choice
            label="Giao diện"
            value={appearance.mode}
            disabled={!appearance.ready || appearance.saving}
            options={[
              ['system', 'Theo thiết bị'],
              ['light', 'Sáng'],
              ['dark', 'Tối'],
            ]}
            onChange={value => {
              void appearance.setMode(value as 'system' | 'light' | 'dark');
            }}
          />
          {!!appearance.error && <Label>{appearance.error}</Label>}
          {profile && (
            <>
              <Choice
                label="Hiển thị hồ sơ trong Khám phá"
                value={profile.visibility === 'hidden' ? 'hidden' : 'public'}
                disabled={task.busy}
                options={[
                  ['public', 'Công khai'],
                  ['hidden', 'Tạm ẩn'],
                ]}
                onChange={value =>
                  editor.edit({ visibility: value as 'public' | 'hidden' })
                }
              />
              <Choice
                label="Chế độ ẩn danh (Plus / Gold)"
                value={profile.incognito ? 'on' : 'off'}
                disabled={task.busy}
                options={[
                  ['off', 'Tắt'],
                  ['on', 'Bật ẩn danh'],
                ]}
                onChange={value =>
                  editor.edit({ incognito: value === 'on' })
                }
              />
              <Label muted>
                Khi bật ẩn danh, hồ sơ chỉ hiển thị với những người bạn đã Thích.
                Bấm “Lưu hồ sơ” để áp dụng thay đổi hiển thị/ẩn danh.
              </Label>
            </>
          )}
          <Choice
            label={
              biometricLabel
                ? `Khóa nhanh bằng ${biometricLabel} (F12)`
                : 'Khóa nhanh bằng sinh trắc học (F12)'
            }
            value={biometricOn ? 'on' : 'off'}
            disabled={biometricBusy || (!biometricLabel && !biometricOn)}
            options={[
              ['off', 'Tắt'],
              ['on', 'Bật khóa'],
            ]}
            onChange={value => toggleBiometric(value as 'on' | 'off')}
          />
          <Label muted>
            {biometricLabel
              ? `Dùng ${biometricLabel} hoặc mã khóa máy để bảo vệ phiên đăng nhập khi mở lại ứng dụng.`
              : 'Thiết bị chưa thiết lập vân tay/khuôn mặt trong Cài đặt Android.'}
          </Label>
          {onLogout && (
            <View style={[styles.settingRow, { borderTopColor: p.border }]}>
              <View style={styles.settingCopy}>
                <Text style={[styles.settingTitle, { color: p.ink }]}>
                  Phiên đăng nhập
                </Text>
                <Label muted>Thu hồi phiên hiện tại trên thiết bị này.</Label>
              </View>
              <Button compact pill label="Đăng xuất" onPress={onLogout} />
            </View>
          )}
        </Panel>
      )}

      {profile && (
        <>
          {(!profile.displayName.trim() ||
            !profile.bio.trim() ||
            !profile.media.length ||
            profile.age < 18) && (
            <Panel style={styles.alertCard}>
              <Label>Để xuất hiện trong Khám phá, hãy hoàn thiện hồ sơ:</Label>
              {!profile.displayName.trim() && <Label>• Lưu tên hiển thị.</Label>}
              {profile.age < 18 && (
                <Label>• Lưu ngày sinh hợp lệ, đủ 18 tuổi.</Label>
              )}
              {!profile.bio.trim() && (
                <Label>• Viết và lưu phần Giới thiệu.</Label>
              )}
              {!profile.media.length && (
                <Label>• Thêm ít nhất một ảnh hồ sơ.</Label>
              )}
            </Panel>
          )}

          {(section === 'all' || section === 'verify') && (
            <SelfieVerificationPanel
              selfieCapability={editor.selfieCapability}
              verification={editor.verification}
              busy={task.busy}
              onCheck={editor.checkVerification}
              onSendSelfie={editor.sendSelfie}
            />
          )}

          {(section === 'all' || section === 'edit') && (
            <>
              <ProfileMediaSection
                api={api}
                media={profile.media}
                busy={task.busy}
                onDelete={editor.deleteMedia}
                onMoveFirst={editor.moveMediaFirst}
                onUpload={editor.uploadMedia}
              />

              <ProfileFormSections
                profile={profile}
                busy={task.busy}
                onEdit={editor.edit}
              />
            </>
          )}

          {(section === 'all' || section === 'edit' || section === 'settings') && (
            <View style={styles.saveWrap}>
              <Button
                pill
                label="Lưu hồ sơ"
                primary
                disabled={task.busy || !dirty}
                onPress={editor.saveProfile}
              />
            </View>
          )}

          {(section === 'all' || section === 'verify') && (
            <ProfileLocationSection
              busy={task.busy}
              onSaveGps={editor.saveGpsLocation}
              onOpenSettings={() => task.run(openLocationSettings)}
              onRevokeLocation={editor.revokeLocation}
            />
          )}
        </>
      )}

      {__DEV__ && onOpenFeatures && (
        <View style={styles.devFooter}>
          <Button
            compact
            label="Danh mục màn hình S01–S60"
            onPress={onOpenFeatures}
          />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  hubCard: { padding: 16, gap: 12, borderRadius: 22 },
  hubTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hubAvatarBlock: { alignItems: 'center', gap: 6, paddingVertical: 4 },
  hubRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    padding: 3,
  },
  hubAvatarImg: { width: '100%', height: '100%', borderRadius: 42 },
  hubAvatarFallback: {
    flex: 1,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubInitial: { fontFamily: fonts.display, fontSize: 30 },
  pctPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: -12,
  },
  pctText: { fontFamily: fonts.strong, fontSize: 10, letterSpacing: 0.4 },
  hubName: { fontFamily: fonts.display, fontSize: 20, marginTop: 2 },
  hubActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hubActionCol: { minWidth: '46%', flex: 1 },
  sectionCard: { padding: 16, gap: 12, borderRadius: 20 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  settingCopy: { flex: 1, gap: 2 },
  settingTitle: { fontFamily: fonts.strong, fontSize: 13.5 },
  alertCard: {
    padding: 16,
    gap: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(254, 60, 114, 0.06)',
    borderColor: '#FE3C72',
  },
  saveWrap: { marginVertical: 4 },
  devFooter: { marginTop: 8, opacity: 0.72 },
});
