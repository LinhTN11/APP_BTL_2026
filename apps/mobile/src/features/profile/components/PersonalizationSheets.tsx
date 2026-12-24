import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Brain,
  ChatCircleDots,
  Coffee,
  MoonStars,
  MusicNotes,
  Question,
  Smiley,
  Trash,
} from 'phosphor-react-native';
import type {
  Api,
  MbtiQuizResponse,
  PersonalityProfile,
  Profile,
} from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Field,
  JellyPillBar,
  Palette,
  useSemanticColors,
  type Task,
} from '../../../shared/ui';
import {
  deleteMbtiResult,
  getLikeGate,
  getMbtiQuiz,
  setMbtiVisibility,
  submitMbtiQuiz,
} from '../../personalization/personalizationApi';

export const MOOD_PRESETS = [
  { code: 'coffee', label: 'Muốn đi cà phê cuối tuần', icon: 'coffee' as const },
  { code: 'talk', label: 'Sẵn sàng trò chuyện sâu', icon: 'talk' as const },
  { code: 'chill', label: 'Nhẹ nhàng, nghe nhạc chill', icon: 'music' as const },
  { code: 'walk', label: 'Thích dạo phố tối nay', icon: 'walk' as const },
];

const GATE_STARTERS = [
  'Quán cà phê bạn thích nhất là gì?',
  'Cuối tuần lý tưởng của bạn ra sao?',
  'Bài hát bạn nghe lặp lại gần đây?',
];

function MoodIcon({
  kind,
  color,
}: {
  kind: 'coffee' | 'talk' | 'music' | 'walk';
  color: string;
}) {
  if (kind === 'coffee') return <Coffee size={22} weight="fill" color={color} />;
  if (kind === 'talk') return <ChatCircleDots size={22} weight="fill" color={color} />;
  if (kind === 'music') return <MusicNotes size={22} weight="fill" color={color} />;
  return <MoonStars size={22} weight="fill" color={color} />;
}

