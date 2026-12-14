import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronIcon } from '../../../shared/icons';
import type { GoogleSignInConfig } from '../../../shared/services/googleSignIn';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Field,
  Label,
  Palette,
  Panel,
  Title,
  useSemanticColors,
} from '../../../shared/ui';

export function ServerSettingsPanel({
  open,
  url,
  provider,
  busy,
  onToggle,
  onChangeUrl,
  onConnect,
}: {
  open: boolean;
  url: string;
  provider: GoogleSignInConfig | null;
  busy: boolean;
  onToggle: () => void;
  onChangeUrl: (value: string) => void;
  onConnect: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          open ? 'Đóng cài đặt kết nối máy chủ' : 'Cài đặt kết nối máy chủ'
        }
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onToggle}
        style={styles.settingsLink}
      >
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor:
                provider?.mode === 'real'
                  ? semantic.success
                  : provider?.mode === 'unavailable'
                    ? semantic.warning
                    : p.muted,
            },
          ]}
        />
        <Text style={[styles.settingsText, { color: p.accent }]}>
          {open ? 'Đóng cài đặt kết nối' : 'Cài đặt kết nối máy chủ'}
        </Text>
        <ChevronIcon
          size={14}
          color={p.accent}
          direction={open ? 'down' : 'right'}
        />
      </Pressable>
      {open && (
        <Panel>
          <Title>Kết nối máy chủ</Title>
          <Field
            label="Địa chỉ máy chủ"
            value={url}
            editable={!busy}
            onChangeText={onChangeUrl}
          />
          <Label muted>Nhập địa chỉ do người quản lý ứng dụng cung cấp.</Label>
          <Button label="Lưu và kết nối" disabled={busy} onPress={onConnect} />
        </Panel>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  settingsLink: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  settingsText: { fontFamily: fonts.strong, fontSize: 13 },
});
