import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  Check,
  MagnifyingGlass,
  MusicNotes,
  Pause,
  Play,
  Plus,
  X,
} from 'phosphor-react-native';
import type { Api, ItunesTrackItem } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors, type Task } from '../../../shared/ui';
import { searchItunesTracks } from '../../personalization/personalizationApi';
import { ItunesPreviewPlayer } from './ItunesPreviewPlayer';

const QUICK_QUERIES = [
  'Vũ.',
  'Sơn Tùng',
  'Đen Vâu',
  'Chillies',
  'Taylor Swift',
  'Lo-fi',
];

const RING_SIZE = 40;
const RING_STROKE = 2.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function CircularPlayButton({
  playing,
  progress,
  accentColor,
  onPress,
  label,
}: {
  playing: boolean;
  progress: number;
  accentColor: string;
  onPress: () => void;
  label: string;
}) {
  const offset =
    RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, progress)));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.playCenterBtn, pressed && styles.pressed]}
    >
      {playing && (
        <View pointerEvents="none" style={styles.playRingWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke="rgba(255,255,255,0.28)"
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={accentColor}
              strokeWidth={RING_STROKE}
              strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
              fill="none"
              rotation="-90"
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          </Svg>
        </View>
      )}
      <View
        style={[
          styles.playInnerCircle,
          playing && { backgroundColor: accentColor },
        ]}
      >
        {playing ? (
          <Pause size={15} weight="fill" color="#FFFFFF" />
        ) : (
          <Play size={15} weight="fill" color="#FFFFFF" />
        )}
      </View>
    </Pressable>
  );
}

