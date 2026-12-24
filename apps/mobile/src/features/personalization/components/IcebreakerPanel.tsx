import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Sparkle } from 'phosphor-react-native';
import type { Api, Match } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Feedback,
  Palette,
  useSemanticColors,
  useTask,
} from '../../../shared/ui';
import {
  generateIcebreakerPack,
  type IcebreakerCard,
} from '../personalizationApi';

const STARTER_PACK: IcebreakerCard[] = [
  {
    id: 'starter-1',
    mode: 'truth',
    prompt: 'Điều nhỏ nhặt nào ở một người làm bạn thấy dễ mến ngay lần đầu gặp?',
  },
  {
    id: 'starter-2',
    mode: 'dare',
    prompt: 'Gửi 1 sticker hoặc GIF mô tả tâm trạng của bạn lúc này đi!',
  },
  {
    id: 'starter-3',
    mode: 'truth',
    prompt: 'Buổi hẹn đầu tiên lý tưởng trong đầu bạn sẽ diễn ra như thế nào?',
  },
  {
    id: 'starter-4',
    mode: 'dare',
    prompt: 'Đặt cho mình 1 biệt danh dễ thương chỉ dựa vào ấn tượng đầu tiên nhé.',
  },
  {
    id: 'starter-5',
    mode: 'truth',
    prompt: 'Bài hát nào bạn đang nghe lặp lại nhiều nhất tuần này?',
  },
  {
    id: 'starter-6',
    mode: 'dare',
    prompt: 'Chia sẻ 1 quán ăn hoặc quán cà phê tủ của bạn để hôm nào mình ghé thử.',
  },
  {
    id: 'starter-7',
    mode: 'truth',
    prompt: 'Một thói quen hơi kỳ quặc nhưng đáng yêu của bạn là gì?',
  },
  {
    id: 'starter-8',
    mode: 'dare',
    prompt: 'Nói 1 câu thả thính sến nhất mà bạn từng nghe hoặc dám dùng!',
  },
  {
    id: 'starter-9',
    mode: 'truth',
    prompt: 'Nếu được dịch chuyển tới bất kỳ nơi nào cuối tuần này, bạn chọn đâu?',
  },
  {
    id: 'starter-10',
    mode: 'dare',
    prompt: 'Gửi 3 emoji tóm tắt một ngày hôm nay của bạn đi nào.',
  },
];

