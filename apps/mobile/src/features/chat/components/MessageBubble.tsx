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
  otherName,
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

  return (
    <View
      style={[
        styles.bubbleWrap,
        isMe ? styles.bubbleWrapMe : styles.bubbleWrapThem,
      ]}
    >
      <View
        style={[
          styles.messageBubble,
          isMe
            ? [styles.myBubble, { backgroundColor: p.primary }]
            : [
                styles.theirBubble,
                { backgroundColor: p.surface, borderColor: p.border },
              ],
        ]}
      >
        <Text
          style={[
            styles.messageSender,
            isMe ? styles.myMetaColor : { color: p.muted },
          ]}
        >
          {isMe ? 'Bạn' : otherName} · {timeText}
        </Text>
        {message.kind === 'location' ? (
          <View style={styles.locationCard}>
            <View style={styles.locationCardHeader}>
              <PinIcon size={16} color={isMe ? p.onPrimary : p.accent} />
              <Text
                style={[
                  styles.messageContent,
                  styles.locationCardText,
                  { color: isMe ? p.onPrimary : p.ink },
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
                  ? styles.mapBtnMine
                  : { backgroundColor: semantic.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.mapBtnText,
                  { color: isMe ? p.onPrimary : p.accent },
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
              { color: isMe ? p.onPrimary : p.ink },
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
    </View>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: { width: '100%', flexDirection: 'row' },
  bubbleWrapMe: { justifyContent: 'flex-end' },
  bubbleWrapThem: { justifyContent: 'flex-start' },
  messageBubble: {
    maxWidth: '82%',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 20,
    gap: 4,
  },
  myBubble: { borderBottomRightRadius: 5 },
  theirBubble: { borderBottomLeftRadius: 5, borderWidth: 1 },
  messageSender: { fontFamily: fonts.body, fontSize: 11, lineHeight: 15 },
  myMetaColor: { color: 'rgba(255, 255, 255, 0.78)' },
  messageContent: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  locationCard: { gap: 8 },
  locationCardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  locationCardText: { flex: 1 },
  mapBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  mapBtnMine: { backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  mapBtnText: { fontFamily: fonts.strong, fontSize: 12.5 },
});