export function MusicPickerSheetContent({
  api,
  task,
  busy,
  selectedTracks,
  onChangeSelected,
}: {
  api: Api;
  task: Task;
  busy: boolean;
  selectedTracks: ItunesTrackItem[];
  onChangeSelected: (next: ItunesTrackItem[]) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ItunesTrackItem[]>([]);
  const [searched, setSearched] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [previewError, setPreviewError] = useState('');

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  useEffect(() => {
    return () => {
      setPlayingId(null);
      setPlayingUrl(null);
    };
  }, []);

  const runSearch = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) {
      return;
    }
    setQuery(cleaned);
    setSearched(true);
    setPreviewError('');
    void task.run(async () => {
      const res = await searchItunesTracks(api, cleaned);
      setResults(res.items);
    });
  };

  const toggleTrack = (track: ItunesTrackItem) => {
    const exists = selectedTracks.some(item => item.id === track.id);
    if (exists) {
      onChangeSelected(selectedTracks.filter(item => item.id !== track.id));
      return;
    }
    if (selectedTracks.length >= 5) {
      onChangeSelected([...selectedTracks.slice(1), track]);
      return;
    }
    onChangeSelected([...selectedTracks, track]);
  };

  const togglePlay = (track: ItunesTrackItem) => {
    if (!track.previewUrl) {
      setPreviewError('Bài hát này chưa có đoạn phát mẫu.');
      return;
    }
    setPreviewError('');
    if (playingId === track.id) {
      setPlayingId(null);
      setPlayingUrl(null);
      setProgress(0);
      return;
    }
    setPlayingId(track.id);
    setPlayingUrl(track.previewUrl);
    setProgress(0);
  };

  const renderTrackRow = (track: ItunesTrackItem, mode: 'selected' | 'result') => {
    const isPicked = selectedTracks.some(item => item.id === track.id);
    const isPlaying = playingId === track.id;

    return (
      <View
        key={`${mode}-${track.id}`}
        style={[styles.trackRow, { backgroundColor: cardBg }]}
      >
        <View style={styles.artWrap}>
          {track.artworkUrl ? (
            <Image
              source={{ uri: track.artworkUrl }}
              style={styles.artwork}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.artwork,
                styles.artFallback,
                { backgroundColor: inputBg },
              ]}
            >
              <MusicNotes size={22} weight="fill" color={p.accent} />
            </View>
          )}
          <View style={styles.artDim} pointerEvents="none" />
          <CircularPlayButton
            playing={isPlaying}
            progress={isPlaying ? progress : 0}
            accentColor={p.primary}
            onPress={() => togglePlay(track)}
            label={
              isPlaying
                ? `Tạm dừng ${track.trackName}`
                : `Phát ${track.trackName}`
            }
          />
        </View>

        <View style={styles.trackMeta}>
          <Text numberOfLines={1} style={[styles.trackTitle, { color: p.ink }]}>
            {track.trackName}
          </Text>
          <Text numberOfLines={1} style={[styles.trackSub, { color: mutedFg }]}>
            {track.genre
              ? `${track.artistName} · ${track.genre}`
              : track.artistName}
          </Text>
        </View>

        {mode === 'selected' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Bỏ chọn ${track.trackName}`}
            disabled={busy}
            onPress={() => toggleTrack(track)}
            style={({ pressed }) => [
              styles.removeBtn,
              { backgroundColor: inputBg },
              pressed && styles.pressed,
            ]}
          >
            <X size={16} weight="bold" color={p.ink} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${track.trackName} - ${track.artistName}`}
            disabled={busy}
            onPress={() => toggleTrack(track)}
            style={({ pressed }) => [
              styles.selectPill,
              { backgroundColor: isPicked ? p.primary : inputBg },
              pressed && styles.pressed,
            ]}
          >
            {isPicked ? (
              <>
                <Check size={13} weight="bold" color="#FFFFFF" />
                <Text style={styles.selectTextActive}>Đã chọn</Text>
              </>
            ) : (
              <>
                <Plus size={13} weight="bold" color={p.ink} />
                <Text style={[styles.selectText, { color: p.ink }]}>Chọn</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <ItunesPreviewPlayer
        previewUrl={playingUrl}
        onProgress={state => setProgress(state.progress)}
        onEnded={() => {
          setPlayingId(null);
          setPlayingUrl(null);
          setProgress(0);
        }}
        onError={() => {
          setPlayingId(null);
          setPlayingUrl(null);
          setProgress(0);
          setPreviewError('Không phát được bài hát trên thiết bị này.');
        }}
      />

      <View style={[styles.searchPill, { backgroundColor: inputBg }]}>
        <MagnifyingGlass size={18} weight="bold" color={mutedFg} />
        <TextInput
          accessibilityLabel="Tìm bài hát, nghệ sĩ"
          placeholder="Tìm bài hát hoặc nghệ sĩ..."
          placeholderTextColor={mutedFg}
          value={query}
          editable={!busy}
          returnKeyType="search"
          onSubmitEditing={() => runSearch(query)}
          onChangeText={setQuery}
          style={[styles.searchInput, { color: p.ink }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tìm"
          disabled={busy || !query.trim()}
          onPress={() => runSearch(query)}
          style={({ pressed }) => [
            styles.searchAction,
            { backgroundColor: query.trim() ? p.primary : cardBg },
            (pressed || busy) && styles.pressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={[
                styles.searchActionText,
                { color: query.trim() ? '#FFFFFF' : mutedFg },
              ]}
            >
              Tìm
            </Text>
          )}
        </Pressable>
      </View>

      {!!previewError && (
        <Text style={[styles.errorText, { color: p.error }]}>{previewError}</Text>
      )}

      {selectedTracks.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MusicNotes size={15} weight="fill" color={p.accent} />
            <Text style={[styles.sectionTitle, { color: p.ink }]}>
              {`Đã chọn (${selectedTracks.length}/5)`}
            </Text>
          </View>
          <View style={styles.list}>
            {selectedTracks.map(track => renderTrackRow(track, 'selected'))}
          </View>
        </View>
      )}

      {results.length === 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: mutedFg }]}>
            {searched
              ? 'Không tìm thấy bài hát phù hợp. Thử từ khóa khác:'
              : 'Gợi ý tìm nhanh:'}
          </Text>
          <View style={styles.chipRow}>
            {QUICK_QUERIES.map(term => (
              <Pressable
                key={term}
                accessibilityRole="button"
                onPress={() => runSearch(term)}
                style={({ pressed }) => [
                  styles.quickChip,
                  { backgroundColor: cardBg },
                  pressed && styles.pressed,
                ]}
              >
                <MagnifyingGlass size={13} weight="bold" color={p.accent} />
                <Text style={[styles.quickChipText, { color: p.ink }]}>
                  {term}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {results.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: mutedFg }]}>
            Kết quả tìm kiếm
          </Text>
          <View style={styles.list}>
            {results.map(track => renderTrackRow(track, 'result'))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
    paddingTop: 4,
  },
  searchPill: {
    height: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 5,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  searchAction: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchActionText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  list: {
    gap: 10,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
  },
  artWrap: {
    width: 58,
    height: 58,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  artFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  artDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  playCenterBtn: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playRingWrap: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
  },
  playInnerCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 18, 24, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  trackTitle: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
  },
  trackSub: {
    fontFamily: fonts.body,
    fontSize: 12.5,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  selectText: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  selectTextActive: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  quickChipText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
});
