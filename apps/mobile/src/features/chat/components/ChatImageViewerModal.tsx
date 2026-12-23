import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { Api } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { confirmAction } from '../../../shared/ui';
import { formatChatMilestone } from '../utils/chatMedia';
import { CloseIcon, PhotoIcon, ShieldAlertIcon } from './ChatIcons';

export interface ChatImageViewerItem {
  id: string;
  messageId: string;
  url: string;
  senderName?: string;
  createdAt?: string;
  isMe: boolean;
  sensitive: boolean;
  width?: number;
  height?: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 260;
const PHOTO_GUTTER = 16;
const PHOTO_VERTICAL_GUTTER = 8;
const PHOTO_CORNER_RADIUS = 20;
const VIEWER_BG = '#0C0D0A';
const VIEWER_TRANSLUCENT_BG = 'rgba(12, 13, 10, 0.42)';
const VIEWER_INK = '#F4F5EB';
const VIEWER_MUTED = '#ADB39B';

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function touchDistance(
  touches: ReadonlyArray<{ pageX: number; pageY: number }>,
) {
  const dx = touches[0].pageX - touches[1].pageX;
  const dy = touches[0].pageY - touches[1].pageY;
  return Math.hypot(dx, dy);
}

function ViewerBackdrop({ api, url }: { api: Api; url?: string }) {
  const [readyUrl, setReadyUrl] = useState<string | undefined>(undefined);
  const desiredRef = useRef<string | undefined>(url);
  desiredRef.current = url;

  const candidates =
    readyUrl === url ? [readyUrl] : [readyUrl, url].filter(Boolean);

  return (
    <View pointerEvents="none" style={styles.backdrop}>
      {candidates.map(candidate =>
        candidate ? (
          <Image
            key={candidate}
            accessible={false}
            source={api.mediaSource(candidate)}
            blurRadius={22}
            fadeDuration={0}
            resizeMethod="resize"
            resizeMode="cover"
            onLoad={() => {
              if (desiredRef.current === candidate) {
                setReadyUrl(candidate);
              }
            }}
            style={[
              StyleSheet.absoluteFill,
              candidate !== readyUrl && styles.hidden,
            ]}
          />
        ) : null,
      )}
      <View style={styles.blurScrim} />
    </View>
  );
}

const ZoomableImagePage = React.memo(function ZoomableImagePageContent({
  api,
  item,
  active,
  pageWidth,
  pageHeight,
  onZoomChange,
  onTapPage,
}: {
  api: Api;
  item: ChatImageViewerItem;
  active: boolean;
  pageWidth: number;
  pageHeight: number;
  onZoomChange: (zoomed: boolean) => void;
  onTapPage: () => void;
}) {
  const [loadedSize, setLoadedSize] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const imageWidth =
    loadedSize?.url === item.url ? loadedSize.width : item.width;
  const imageHeight =
    loadedSize?.url === item.url ? loadedSize.height : item.height;
  const maxWidth = Math.max(0, pageWidth - PHOTO_GUTTER * 2);
  const maxHeight = Math.max(0, pageHeight - PHOTO_VERTICAL_GUTTER * 2);
  const fit =
    imageWidth && imageHeight && maxWidth > 0 && maxHeight > 0
      ? Math.min(maxWidth / imageWidth, maxHeight / imageHeight)
      : undefined;
  const photoWidth =
    fit !== undefined && imageWidth ? imageWidth * fit : maxWidth;
  const photoHeight =
    fit !== undefined && imageHeight ? imageHeight * fit : maxHeight;

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const panXAnim = useRef(new Animated.Value(0)).current;
  const panYAnim = useRef(new Animated.Value(0)).current;

  const [isZoomed, setIsZoomed] = useState(false);
  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const zoomedRef = useRef(false);
  const animationRef = useRef<Animated.CompositeAnimation | null>(null);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const panStartRef = useRef({ x: 0, y: 0 });
  const isPinchingRef = useRef(false);
  const lastTapAtRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sizesRef = useRef({ photoWidth, photoHeight, pageWidth, pageHeight });
  sizesRef.current = { photoWidth, photoHeight, pageWidth, pageHeight };

  const syncZoomFlag = useCallback(
    (nextZoomed: boolean) => {
      if (zoomedRef.current !== nextZoomed) {
        zoomedRef.current = nextZoomed;
        setIsZoomed(nextZoomed);
        onZoomChange(nextZoomed);
      }
    },
    [onZoomChange],
  );

  const clampPan = useCallback((x: number, y: number, currentScale: number) => {
    const frame = sizesRef.current;
    const maxX = Math.max(
      0,
      (frame.photoWidth * currentScale - frame.pageWidth) / 2,
    );
    const maxY = Math.max(
      0,
      (frame.photoHeight * currentScale - frame.pageHeight) / 2,
    );
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  }, []);

  useEffect(() => {
    const clamped = clampPan(
      panRef.current.x,
      panRef.current.y,
      scaleRef.current,
    );
    if (clamped.x !== panRef.current.x || clamped.y !== panRef.current.y) {
      panRef.current = clamped;
      panXAnim.setValue(clamped.x);
      panYAnim.setValue(clamped.y);
    }
  }, [
    clampPan,
    panXAnim,
    panYAnim,
    pageHeight,
    pageWidth,
    photoHeight,
    photoWidth,
  ]);

  const animateTransform = useCallback(
    (targetScale: number, targetX: number, targetY: number) => {
      animationRef.current?.stop();
      const returningToFit = targetScale === MIN_SCALE;
      if (!returningToFit) {
        syncZoomFlag(true);
      }
      scaleRef.current = targetScale;
      panRef.current = { x: targetX, y: targetY };
      const animation = Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: targetScale,
          friction: 8,
          tension: 90,
          overshootClamping: true,
          useNativeDriver: true,
        }),
        Animated.spring(panXAnim, {
          toValue: targetX,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.spring(panYAnim, {
          toValue: targetY,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
      ]);
      animationRef.current = animation;
      animation.start(({ finished }) => {
        if (animationRef.current !== animation) {
          return;
        }
        animationRef.current = null;
        if (finished && returningToFit) {
          syncZoomFlag(false);
        }
      });
    },
    [panXAnim, panYAnim, scaleAnim, syncZoomFlag],
  );

  useEffect(() => {
    if (!active && zoomedRef.current) {
      animationRef.current?.stop();
      scaleRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      zoomedRef.current = false;
      setIsZoomed(false);
      scaleAnim.setValue(1);
      panXAnim.setValue(0);
      panYAnim.setValue(0);
    }
  }, [active, panXAnim, panYAnim, scaleAnim]);

  useEffect(
    () => () => {
      animationRef.current?.stop();
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
    },
    [],
  );

  const handleTapGesture = useCallback(() => {
    if (zoomedRef.current) {
      if (scaleRef.current > MIN_SCALE) {
        animateTransform(MIN_SCALE, 0, 0);
      }
      return;
    }
    const now = Date.now();
    if (now - lastTapAtRef.current < 35) {
      return;
    }
    if (now - lastTapAtRef.current < DOUBLE_TAP_MS) {
      lastTapAtRef.current = 0;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      animateTransform(DOUBLE_TAP_SCALE, 0, 0);
      return;
    }
    lastTapAtRef.current = now;
    if (singleTapTimerRef.current) {
      clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      if (!zoomedRef.current) {
        onTapPage();
      }
    }, DOUBLE_TAP_MS);
  }, [animateTransform, onTapPage]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponderCapture: evt =>
          evt.nativeEvent.touches.length >= 2 || zoomedRef.current,
        onMoveShouldSetPanResponder: (evt, gesture) => {
          if (evt.nativeEvent.touches.length >= 2) {
            return true;
          }
          if (scaleRef.current > 1.05) {
            return Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3;
          }
          return false;
        },
        onPanResponderTerminationRequest: evt =>
          evt.nativeEvent.touches.length < 2 && !zoomedRef.current,
        onPanResponderGrant: evt => {
          if (singleTapTimerRef.current) {
            clearTimeout(singleTapTimerRef.current);
            singleTapTimerRef.current = null;
            lastTapAtRef.current = 0;
          }
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            isPinchingRef.current = true;
            pinchStartDistRef.current = Math.max(1, touchDistance(touches));
            pinchStartScaleRef.current = scaleRef.current;
          } else {
            isPinchingRef.current = false;
            panStartRef.current = { ...panRef.current };
          }
        },
        onPanResponderMove: (evt, gesture) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            if (!isPinchingRef.current) {
              isPinchingRef.current = true;
              pinchStartDistRef.current = Math.max(1, touchDistance(touches));
              pinchStartScaleRef.current = scaleRef.current;
            }
            const ratio = touchDistance(touches) / pinchStartDistRef.current;
            const nextScale = clamp(
              pinchStartScaleRef.current * ratio,
              MIN_SCALE,
              MAX_SCALE,
            );
            scaleRef.current = nextScale;
            scaleAnim.setValue(nextScale);
            const clamped = clampPan(
              panRef.current.x,
              panRef.current.y,
              nextScale,
            );
            panRef.current = clamped;
            panXAnim.setValue(clamped.x);
            panYAnim.setValue(clamped.y);
            if (nextScale > 1.05) {
              syncZoomFlag(true);
            }
            return;
          }
          if (scaleRef.current > 1.05 && !isPinchingRef.current) {
            const clamped = clampPan(
              panStartRef.current.x + gesture.dx,
              panStartRef.current.y + gesture.dy,
              scaleRef.current,
            );
            panRef.current = clamped;
            panXAnim.setValue(clamped.x);
            panYAnim.setValue(clamped.y);
          }
        },
        onPanResponderRelease: (_, gesture) => {
          if (isPinchingRef.current) {
            isPinchingRef.current = false;
            if (scaleRef.current < 1.08) {
              animateTransform(MIN_SCALE, 0, 0);
            } else {
              const clamped = clampPan(
                panRef.current.x,
                panRef.current.y,
                scaleRef.current,
              );
              animateTransform(scaleRef.current, clamped.x, clamped.y);
            }
            return;
          }
          if (Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6) {
            handleTapGesture();
          }
        },
        onPanResponderTerminate: () => {
          isPinchingRef.current = false;
          if (scaleRef.current < 1.08) {
            animateTransform(MIN_SCALE, 0, 0);
          }
        },
      }),
    [
      animateTransform,
      clampPan,
      handleTapGesture,
      panXAnim,
      panYAnim,
      scaleAnim,
      syncZoomFlag,
    ],
  );

  return (
    <View
      style={[styles.pageFrame, { width: pageWidth, height: pageHeight }]}
      {...panResponder.panHandlers}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isZoomed ? 'Thu nhỏ ảnh' : 'Xem ảnh'}
        onPress={handleTapGesture}
        style={styles.pagePressTarget}
      >
        <View style={{ width: photoWidth, height: photoHeight }}>
          <Animated.View
            style={[
              styles.zoomCanvas,
              {
                transform: [
                  { translateX: panXAnim },
                  { translateY: panYAnim },
                  { scale: scaleAnim },
                ],
              },
            ]}
          >
            <View style={styles.photoClip}>
              {failed ? (
                <View style={styles.errorCard}>
                  <PhotoIcon size={36} color={VIEWER_MUTED} />
                  <Text style={styles.errorText}>Không tải được ảnh</Text>
                </View>
              ) : (
                <Image
                  source={api.mediaSource(item.url)}
                  fadeDuration={0}
                  resizeMode="contain"
                  accessibilityLabel="Ảnh phóng to trong cuộc trò chuyện"
                  onLoadStart={() => {
                    setFailed(false);
                    setLoading(true);
                  }}
                  onLoadEnd={() => setLoading(false)}
                  onError={() => {
                    setLoading(false);
                    setFailed(true);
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
                        prev.url === item.url &&
                        prev.width === src.width &&
                        prev.height === src.height
                          ? prev
                          : {
                              url: item.url,
                              width: src.width,
                              height: src.height,
                            },
                      );
                    }
                  }}
                  style={styles.fullImage}
                />
              )}
              {loading && !failed && (
                <View style={styles.loadingOverlay} pointerEvents="none">
                  <ActivityIndicator size="large" color={VIEWER_INK} />
                </View>
              )}
            </View>
          </Animated.View>
        </View>
      </Pressable>
    </View>
  );
});

