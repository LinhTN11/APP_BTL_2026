import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Feedback,
  Palette,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import { JellyPillBar } from '../../../shared/ui/JellyPillBar';
import type { CatalogItem, ChatCatalog } from '../chatApi';
import {
  BackspaceIcon,
  CatIcon,
  ClockIcon,
  CloseIcon,
  GifBadgeIcon,
  HeartIcon,
  SearchIcon,
  SmileIcon,
  StarIcon,
  StickerTabIcon,
  UtensilsIcon,
} from './ChatIcons';

type TrayTab = 'recent' | 'emoji' | 'sticker' | 'gif';
type EmojiCategoryId = 'recent' | 'smileys' | 'hearts' | 'food' | 'animals';

const TAB_ORDER: readonly TrayTab[] = ['recent', 'emoji', 'sticker', 'gif'];

const EMOJI_SECTIONS: ReadonlyArray<{
  id: EmojiCategoryId;
  title: string;
  emojis: readonly string[];
}> = [
  {
    id: 'recent',
    title: 'Gần đây',
    emojis: [
      '😂', '❤️', '🥰', '😍', '🥺', '👍',
      '🤣', '😘', '😊', '🙏', '🔥', '✨',
    ],
  },
  {
    id: 'smileys',
    title: 'Mặt cười và hình người',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '🥹',
      '😅', '😂', '🤣', '🥲', '☺️', '😊',
      '😇', '🙂', '🙃', '😉', '😌', '😍',
      '🥰', '😘', '😗', '😙', '😚', '😋',
      '😛', '😝', '😜', '🤪', '🤨', '🧐',
      '🤓', '😎', '🥸', '🤩', '🥳', '😏',
      '😒', '😞', '😔', '😟', '😕', '🙁',
      '😣', '😖', '😫', '😩', '🥺', '😢',
      '😭', '😤', '😠', '😡', '🤬', '🤯',
      '😳', '🥵', '🥶', '😱', '😨', '🤗',
      '🤭', '🤫', '🤔', '🫠', '😴', '🤤',
    ],
  },
  {
    id: 'hearts',
    title: 'Trái tim & Hẹn hò',
    emojis: [
      '❤️', '🩷', '🧡', '💛', '💚', '💙',
      '💜', '🤍', '💕', '💞', '💓', '💗',
      '💖', '💘', '💝', '💋', '💌', '🌹',
      '💐', '🫶', '🤝', '🫂', '🥂', '🎉',
    ],
  },
  {
    id: 'food',
    title: 'Đồ ăn & Thức uống',
    emojis: [
      '☕', '🧋', '🍵', '🥐', '🍰', '🍦',
      '🍩', '🍓', '🍑', '🍕', '🍜', '🍣',
      '🍔', '🍟', '🍺', '🍷', '🥂', '🍾',
    ],
  },
  {
    id: 'animals',
    title: 'Động vật & Tự nhiên',
    emojis: [
      '🐱', '🐶', '🐰', '🦊', '🐻', '🐼',
      '🐨', '🐯', '🦁', '🐷', '🐸', '🐧',
      '🦋', '🌸', '🌺', '🌻', '🌙', '⭐',
    ],
  },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeItems(
  catalog: ChatCatalog | null,
  kind: 'gif' | 'sticker',
): CatalogItem[] {
  if (!catalog) {
    return [];
  }
  if (catalog.items && catalog.items.length > 0) {
    return catalog.items.filter(item => item.kind === kind);
  }
  return (kind === 'gif' ? catalog.gifs : catalog.stickers).map(id => ({
    id,
    codepoint: '',
    label: id,
    category: '',
    kind,
    url: '',
    previewUrl: '',
    lottieUrl: '',
    tags: [id],
  }));
}

