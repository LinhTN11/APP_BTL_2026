import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Api, type Profile } from '../../../shared/api';
import { openLocationSettings } from '../../../shared/services/location';
import { AppearancePreference } from '../../../shared/theme';
import {
  Button,
  Choice,
  Feedback,
  Label,
  Page,
  Panel,
  Title,
  confirmAction,
  useTask,
} from '../../../shared/ui';
import { ProfileFormSections } from '../components/ProfileFormSections';
import { ProfileLocationSection } from '../components/ProfileLocationSection';
import { ProfileMediaSection } from '../components/ProfileMediaSection';
import { SelfieVerificationPanel } from '../components/SelfieVerificationPanel';
import { useProfileEditor } from '../hooks/useProfileEditor';

export default function MyProfile({
  api,
  onSaved,
  onDirty,
  onOpenFeatures,
  onOpenSafety,
}: {
  api: Api;
  onSaved: (profile?: Profile) => void;
  onDirty: (value: boolean) => void;
  onOpenFeatures?: () => void;
  onOpenSafety?: () => void;
}) {
  const appearance = React.useContext(AppearancePreference);
  const task = useTask();
  const editor = useProfileEditor({ api, task, onSaved, onDirty });
  const { profile, dirty } = editor;

  return (
    <Page>
      <View style={styles.headerRow}>
        <Title>Hồ sơ của tôi</Title>
        <Button
          compact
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

      <Panel style={styles.quickLinks}>
        <Title>Không gian của bạn</Title>
        <Label muted>
          Quản lý an toàn và xem trạng thái các tính năng trong ứng dụng.
        </Label>
        <Button
          compact
          label="Trung tâm an toàn"
          onPress={() => onOpenSafety?.()}
        />
        <Button
          compact
          label="Tất cả màn hình S01–S60"
          onPress={() => onOpenFeatures?.()}
        />
      </Panel>

      <Feedback task={task} />

      <Panel style={styles.sectionCard}>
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
      </Panel>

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

          <View style={styles.statusPill}>
            <Label muted>
              {dirty
                ? 'Có thay đổi chưa lưu.'
                : 'Đang hiển thị bản hồ sơ đã tải từ máy chủ.'}
            </Label>
          </View>

          <SelfieVerificationPanel
            selfieCapability={editor.selfieCapability}
            verification={editor.verification}
            busy={task.busy}
            onCheck={editor.checkVerification}
            onSendSelfie={editor.sendSelfie}
          />

          <ProfileFormSections
            profile={profile}
            busy={task.busy}
            onEdit={editor.edit}
          />

          <View style={styles.saveWrap}>
            <Button
              label="Lưu hồ sơ"
              primary
              disabled={task.busy || !dirty}
              onPress={editor.saveProfile}
            />
          </View>

          <ProfileMediaSection
            api={api}
            media={profile.media}
            busy={task.busy}
            onDelete={editor.deleteMedia}
            onMoveFirst={editor.moveMediaFirst}
            onUpload={editor.uploadMedia}
          />

          <ProfileLocationSection
            busy={task.busy}
            onSaveGps={editor.saveGpsLocation}
            onOpenSettings={() => task.run(openLocationSettings)}
            onRevokeLocation={editor.revokeLocation}
          />
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerRow: { gap: 10, marginBottom: 4 },
  quickLinks: { gap: 10, padding: 16, borderRadius: 20 },
  sectionCard: { padding: 18, gap: 14, borderRadius: 20 },
  alertCard: {
    padding: 16,
    gap: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(220, 38, 38, 0.05)',
    borderColor: '#DC2626',
  },
  statusPill: { paddingHorizontal: 4 },
  saveWrap: { marginVertical: 4 },
});
