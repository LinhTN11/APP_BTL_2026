import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  GearSix,
  NavigationArrow,
  Trash,
} from 'phosphor-react-native';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

export function ProfileLocationSection({
  busy,
  onSaveGps,
  onOpenSettings,
  onRevokeLocation,
}: {
  busy: boolean;
  onSaveGps: () => void;
  onOpenSettings: () => void;
  onRevokeLocation: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  return (
    <View style={styles.root}>
      <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
        <View style={[styles.heroIcon, { backgroundColor: inputBg }]}>
          <NavigationArrow size={26} weight="fill" color={p.accent} />
        </View>
        <Text style={[styles.heroTitle, { color: p.ink }]}>
          Vị trí lọc Khám phá
        </Text>
        <Text style={[styles.heroDesc, { color: mutedFg }]}>
          Chỉ lưu khi bạn chạm cập nhật. Không tự chia sẻ tọa độ cho người
          khác.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lấy GPS / xem trước"
          disabled={busy}
          onPress={onSaveGps}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: p.primary },
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={p.onPrimary} />
          ) : (
            <>
              <NavigationArrow size={17} weight="fill" color={p.onPrimary} />
              <Text style={[styles.primaryText, { color: p.onPrimary }]}>
                Cập nhật vị trí hiện tại
              </Text>
            </>
          )}
        </Pressable>
      </View>

      <View style={styles.list}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mở cài đặt vị trí"
          disabled={busy}
          onPress={onOpenSettings}
          style={({ pressed }) => [
            styles.rowBtn,
            { backgroundColor: cardBg },
            pressed && styles.pressed,
          ]}
        >
          <GearSix size={20} weight="fill" color={mutedFg} />
          <Text style={[styles.rowText, { color: p.ink }]}>
            Mở cài đặt vị trí máy
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thu hồi / xoá vị trí riêng"
          disabled={busy}
          onPress={() => {
            if (!confirmRevoke) {
              setConfirmRevoke(true);
              return;
            }
            setConfirmRevoke(false);
            onRevokeLocation();
          }}
          style={({ pressed }) => [
            styles.rowBtn,
            { backgroundColor: confirmRevoke ? p.error : cardBg },
            pressed && styles.pressed,
          ]}
        >
          <Trash
            size={20}
            weight="fill"
            color={confirmRevoke ? '#FFFFFF' : p.error}
          />
          <Text
            style={[
              styles.rowText,
              { color: confirmRevoke ? '#FFFFFF' : p.error },
            ]}
          >
            {confirmRevoke
              ? 'Chạm lần nữa để xác nhận xoá'
              : 'Thu hồi & xoá vị trí đã lưu'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  heroTitle: {
    fontFamily: fonts.strong,
    fontSize: 17,
  },
  heroDesc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  primaryBtn: {
    marginTop: 6,
    height: 46,
    alignSelf: 'stretch',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  list: { gap: 10 },
  rowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
  },
  rowText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.6 },
});
