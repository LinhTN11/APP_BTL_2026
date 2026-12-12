import React from 'react';
import { StyleSheet } from 'react-native';
import type { ProfileRequirement } from '../../../shared/api';
import { Button, Label, Palette, Panel, useSemanticColors } from '../../../shared/ui';

export function IncompleteProfileBanner({
  missingRequirements,
  busy,
  onEditProfile,
}: {
  missingRequirements: ProfileRequirement[];
  busy: boolean;
  onEditProfile?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const has = (req: ProfileRequirement) =>
    missingRequirements.length === 0 || missingRequirements.includes(req);

  return (
    <Panel
      style={[
        styles.incompletePanel,
        { backgroundColor: semantic.errorSoft, borderColor: p.error },
      ]}
    >
      <Label>Hồ sơ của bạn chưa hoàn thiện nên chưa thể Thích hoặc Bỏ qua:</Label>
      {has('displayName') && <Label>• Lưu tên hiển thị.</Label>}
      {has('dateOfBirth') && <Label>• Lưu ngày sinh hợp lệ, đủ 18 tuổi.</Label>}
      {has('bio') && <Label>• Viết và lưu phần Giới thiệu.</Label>}
      {has('media') && <Label>• Thêm ít nhất một ảnh hồ sơ.</Label>}
      {onEditProfile && (
        <Button
          label="Hoàn thiện hồ sơ của tôi"
          primary
          pill
          disabled={busy}
          onPress={onEditProfile}
        />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  incompletePanel: { padding: 16, gap: 8, borderRadius: 20 },
});