export function ChatImageViewerModal({
  api,
  visible,
  items,
  initialId,
  onClose,
  onFlagSensitive,
}: {
  api: Api;
  visible: boolean;
  items: readonly ChatImageViewerItem[];
  initialId: string | null;
  onClose: () => void;
  onFlagSensitive?: (messageId: string) => void | Promise<void>;
}) {
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const listRef = useRef<FlatList<ChatImageViewerItem>>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [pageId, setPageId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toastOpacity.stopAnimation();
  }, [toastOpacity]);

  const showToast = useCallback(
    (message: string) => {
      clearToast();
      setToastMessage(message);
      toastOpacity.setValue(0);
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
      toastTimerRef.current = setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
          isInteraction: false,
        }).start(({ finished }) => {
          if (finished) {
            setToastMessage(null);
          }
        });
      }, 1900);
    },
    [clearToast, toastOpacity],
  );

  useEffect(() => {
    setPageId(null);
    setZoomed(false);
    setChromeVisible(true);
    setToastMessage(null);
    return clearToast;
  }, [clearToast, initialId, visible]);

  const entryIndex =
    visible && initialId !== null
      ? items.findIndex(
          item => item.id === initialId || item.messageId === initialId,
        )
      : -1;
  const pageIndex =
    visible && pageId !== null
      ? items.findIndex(item => item.id === pageId)
      : -1;
  const activeIndex = pageIndex >= 0 ? pageIndex : entryIndex;
  const activeItem = activeIndex >= 0 ? items[activeIndex] : undefined;

  const pageWidth = stageSize.width || windowWidth;
  const pageHeight =
    stageSize.height ||
    Math.max(240, windowHeight - insets.top - insets.bottom - 60);

  useEffect(() => {
    if (!visible || activeIndex < 0 || pageWidth <= 0) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset: activeIndex * pageWidth,
        animated: false,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, initialId, pageWidth, visible]);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageWidth <= 0) {
        return;
      }
      const next = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      if (items[next] && next !== activeIndex) {
        setPageId(items[next].id);
        setZoomed(false);
      }
    },
    [activeIndex, items, pageWidth],
  );

  const handleTapPage = useCallback(() => {
    setChromeVisible(current => !current);
  }, []);

  if (!visible || !activeItem) {
    return null;
  }

  const timeLabel = activeItem.createdAt
    ? formatChatMilestone(activeItem.createdAt)
    : '';
  const counterLabel =
    items.length > 1 ? `${activeIndex + 1}/${items.length}` : '';
  const subtitleText = [timeLabel, counterLabel].filter(Boolean).join(' · ');
  const canFlag =
    !activeItem.isMe && !activeItem.sensitive && Boolean(onFlagSensitive);
  const a11yVisibility = chromeVisible ? 'auto' : 'no-hide-descendants';

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.root,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <ViewerBackdrop api={api} url={activeItem.url} />

        <View
          pointerEvents={chromeVisible ? 'auto' : 'none'}
          accessibilityElementsHidden={!chromeVisible}
          importantForAccessibility={a11yVisibility}
          style={[styles.topBar, !chromeVisible && styles.hidden]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng xem ảnh"
            onPress={onClose}
            style={({ pressed }) => [styles.topIconBtn, pressed && styles.dim]}
          >
            <CloseIcon size={24} color={VIEWER_INK} />
          </Pressable>

          <View style={styles.topMeta}>
            {!!activeItem.senderName && (
              <Text numberOfLines={1} style={styles.senderTitle}>
                {activeItem.senderName}
              </Text>
            )}
            {!!subtitleText && (
              <Text numberOfLines={1} style={styles.metaSubtitle}>
                {subtitleText}
              </Text>
            )}
          </View>

          {canFlag ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đánh dấu ảnh nhạy cảm"
              onPress={() => {
                const targetId = activeItem.messageId;
                confirmAction(
                  'Đánh dấu ảnh nhạy cảm?',
                  'Ảnh này sẽ được làm mờ trong cuộc trò chuyện.',
                  () => {
                    showToast('Đang đánh dấu ảnh nhạy cảm…');
                    void Promise.resolve(onFlagSensitive?.(targetId));
                  },
                );
              }}
              style={({ pressed }) => [styles.topIconBtn, pressed && styles.dim]}
            >
              <ShieldAlertIcon size={20} color={VIEWER_INK} />
            </Pressable>
          ) : (
            <View style={styles.topSpacer} />
          )}
        </View>

        <View
          style={styles.stage}
          onLayout={({ nativeEvent: { layout } }) => {
            setStageSize(prev =>
              prev.width === layout.width && prev.height === layout.height
                ? prev
                : { width: layout.width, height: layout.height },
            );
          }}
        >
          <FlatList
            key={initialId ?? 'viewer'}
            ref={listRef}
            data={items as ChatImageViewerItem[]}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyExtractor={item => item.id}
            initialScrollIndex={entryIndex >= 0 ? entryIndex : 0}
            getItemLayout={(_, index) => ({
              length: pageWidth,
              offset: pageWidth * index,
              index,
            })}
            windowSize={3}
            maxToRenderPerBatch={3}
            initialNumToRender={1}
            removeClippedSubviews={false}
            onMomentumScrollEnd={handleMomentumEnd}
            renderItem={({ item, index }) => (
              <ZoomableImagePage
                api={api}
                item={item}
                active={index === activeIndex}
                pageWidth={pageWidth}
                pageHeight={pageHeight}
                onZoomChange={setZoomed}
                onTapPage={handleTapPage}
              />
            )}
          />
          {toastMessage && (
            <Animated.View
              accessibilityLiveRegion="polite"
              pointerEvents="none"
              style={[styles.toastPill, { opacity: toastOpacity }]}
            >
              <Text style={styles.toastText}>{toastMessage}</Text>
            </Animated.View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: VIEWER_BG,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: VIEWER_BG,
  },
  blurScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(12, 13, 10, 0.60)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    zIndex: 2,
  },
  topIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: VIEWER_TRANSLUCENT_BG,
  },
  topSpacer: {
    width: 44,
    height: 44,
  },
  topMeta: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  senderTitle: {
    fontFamily: fonts.strong,
    fontSize: 15,
    color: VIEWER_INK,
  },
  metaSubtitle: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: VIEWER_MUTED,
  },
  stage: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  pageFrame: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagePressTarget: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomCanvas: {
    width: '100%',
    height: '100%',
  },
  photoClip: {
    flex: 1,
    borderRadius: PHOTO_CORNER_RADIUS,
    overflow: 'hidden',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#151711',
    gap: 10,
    padding: 20,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: VIEWER_INK,
    textAlign: 'center',
  },
  toastPill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 16,
    maxWidth: '90%',
    backgroundColor: VIEWER_TRANSLUCENT_BG,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toastText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    color: VIEWER_INK,
  },
  hidden: {
    opacity: 0,
  },
  dim: {
    opacity: 0.72,
  },
});
