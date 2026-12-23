import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import type { Api, Match, Message } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Choice,
  Feedback,
  Field,
  Palette,
  Panel,
  confirmAction,
  useSemanticColors,
  useTask,
  type Task,
} from '../../../shared/ui';
import { endMatch } from '../../matches/matchesApi';
import { blockUser, submitReport } from '../../safety/safetyApi';
import {
  ArrowLeftIcon,
  BanIcon,
  CalendarIcon,
  CloseIcon,
  ExternalLinkIcon,
  EyeOffIcon,
  FlagIcon,
  GalleryIcon,
  GamepadIcon,
  GlobeIcon,
  LinkIcon,
  MapPinIcon,
  PhotoIcon,
  SearchIcon,
  SparkIcon,
  UnmatchIcon,
  UserIcon,
} from '../components/ChatIcons';
import {
  ChatImageViewerModal,
  type ChatImageViewerItem,
} from '../components/ChatImageViewerModal';
import {
  extractChatSharedItems,
  formatChatMilestone,
  normalizeSearchText,
  type ChatLinkItem,
  type ChatMediaItem,
} from '../utils/chatMedia';

const PREVIEW_CLUSTER_RADIUS = 16;

function useInsets() {
  return (
    React.useContext(SafeAreaInsetsContext) ?? {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    }
  );
}

