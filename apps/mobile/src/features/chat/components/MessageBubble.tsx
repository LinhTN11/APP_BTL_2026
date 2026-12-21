import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Message } from '../../../shared/api';
import { PinIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';

function openMap(latitude: unknown, longitude: unknown) {
  if (typeof latitude === 'number' && typeof longitude === 'number') {
    void Linking.openURL(
      `https://maps.google.com/?q=${latitude},${longitude}`,
    ).catch(() => {});
  }
}

export function MessageBubble({
  message,
  isMe,
}: {
  message: Message;
  isMe: boolean;
  otherName: string;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const timeText = new Date(message.createdAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const myBubbleBg = p.primary;
  const myTextColor = p.onPrimary;

  return (
    <View
      style={[
        styles.bubbleWrap,
        isMe ? styles.bubbleWrapMe : styles.bubbleWrapThem,
      ]}
    >
      <View style={isMe ? styles.myColumn : styles.themColumn}>
        <View
          style={[
            styles.messageBubble,
            isMe
              ? [styles.myBubble, { backgroundColor: myBubbleBg }]
              : [
                  styles.theirBubble,
                  { backgroundColor: p.surface, borderColor: p.border },
                ],
          ]}
        >
          {message.kind === 'location' ? (
            <View style={styles.locationCard}>
              <View style={styles.locationCardHeader}>
                <PinIcon size={16} color={isMe ? myTextColor : p.accent} />
                <Text
                  style={[
                    styles.messageContent,
                    styles.locationCardText,
                    { color: isMe ? myTextColor : p.ink },
                  ]}
                >
                  {`Vị trí do người gửi chia sẻ: ${message.payload?.latitude}, ${message.payload?.longitude}`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mở vị trí trên bản đồ"
                onPress={() =>
                  openMap(message.payload?.latitude, message.payload?.longitude)
                }
                style={[
                  styles.mapBtn,
                  isMe
                    ? { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                    : { backgroundColor: semantic.accentSoft },
                ]}
              >
                <Text
                  style={[
                    styles.mapBtnText,
                    { color: isMe ? myTextColor : p.accent },
                  ]}
                >
                  Mở trên bản đồ
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text
              style={[
                styles.messageContent,
                { color: isMe ? myTextColor : p.ink },
              ]}
            >
              {message.kind === 'text'
                ? message.text
                : message.kind === 'gif'
                  ? `GIF · ${String(message.payload?.catalogId ?? '')}`
                  : message.kind === 'sticker'
                    ? `Sticker · ${String(message.payload?.catalogId ?? '')}`
                    : 'Nội dung này chưa được hỗ trợ trong phiên bản hiện tại.'}
            </Text>
          )}
        </View>
        <Text
          style={[
            styles.metaFooter,
            isMe ? styles.metaFooterRight : styles.metaFooterLeft,
            { color: p.muted },
          ]}
        >
          {isMe ? `Đã gửi · ${timeText}` : timeText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: { width: '100%', flexDirection: 'row' },
  bubbleWrapMe: { justifyContent: 'flex-end' },
  bubbleWrapThem: { justifyContent: 'flex-start' },
  myColumn: { maxWidth: '78%', alignItems: 'flex-end', gap: 4 },
  themColumn: { maxWidth: '78%', alignItems: 'flex-start', gap: 4 },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  messageContent: {
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 21,
  },
  metaFooter: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
  },
  metaFooterRight: { paddingRight: 4 },
  metaFooterLeft: { paddingLeft: 4 },
  locationCard: { gap: 8 },
  locationCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  locationCardText: { flex: 1 },
  mapBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  mapBtnText: {
    fontFamily: fonts.body,
    fontSize: 12,
    fontWeight: '600',
  },
});
