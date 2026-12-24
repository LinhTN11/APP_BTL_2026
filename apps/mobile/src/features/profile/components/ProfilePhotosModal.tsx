import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ImageSquare,
  PencilSimple,
  Plus,
  Quotes,
  Sparkle,
  Star,
  Trash,
} from 'phosphor-react-native';
import type { Api, Media } from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  BottomSheet,
  Field,
  Palette,
  useSemanticColors,
} from '../../../shared/ui';

const TOTAL_SLOTS = 9;
const MAX_CAPTION = 24;
const GRID_HPAD = 14;
const GRID_GAP = 10;

export function ProfilePhotosModal({
  visible,
  api,
  media,
  busy,
  onClose,
  onUpload,
  onDelete,
  onMoveFirst,
  onUpdateCaption,
  onReplace,
  onReorder,
}: {
  visible: boolean;
  api: Api;
  media: Media[];
  busy: boolean;
  onClose: () => void;
  onUpload: () => void;
  onDelete: (id: string) => void;
  onMoveFirst: (id: string) => void;
  onUpdateCaption?: (id: string, caption: string | null) => Promise<boolean>;
  onReplace?: (id: string) => Promise<boolean>;
  onReorder?: (mediaIds: string[]) => Promise<boolean>;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };

  const tileW = Math.floor((windowWidth - GRID_HPAD * 2 - GRID_GAP * 2) / 3);
  const tileH = Math.round(tileW * 1.38);

  const images = useMemo(
    () => media.filter(item => item.kind === 'image'),
    [media],
  );
  const mediaSignature = images
    .map(item => `${item.id}:${item.url}:${item.caption ?? ''}`)
    .join('|');

  const [mounted, setMounted] = useState(visible);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [captionDraft, setCaptionDraft] = useState('');
  const [savingCaption, setSavingCaption] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const [orderedImages, setOrderedImages] = useState<Media[]>(images);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const anim = useRef(new Animated.Value(0)).current;
  const sessionRef = useRef(0);

  const dragPos = useRef(new Animated.ValueXY()).current;
  const dragScale = useRef(new Animated.Value(1)).current;
  const dragRef = useRef({
    active: false,
    captured: false,
    fromIndex: -1,
    hoverIndex: -1,
    startPageX: 0,
    startPageY: 0,
  });
  const suppressNextPressRef = useRef(false);

  const orderedImagesRef = useRef<Media[]>(orderedImages);
  orderedImagesRef.current = orderedImages;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;
  const tileWRef = useRef(tileW);
  tileWRef.current = tileW;
  const tileHRef = useRef(tileH);
  tileHRef.current = tileH;

  useEffect(() => {
    if (!dragRef.current.active) {
      setOrderedImages(images);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaSignature]);

  const resetDragVisual = useRef(() => {
    dragRef.current = {
      active: false,
      captured: false,
      fromIndex: -1,
      hoverIndex: -1,
      startPageX: 0,
      startPageY: 0,
    };
    setDraggingIndex(null);
    setHoverIndex(null);
    dragPos.setValue({ x: 0, y: 0 });
    Animated.spring(dragScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 24,
      bounciness: 4,
    }).start();
  }).current;

  const finishDrag = useRef((commit: boolean) => {
    if (!dragRef.current.active) {
      return;
    }
    const from = dragRef.current.fromIndex;
    const to = dragRef.current.hoverIndex;
    const currentList = orderedImagesRef.current;
    resetDragVisual();
    if (
      commit &&
      from >= 0 &&
      to >= 0 &&
      from !== to &&
      from < currentList.length &&
      to < currentList.length
    ) {
      const next = [...currentList];
      const [moved] = next.splice(from, 1);
      if (moved) {
        next.splice(to, 0, moved);
        setOrderedImages(next);
        void onReorderRef.current?.(next.map(item => item.id));
      }
    }
  }).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: () => dragRef.current.active,
      onPanResponderGrant: () => {
        dragRef.current.captured = true;
      },
      onPanResponderMove: evt => {
        if (!dragRef.current.active) {
          return;
        }
        const from = dragRef.current.fromIndex;
        const dx = evt.nativeEvent.pageX - dragRef.current.startPageX;
        const dy = evt.nativeEvent.pageY - dragRef.current.startPageY;
        dragPos.setValue({ x: dx, y: dy });

        const w = tileWRef.current;
        const h = tileHRef.current;
        const originX = (from % 3) * (w + GRID_GAP);
        const originY = Math.floor(from / 3) * (h + GRID_GAP);
        const centerX = originX + dx + w / 2;
        const centerY = originY + dy + h / 2;
        const col = Math.max(0, Math.min(2, Math.floor(centerX / (w + GRID_GAP))));
        const row = Math.max(0, Math.min(2, Math.floor(centerY / (h + GRID_GAP))));
        const maxIdx = Math.max(0, orderedImagesRef.current.length - 1);
        const target = Math.max(0, Math.min(maxIdx, row * 3 + col));
        if (target !== dragRef.current.hoverIndex) {
          dragRef.current.hoverIndex = target;
          setHoverIndex(target);
        }
      },
      onPanResponderRelease: () => {
        finishDrag(true);
      },
      onPanResponderTerminate: () => {
        finishDrag(false);
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  useLayoutEffect(() => {
    if (visible) {
      setMounted(true);
      setSelectedIndex(null);
      setConfirmDelete(false);
      setReplacing(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    const session = ++sessionRef.current;
    anim.stopAnimation();
    if (reduceMotion) {
      anim.setValue(visible ? 1 : 0);
      if (!visible) {
        setMounted(false);
      }
      return;
    }
    if (visible) {
      anim.setValue(0);
      Animated.timing(anim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    } else {
      Animated.timing(anim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start(({ finished }) => {
        if (finished && sessionRef.current === session) {
          setMounted(false);
          setSelectedIndex(null);
          setConfirmDelete(false);
          setReplacing(false);
          resetDragVisual();
        }
      });
    }
  }, [anim, mounted, reduceMotion, resetDragVisual, visible]);

  if (!mounted) {
    return null;
  }

  const displayImages = orderedImages;
  const selectedItem =
    selectedIndex !== null ? displayImages[selectedIndex] ?? null : null;
  const draggedItem =
    draggingIndex !== null ? displayImages[draggingIndex] ?? null : null;
  const draggedOriginX =
    draggingIndex !== null ? (draggingIndex % 3) * (tileW + GRID_GAP) : 0;
  const draggedOriginY =
    draggingIndex !== null
      ? Math.floor(draggingIndex / 3) * (tileH + GRID_GAP)
      : 0;

  const screenBg = isDark ? '#0D0E12' : p.bg;
  const emptySlotBg = isDark ? '#1A1C24' : '#ECEEF4';
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const addCircleBg = isDark ? '#FFFFFF' : p.ink;
  const addCircleFg = isDark ? '#111217' : p.bg;
  const mutedFg = isDark ? '#A5AAB8' : p.muted;
  const modalLocked = savingCaption || replacing;

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });

  const openPhoto = (index: number) => {
    const target = displayImages[index];
    setSelectedIndex(index);
    setCaptionDraft(target?.caption ?? '');
    setConfirmDelete(false);
    setReplacing(false);
  };

  const handleSaveCaption = () => {
    if (!selectedItem || !onUpdateCaption || modalLocked) {
      return;
    }
    setSavingCaption(true);
    void onUpdateCaption(selectedItem.id, captionDraft.trim() || null)
      .then(ok => {
        if (ok) {
          setSelectedIndex(null);
        }
      })
      .finally(() => setSavingCaption(false));
  };

  const handleReplacePhoto = () => {
    if (!selectedItem || !onReplace || modalLocked || busy) {
      return;
    }
    setReplacing(true);
    void onReplace(selectedItem.id)
      .then(ok => {
        if (ok) {
          setSelectedIndex(null);
        }
      })
      .finally(() => setReplacing(false));
  };

  const renderTileBadgeAndTag = (item: Media) => {
    const cap = item.caption?.trim();
    return (
      <>
        <View style={styles.pencilBadge}>
          <PencilSimple size={14} weight="fill" color="#FFFFFF" />
        </View>
        <View
          style={[
            styles.bottomTag,
            {
              maxWidth: tileW - 14,
              paddingHorizontal: cap ? 8 : 6,
            },
          ]}
        >
          <Quotes size={12} weight="fill" color="#FFFFFF" />
          {cap ? (
            <Text numberOfLines={1} style={styles.bottomTagText}>
              {cap}
            </Text>
          ) : null}
        </View>
      </>
    );
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (selectedIndex !== null) {
          if (!modalLocked) {
            setSelectedIndex(null);
          }
          return;
        }
        onClose();
      }}
    >
      <Animated.View
        style={[
          styles.root,
          {
            backgroundColor: screenBg,
            paddingTop: Math.max(12, insets.top),
            opacity: anim,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng chỉnh sửa ảnh"
            hitSlop={10}
            onPress={onClose}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <ArrowLeft size={24} color={p.ink} weight="bold" />
          </Pressable>
          <Text style={[styles.topTitle, { color: p.ink }]}>Ảnh của tôi</Text>
        </View>

        <ScrollView
          scrollEnabled={draggingIndex === null}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(36, insets.bottom + 28) },
          ]}
        >
          <View style={styles.grid} {...panResponder.panHandlers}>
            {Array.from({ length: TOTAL_SLOTS }).map((_, index) => {
              const item = displayImages[index];
              const sizeStyle = { width: tileW, height: tileH };
              if (item) {
                const isDragged = draggingIndex === index;
                const isHoveredTarget =
                  draggingIndex !== null &&
                  hoverIndex === index &&
                  hoverIndex !== draggingIndex;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Chỉnh sửa ảnh ${index + 1}`}
                    disabled={busy}
                    delayLongPress={180}
                    onPressIn={() => {
                      suppressNextPressRef.current = false;
                    }}
                    onLongPress={evt => {
                      if (busy || displayImages.length < 2) {
                        return;
                      }
                      suppressNextPressRef.current = true;
                      dragRef.current = {
                        active: true,
                        captured: false,
                        fromIndex: index,
                        hoverIndex: index,
                        startPageX: evt.nativeEvent.pageX,
                        startPageY: evt.nativeEvent.pageY,
                      };
                      dragPos.setValue({ x: 0, y: 0 });
                      setDraggingIndex(index);
                      setHoverIndex(index);
                      Animated.spring(dragScale, {
                        toValue: 1.06,
                        useNativeDriver: true,
                        speed: 28,
                        bounciness: 5,
                      }).start();
                    }}
                    onPress={() => {
                      if (dragRef.current.active || suppressNextPressRef.current) {
                        return;
                      }
                      openPhoto(index);
                    }}
                    onPressOut={() => {
                      if (dragRef.current.active && !dragRef.current.captured) {
                        resetDragVisual();
                      }
                    }}
                    style={({ pressed }) => [
                      styles.slot,
                      sizeStyle,
                      isDragged && styles.slotDraggingSource,
                      isHoveredTarget && styles.slotHoverTarget,
                      pressed && !isDragged && styles.slotPressed,
                    ]}
                  >
                    <Image
                      source={api.mediaSource(item.url)}
                      style={styles.slotImage}
                      resizeMode="cover"
                    />
                    {renderTileBadgeAndTag(item)}
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={`empty-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={
                    index === displayImages.length
                      ? 'Chọn ảnh / tải lên'
                      : `Thêm ảnh vào ô ${index + 1}`
                  }
                  disabled={busy || draggingIndex !== null}
                  onPress={onUpload}
                  style={({ pressed }) => [
                    styles.slot,
                    sizeStyle,
                    { backgroundColor: emptySlotBg },
                    pressed && styles.slotPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.addCircle,
                      { backgroundColor: addCircleBg },
                    ]}
                  >
                    <Plus size={18} weight="bold" color={addCircleFg} />
                  </View>
                </Pressable>
              );
            })}

            {draggedItem && draggingIndex !== null ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.slot,
                  styles.floatingTile,
                  {
                    left: draggedOriginX,
                    top: draggedOriginY,
                    width: tileW,
                    height: tileH,
                    transform: [
                      { translateX: dragPos.x },
                      { translateY: dragPos.y },
                      { scale: dragScale },
                    ],
                  },
                ]}
              >
                <Image
                  source={api.mediaSource(draggedItem.url)}
                  style={styles.slotImage}
                  resizeMode="cover"
                />
                {renderTileBadgeAndTag(draggedItem)}
              </Animated.View>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setShowTips(prev => !prev)}
            style={styles.tipLinkWrap}
          >
            <Text style={styles.tipLink}>
              Nổi bật với những bí kíp chọn ảnh
            </Text>
          </Pressable>

          {showTips && (
            <View style={[styles.tipsCard, { backgroundColor: cardBg }]}>
              <View style={styles.tipRow}>
                <Sparkle size={18} weight="fill" color={p.accent} />
                <Text style={[styles.tipText, { color: p.ink }]}>
                  Ảnh đầu tiên nên rõ khuôn mặt, ánh sáng tự nhiên và không đeo
                  kính râm.
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Sparkle size={18} weight="fill" color={p.accent} />
                <Text style={[styles.tipText, { color: p.ink }]}>
                  Thêm ít nhất 4–6 ảnh thể hiện sở thích như du lịch, cà phê, thể
                  thao.
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Sparkle size={18} weight="fill" color={p.accent} />
                <Text style={[styles.tipText, { color: mutedFg }]}>
                  Chạm ảnh để đặt tên hoặc thay ảnh; nhấn giữ và kéo để đổi vị
                  trí.
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        <BottomSheet
          visible={selectedItem !== null}
          onClose={() => {
            if (!modalLocked) {
              setSelectedIndex(null);
              setConfirmDelete(false);
            }
          }}
          title={
            selectedIndex !== null
              ? `Ảnh #${selectedIndex + 1}`
              : 'Quản lý ảnh'
          }
          headerRight={
            selectedItem && onUpdateCaption ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lưu tên ảnh"
                disabled={modalLocked || busy}
                onPress={handleSaveCaption}
                style={({ pressed }) => [
                  styles.saveBtn,
                  { backgroundColor: p.primary },
                  pressed && styles.pressed,
                ]}
              >
                {savingCaption ? (
                  <ActivityIndicator size="small" color={p.onPrimary} />
                ) : (
                  <Text style={[styles.saveText, { color: p.onPrimary }]}>
                    Lưu
                  </Text>
                )}
              </Pressable>
            ) : undefined
          }
          initialHeightRatio={0.54}
          expandedHeightRatio={0.72}
        >
          {selectedItem && selectedIndex !== null && (
            <View style={styles.actionStack}>
              <View style={[styles.captionCard, { backgroundColor: cardBg }]}>
                <Field
                  label={`Tên ảnh (${captionDraft.length}/${MAX_CAPTION})`}
                  value={captionDraft}
                  pill
                  borderless
                  backgroundColor={inputBg}
                  editable={!modalLocked && !busy}
                  onChangeText={val => setCaptionDraft(val.slice(0, MAX_CAPTION))}
                />
                <Text style={[styles.captionHint, { color: mutedFg }]}>
                  Hiển thị gọn phía sau dấu nháy ở góc dưới trái ảnh.
                </Text>
              </View>

              {onReplace && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tải lên ảnh khác"
                  disabled={busy || modalLocked}
                  onPress={handleReplacePhoto}
                  style={({ pressed }) => [
                    styles.actionRow,
                    { backgroundColor: cardBg },
                    pressed && styles.pressed,
                  ]}
                >
                  {replacing ? (
                    <ActivityIndicator size="small" color={p.primary} />
                  ) : (
                    <ImageSquare size={20} weight="fill" color={p.primary} />
                  )}
                  <Text style={[styles.actionText, { color: p.ink }]}>
                    {replacing ? 'Đang tải ảnh mới...' : 'Tải lên ảnh khác'}
                  </Text>
                </Pressable>
              )}

              {selectedIndex > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Đưa ảnh ${selectedIndex + 1} lên đầu`}
                  disabled={busy || modalLocked}
                  onPress={() => {
                    const id = selectedItem.id;
                    setSelectedIndex(null);
                    onMoveFirst(id);
                  }}
                  style={({ pressed }) => [
                    styles.actionRow,
                    { backgroundColor: cardBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Star size={20} weight="fill" color={p.accent} />
                  <Text style={[styles.actionText, { color: p.ink }]}>
                    Đặt làm ảnh chính
                  </Text>
                </Pressable>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xoá ảnh ${selectedIndex + 1}`}
                disabled={busy || modalLocked}
                onPress={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  const id = selectedItem.id;
                  setSelectedIndex(null);
                  setConfirmDelete(false);
                  onDelete(id);
                }}
                style={({ pressed }) => [
                  styles.actionRow,
                  {
                    backgroundColor: confirmDelete ? p.error : cardBg,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Trash
                  size={20}
                  weight="fill"
                  color={confirmDelete ? '#FFFFFF' : p.error}
                />
                <Text
                  style={[
                    styles.actionText,
                    { color: confirmDelete ? '#FFFFFF' : p.error },
                  ]}
                >
                  {confirmDelete
                    ? 'Chạm lần nữa để xác nhận xoá'
                    : 'Xoá ảnh này'}
                </Text>
              </Pressable>
            </View>
          )}
        </BottomSheet>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: fonts.strong,
    fontSize: 20,
    includeFontPadding: false,
  },
  scrollContent: {
    paddingHorizontal: GRID_HPAD,
    paddingTop: 6,
    gap: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    position: 'relative',
  },
  slot: {
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  slotDraggingSource: {
    opacity: 0.25,
  },
  slotHoverTarget: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
  floatingTile: {
    position: 'absolute',
    zIndex: 30,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.42,
    shadowRadius: 16,
    elevation: 16,
  },
  slotPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  slotImage: {
    width: '100%',
    height: '100%',
  },
  pencilBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 18, 22, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCircle: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  bottomTag: {
    position: 'absolute',
    left: 7,
    bottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
  },
  bottomTagText: {
    fontFamily: fonts.strong,
    fontSize: 10.5,
    color: '#FFFFFF',
    includeFontPadding: false,
    flexShrink: 1,
  },
  tipLinkWrap: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  tipLink: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    color: '#3B82F6',
    textDecorationLine: 'underline',
  },
  tipsCard: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tipText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  saveBtn: {
    height: 34,
    minWidth: 62,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  actionStack: {
    gap: 10,
    paddingTop: 4,
  },
  captionCard: {
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  captionHint: {
    fontFamily: fonts.body,
    fontSize: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
  },
  actionText: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
});