function QuickAction({
  label,
  icon,
  disabled = false,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickAction,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <View style={[styles.quickActionCircle, { backgroundColor: p.soft }]}>
        {icon}
      </View>
      <Text
        numberOfLines={1}
        style={[styles.quickActionLabel, { color: p.muted }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function InfoRow({
  label,
  accessibilityLabel,
  icon,
  badge,
  danger = false,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  icon: React.ReactNode;
  badge?: string | number;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.entryRow,
        { backgroundColor: p.surface },
        !isDark && {
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.border,
        },
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <View style={styles.entryIcon}>{icon}</View>
      <Text
        numberOfLines={1}
        style={[styles.entryText, { color: danger ? p.error : p.ink }]}
      >
        {label}
      </Text>
      {badge !== undefined && badge !== 0 && badge !== '' && (
        <Text style={[styles.entryBadge, { color: p.accent }]}>{badge}</Text>
      )}
    </Pressable>
  );
}

function MediaGridTile({
  api,
  item,
  size,
  cornerStyle,
  onPress,
}: {
  api: Api;
  item: ChatMediaItem;
  size: number;
  cornerStyle?: object | object[];
  onPress: () => void;
}) {
  const p = React.useContext(Palette);
  const [failed, setFailed] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        item.sensitive ? 'Xem ảnh nhạy cảm đã chia sẻ' : 'Xem ảnh đã chia sẻ'
      }
      onPress={onPress}
      style={[
        styles.mediaTile,
        { width: size, height: size, backgroundColor: p.surface },
        cornerStyle,
      ]}
    >
      {failed ? (
        <View style={[styles.mediaTileFallback, { backgroundColor: p.soft }]}>
          <PhotoIcon size={22} color={p.muted} />
        </View>
      ) : (
        <Image
          source={api.mediaSource(item.url)}
          blurRadius={item.sensitive ? 16 : 0}
          style={styles.mediaTileImage}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      )}
      {item.sensitive && !failed && (
        <View style={styles.mediaTileShield}>
          <EyeOffIcon size={18} color="#FFFFFF" />
        </View>
      )}
    </Pressable>
  );
}

function buildViewerItems(
  media: ChatMediaItem[],
  userId: string,
  otherName: string,
): ChatImageViewerItem[] {
  return media.map(entry => ({
    id: entry.id,
    messageId: entry.messageId,
    url: entry.url,
    senderName: entry.senderId === userId ? 'Bạn' : otherName,
    createdAt: entry.createdAt,
    isMe: entry.senderId === userId,
    sensitive: entry.sensitive,
    width: entry.width,
    height: entry.height,
  }));
}

export function ChatInfoView({
  api,
  match,
  userId,
  messages,
  disabled = false,
  task: sharedTask,
  onBack,
  onOpenProfile,
  onOpenSearch,
  onOpenMedia,
  onOpenTool,
  onShareLocation,
  onFlagSensitive,
  onEnded,
}: {
  api: Api;
  match: Match;
  userId: string;
  messages: Message[];
  disabled?: boolean;
  task?: Task;
  onBack: () => void;
  onOpenProfile?: () => void;
  onOpenSearch: () => void;
  onOpenMedia: () => void;
  onOpenTool: (tool: 'date' | 'game' | 'ai') => void;
  onShareLocation: () => void;
  onFlagSensitive?: (messageId: string) => void | Promise<void>;
  onEnded: () => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const { width } = useWindowDimensions();
  const ownTask = useTask();
  const task = sharedTask ?? ownTask;

  const [viewerId, setViewerId] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('other');
  const [detail, setDetail] = useState('');

  const { media, links } = useMemo(
    () => extractChatSharedItems(messages),
    [messages],
  );
  const previewMedia = media.slice(0, 9);
  const viewerItems = useMemo(
    () => buildViewerItems(media, userId, match.otherUser.displayName),
    [match.otherUser.displayName, media, userId],
  );

  const cols = 3;
  const tileSize = Math.floor((Math.min(width, 680) - 40 - 4) / cols);
  const avatarUrl = match.otherUser.avatarUrl;
  const otherName = match.otherUser.displayName;
  const totalShared = media.length + links.length;

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.topHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={onBack}
          style={({ pressed }) => [styles.headerBackBtn, pressed && styles.pressed]}
        >
          <ArrowLeftIcon size={23} color={p.ink} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.infoScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.profileHero}>
          {avatarUrl ? (
            <Image
              source={api.mediaSource(avatarUrl)}
              style={styles.heroAvatarImg}
            />
          ) : (
            <View
              style={[
                styles.heroAvatar,
                { backgroundColor: semantic.accentSoft },
              ]}
            >
              <Text style={[styles.heroAvatarInitial, { color: p.accent }]}>
                {otherName.slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={[styles.heroName, { color: p.ink }]}>{otherName}</Text>
          <Text style={[styles.heroSubtitle, { color: p.muted }]}>
            Đã tương hợp
          </Text>
        </View>

        <View style={styles.quickActionsRow}>
          {onOpenProfile && (
            <QuickAction
              label="Hồ sơ"
              icon={<UserIcon size={21} color={p.ink} />}
              onPress={onOpenProfile}
            />
          )}
          <QuickAction
            label="Tìm kiếm"
            icon={<SearchIcon size={21} color={p.ink} />}
            onPress={onOpenSearch}
          />
          <QuickAction
            label="Vị trí"
            disabled={disabled}
            icon={<MapPinIcon size={21} color={p.ink} />}
            onPress={onShareLocation}
          />
        </View>

        <Feedback task={task} />

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: p.muted }]}>
            Thông tin về đoạn chat
          </Text>
          {previewMedia.length > 0 && (
            <View style={styles.previewGrid}>
              {previewMedia.map((item, index) => {
                const count = previewMedia.length;
                const lastRowStart = Math.floor((count - 1) / cols) * cols;
                const corners = [
                  index === 0 ? styles.cornerTopLeft : null,
                  index === Math.min(count, cols) - 1
                    ? styles.cornerTopRight
                    : null,
                  index === lastRowStart ? styles.cornerBottomLeft : null,
                  index === count - 1 ? styles.cornerBottomRight : null,
                ].filter(Boolean) as object[];
                return (
                  <MediaGridTile
                    key={item.id}
                    api={api}
                    item={item}
                    size={tileSize}
                    cornerStyle={corners}
                    onPress={() => setViewerId(item.id)}
                  />
                );
              })}
            </View>
          )}
          <InfoRow
            label="Xem tất cả ảnh và liên kết"
            badge={totalShared > 0 ? totalShared : undefined}
            icon={<PhotoIcon size={20} color={p.ink} />}
            onPress={onOpenMedia}
          />
          <InfoRow
            label="Tìm kiếm trong đoạn chat"
            icon={<SearchIcon size={20} color={p.ink} />}
            onPress={onOpenSearch}
          />
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: p.muted }]}>
            Tiện ích & Chia sẻ
          </Text>
          <InfoRow
            label="Chia sẻ vị trí của tôi · GPS / xem trước"
            disabled={disabled}
            icon={<MapPinIcon size={20} color={p.ink} />}
            onPress={onShareLocation}
          />
          <InfoRow
            label="Lịch hẹn trong chat"
            icon={<CalendarIcon size={20} color={p.ink} />}
            onPress={() => onOpenTool('date')}
          />
          <InfoRow
            label="Trò chơi phá băng"
            icon={<GamepadIcon size={20} color={p.ink} />}
            onPress={() => onOpenTool('game')}
          />
          <InfoRow
            label="Trợ lý AI"
            icon={<SparkIcon size={20} color={p.ink} />}
            onPress={() => onOpenTool('ai')}
          />
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: p.muted }]}>
            Quyền riêng tư & An toàn
          </Text>
          <InfoRow
            label={reporting ? 'Đóng form báo cáo' : 'Báo cáo người này'}
            icon={<FlagIcon size={20} color={p.ink} />}
            onPress={() => setReporting(current => !current)}
          />
          {reporting && (
            <Panel style={styles.reportCard}>
              <Choice
                label="Lý do báo cáo"
                value={reason}
                onChange={setReason}
                disabled={task.busy}
                options={[
                  ['spam', 'Tin rác'],
                  ['harassment', 'Quấy rối'],
                  ['unsafe', 'Không an toàn'],
                  ['other', 'Khác'],
                ]}
              />
              <Field
                label="Chi tiết báo cáo"
                multiline
                value={detail}
                onChangeText={setDetail}
              />
              <Button
                pill
                primary
                label="Gửi báo cáo"
                disabled={task.busy || !reason.trim()}
                onPress={() =>
                  task.run(async () => {
                    const result = await submitReport(api, {
                      targetUserId: match.otherUser.id,
                      reasonCode: reason,
                      detail,
                      matchId: match.id,
                    });
                    setDetail('');
                    setReporting(false);
                    task.setNotice(
                      `Đã gửi. Mã tiếp nhận: ${result.data.id}. Báo cáo của bạn sẽ được xem xét.`,
                    );
                  })
                }
              />
            </Panel>
          )}
          <InfoRow
            label="Hủy ghép đôi"
            danger
            disabled={task.busy}
            icon={<UnmatchIcon size={20} color={p.error} />}
            onPress={() =>
              confirmAction(
                'Hủy ghép đôi?',
                'Kết nối kết thúc, không tự khôi phục; không gửi/đọc tiếp chat.',
                () => {
                  void task.run(async () => {
                    await endMatch(api, match.id);
                    onEnded();
                  });
                },
              )
            }
          />
          <InfoRow
            label="Chặn người này"
            danger
            disabled={task.busy}
            icon={<BanIcon size={20} color={p.error} />}
            onPress={() =>
              confirmAction(
                'Chặn người này?',
                'Kết nối kết thúc. Bỏ chặn không khôi phục kết nối cũ.',
                () => {
                  void task.run(async () => {
                    await blockUser(api, match.otherUser.id);
                    onEnded();
                  });
                },
              )
            }
          />
        </View>
      </ScrollView>

      <ChatImageViewerModal
        api={api}
        visible={viewerId !== null}
        items={viewerItems}
        initialId={viewerId}
        onClose={() => setViewerId(null)}
        onFlagSensitive={
          onFlagSensitive
            ? async messageId => {
                setViewerId(null);
                await onFlagSensitive(messageId);
              }
            : undefined
        }
      />
    </View>
  );
}