export function MoodSheetContent({
  code,
  label,
  hasMood,
  busy,
  onSelect,
  onChangeLabel,
  onClear,
}: {
  code: string;
  label: string;
  hasMood: boolean;
  busy: boolean;
  onSelect: (nextCode: string, nextLabel: string) => void;
  onChangeLabel: (text: string) => void;
  onClear: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  return (
    <View style={styles.root}>
      <Text style={[styles.hint, { color: mutedFg }]}>
        Tâm trạng hiển thị trong 24 giờ rồi tự ẩn.
      </Text>
      <View style={styles.grid2}>
        {MOOD_PRESETS.map(item => {
          const active = code === item.code && label === item.label;
          return (
            <Pressable
              key={item.code}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onSelect(item.code, item.label)}
              style={({ pressed }) => [
                styles.moodCard,
                { backgroundColor: active ? p.primary : cardBg },
                pressed && styles.pressed,
              ]}
            >
              <MoodIcon
                kind={item.icon}
                color={active ? '#FFFFFF' : p.accent}
              />
              <Text
                style={[
                  styles.moodLabel,
                  { color: active ? '#FFFFFF' : p.ink },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Field
          label="Hoặc tự viết tâm trạng"
          value={label}
          pill
          borderless
          backgroundColor={inputBg}
          editable={!busy}
          onChangeText={onChangeLabel}
        />
      </View>

      {hasMood && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onClear}
          style={({ pressed }) => [
            styles.rowAction,
            { backgroundColor: cardBg },
            pressed && styles.pressed,
          ]}
        >
          <Trash size={18} weight="fill" color={p.error} />
          <Text style={[styles.rowActionText, { color: p.error }]}>
            Gỡ tâm trạng hiện tại
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function MbtiSheetContent({
  api,
  profile,
  task,
  onReload,
}: {
  api: Api;
  profile: Profile;
  task: Task;
  onReload: () => Promise<void>;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const [personality, setPersonality] = useState<PersonalityProfile | null>(
    profile.personality ?? null,
  );
  const [quiz, setQuiz] = useState<MbtiQuizResponse | null>(null);
  const [taking, setTaking] = useState(false);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B'>>({});
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  useEffect(() => {
    setPersonality(profile.personality ?? null);
  }, [profile.personality]);

  const startQuiz = () => {
    setLoadingQuiz(true);
    void getMbtiQuiz(api)
      .then(data => {
        setQuiz(data);
        setIdx(0);
        setAnswers({});
        setTaking(true);
      })
      .finally(() => setLoadingQuiz(false));
  };

  if (personality && !taking) {
    return (
      <View style={styles.root}>
        <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
          <View style={[styles.mbtiBadge, { backgroundColor: p.primary }]}>
            <Text style={styles.mbtiCode}>{personality.type}</Text>
          </View>
          {!!personality.title && (
            <Text style={[styles.heroTitle, { color: p.ink }]}>
              {personality.title}
            </Text>
          )}
          <Text style={[styles.heroDesc, { color: mutedFg }]}>
            {personality.summary}
          </Text>
          {personality.traits && personality.traits.length > 0 && (
            <View style={styles.chipRow}>
              {personality.traits.map(trait => (
                <View
                  key={trait}
                  style={[styles.traitPill, { backgroundColor: inputBg }]}
                >
                  <Text style={[styles.traitText, { color: p.ink }]}>
                    {trait}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <Text style={[styles.cardLabel, { color: mutedFg }]}>
            Hiển thị trên hồ sơ
          </Text>
          <JellyPillBar
            trackColor={inputBg}
            pillColor={p.primary}
            activeLabelColor={p.onPrimary}
            mutedLabelColor={mutedFg}
            pillHeight={38}
            activeKey={personality.visible ? 'show' : 'hide'}
            onSelect={val => {
              const nextVis = val === 'show';
              if (nextVis === personality.visible || task.busy) return;
              void task.run(async () => {
                const updated = await setMbtiVisibility(api, nextVis);
                setPersonality(updated);
                await onReload();
              });
            }}
            tabs={[
              { key: 'show', label: 'Đang hiện', accessibilityLabel: 'Hiện MBTI' },
              { key: 'hide', label: 'Đang ẩn', accessibilityLabel: 'Ẩn MBTI' },
            ]}
          />
        </View>

        <View style={styles.row2}>
          <Pressable
            accessibilityRole="button"
            disabled={task.busy || loadingQuiz}
            onPress={startQuiz}
            style={({ pressed }) => [
              styles.halfBtn,
              { backgroundColor: cardBg },
              pressed && styles.pressed,
            ]}
          >
            {loadingQuiz ? (
              <ActivityIndicator size="small" color={p.ink} />
            ) : (
              <>
                <Brain size={18} weight="fill" color={p.accent} />
                <Text style={[styles.rowActionText, { color: p.ink }]}>
                  Làm lại
                </Text>
              </>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={task.busy}
            onPress={() => {
              void task.run(async () => {
                await deleteMbtiResult(api);
                setPersonality(null);
                await onReload();
              });
            }}
            style={({ pressed }) => [
              styles.halfBtn,
              { backgroundColor: cardBg },
              pressed && styles.pressed,
            ]}
          >
            <Trash size={18} weight="fill" color={p.error} />
            <Text style={[styles.rowActionText, { color: p.error }]}>
              Xoá kết quả
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!taking) {
    return (
      <View style={styles.root}>
        <View style={[styles.heroCard, { backgroundColor: cardBg }]}>
          <View style={[styles.iconCircle, { backgroundColor: inputBg }]}>
            <Brain size={28} weight="fill" color={p.accent} />
          </View>
          <Text style={[styles.heroTitle, { color: p.ink }]}>
            Khám phá mã tính cách MBTI
          </Text>
          <Text style={[styles.heroDesc, { color: mutedFg }]}>
            Trả lời nhanh 28 câu hỏi để gắn mã tính cách lên hồ sơ (chỉ mang
            tính tham khảo giao tiếp).
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={loadingQuiz || task.busy}
            onPress={startQuiz}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: p.primary },
              pressed && styles.pressed,
            ]}
          >
            {loadingQuiz ? (
              <ActivityIndicator size="small" color={p.onPrimary} />
            ) : (
              <Text style={[styles.primaryText, { color: p.onPrimary }]}>
                Bắt đầu trắc nghiệm
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  const q = quiz?.questions[idx];
  const total = quiz?.questions.length ?? 28;
  const answered = Object.keys(answers).length;
  const pct = Math.round(((idx + 1) / total) * 100);

  return (
    <View style={styles.root}>
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardLabel, { color: mutedFg }]}>
          {`Câu ${idx + 1}/${total} · Đã trả lời ${answered}/${total}`}
        </Text>
        <View style={[styles.progressTrack, { backgroundColor: inputBg }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: p.primary, width: `${pct}%` },
            ]}
          />
        </View>
        {q && (
          <>
            <Text style={[styles.questionText, { color: p.ink }]}>
              {q.prompt}
            </Text>
            {(['A', 'B'] as const).map(opt => {
              const selected = answers[q.id] === opt;
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="button"
                  onPress={() => {
                    const next = { ...answers, [q.id]: opt };
                    setAnswers(next);
                    if (idx < total - 1) {
                      setIdx(i => i + 1);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.optionTile,
                    { backgroundColor: selected ? p.primary : inputBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionTileText,
                      { color: selected ? '#FFFFFF' : p.ink },
                    ]}
                  >
                    {opt === 'A' ? q.optionA : q.optionB}
                  </Text>
                </Pressable>
              );
            })}
          </>
        )}
      </View>

      <View style={styles.row2}>
        <Pressable
          accessibilityRole="button"
          disabled={idx === 0}
          onPress={() => setIdx(i => Math.max(0, i - 1))}
          style={({ pressed }) => [
            styles.halfBtn,
            { backgroundColor: cardBg },
            pressed && styles.pressed,
            idx === 0 && styles.disabled,
          ]}
        >
          <Text style={[styles.rowActionText, { color: p.ink }]}>Câu trước</Text>
        </Pressable>
        {answered === total && quiz ? (
          <Pressable
            accessibilityRole="button"
            disabled={task.busy}
            onPress={() => {
              void task.run(async () => {
                const list = quiz.questions.map(item => ({
                  questionId: item.id,
                  choice: answers[item.id] ?? 'A',
                }));
                const res = await submitMbtiQuiz(api, list, true);
                setPersonality(res);
                setTaking(false);
                await onReload();
              });
            }}
            style={({ pressed }) => [
              styles.halfBtn,
              { backgroundColor: p.primary },
              pressed && styles.pressed,
            ]}
          >
            {task.busy ? (
              <ActivityIndicator size="small" color={p.onPrimary} />
            ) : (
              <Text style={[styles.rowActionText, { color: p.onPrimary }]}>
                Xem kết quả
              </Text>
            )}
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setTaking(false)}
            style={({ pressed }) => [
              styles.halfBtn,
              { backgroundColor: cardBg },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.rowActionText, { color: mutedFg }]}>Huỷ</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function GateSheetContent({
  api,
  question,
  answer,
  hasGate,
  busy,
  onLoaded,
  onChangeQuestion,
  onChangeAnswer,
  onClear,
}: {
  api: Api;
  question: string;
  answer: string;
  hasGate: boolean;
  busy: boolean;
  onLoaded: (q: string, a: string) => void;
  onChangeQuestion: (text: string) => void;
  onChangeAnswer: (text: string) => void;
  onClear: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#222530' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  useEffect(() => {
    let active = true;
    void getLikeGate(api)
      .then(data => {
        if (active && data) {
          onLoaded(data.question, data.answer);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  return (
    <View style={styles.root}>
      <Text style={[styles.hint, { color: mutedFg }]}>
        Người khác cần trả lời đúng câu hỏi này trước khi Thích bạn.
      </Text>

      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Field
          label="Câu hỏi của bạn"
          value={question}
          pill
          borderless
          backgroundColor={inputBg}
          editable={!busy}
          onChangeText={onChangeQuestion}
        />
        <Field
          label="Đáp án đúng (bí mật)"
          value={answer}
          pill
          borderless
          backgroundColor={inputBg}
          editable={!busy}
          onChangeText={onChangeAnswer}
        />
      </View>

      <View style={[styles.card, { backgroundColor: cardBg }]}>
        <Text style={[styles.cardLabel, { color: mutedFg }]}>
          Gợi ý câu hỏi nhanh
        </Text>
        <View style={styles.optionList}>
          {GATE_STARTERS.map(item => (
            <Pressable
              key={item}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onChangeQuestion(item)}
              style={({ pressed }) => [
                styles.starterRow,
                { backgroundColor: inputBg },
                pressed && styles.pressed,
              ]}
            >
              <Question size={16} weight="fill" color={p.accent} />
              <Text style={[styles.starterText, { color: p.ink }]}>{item}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {hasGate && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onClear}
          style={({ pressed }) => [
            styles.rowAction,
            { backgroundColor: cardBg },
            pressed && styles.pressed,
          ]}
        >
          <Trash size={18} weight="fill" color={p.error} />
          <Text style={[styles.rowActionText, { color: p.error }]}>
            Tắt câu hỏi trước khi thích
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export { Smiley };

const styles = StyleSheet.create({
  root: { gap: 14, paddingTop: 4 },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  card: { borderRadius: 20, padding: 16, gap: 12 },
  cardLabel: { fontFamily: fonts.strong, fontSize: 13 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  moodCard: {
    width: '48.2%',
    minHeight: 108,
    borderRadius: 18,
    padding: 14,
    justifyContent: 'space-between',
    gap: 10,
  },
  moodLabel: { fontFamily: fonts.strong, fontSize: 13.5, lineHeight: 19 },
  rowAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  rowActionText: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mbtiBadge: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  mbtiCode: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  heroTitle: { fontFamily: fonts.strong, fontSize: 17, textAlign: 'center' },
  heroDesc: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  traitPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  traitText: { fontFamily: fonts.strong, fontSize: 12.5 },
  row2: { flexDirection: 'row', gap: 10 },
  halfBtn: {
    flex: 1,
    height: 46,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtn: {
    height: 46,
    alignSelf: 'stretch',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: fonts.strong, fontSize: 14.5, includeFontPadding: false },
  progressTrack: { height: 4, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  questionText: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 22 },
  optionTile: { padding: 14, borderRadius: 14 },
  optionTileText: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 20 },
  optionList: { gap: 8 },
  starterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  starterText: { flex: 1, fontFamily: fonts.body, fontSize: 13.5 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
});
