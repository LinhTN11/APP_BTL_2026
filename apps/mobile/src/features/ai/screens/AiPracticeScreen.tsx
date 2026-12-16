import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Api,
  type AiPracticePersona,
  type AiPracticeSession,
  type AiUnmatchInsightsResult,
} from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Chip,
  Feedback,
  Field,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
  confirmAction,
  useTask,
} from '../../../shared/ui';
import {
  createPracticeSession,
  deletePracticeSession,
  getPracticePersonas,
  getPracticeSessions,
  getUnmatchInsights,
  sendPracticeMessage,
} from '../aiApi';

export default function AiPracticeScreen({
  api,
  onBack,
}: {
  api: Api;
  onBack?: () => void;
}) {
  const p = React.useContext(Palette);
  const task = useTask();
  const [notice, setNotice] = useState(
    'Các nhân vật luyện tập đều là AI hư cấu, tách biệt hoàn toàn với người dùng thật.',
  );
  const [personas, setPersonas] = useState<AiPracticePersona[]>([]);
  const [sessions, setSessions] = useState<AiPracticeSession[]>([]);
  const [activeSession, setActiveSession] = useState<AiPracticeSession | null>(
    null,
  );
  const [draft, setDraft] = useState('');
  const [insightsConsent, setInsightsConsent] = useState(false);
  const [insights, setInsights] = useState<AiUnmatchInsightsResult | null>(
    null,
  );

  const loadAll = useCallback(async () => {
    const [personaData, sessionList] = await Promise.all([
      getPracticePersonas(api),
      getPracticeSessions(api),
    ]);
    setNotice(personaData.notice);
    setPersonas(personaData.personas);
    setSessions(sessionList);
    setActiveSession(prev =>
      prev ? sessionList.find(s => s.id === prev.id) ?? null : null,
    );
  }, [api]);

  useEffect(() => {
    void task.run(loadAll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAll]);

  const startSession = (personaId: string) =>
    task.run(async () => {
      const created = await createPracticeSession(api, personaId);
      setSessions(prev => [...prev, created]);
      setActiveSession(created);
    });

  const sendMessage = () =>
    task.run(async () => {
      if (!activeSession || !draft.trim()) {
        return;
      }
      const turn = await sendPracticeMessage(api, activeSession.id, draft.trim());
      setDraft('');
      setActiveSession(prev =>
        prev && prev.id === turn.sessionId
          ? {
              ...prev,
              messages: [...prev.messages, turn.userMessage, turn.assistantMessage],
            }
          : prev,
      );
      setSessions(prev =>
        prev.map(s =>
          s.id === turn.sessionId
            ? {
                ...s,
                messages: [
                  ...s.messages,
                  turn.userMessage,
                  turn.assistantMessage,
                ],
              }
            : s,
        ),
      );
    });

  const removeSession = (sessionId: string) => {
    confirmAction(
      'Xóa phiên luyện tập?',
      'Lịch sử hội thoại giả lập này sẽ bị xóa.',
      () => {
        void task.run(async () => {
          await deletePracticeSession(api, sessionId);
          setSessions(prev => prev.filter(s => s.id !== sessionId));
          if (activeSession?.id === sessionId) {
            setActiveSession(null);
          }
          task.setNotice('Đã xóa phiên luyện tập AI.');
        });
      },
    );
  };

  const loadInsights = () =>
    task.run(async () => {
      if (!insightsConsent) {
        return;
      }
      const res = await getUnmatchInsights(api);
      setInsights(res);
    });

  if (activeSession) {
    return (
      <Page>
        <View style={styles.header}>
          <Button
            compact
            label="Quay lại danh sách phiên"
            onPress={() => setActiveSession(null)}
          />
          <View style={styles.rowBetween}>
            <Title>{activeSession.personaName}</Title>
            <Chip label="AI giả lập" selected />
          </View>
          <Label muted>
            Phòng luyện tập hư cấu · Không gửi tin nhắn đến người dùng thật.
          </Label>
        </View>

        <Feedback task={task} />

        <View style={styles.chatList}>
          {activeSession.messages.map(msg => {
            const isUser = msg.role === 'user';
            return (
              <Panel
                key={msg.id}
                style={[
                  styles.bubble,
                  isUser
                    ? { backgroundColor: p.soft, alignSelf: 'flex-end' }
                    : { backgroundColor: p.surface, alignSelf: 'flex-start' },
                ]}
              >
                <Text style={[styles.roleTag, { color: p.muted }]}>
                  {isUser ? 'Bạn' : `${activeSession.personaName} (AI)`}
                </Text>
                <Text style={[styles.msgText, { color: p.ink }]}>
                  {msg.text}
                </Text>
              </Panel>
            );
          })}
        </View>

        <Panel style={styles.composerCard}>
          <Field
            label="Nhập câu luyện tập"
            value={draft}
            editable={!task.busy}
            multiline
            onChangeText={setDraft}
          />
          <View style={styles.rowGap}>
            <Button
              pill
              primary
              label="Gửi tin luyện tập"
              disabled={task.busy || !draft.trim()}
              onPress={sendMessage}
            />
            <Button
              compact
              pill
              secondary
              label="Xóa phiên này"
              disabled={task.busy}
              onPress={() => removeSession(activeSession.id)}
            />
          </View>
        </Panel>
      </Page>
    );
  }

  return (
    <Page>
      <View style={styles.header}>
        {onBack && <Button compact label="Quay lại" onPress={onBack} />}
        <View style={styles.rowBetween}>
          <Title>Phòng luyện tập AI</Title>
          <Chip label="S49 · AI giả lập" selected />
        </View>
        <Label muted>{notice}</Label>
      </View>

      <Feedback task={task} />

      <SectionHeader
        title="Chọn nhân vật luyện tập"
        subtitle="Bắt đầu cuộc trò chuyện thử mới"
      />
      <View style={styles.sectionList}>
        {personas.map(persona => (
          <Panel key={persona.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                {persona.name}
              </Text>
              <Chip label="AI" />
            </View>
            <Label muted>{persona.role}</Label>
            <Label>"{persona.opener}"</Label>
            <Button
              compact
              pill
              primary
              label={`Luyện tập với ${persona.name}`}
              disabled={task.busy}
              onPress={() => startSession(persona.id)}
            />
          </Panel>
        ))}
      </View>

      <SectionHeader
        title="Phiên luyện tập của bạn"
        subtitle="Tiếp tục hoặc xóa các phiên đã lưu"
        action={
          <Button
            compact
            pill
            label="Tải lại"
            disabled={task.busy}
            onPress={() => task.run(loadAll)}
          />
        }
      />
      {!sessions.length && !task.busy ? (
        <EmptyState
          title="Chưa có phiên luyện tập nào"
          detail="Chọn một nhân vật AI ở trên để bắt đầu luyện tập mở lời."
        />
      ) : (
        <View style={styles.sectionList}>
          {sessions.map(session => (
            <Panel key={session.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: p.ink }]}>
                  {session.personaName}
                </Text>
                <Chip label={`${session.messages.length} tin nhắn`} />
              </View>
              <Text
                style={[styles.previewText, { color: p.muted }]}
                numberOfLines={2}
              >
                {session.messages.at(-1)?.text ?? ''}
              </Text>
              <View style={styles.rowActions}>
                <View style={styles.flex1}>
                  <Button
                    compact
                    pill
                    primary
                    label="Mở phiên"
                    onPress={() => setActiveSession(session)}
                  />
                </View>
                <View style={styles.flex1}>
                  <Button
                    compact
                    pill
                    secondary
                    label="Xóa"
                    disabled={task.busy}
                    onPress={() => removeSession(session.id)}
                  />
                </View>
              </View>
            </Panel>
          ))}
        </View>
      )}

      <SectionHeader
        title="Phân tích xu hướng hủy kết nối"
        subtitle="Gợi ý cải thiện từ lý do ẩn danh bạn đã ghi nhận"
      />
      <Panel style={styles.card}>
        <Checkbox
          label="Tôi đồng ý phân tích thống kê lý do hủy kết nối ẩn danh của tôi"
          checked={insightsConsent}
          disabled={task.busy}
          onChange={() => setInsightsConsent(v => !v)}
        />
        <Button
          compact
          pill
          secondary
          label="Xem gợi ý cải thiện"
          disabled={task.busy || !insightsConsent}
          onPress={loadInsights}
        />
        {insights && (
          <View style={styles.insightBox}>
            <Label muted>
              Mẫu phân tích: {insights.sampleSize} · Chế độ: {insights.mode}
            </Label>
            {insights.insights.map((line, index) => (
              <Label key={index}>• {line}</Label>
            ))}
          </View>
        )}
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: 8 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionList: { gap: 12 },
  card: { padding: 16, borderRadius: 20, gap: 10 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15 },
  rowActions: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  chatList: { gap: 10 },
  bubble: {
    maxWidth: '88%',
    padding: 14,
    borderRadius: 18,
    gap: 4,
  },
  roleTag: { fontFamily: fonts.strong, fontSize: 11 },
  msgText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  previewText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  composerCard: { padding: 16, borderRadius: 20, gap: 10 },
  rowGap: { gap: 8 },
  insightBox: { gap: 6, paddingTop: 6 },
});