export function ChatMediaView({
  api,
  match,
  userId,
  messages,
  onBack,
  onFlagSensitive,
}: {
  api: Api;
  match: Match;
  userId: string;
  messages: Message[];
  onBack: () => void;
  onFlagSensitive?: (messageId: string) => void | Promise<void>;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const insets = useInsets();
  const { width } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<'media' | 'links'>('media');
  const [senderFilter, setSenderFilter] = useState<'all' | 'me' | 'peer'>('all');
  const [viewerId, setViewerId] = useState<string | null>(null);

  const { media, links } = useMemo(
    () => extractChatSharedItems(messages),
    [messages],
  );
  const otherName = match.otherUser.displayName;

  const filteredMedia = useMemo(
    () =>
      media.filter(item =>
        senderFilter === 'all'
          ? true
          : senderFilter === 'me'
            ? item.senderId === userId
            : item.senderId !== userId,
      ),
    [media, senderFilter, userId],
  );
  const filteredLinks = useMemo(
    () =>
      links.filter(item =>
        senderFilter === 'all'
          ? true
          : senderFilter === 'me'
            ? item.senderId === userId
            : item.senderId !== userId,
      ),
    [links, senderFilter, userId],
  );

  const viewerItems = useMemo(
    () => buildViewerItems(filteredMedia, userId, otherName),
    [filteredMedia, otherName, userId],
  );

  const gridWidth = Math.min(width, 680);
  const tileSize = Math.floor((gridWidth - 4) / 3);

  const senderFilters: ReadonlyArray<{
    id: 'all' | 'me' | 'peer';
    label: string;
  }> = [
    { id: 'all', label: 'Tất cả' },
    { id: 'me', label: 'Bạn' },
    { id: 'peer', label: otherName },
  ];

  const renderLinkRow = ({ item }: { item: ChatLinkItem }) => {
    const senderLabel = item.senderId === userId ? 'Bạn' : otherName;
    const timeLabel = formatChatMilestone(item.createdAt);
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Mở liên kết ${item.domain}`}
        onPress={() => {
          void Linking.openURL(item.url).catch(() => {});
        }}
        style={({ pressed }) => [
          styles.linkRowCard,
          { backgroundColor: p.surface },
          !semantic.isDark && {
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.border,
          },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.linkThumbBox, { backgroundColor: p.soft }]}>
          <GlobeIcon size={24} color={p.accent} />
        </View>
        <View style={styles.linkTextColumn}>
          <Text
            numberOfLines={1}
            style={[styles.linkRowTitle, { color: p.ink }]}
          >
            {item.domain}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.linkRowDomain, { color: p.muted }]}
          >
            {item.url}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.linkMeta, { color: p.muted }]}
          >
            {[senderLabel, timeLabel].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={styles.linkTrailing}>
          <ExternalLinkIcon size={18} color={p.muted} />
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.topHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={onBack}
          style={({ pressed }) => [styles.headerBackBtn, pressed && styles.pressed]}
        >
          <ArrowLeftIcon size={23} color={p.ink} />
        </Pressable>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[styles.subHeaderTitle, { color: p.ink }]}
        >
          Ảnh và liên kết
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterBar}
      >
        {senderFilters.map(chip => {
          const selected = senderFilter === chip.id;
          return (
            <Pressable
              key={chip.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSenderFilter(chip.id)}
              style={({ pressed }) => [
                styles.filterChip,
                {
                  backgroundColor: selected ? p.primary : p.soft,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.filterChipText,
                  { color: selected ? p.onPrimary : p.ink },
                ]}
              >
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.flex1}>
        {activeTab === 'media' ? (
          <FlatList
            key="media-grid"
            data={filteredMedia}
            numColumns={3}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={
              filteredMedia.length === 0 ? styles.emptyContainer : styles.gridList
            }
            columnWrapperStyle={styles.gridRow}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <GalleryIcon size={28} color={p.accent} />
                <Text style={[styles.emptyTitle, { color: p.ink }]}>
                  Chưa có ảnh nào
                </Text>
                <Text style={[styles.emptyDetail, { color: p.muted }]}>
                  {senderFilter === 'all'
                    ? 'Ảnh đã gửi trong cuộc trò chuyện sẽ hiển thị tại đây.'
                    : 'Không có ảnh nào từ người gửi đã chọn.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <MediaGridTile
                api={api}
                item={item}
                size={tileSize}
                onPress={() => setViewerId(item.id)}
              />
            )}
          />
        ) : (
          <FlatList
            key="links-list"
            data={filteredLinks}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={
              filteredLinks.length === 0
                ? styles.emptyContainer
                : styles.listContent
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <LinkIcon size={28} color={p.accent} />
                <Text style={[styles.emptyTitle, { color: p.ink }]}>
                  Chưa có liên kết nào
                </Text>
                <Text style={[styles.emptyDetail, { color: p.muted }]}>
                  {senderFilter === 'all'
                    ? 'Các liên kết đã gửi trong đoạn chat sẽ hiển thị tại đây.'
                    : 'Không có liên kết nào từ người gửi đã chọn.'}
                </Text>
              </View>
            }
            renderItem={renderLinkRow}
          />
        )}
      </View>

      <View
        style={[
          styles.bottomTabBar,
          {
            backgroundColor: p.surface,
            borderTopColor: p.border,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'media' }}
          onPress={() => setActiveTab('media')}
          style={[
            styles.bottomTabPill,
            activeTab === 'media' && { backgroundColor: semantic.accentSoft },
          ]}
        >
          <GalleryIcon
            size={20}
            color={activeTab === 'media' ? p.accent : p.muted}
          />
          <Text
            style={[
              styles.bottomTabLabel,
              { color: activeTab === 'media' ? p.accent : p.muted },
            ]}
          >
            {`Ảnh (${filteredMedia.length})`}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'links' }}
          onPress={() => setActiveTab('links')}
          style={[
            styles.bottomTabPill,
            activeTab === 'links' && { backgroundColor: semantic.accentSoft },
          ]}
        >
          <LinkIcon
            size={20}
            color={activeTab === 'links' ? p.accent : p.muted}
          />
          <Text
            style={[
              styles.bottomTabLabel,
              { color: activeTab === 'links' ? p.accent : p.muted },
            ]}
          >
            {`Liên kết (${filteredLinks.length})`}
          </Text>
        </Pressable>
      </View>

      <ChatImageViewerModal
        api={api}
        visible={viewerId !== null}
        items={viewerItems}
        initialId={viewerId}
        onClose={() => setViewerId(null)}
        onFlagSensitive={
          onFlagSensitive
            ? async messageId => {
                setViewerId(null);
                await onFlagSensitive(messageId);
              }
            : undefined
        }
      />
    </View>
  );
}

function renderHighlightedText(
  text: string,
  normalizedQuery: string,
  accentColor: string,
  baseColor: string,
) {
  if (!normalizedQuery) {
    return (
      <Text numberOfLines={2} style={[styles.itemSubtitle, { color: baseColor }]}>
        {text}
      </Text>
    );
  }
  const chars = Array.from(text);
  const normChars: string[] = [];
  const origIndices: number[] = [];
  chars.forEach((ch, idx) => {
    const norm = normalizeSearchText(ch);
    for (const nc of Array.from(norm)) {
      normChars.push(nc);
      origIndices.push(idx);
    }
  });
  const normStr = normChars.join('');
  const matchAt = normStr.indexOf(normalizedQuery);
  if (matchAt < 0) {
    return (
      <Text numberOfLines={2} style={[styles.itemSubtitle, { color: baseColor }]}>
        {text}
      </Text>
    );
  }
  const startOrig = origIndices[matchAt];
  const endOrig = origIndices[matchAt + normalizedQuery.length - 1] + 1;
  return (
    <Text numberOfLines={2} style={[styles.itemSubtitle, { color: baseColor }]}>
      {chars.slice(0, startOrig).join('')}
      <Text style={[styles.matchHighlight, { color: accentColor }]}>
        {chars.slice(startOrig, endOrig).join('')}
      </Text>
      {chars.slice(endOrig).join('')}
    </Text>
  );
}

export function ChatSearchView({
  api,
  match,
  userId,
  messages,
  onBack,
  onSelectMessage,
}: {
  api: Api;
  match: Match;
  userId: string;
  messages: Message[];
  onBack: () => void;
  onSelectMessage: (message: Message) => void;
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const normalizedQuery = normalizeSearchText(trimmed);

  const results = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }
    const matched: Message[] = [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const msg = messages[i];
      const haystack =
        msg.kind === 'location'
          ? 'Vị trí đã chia sẻ'
          : msg.kind === 'text' && typeof msg.text === 'string'
            ? msg.text
            : '';
      if (!haystack) {
        continue;
      }
      if (normalizeSearchText(haystack).includes(normalizedQuery)) {
        matched.push(msg);
      }
    }
    return matched;
  }, [messages, normalizedQuery]);

  const otherName = match.otherUser.displayName;
  const otherAvatar = match.otherUser.avatarUrl;

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.searchHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => {
            Keyboard.dismiss();
            onBack();
          }}
          style={({ pressed }) => [styles.headerBackBtn, pressed && styles.pressed]}
        >
          <ArrowLeftIcon size={23} color={p.ink} />
        </Pressable>
        <View style={[styles.searchBar, { backgroundColor: p.surface }]}>
          <SearchIcon size={18} color={p.muted} />
          <TextInput
            accessibilityLabel="Tìm kiếm trong cuộc trò chuyện"
            value={query}
            onChangeText={setQuery}
            autoFocus
            returnKeyType="search"
            placeholder="Tìm kiếm trong cuộc trò chuyện"
            placeholderTextColor={p.muted}
            style={[styles.searchInput, { color: p.ink }]}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
              onPress={() => setQuery('')}
              style={styles.clearQueryBtn}
            >
              <CloseIcon size={18} color={p.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {!normalizedQuery ? (
        <View style={styles.centerState}>
          <SearchIcon size={28} color={p.accent} />
          <Text style={[styles.emptyTitle, { color: p.ink }]}>
            Tìm kiếm tin nhắn
          </Text>
          <Text style={[styles.emptyDetail, { color: p.muted }]}>
            Nhập từ khóa để tìm nhanh trong cuộc trò chuyện (không phân biệt dấu).
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            results.length === 0 ? styles.emptyContainer : styles.listContent
          }
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={[styles.resultCountText, { color: p.muted }]}>
                {`Tìm thấy ${results.length} kết quả`}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <SearchIcon size={28} color={p.accent} />
              <Text style={[styles.emptyTitle, { color: p.ink }]}>
                Không tìm thấy kết quả
              </Text>
              <Text style={[styles.emptyDetail, { color: p.muted }]}>
                {`Không có tin nhắn nào khớp "${trimmed}".`}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMe = item.senderId === userId;
            const senderName = isMe ? 'Bạn' : otherName;
            const previewText =
              item.kind === 'location' ? 'Vị trí đã chia sẻ' : item.text ?? '';
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem tin nhắn từ ${senderName}`}
                onPress={() => {
                  Keyboard.dismiss();
                  onSelectMessage(item);
                }}
                style={({ pressed }) => [
                  styles.itemCard,
                  { backgroundColor: p.surface },
                  !semantic.isDark && {
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: p.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                {!isMe && otherAvatar ? (
                  <Image
                    source={api.mediaSource(otherAvatar)}
                    style={styles.resultAvatarImg}
                  />
                ) : (
                  <View
                    style={[
                      styles.resultAvatar,
                      {
                        backgroundColor: isMe ? p.soft : semantic.accentSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.resultAvatarInitial,
                        { color: isMe ? p.ink : p.accent },
                      ]}
                    >
                      {senderName.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.itemCopy}>
                  <Text
                    numberOfLines={1}
                    style={[styles.itemTitle, { color: p.ink }]}
                  >
                    {senderName}
                  </Text>
                  {renderHighlightedText(
                    previewText,
                    normalizedQuery,
                    p.accent,
                    p.muted,
                  )}
                </View>
                <Text style={[styles.resultTime, { color: p.muted }]}>
                  {formatChatMilestone(item.createdAt)}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex1: { flex: 1 },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    fontFamily: fonts.strong,
    fontSize: 18,
    flex: 1,
  },
  infoScroll: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 22,
  },
  profileHero: {
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 8,
    gap: 6,
  },
  heroAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatarImg: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  heroAvatarInitial: {
    fontFamily: fonts.display,
    fontSize: 36,
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 24,
    marginTop: 6,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13.5,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  quickAction: {
    flex: 1,
    maxWidth: 78,
    alignItems: 'center',
    gap: 6,
  },
  quickActionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
    paddingHorizontal: 4,
  },
  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  mediaTile: {
    overflow: 'hidden',
  },
  cornerTopLeft: { borderTopLeftRadius: PREVIEW_CLUSTER_RADIUS },
  cornerTopRight: { borderTopRightRadius: PREVIEW_CLUSTER_RADIUS },
  cornerBottomLeft: { borderBottomLeftRadius: PREVIEW_CLUSTER_RADIUS },
  cornerBottomRight: { borderBottomRightRadius: PREVIEW_CLUSTER_RADIUS },
  mediaTileImage: { width: '100%', height: '100%' },
  mediaTileFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaTileShield: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 16, 22, 0.50)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  entryIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryText: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 14,
  },
  entryBadge: {
    fontFamily: fonts.strong,
    fontSize: 13,
    paddingHorizontal: 4,
  },
  reportCard: {
    padding: 16,
    borderRadius: 20,
    gap: 12,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  filterChip: {
    minHeight: 36,
    maxWidth: 200,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
  },
  gridList: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    gap: 2,
    paddingBottom: 16,
  },
  gridRow: { gap: 2 },
  listContent: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680,
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyState: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 32,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: fonts.strong,
    fontSize: 16,
    textAlign: 'center',
  },
  emptyDetail: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  resultCountText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    paddingHorizontal: 4,
    paddingBottom: 2,
  },
  matchHighlight: {
    fontFamily: fonts.strong,
  },
  linkRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    height: 82,
    overflow: 'hidden',
  },
  linkThumbBox: {
    width: 78,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTextColumn: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 14,
    minWidth: 0,
  },
  linkRowTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  linkRowDomain: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  linkMeta: {
    fontFamily: fonts.body,
    fontSize: 11.5,
  },
  linkTrailing: {
    paddingRight: 14,
  },
  bottomTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingHorizontal: 16,
    gap: 10,
  },
  bottomTabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  bottomTabLabel: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14.5,
    paddingVertical: 6,
  },
  clearQueryBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  resultAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  resultAvatarInitial: {
    fontFamily: fonts.strong,
    fontSize: 16,
  },
  itemCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  itemTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  itemSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  resultTime: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    flexShrink: 0,
  },
  pressed: { opacity: 0.65 },
});
