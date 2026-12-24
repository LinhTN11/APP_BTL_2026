import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { ArrowUpRight, Globe } from 'phosphor-react-native';
import LottieView from 'lottie-react-native';
import type { Api, Message } from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import {
  LINK_IMAGE_HEADERS,
  extractUrls,
  fetchLinkMetadata,
  getCachedLinkMetadata,
  splitTextWithUrls,
  type LinkMetadata,
} from '../services/linkPreview';
import { getMessengerImageSize, resolveMessageImageUrl } from '../utils/chatMedia';
import { EyeOffIcon, PhotoIcon } from './ChatIcons';
import { LocationPreview } from './LocationMap';

function openExternalUrl(url: string) {
  Linking.openURL(url).catch(() => {});
}

function useLinkMetadata(url?: string): LinkMetadata | undefined {
  const [meta, setMeta] = useState<LinkMetadata | undefined>(() =>
    url ? getCachedLinkMetadata(url) : undefined,
  );

  useEffect(() => {
    if (!url) {
      setMeta(undefined);
      return;
    }
    let active = true;
    const cached = getCachedLinkMetadata(url);
    if (cached) {
      setMeta(cached);
      return;
    }
    setMeta(undefined);
    fetchLinkMetadata(url)
      .then(result => {
        if (active) {
          setMeta(result);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url]);

  return meta;
}

function LinkedText({ text, color }: { text: string; color: string }) {
  const segments = splitTextWithUrls(text);
  return (
    <Text style={[styles.messageContent, { color }]}>
      {segments.map((segment, index) =>
        segment.url ? (
          <Text
            key={index}
            accessibilityRole="link"
            onPress={() => openExternalUrl(segment.url!)}
            style={[styles.linkText, { color }]}
          >
            {segment.text}
          </Text>
        ) : (
          <React.Fragment key={index}>{segment.text}</React.Fragment>
        ),
      )}
    </Text>
  );
}

function LinkPreviewCard({
  url,
  meta,
  onToggleTime,
}: {
  url: string;
  meta: LinkMetadata;
  onToggleTime?: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [imageFailed, setImageFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setLogoFailed(false);
  }, [meta.image, url]);

  const cardBg = semantic.isDark ? '#1D202A' : p.surface;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        meta.title
          ? `Xem trước liên kết ${meta.title}`
          : `Xem trước liên kết ${meta.domain}`
      }
      onPress={onToggleTime ?? (() => openExternalUrl(url))}
      style={({ pressed }) => [
        styles.linkCard,
        { backgroundColor: cardBg },
        !semantic.isDark && {
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.border,
        },
        pressed && styles.bubblePressed,
      ]}
    >
      {meta.image && !imageFailed ? (
        <Image
          source={{ uri: meta.image, headers: LINK_IMAGE_HEADERS }}
          style={[styles.linkImage, { backgroundColor: p.soft }]}
          resizeMode="cover"
          onError={() => setImageFailed(true)}
        />
      ) : null}
      <View style={styles.linkBody}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={
            meta.title
              ? `Mở liên kết ${meta.title}`
              : `Mở liên kết ${meta.domain}`
          }
          hitSlop={8}
          onPress={() => openExternalUrl(url)}
          style={({ pressed }) => [
            styles.linkDomainRow,
            pressed && styles.bubblePressed,
          ]}
        >
          {meta.logo && !logoFailed ? (
            <Image
              source={{ uri: meta.logo }}
              style={styles.linkLogo}
              resizeMode="cover"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <Globe size={12} color={p.muted} />
          )}
          <Text
            numberOfLines={1}
            style={[styles.linkDomain, { color: p.muted }]}
          >
            {meta.domain}
          </Text>
          <ArrowUpRight size={14} color={p.muted} />
        </Pressable>
        {meta.title ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Mở liên kết ${meta.title}`}
            onPress={() => openExternalUrl(url)}
          >
            <Text
              numberOfLines={2}
              style={[styles.linkTitle, { color: p.ink }]}
            >
              {meta.title}
            </Text>
          </Pressable>
        ) : null}
        {meta.description ? (
          <Text
            numberOfLines={2}
            style={[styles.linkDescription, { color: p.muted }]}
          >
            {meta.description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export const MessageBubble = React.memo(function MessageBubbleImpl({
  api,
  message,
  isMe,
  otherName,
  peerAvatarUrl,
  showPeerAvatar = true,
  clusterPosition = 'single',
  tightBottom = false,
  showStatus = false,
  showExactTime = false,
  seen = false,
  flashNonce,
  blockedKeywords,
  onPressImage,
  onPressLocation,
  onToggleTime,
}: {
  api?: Api;
  message: Message;
  isMe: boolean;
  otherName: string;
  peerAvatarUrl?: string | null;
  showPeerAvatar?: boolean;
  clusterPosition?: 'single' | 'first' | 'middle' | 'last';
  tightBottom?: boolean;
  showStatus?: boolean;
  showExactTime?: boolean;
  seen?: boolean;
  flashNonce?: number;
  blockedKeywords?: string[];
  onPressImage?: (info: {
    url: string;
    messageId: string;
    isMe: boolean;
    sensitive: boolean;
    width?: number;
    height?: number;
  }) => void;
  onPressLocation?: (info: {
    latitude: number;
    longitude: number;
    createdAt: string;
  }) => void;
  onToggleTime?: (messageId: string) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const [lottieFailed, setLottieFailed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [imageRevealed, setImageRevealed] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [loadedSize, setLoadedSize] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const flashAnim = useRef(new Animated.Value(0)).current;
  const lastFlashRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (flashNonce === undefined || flashNonce === lastFlashRef.current) {
      return;
    }
    lastFlashRef.current = flashNonce;
    flashAnim.stopAnimation();
    if (reducedMotion) {
      flashAnim.setValue(0);
      return;
    }
    flashAnim.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(flashAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.delay(550),
      Animated.timing(flashAnim, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [flashAnim, flashNonce, reducedMotion]);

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

  const firstUrl =
    message.kind === 'text' &&
    typeof message.text === 'string' &&
    !(matchedKeyword && !revealed)
      ? extractUrls(message.text)[0]
      : undefined;
  const linkMeta = useLinkMetadata(firstUrl);

  const textWithoutFirstUrl =
    firstUrl && linkMeta && typeof message.text === 'string'
      ? splitTextWithUrls(message.text)
          .filter(seg => seg.url !== firstUrl)
          .map(seg => seg.text)
          .join('')
          .replace(/\s{2,}/g, ' ')
          .trim()
      : '';

  const exactTimeText = new Date(message.createdAt).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const myBubbleBg = p.primary;
  const myTextColor = p.onPrimary;
  const isSticker = message.kind === 'gif' || message.kind === 'sticker';
  const isImage = message.kind === 'image';
  const isLocation = message.kind === 'location';

  const renderContent = () => {
    if (message.kind === 'location') {
      const latitude = message.payload?.latitude;
      const longitude = message.payload?.longitude;
      if (
        typeof latitude === 'number' &&
        Number.isFinite(latitude) &&
        typeof longitude === 'number' &&
        Number.isFinite(longitude)
      ) {
        return (
          <LocationPreview
            id={message.id}
            latitude={latitude}
            longitude={longitude}
            onPress={() =>
              onPressLocation?.({
                latitude,
                longitude,
                createdAt: message.createdAt,
              })
            }
            onToggleTime={onToggleTime ? () => onToggleTime(message.id) : undefined}
          />
        );
      }
      return (
        <Text
          style={[
            styles.messageContent,
            { color: isMe ? myTextColor : p.ink },
          ]}
        >
          Đã chia sẻ một vị trí
        </Text>
      );
    }

    if (message.kind === 'image') {
      const rawUrl = resolveMessageImageUrl(message);
      const isSensitive = message.payload?.sensitive === true;
      const shouldShield = isSensitive && !imageRevealed;
      const source = api && rawUrl ? api.mediaSource(rawUrl) : undefined;
      if (source) {
        const payloadWidth =
          typeof message.payload?.width === 'number' &&
          Number.isFinite(message.payload.width) &&
          message.payload.width > 0
            ? message.payload.width
            : undefined;
        const payloadHeight =
          typeof message.payload?.height === 'number' &&
          Number.isFinite(message.payload.height) &&
          message.payload.height > 0
            ? message.payload.height
            : undefined;
        const naturalWidth =
          loadedSize?.url === rawUrl ? loadedSize.width : payloadWidth;
        const naturalHeight =
          loadedSize?.url === rawUrl ? loadedSize.height : payloadHeight;
        const frameSize = getMessengerImageSize(
          { width: naturalWidth, height: naturalHeight },
          windowWidth,
        );
        return (
          <View
            style={[
              styles.messengerImageFrame,
              frameSize,
              { backgroundColor: p.surface },
            ]}
          >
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
                } else if (!imgFailed) {
                  onPressImage?.({
                    url: rawUrl,
                    messageId: message.id,
                    isMe,
                    sensitive: isSensitive,
                    width: naturalWidth,
                    height: naturalHeight,
                  });
                }
              }}
              style={StyleSheet.absoluteFill}
            >
              {imgFailed ? (
                <View style={styles.imageFallback}>
                  <PhotoIcon size={24} color={p.muted} />
                  <Text style={[styles.imageFallbackText, { color: p.muted }]}>
                    Không tải được ảnh
                  </Text>
                </View>
              ) : (
                <Image
                  source={source}
                  blurRadius={shouldShield ? 18 : 0}
                  accessibilityLabel="Ảnh trong cuộc trò chuyện"
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  onLoadStart={() => {
                    setImgFailed(false);
                    setImgLoading(true);
                  }}
                  onLoadEnd={() => setImgLoading(false)}
                  onError={() => {
                    setImgLoading(false);
                    setImgFailed(true);
                  }}
                  onLoad={({ nativeEvent }) => {
                    const src = nativeEvent?.source;
                    if (
                      src &&
                      typeof src.width === 'number' &&
                      src.width > 0 &&
                      typeof src.height === 'number' &&
                      src.height > 0
                    ) {
                      setLoadedSize(prev =>
                        prev &&
                        prev.url === rawUrl &&
                        prev.width === src.width &&
                        prev.height === src.height
                          ? prev
                          : { url: rawUrl, width: src.width, height: src.height },
                      );
                    }
                  }}
                />
              )}
              {imgLoading && !imgFailed && (
                <View style={styles.imageLoadingOverlay} pointerEvents="none">
                  <ActivityIndicator size="small" color={p.accent} />
                </View>
              )}
              {shouldShield && !imgFailed && (
                <View style={styles.photoShieldOverlay}>
                  <EyeOffIcon size={20} color="#FFFFFF" />
                  <Text style={styles.photoShieldTitle}>
                    Ảnh bị đánh dấu nhạy cảm
                  </Text>
                  <View style={styles.photoShieldPill}>
                    <Text style={styles.photoShieldBtnText}>Nhấn để xem</Text>
                  </View>
                </View>
              )}
            </Pressable>
            {isSensitive && imageRevealed && !imgFailed && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Làm mờ lại ảnh"
                hitSlop={6}
                onPress={() => setImageRevealed(false)}
                style={styles.reblurPill}
              >
                <Text style={styles.reblurPillText}>Làm mờ lại</Text>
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
        typeof message.payload?.url === 'string' && message.payload.url
          ? message.payload.url
          : typeof message.payload?.previewUrl === 'string'
            ? message.payload.previewUrl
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
          </View>
        );
      }

      if (imageUrl) {
        return (
          <View style={styles.stickerWrap}>
            <Image
              source={{ uri: imageUrl }}
              accessibilityLabel={label || 'Sticker'}
              style={
                message.kind === 'gif' ? styles.gifMedia : styles.stickerMedia
              }
              resizeMode={message.kind === 'gif' ? 'cover' : 'contain'}
            />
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
        {firstUrl && linkMeta ? (
          <LinkedText
            text={textWithoutFirstUrl}
            color={isMe ? myTextColor : p.ink}
          />
        ) : firstUrl ? (
          <>
            <LinkedText
              text={typeof message.text === 'string' ? message.text : ''}
              color={isMe ? myTextColor : p.ink}
            />
            <View style={styles.linkLoadingRow}>
              <ActivityIndicator
                size="small"
                color={isMe ? myTextColor : p.muted}
              />
              <Text
                style={[
                  styles.linkLoadingText,
                  {
                    color: isMe ? myTextColor : p.muted,
                    opacity: isMe ? 0.8 : 1,
                  },
                ]}
              >
                Đang tải xem trước…
              </Text>
            </View>
          </>
        ) : (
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
        )}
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

  const clusterRadiusStyle = isMe
    ? clusterPosition === 'first'
      ? styles.myFirst
      : clusterPosition === 'middle'
        ? styles.myMiddle
        : clusterPosition === 'last'
          ? styles.myLast
          : null
    : clusterPosition === 'first'
      ? styles.theirFirst
      : clusterPosition === 'middle'
        ? styles.theirMiddle
        : clusterPosition === 'last'
          ? styles.theirLast
          : null;

  const bubbleStyle = isSticker
    ? [styles.stickerBubble]
    : isImage || isLocation
      ? [styles.imageBubbleBare]
      : [
          styles.messageBubble,
          isMe
            ? [{ backgroundColor: myBubbleBg }]
            : [
                { backgroundColor: p.surface },
                !semantic.isDark && {
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.border,
                },
              ],
          clusterRadiusStyle,
        ];

  const flashBg = isMe ? '#FFFFFF' : p.accent;
  const flashOverlay = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flashHighlight,
        {
          backgroundColor: flashBg,
          opacity: flashAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, isMe ? 0.34 : 0.28],
          }),
        },
      ]}
    />
  );

  const bubbleNode =
    message.kind === 'image' || message.kind === 'location' || !onToggleTime ? (
      <View style={bubbleStyle}>
        {renderContent()}
        {flashOverlay}
      </View>
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Xem thời gian tin nhắn"
        onPress={() => onToggleTime(message.id)}
        style={({ pressed }) => [bubbleStyle, pressed && styles.bubblePressed]}
      >
        {renderContent()}
        {flashOverlay}
      </Pressable>
    );

  return (
    <View style={[styles.group, tightBottom && styles.groupTight]}>
      {showExactTime && (
        <Text style={[styles.exactTime, { color: p.muted }]}>
          {exactTimeText}
        </Text>
      )}
      <View
        style={[
          styles.bubbleRow,
          isMe ? styles.bubbleRowMe : styles.bubbleRowThem,
        ]}
      >
        {!isMe && (
          <View style={styles.avatarSlot}>
            {showPeerAvatar ? (
              api && peerAvatarUrl ? (
                <Image
                  source={api.mediaSource(peerAvatarUrl)}
                  style={styles.peerAvatarImg}
                />
              ) : (
                <View
                  style={[
                    styles.peerAvatar,
                    { backgroundColor: semantic.accentSoft },
                  ]}
                >
                  <Text style={[styles.peerAvatarInitial, { color: p.accent }]}>
                    {otherName.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )
            ) : null}
          </View>
        )}
        <View style={isMe ? styles.myColumn : styles.themColumn}>
          {!(firstUrl && linkMeta && textWithoutFirstUrl.length === 0) &&
            bubbleNode}
          {firstUrl && linkMeta && (
            <LinkPreviewCard
              url={firstUrl}
              meta={linkMeta}
              onToggleTime={
                onToggleTime ? () => onToggleTime(message.id) : undefined
              }
            />
          )}
        </View>
      </View>
      {isMe && showStatus && (
        <Text style={[styles.statusFooter, { color: p.muted }]}>
          {seen ? 'Đã xem' : 'Đã gửi'}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  group: { width: '100%', gap: 3, marginBottom: 10 },
  groupTight: { marginBottom: 2 },
  flashHighlight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  exactTime: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
    paddingVertical: 2,
  },
  bubbleRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  bubbleRowMe: { justifyContent: 'flex-end' },
  bubbleRowThem: { justifyContent: 'flex-start' },
  avatarSlot: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  peerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  peerAvatarImg: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  peerAvatarInitial: { fontFamily: fonts.strong, fontSize: 13.5 },
  myColumn: { maxWidth: '82%', alignItems: 'flex-end', gap: 4 },
  themColumn: { maxWidth: '82%', alignItems: 'flex-start', gap: 4 },
  messageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    overflow: 'hidden',
  },
  stickerBubble: {
    backgroundColor: 'transparent',
    padding: 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  bubblePressed: { opacity: 0.8 },
  imageBubbleBare: {
    backgroundColor: 'transparent',
    padding: 0,
    borderRadius: 18,
    overflow: 'hidden',
  },
  myFirst: {
    borderBottomRightRadius: 5,
  },
  myMiddle: {
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5,
  },
  myLast: {
    borderTopRightRadius: 5,
  },
  theirFirst: {
    borderBottomLeftRadius: 5,
  },
  theirMiddle: {
    borderTopLeftRadius: 5,
    borderBottomLeftRadius: 5,
  },
  theirLast: {
    borderTopLeftRadius: 5,
  },
  messageContent: {
    fontFamily: fonts.body,
    fontSize: 14.5,
    lineHeight: 21,
  },
  messengerImageFrame: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  imageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  imageFallbackText: {
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  imageLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoShieldOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 18,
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
  reblurPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(12, 13, 10, 0.62)',
  },
  reblurPillText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 11,
  },
  stickerWrap: {
    alignItems: 'center',
    padding: 2,
  },
  stickerMedia: {
    width: 120,
    height: 120,
  },
  gifMedia: {
    width: 148,
    height: 148,
    borderRadius: 16,
    overflow: 'hidden',
  },
  statusFooter: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    lineHeight: 15,
    alignSelf: 'flex-end',
    paddingRight: 4,
  },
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
  linkText: {
    textDecorationLine: 'underline',
    fontFamily: fonts.strong,
  },
  linkLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  linkLoadingText: {
    fontFamily: fonts.body,
    fontSize: 12,
  },
  linkCard: {
    width: 256,
    maxWidth: '100%',
    borderRadius: 20,
    overflow: 'hidden',
  },
  linkImage: {
    width: '100%',
    height: 144,
  },
  linkBody: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 3,
  },
  linkDomainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkLogo: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  linkDomain: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    flex: 1,
  },
  linkTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    lineHeight: 20,
  },
  linkDescription: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
  },
});