export function CatalogPicker({
  catalog,
  catalogTask,
  disabled,
  expanded,
  dockedHeight = 320,
  keyboardHeight = 0,
  onExpandChange,
  onClose,
  onRetry,
  onSearchQuery,
  onSelect,
  onInsertEmoji,
  onBackspaceEmoji,
}: {
  catalog: ChatCatalog | null;
  catalogTask: Task;
  disabled: boolean;
  expanded: boolean;
  dockedHeight?: number;
  keyboardHeight?: number;
  onExpandChange: (expanded: boolean) => void;
  onClose: () => void;
  onRetry: () => void;
  onSearchQuery?: (query: string) => void;
  onSelect: (kind: 'gif' | 'sticker', catalogId: string) => void;
  onInsertEmoji: (emoji: string) => void;
  onBackspaceEmoji: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const bottomInset = Math.max(0, insets.bottom);

  const expandedHeight =
    keyboardHeight > 0
      ? Math.max(220, windowHeight - keyboardHeight - 56)
      : Math.max(dockedHeight + 160, Math.round(windowHeight * 0.86));
  const dockedOffset = Math.max(0, expandedHeight - dockedHeight);
  const dismissTargetY = expandedHeight + bottomInset;
  const [tab, setTab] = useState<TrayTab>('sticker');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recentKeys, setRecentKeys] = useState<string[]>([]);
  const [emojiCategory, setEmojiCategory] = useState<EmojiCategoryId>('smileys');

  const pagerRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const translateYAnim = useRef(
    new Animated.Value(expanded ? 0 : dockedOffset),
  ).current;
  const currentYRef = useRef(expanded ? 0 : dockedOffset);
  const grantPageYRef = useRef(0);
  const dragStartY = useRef(expanded ? 0 : dockedOffset);
  const draggingRef = useRef(false);
  const lastSyncedExpandedRef = useRef(expanded);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const id = translateYAnim.addListener(({ value }) => {
      currentYRef.current = value;
    });
    return () => {
      translateYAnim.removeListener(id);
    };
  }, [translateYAnim]);

  const animateYTo = useCallback(
    (target: number, duration = 240, done?: () => void) => {
      activeAnimRef.current?.stop();
      if (reduceMotion) {
        activeAnimRef.current = null;
        currentYRef.current = target;
        translateYAnim.setValue(target);
        done?.();
        return;
      }
      const anim = Animated.timing(translateYAnim, {
        toValue: target,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      });
      activeAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (activeAnimRef.current === anim) {
          activeAnimRef.current = null;
        }
        if (finished) {
          currentYRef.current = target;
          done?.();
        }
      });
    },
    [reduceMotion, translateYAnim],
  );

  useEffect(() => {
    if (draggingRef.current) {
      return;
    }
    if (expanded !== lastSyncedExpandedRef.current) {
      lastSyncedExpandedRef.current = expanded;
      animateYTo(expanded ? 0 : dockedOffset);
    } else if (!expanded) {
      currentYRef.current = dockedOffset;
      translateYAnim.setValue(dockedOffset);
    }
  }, [animateYTo, dockedOffset, expanded, translateYAnim]);

  useEffect(() => () => activeAnimRef.current?.stop(), []);

  // Debounced server-side search for KLIPY / Google Noto
  const onSearchQueryRef = useRef(onSearchQuery);
  onSearchQueryRef.current = onSearchQuery;
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (!onSearchQueryRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      onSearchQueryRef.current?.(query.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const stateRef = useRef({
    expanded,
    dockedOffset,
    dismissTargetY,
    onExpandChange,
    onClose,
    animateYTo,
  });
  stateRef.current = {
    expanded,
    dockedOffset,
    dismissTargetY,
    onExpandChange,
    onClose,
    animateYTo,
  };

  const dragResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: event => {
        draggingRef.current = true;
        activeAnimRef.current?.stop();
        activeAnimRef.current = null;
        translateYAnim.stopAnimation();
        grantPageYRef.current = event.nativeEvent.pageY;
        dragStartY.current = currentYRef.current;
      },
      onPanResponderMove: event => {
        const dy = event.nativeEvent.pageY - grantPageYRef.current;
        const { dismissTargetY: maxH } = stateRef.current;
        const nextY = clamp(dragStartY.current + dy, 0, maxH);
        currentYRef.current = nextY;
        translateYAnim.setValue(nextY);
      },
      onPanResponderRelease: (event, gesture) => {
        draggingRef.current = false;
        const dy = event.nativeEvent.pageY - grantPageYRef.current;
        const {
          expanded: isExp,
          dockedOffset: dockY,
          dismissTargetY: maxH,
          onExpandChange: setExp,
          onClose: closeFn,
          animateYTo: animateTo,
        } = stateRef.current;

        if (!isExp && (dy < -40 || gesture.vy < -0.35)) {
          lastSyncedExpandedRef.current = true;
          animateTo(0, 240, () => setExp(true));
        } else if (isExp && (dy > 40 || gesture.vy > 0.35)) {
          lastSyncedExpandedRef.current = false;
          animateTo(dockY, 240, () => setExp(false));
        } else if (!isExp && (dy > 65 || gesture.vy > 0.45)) {
          animateTo(maxH, 190, closeFn);
        } else {
          animateTo(isExp ? 0 : dockY, 210);
        }
      },
      onPanResponderTerminate: () => {
        draggingRef.current = false;
        const {
          expanded: isExp,
          dockedOffset: dockY,
          animateYTo: animateTo,
        } = stateRef.current;
        animateTo(isExp ? 0 : dockY, 210);
      },
    }),
  ).current;

  const stickers = useMemo(() => normalizeItems(catalog, 'sticker'), [catalog]);
  const gifs = useMemo(() => normalizeItems(catalog, 'gif'), [catalog]);
  const allItems = useMemo(() => [...stickers, ...gifs], [gifs, stickers]);
  const trimmedQuery = query.trim().toLowerCase();

  const filterList = useCallback(
    (source: CatalogItem[]) => {
      if (!trimmedQuery) {
        return source.slice(0, 48);
      }
      return source
        .filter(
          item =>
            item.id.toLowerCase().includes(trimmedQuery) ||
            item.label.toLowerCase().includes(trimmedQuery) ||
            item.category.toLowerCase().includes(trimmedQuery) ||
            (item.tags ?? []).some(tag =>
              tag.toLowerCase().includes(trimmedQuery),
            ),
        )
        .slice(0, 48);
    },
    [trimmedQuery],
  );

  const recentItems = useMemo(() => {
    const picked = recentKeys
      .map(key => allItems.find(item => `${item.kind}:${item.id}` === key))
      .filter((x): x is CatalogItem => Boolean(x));
    const seen = new Set(picked.map(i => `${i.kind}:${i.id}`));
    return filterList([
      ...picked,
      ...allItems.filter(i => !seen.has(`${i.kind}:${i.id}`)),
    ]);
  }, [allItems, filterList, recentKeys]);

  const stickerItems = useMemo(() => filterList(stickers), [filterList, stickers]);
  const gifItems = useMemo(() => filterList(gifs), [filterList, gifs]);

  const visibleEmojiSections = useMemo(() => {
    if (trimmedQuery) {
      return EMOJI_SECTIONS.filter(section =>
        section.title.toLowerCase().includes(trimmedQuery),
      );
    }
    if (emojiCategory === 'recent') {
      return EMOJI_SECTIONS;
    }
    return [
      ...EMOJI_SECTIONS.filter(section => section.id === emojiCategory),
      ...EMOJI_SECTIONS.filter(section => section.id !== emojiCategory),
    ];
  }, [emojiCategory, trimmedQuery]);

  const selectTab = useCallback((nextTab: TrayTab) => {
    setTab(nextTab);
    const index = TAB_ORDER.indexOf(nextTab);
    if (index >= 0) {
      pagerRef.current?.scrollTo({
        x: index * windowWidth,
        y: 0,
        animated: !reduceMotion,
      });
    }
  }, [reduceMotion, windowWidth]);

  useEffect(() => {
    const index = TAB_ORDER.indexOf(tab);
    if (index >= 0 && windowWidth > 0) {
      pagerRef.current?.scrollTo({
        x: index * windowWidth,
        y: 0,
        animated: false,
      });
    }
    // Sync initial horizontal page offset when mounted or width changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowWidth]);

  const handlePagerMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (windowWidth <= 0) {
        return;
      }
      const nextIdx = Math.round(event.nativeEvent.contentOffset.x / windowWidth);
      const nextTab = TAB_ORDER[nextIdx];
      if (nextTab && nextTab !== tab) {
        setTab(nextTab);
      }
    },
    [tab, windowWidth],
  );

  const trayBg = isDark ? '#000000' : p.bg;
  const pillTrackBg = isDark ? '#1A1C22' : p.soft;
  const pillActiveBg = isDark ? '#000000' : p.surface;
  const inactiveIconColor = isDark ? '#8E94A3' : p.muted;
  const activeIconColor = isDark ? '#FFFFFF' : p.ink;
  const handleColor = isDark ? '#4E5360' : p.border;
  const footerBorderColor = isDark ? '#1D2026' : p.border;

  const footerDismissY = translateYAnim.interpolate({
    inputRange: [dockedOffset, Math.max(dockedOffset + 1, dismissTargetY)],
    outputRange: [0, Math.max(44 + bottomInset, dockedHeight + bottomInset)],
    extrapolate: 'clamp',
  });
  const scrollBottomPad = (expanded ? 14 : dockedOffset + 14) + bottomInset;

  const handlePickMedia = (item: CatalogItem) => {
    const key = `${item.kind}:${item.id}`;
    setRecentKeys(prev => [key, ...prev.filter(k => k !== key)].slice(0, 12));
    onSelect(item.kind, item.id);
  };

  const renderMediaPage = (items: CatalogItem[]) => (
    <View style={[styles.page, { width: windowWidth }]}>
      <Feedback task={catalogTask} />
      {catalogTask.error && (
        <View style={styles.retryWrap}>
          <Button
            compact
            pill
            label="Thử tải danh mục lại"
            disabled={catalogTask.busy}
            onPress={onRetry}
          />
        </View>
      )}
      {catalog && items.length === 0 && (
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: inactiveIconColor }]}>
            Không tìm thấy mục phù hợp.
          </Text>
        </View>
      )}
      {catalog && items.length > 0 && (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.mediaGrid,
            { paddingBottom: scrollBottomPad },
          ]}
        >
          {items.map(item => (
            <Pressable
              key={`${item.kind}-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={item.label || item.id}
              disabled={disabled}
              onPress={() => handlePickMedia(item)}
              style={({ pressed }) => [
                styles.mediaCell,
                (pressed || disabled) && styles.pressed,
              ]}
            >
              {item.previewUrl ? (
                <Image
                  source={{ uri: item.previewUrl }}
                  style={
                    item.kind === 'gif' ? styles.gifPreviewImg : styles.mediaImg
                  }
                  resizeMode={item.kind === 'gif' ? 'cover' : 'contain'}
                />
              ) : (
                <Text
                  numberOfLines={2}
                  style={[styles.mediaFallbackText, { color: p.accent }]}
                >
                  {item.label || item.id}
                </Text>
              )}
              {item.kind === 'gif' && (
                <View style={styles.gifCornerTag}>
                  <Text style={styles.gifCornerTagText}>GIF</Text>
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderEmojiPage = () => (
    <View style={[styles.page, { width: windowWidth }]}>
      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.emojiScroll,
          { paddingBottom: scrollBottomPad + 44 },
        ]}
      >
        {visibleEmojiSections.map(section => (
          <View key={section.id} style={styles.emojiSection}>
            <Text
              style={[styles.emojiSectionTitle, { color: inactiveIconColor }]}
            >
              {section.title}
            </Text>
            <View style={styles.emojiGrid}>
              {section.emojis.map(emoji => (
                <Pressable
                  key={`${section.id}-${emoji}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Chèn ${emoji}`}
                  onPress={() => onInsertEmoji(emoji)}
                  style={({ pressed }) => [
                    styles.emojiCell,
                    pressed && styles.emojiPressed,
                  ]}
                >
                  <Text style={styles.emojiChar}>{emoji}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const initialTabIndex = TAB_ORDER.indexOf(tab);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlayHost,
        {
          bottom: -bottomInset,
          height: expandedHeight + bottomInset,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.trayRoot,
          expanded && styles.trayExpandedShadow,
          {
            backgroundColor: trayBg,
            transform: [{ translateY: translateYAnim }],
          },
        ]}
      >
      <View {...dragResponder.panHandlers}>
        <View style={styles.handleZone}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              expanded ? 'Thu gọn bảng sticker' : 'Mở rộng bảng sticker'
            }
            onPress={() => onExpandChange(!expanded)}
            hitSlop={10}
            style={styles.handleHit}
          >
            <View style={[styles.handleBar, { backgroundColor: handleColor }]} />
          </Pressable>
        </View>

        <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tìm kiếm sticker hoặc emoji"
          hitSlop={6}
          onPress={() =>
            setSearchOpen(prev => {
              if (prev) {
                setQuery('');
                Keyboard.dismiss();
                return false;
              }
              onExpandChange(true);
              return true;
            })
          }
          style={({ pressed }) => [
            styles.topIconBtn,
            pressed && styles.pressed,
          ]}
        >
          <SearchIcon size={21} color={searchOpen ? p.accent : activeIconColor} />
        </Pressable>

        <JellyPillBar
          style={styles.jellyTrack}
          trackColor={pillTrackBg}
          pillColor={pillActiveBg}
          pillHeight={32}
          activeKey={tab}
          onSelect={key => selectTab(key as TrayTab)}
          tabs={[
            {
              key: 'recent',
              accessibilityLabel: 'Nổi bật và gần đây',
              renderItem: ({ highlighted }) => (
                <StarIcon
                  size={20}
                  color={highlighted ? activeIconColor : inactiveIconColor}
                />
              ),
            },
            {
              key: 'emoji',
              accessibilityLabel: 'Biểu tượng cảm xúc',
              renderItem: ({ highlighted }) => (
                <SmileIcon
                  size={20}
                  color={highlighted ? activeIconColor : inactiveIconColor}
                />
              ),
            },
            {
              key: 'sticker',
              accessibilityLabel: 'Sticker',
              renderItem: ({ highlighted }) => (
                <StickerTabIcon
                  size={20}
                  color={highlighted ? activeIconColor : inactiveIconColor}
                />
              ),
            },
            {
              key: 'gif',
              accessibilityLabel: 'GIF động',
              renderItem: ({ highlighted }) => (
                <GifBadgeIcon
                  color={highlighted ? activeIconColor : inactiveIconColor}
                  textColor={highlighted ? pillActiveBg : pillTrackBg}
                />
              ),
            },
          ]}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng bảng sticker"
          hitSlop={6}
          onPress={onClose}
          style={({ pressed }) => [
            styles.topIconBtn,
            pressed && styles.pressed,
          ]}
        >
          <CloseIcon size={21} color={activeIconColor} />
        </Pressable>
      </View>
      </View>

      {searchOpen && (
        <View style={styles.searchWrap}>
          <View style={[styles.searchBox, { backgroundColor: pillTrackBg }]}>
            <SearchIcon size={16} color={inactiveIconColor} />
            <TextInput
              accessibilityLabel="Tìm nhanh sticker, GIF"
              autoFocus
              value={query}
              onChangeText={setQuery}
              onFocus={() => onExpandChange(true)}
              placeholder="Tìm tim, cười, cà phê, chào…"
              placeholderTextColor={inactiveIconColor}
              style={[styles.searchInput, { color: activeIconColor }]}
            />
            {!!query && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xóa tìm kiếm"
                onPress={() => setQuery('')}
              >
                <CloseIcon size={16} color={inactiveIconColor} />
              </Pressable>
            )}
          </View>
        </View>
      )}

      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: initialTabIndex >= 0 ? initialTabIndex * windowWidth : 0, y: 0 }}
        onMomentumScrollEnd={handlePagerMomentumEnd}
        style={styles.flex1}
      >
        {renderMediaPage(recentItems)}
        {renderEmojiPage()}
        {renderMediaPage(stickerItems)}
        {renderMediaPage(gifItems)}
      </ScrollView>
      </Animated.View>

      {tab === 'emoji' && (
        <Animated.View
          style={[
            styles.emojiFooterPinned,
            {
              height: 44 + bottomInset,
              paddingBottom: bottomInset,
              backgroundColor: trayBg,
              borderTopColor: footerBorderColor,
              transform: [{ translateY: footerDismissY }],
            },
          ]}
        >
          <View style={styles.emojiCatRow}>
            {(
              [
                ['recent', 'Gần đây', ClockIcon],
                ['smileys', 'Mặt cười', SmileIcon],
                ['hearts', 'Trái tim', HeartIcon],
                ['food', 'Đồ ăn', UtensilsIcon],
                ['animals', 'Động vật', CatIcon],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = emojiCategory === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => setEmojiCategory(id)}
                  style={styles.emojiCatBtn}
                >
                  <Icon
                    size={20}
                    color={active ? activeIconColor : inactiveIconColor}
                  />
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa ký tự"
            hitSlop={6}
            onPress={onBackspaceEmoji}
            style={({ pressed }) => [
              styles.backspaceBtn,
              pressed && styles.pressed,
            ]}
          >
            <BackspaceIcon
              size={23}
              color={activeIconColor}
              cutoutColor={trayBg}
            />
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  overlayHost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 35,
    overflow: 'hidden',
  },
  trayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  trayExpandedShadow: {
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 16,
  },
  handleZone: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  handleHit: {
    paddingHorizontal: 36,
    paddingVertical: 5,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 8,
    gap: 8,
  },
  topIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jellyTrack: {
    flex: 1,
  },
  searchWrap: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 13.5,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  page: {
    flex: 1,
    paddingHorizontal: 8,
  },
  emojiScroll: {
    paddingBottom: 10,
    gap: 10,
  },
  emojiSection: {
    gap: 6,
  },
  emojiSectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    paddingHorizontal: 8,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  emojiCell: {
    width: '16.666%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  emojiPressed: {
    backgroundColor: 'rgba(128, 128, 128, 0.22)',
  },
  emojiChar: {
    fontSize: 27,
  },
  emojiFooterPinned: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    elevation: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  emojiCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  emojiCatBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backspaceBtn: {
    width: 44,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 14,
  },
  mediaCell: {
    width: '25%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  mediaImg: {
    width: 60,
    height: 60,
  },
  gifPreviewImg: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  mediaFallbackText: {
    fontFamily: fonts.strong,
    fontSize: 11,
    textAlign: 'center',
  },
  gifCornerTag: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  gifCornerTagText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 9,
  },
  pressed: { opacity: 0.6 },
});
