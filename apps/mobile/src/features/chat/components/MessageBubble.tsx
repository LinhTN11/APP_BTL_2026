import React, { useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import type { Api, Message } from '../../../shared/api';
import { PinIcon } from '../../../shared/icons';
import { useReducedMotion } from '../../../shared/motion/motion';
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
  api,
  message,
  isMe,
  seen = false,
  blockedKeywords,
  onPressImage,
}: {
  api?: Api;
  message: Message;
  isMe: boolean;
  otherName: string;
  seen?: boolean;
  blockedKeywords?: string[];
  onPressImage?: (info: {
    url: string;
    messageId: string;
    isMe: boolean;
    sensitive: boolean;
  }) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const [lottieFailed, setLottieFailed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [imageRevealed, setImageRevealed] = useState(false);

  const matchedKeyword =
    !isMe &&
    message.kind === 'text' &&
    typeof message.text === 'string' &&
    blockedKeywords &&
    blockedKeywords.length > 0
      ? blockedKeywords.find(kw =>
          message.text!
            .normalize('NFKC')
            .toLowerCase()
            .includes(kw.normalize('NFKC').toLowerCase()),
        )
      : undefined;

  const timeText = new Date(message.createdAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const myBubbleBg = p.primary;
  const myTextColor = p.onPrimary;
  const isMedia =
    message.kind === 'image' ||
    message.kind === 'gif' ||
    message.kind === 'sticker';

  const renderContent = () => {
    if (message.kind === 'location') {
      return (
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
                ? styles.mapBtnMe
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
      );
    }

    if (message.kind === 'image') {
      const rawUrl =
        typeof message.payload?.url === 'string'
          ? message.payload.url
          : typeof message.payload?.mediaId === 'string'
            ? `/v1/media/${message.payload.mediaId}/content`
            : '';
      const isSensitive = message.payload?.sensitive === true;
      const shouldShield = (!isMe || isSensitive) && !imageRevealed;
      const source = api && rawUrl ? api.mediaSource(rawUrl) : undefined;
      if (source) {
        return (
          <View style={styles.chatPhotoWrap}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                shouldShield
                  ? 'Nhấn để hiển thị ảnh đang được làm mờ'
                  : 'Phóng to ảnh trong cuộc trò chuyện'
              }
              onPress={() => {
                if (shouldShield) {
                  setImageRevealed(true);
                } else {
                  onPressImage?.({
                    url: rawUrl,
                    messageId: message.id,
                    isMe,
                    sensitive: isSensitive,
                  });
                }
              }}
            >
              <Image
                source={source}
                blurRadius={shouldShield ? 18 : 0}
                accessibilityLabel="Ảnh trong cuộc trò chuyện"
                style={styles.chatPhoto}
                resizeMode="cover"
              />
              {shouldShield && (
                <View style={styles.photoShieldOverlay}>
                  <Text style={styles.photoShieldTitle}>
                    {isSensitive
                      ? 'Ảnh bị đánh dấu nhạy cảm'
                      : 'Ảnh được làm mờ bảo vệ'}
                  </Text>
                  <View style={styles.photoShieldPill}>
                    <Text style={styles.photoShieldBtnText}>Nhấn để xem</Text>
                  </View>
                </View>
              )}
            </Pressable>
            {(!isMe || isSensitive) && imageRevealed && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Làm mờ lại ảnh"
                onPress={() => setImageRevealed(false)}
                style={styles.reblurBtn}
              >
                <Text style={[styles.hideAgainText, { color: p.muted }]}>
                  Làm mờ lại ảnh
                </Text>
              </Pressable>
            )}
          </View>
        );
      }
      return (
        <Text
          style={[
            styles.messageContent,
            { color: isMe ? myTextColor : p.ink },
          ]}
        >
          Đã gửi một ảnh
        </Text>
      );
    }

    if (message.kind === 'gif' || message.kind === 'sticker') {
      const lottieUrl =
        typeof message.payload?.lottieUrl === 'string'
          ? message.payload.lottieUrl
          : '';
      const imageUrl =
        typeof message.payload?.previewUrl === 'string'
          ? message.payload.previewUrl
          : typeof message.payload?.url === 'string'
            ? message.payload.url
            : '';
      const label =
        typeof message.payload?.label === 'string'
          ? message.payload.label
          : String(message.payload?.catalogId ?? '');

      if (message.kind === 'gif' && lottieUrl && !reducedMotion && !lottieFailed) {
        return (
          <View style={styles.stickerWrap}>
            <LottieView
              source={{ uri: lottieUrl }}
              autoPlay
              loop
              style={styles.stickerMedia}
              onAnimationFailure={() => setLottieFailed(true)}
            />
            {!!label && (
              <Text style={[styles.stickerCaption, { color: p.muted }]}>
                {label}
              </Text>
            )}
          </View>
        );
      }

      if (imageUrl) {
        return (
          <View style={styles.stickerWrap}>
            <Image
              source={{ uri: imageUrl }}
              accessibilityLabel={label || 'Sticker'}
              style={styles.stickerMedia}
              resizeMode="contain"
            />
            {!!label && (
              <Text style={[styles.stickerCaption, { color: p.muted }]}>
                {label}
              </Text>
            )}
          </View>
        );
      }

      return (
        <Text
          style={[
            styles.messageContent,
            { color: isMe ? myTextColor : p.ink },
          ]}
        >
          {message.kind === 'gif' ? `GIF · ${label}` : `Sticker · ${label}`}
        </Text>
      );
    }

    if (matchedKeyword && !revealed) {
      return (
        <View style={styles.maskedBox}>
          <Text style={[styles.maskedTitle, { color: p.muted }]}>
            Nội dung được ẩn theo từ khóa cá nhân của bạn
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nhấn để xem nội dung bị ẩn"
            onPress={() => setRevealed(true)}
            style={[styles.revealBtn, { backgroundColor: semantic.accentSoft }]}
          >
            <Text style={[styles.revealBtnText, { color: p.accent }]}>
              Nhấn để xem
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.textWrap}>
        <Text
          style={[
            styles.messageContent,
            { color: isMe ? myTextColor : p.ink },
          ]}
        >
          {message.kind === 'text'
            ? message.text
            : 'Nội dung này chưa được hỗ trợ trong phiên bản hiện tại.'}
        </Text>
        {matchedKeyword && revealed && (
          <Pressable onPress={() => setRevealed(false)}>
            <Text style={[styles.hideAgainText, { color: p.muted }]}>
              Ẩn lại nội dung
            </Text>
          </Pressable>
        )}
      </View>
    );
  };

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
            isMedia
              ? [
                  styles.mediaBubble,
                  { backgroundColor: p.surface, borderColor: p.border },
                ]
              : isMe
                ? [styles.myBubble, { backgroundColor: myBubbleBg }]
                : [
                    styles.theirBubble,
                    { backgroundColor: p.surface, borderColor: p.border },
                  ],
          ]}
        >
          {renderContent()}
        </View>
        <Text
          style={[
            styles.metaFooter,
            isMe ? styles.metaFooterRight : styles.metaFooterLeft,
            { color: p.muted },
          ]}
        >
          {isMe ? `${seen ? 'Đã xem' : 'Đã gửi'} · ${timeText}` : timeText}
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
  mediaBubble: {
    padding: 6,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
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
  chatPhotoWrap: {
    gap: 4,
  },
  chatPhoto: {
    width: 220,
    height: 220,
    borderRadius: 14,
  },
  photoShieldOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 16, 22, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    gap: 8,
  },
  photoShieldTitle: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 12.5,
    textAlign: 'center',
  },
  photoShieldPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  photoShieldBtnText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 12,
  },
  reblurBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 4,
  },
  stickerWrap: {
    alignItems: 'center',
    padding: 6,
    gap: 4,
  },
  stickerMedia: {
    width: 112,
    height: 112,
  },
  stickerCaption: {
    fontFamily: fonts.body,
    fontSize: 11,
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
  mapBtnMe: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  mapBtnText: {
    fontFamily: fonts.body,
    fontSize: 12,
    fontWeight: '600',
  },
  textWrap: { gap: 4 },
  maskedBox: { gap: 8, maxWidth: 220 },
  maskedTitle: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  revealBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  revealBtnText: { fontFamily: fonts.strong, fontSize: 12 },
  hideAgainText: { fontFamily: fonts.body, fontSize: 11 },
});