export function IcebreakerPanel({
  api,
  match,
  disabled,
  onSendToChat,
}: {
  api: Api;
  match: Match;
  disabled?: boolean;
  onSendToChat?: (text: string) => Promise<void>;
}) {
  const p = React.useContext(Palette);
  const { isDark, accentSoft } = useSemanticColors();
  const task = useTask();
  const deckRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [cards, setCards] = useState<IcebreakerCard[]>(STARTER_PACK);
  const [activeIndex, setActiveIndex] = useState(0);
  const [deckWidth, setDeckWidth] = useState(0);
  const [answer, setAnswer] = useState('');
  const [generating, setGenerating] = useState(false);

  const cardBg = isDark ? '#1A1C24' : p.surface;
  const inputBg = isDark ? '#222530' : p.soft;
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  const currentCard = cards[activeIndex] ?? cards[0];
  const currentModeLabel =
    currentCard?.mode === 'dare' ? 'Thử thách' : 'Sự thật';

  const handleGeneratePack = () => {
    if (generating || disabled) {
      return;
    }
    setGenerating(true);
    void task
      .run(async () => {
        const res = await generateIcebreakerPack(api, match.id);
        if (res.cards.length > 0) {
          setCards(res.cards);
          setActiveIndex(0);
          deckRef.current?.scrollTo({ x: 0, animated: true });
        }
      })
      .finally(() => {
        setGenerating(false);
      });
  };

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (deckWidth <= 0) {
      return;
    }
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / deckWidth);
    const clamped = Math.max(0, Math.min(cards.length - 1, nextIndex));
    setActiveIndex(clamped);
  };

  const handleAnswerAndSend = () => {
    const trimmed = answer.trim();
    if (!onSendToChat || !currentCard || !trimmed || disabled || task.busy) {
      return;
    }
    void task.run(async () => {
      await onSendToChat(
        `🎲 ${currentModeLabel}: "${currentCard.prompt}"\n💬 ${trimmed}\nCòn bạn thì sao?`,
      );
      setAnswer('');
    });
  };

  const handleAskInChat = () => {
    if (!onSendToChat || !currentCard || disabled || task.busy) {
      return;
    }
    void task.run(() =>
      onSendToChat(
        `🎲 ${currentModeLabel}: "${currentCard.prompt}"\nBạn trả lời thử xem! 😄`,
      ),
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: p.ink }]}>
            Trò chơi phá băng
          </Text>
          <Text style={[styles.counter, { color: mutedFg }]}>
            {`${activeIndex + 1}/${cards.length}`}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="AI tạo bộ 10 câu hỏi mới"
          disabled={disabled || generating || task.busy}
          onPress={handleGeneratePack}
          style={({ pressed }) => [
            styles.aiPackBtn,
            { backgroundColor: accentSoft },
            (pressed || generating) && styles.pressed,
          ]}
        >
          {generating ? (
            <ActivityIndicator size="small" color={p.accent} />
          ) : (
            <Sparkle size={14} weight="fill" color={p.accent} />
          )}
          <Text style={[styles.aiPackText, { color: p.accent }]}>
            {generating ? 'Đang tạo...' : 'AI tạo 10 câu'}
          </Text>
        </Pressable>
      </View>

      <Feedback task={task} />

      <View
        onLayout={event => {
          const width = event.nativeEvent.layout.width;
          if (width > 0 && width !== deckWidth) {
            setDeckWidth(width);
          }
        }}
        style={styles.deckOuter}
      >
        <ScrollView
          ref={deckRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          onMomentumScrollEnd={handleScrollEnd}
        >
          {cards.map(card => {
            const isDare = card.mode === 'dare';
            return (
              <View
                key={card.id}
                style={[
                  styles.deckSlide,
                  deckWidth > 0 ? { width: deckWidth } : undefined,
                ]}
              >
                <View style={[styles.promptCard, { backgroundColor: cardBg }]}>
                  <View
                    style={[
                      styles.modePill,
                      { backgroundColor: isDare ? accentSoft : p.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modePillText,
                        { color: isDare ? p.accent : p.onPrimary },
                      ]}
                    >
                      {isDare ? 'Thử thách · Dare' : 'Sự thật · Truth'}
                    </Text>
                  </View>
                  <Text style={[styles.prompt, { color: p.ink }]}>
                    {card.prompt}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.dotsRow}>
        {cards.map((card, index) => {
          const active = index === activeIndex;
          return (
            <View
              key={card.id}
              style={[
                styles.dot,
                {
                  width: active ? 16 : 6,
                  backgroundColor: active ? p.primary : mutedFg,
                  opacity: active ? 1 : 0.35,
                },
              ]}
            />
          );
        })}
      </View>

      <Text style={[styles.swipeHint, { color: mutedFg }]}>
        Vuốt trái / phải để chọn câu muốn hỏi hoặc trả lời
      </Text>

      <View style={styles.answerGroup}>
        <Text style={[styles.answerLabel, { color: p.ink }]}>
          Câu trả lời của bạn
        </Text>
        <View style={[styles.answerWrap, { backgroundColor: inputBg }]}>
          <TextInput
            accessibilityLabel="Câu trả lời của bạn"
            value={answer}
            onChangeText={setAnswer}
            editable={!disabled && !task.busy}
            multiline
            placeholder="Nhập câu trả lời của bạn..."
            placeholderTextColor={mutedFg}
            style={[styles.answerInput, { color: p.ink }]}
          />
        </View>
      </View>

      <View style={styles.rowActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Trả lời và gửi"
          disabled={disabled || task.busy || !answer.trim() || !onSendToChat}
          onPress={handleAnswerAndSend}
          style={({ pressed }) => [
            styles.actionPillPrimary,
            { backgroundColor: p.primary },
            (disabled || task.busy || !answer.trim() || !onSendToChat) &&
              styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.actionPillText, { color: p.onPrimary }]}>
            Trả lời & gửi
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hỏi đối phương"
          disabled={disabled || task.busy || !onSendToChat}
          onPress={handleAskInChat}
          style={({ pressed }) => [
            styles.actionPillSecondary,
            { backgroundColor: accentSoft },
            (disabled || task.busy || !onSendToChat) && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.actionPillText, { color: p.accent }]}>
            Hỏi đối phương
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  title: { fontFamily: fonts.strong, fontSize: 17 },
  counter: { fontFamily: fonts.strong, fontSize: 13 },
  aiPackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  aiPackText: { fontFamily: fonts.strong, fontSize: 12.5 },
  deckOuter: {
    width: '100%',
  },
  deckSlide: {
    paddingHorizontal: 1,
  },
  promptCard: {
    borderRadius: 22,
    padding: 18,
    minHeight: 138,
    gap: 12,
    justifyContent: 'center',
  },
  modePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  modePillText: { fontFamily: fonts.strong, fontSize: 12 },
  prompt: {
    fontFamily: fonts.strong,
    fontSize: 16.5,
    lineHeight: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  swipeHint: {
    textAlign: 'center',
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: -4,
  },
  answerGroup: {
    gap: 6,
  },
  answerLabel: {
    fontFamily: fonts.strong,
    fontSize: 13.5,
  },
  answerWrap: {
    borderRadius: 18,
    minHeight: 68,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'flex-start',
  },
  answerInput: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    paddingVertical: 0,
    textAlignVertical: 'top',
    includeFontPadding: false,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionPillPrimary: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: { fontFamily: fonts.strong, fontSize: 14 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
});
