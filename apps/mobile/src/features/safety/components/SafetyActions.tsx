import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Flag,
  Prohibit,
  ShieldWarning,
  UserMinus,
} from 'phosphor-react-native';
import { Api } from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Feedback,
  Field,
  Palette,
  useSemanticColors,
  useTask,
  type Task,
} from '../../../shared/ui';
import { endMatch } from '../../matches/matchesApi';
import { blockUser, submitReport } from '../safetyApi';
import { SafetyConfirmSheet } from './SafetyActionSheets';

const REPORT_REASONS: ReadonlyArray<[string, string]> = [
  ['spam', 'Tin rác'],
  ['harassment', 'Quấy rối'],
  ['unsafe', 'Không an toàn'],
  ['other', 'Khác'],
];

export function SafetyActions({
  api,
  targetId,
  targetName,
  matchId,
  onEnded,
  task: sharedTask,
  compact = false,
}: {
  api: Api;
  targetId: string;
  targetName: string;
  matchId?: string;
  onEnded: () => void;
  task?: Task;
  compact?: boolean;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('other');
  const [detail, setDetail] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<{
    kind: 'unmatch' | 'block';
    targetId: string;
    targetName: string;
    matchId?: string;
    onEnded: () => void;
  } | null>(null);
  const ownTask = useTask();
  const task = sharedTask ?? ownTask;

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const rowBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#A5AAB8' : p.muted;

  const triggerUnmatch = () =>
    setPendingConfirm({
      kind: 'unmatch',
      targetId,
      targetName,
      matchId,
      onEnded,
    });

  const triggerBlock = () =>
    setPendingConfirm({
      kind: 'block',
      targetId,
      targetName,
      matchId,
      onEnded,
    });

  const handleConfirm = () => {
    const captured = pendingConfirm;
    if (!captured) return;
    void task.run(async () => {
      if (captured.kind === 'unmatch') {
        if (!captured.matchId) return;
        await endMatch(api, captured.matchId);
      } else {
        await blockUser(api, captured.targetId);
      }
      setPendingConfirm(null);
      captured.onEnded();
    });
  };

  const submit = () => {
    void task.run(async () => {
      const result = await submitReport(api, {
        targetUserId: targetId,
        reasonCode: reason,
        detail,
        ...(matchId ? { matchId } : {}),
      });
      task.setNotice(
        `Đã gửi. Mã tiếp nhận: ${result.data.id}. Báo cáo của bạn sẽ được xem xét.`,
      );
      setReporting(false);
      setDetail('');
    });
  };

  if (compact && !reporting) {
    return (
      <View style={styles.compactWrap}>
        <View style={styles.compactRow}>
          {matchId && (
            <Button
              compact
              pill
              label="Hủy ghép đôi"
              disabled={task.busy}
              onPress={triggerUnmatch}
            />
          )}
          <Button
            compact
            pill
            secondary
            label="Chặn người này"
            disabled={task.busy}
            onPress={triggerBlock}
          />
          <Button
            compact
            pill
            secondary
            label="Báo cáo"
            onPress={() => setReporting(true)}
          />
        </View>
        <SafetyConfirmSheet
          kind={pendingConfirm?.kind ?? null}
          targetName={pendingConfirm?.targetName ?? targetName}
          busy={task.busy}
          onClose={() => setPendingConfirm(null)}
          onConfirm={handleConfirm}
        />
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: cardBg }]}>
      <View style={styles.eyebrowRow}>
        <ShieldWarning size={16} weight="fill" color={mutedFg} />
        <Text style={[styles.eyebrowText, { color: mutedFg }]}>
          {`An toàn · ${targetName}`}
        </Text>
      </View>

      <Feedback task={task} />

      <View style={styles.actionsList}>
        {matchId && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hủy ghép đôi"
            disabled={task.busy}
            onPress={triggerUnmatch}
            style={({ pressed }) => [
              styles.actionRow,
              { backgroundColor: rowBg },
              pressed && styles.pressed,
            ]}
          >
            <UserMinus size={18} weight="fill" color={p.ink} />
            <Text style={[styles.actionText, { color: p.ink }]}>
              Hủy ghép đôi
            </Text>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Chặn người này"
          disabled={task.busy}
          onPress={triggerBlock}
          style={({ pressed }) => [
            styles.actionRow,
            { backgroundColor: rowBg },
            pressed && styles.pressed,
          ]}
        >
          <Prohibit size={18} weight="fill" color={p.error} />
          <Text style={[styles.actionText, { color: p.error }]}>
            Chặn người này
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={reporting ? 'Đóng form báo cáo' : 'Báo cáo'}
          onPress={() => setReporting(value => !value)}
          style={({ pressed }) => [
            styles.actionRow,
            { backgroundColor: rowBg },
            pressed && styles.pressed,
          ]}
        >
          <Flag size={18} weight="fill" color={p.accent} />
          <Text style={[styles.actionText, { color: p.ink }]}>
            {reporting ? 'Đóng form báo cáo' : 'Báo cáo'}
          </Text>
        </Pressable>
      </View>

      {reporting && (
        <View style={styles.reportForm}>
          <Text style={[styles.formLabel, { color: mutedFg }]}>
            Lý do báo cáo
          </Text>
          <View style={styles.reasonWrap}>
            {REPORT_REASONS.map(([code, label]) => {
              const active = reason === code;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active, disabled: task.busy }}
                  disabled={task.busy}
                  onPress={() => setReason(code)}
                  style={({ pressed }) => [
                    styles.reasonPill,
                    { backgroundColor: active ? p.primary : rowBg },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      { color: active ? p.onPrimary : p.ink },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Field
            label="Chi tiết báo cáo"
            multiline
            pill
            borderless
            backgroundColor={rowBg}
            value={detail}
            onChangeText={setDetail}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi báo cáo"
            disabled={task.busy || !reason.trim()}
            onPress={submit}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor:
                  task.busy || !reason.trim() ? rowBg : p.primary,
              },
              pressed && styles.pressed,
            ]}
          >
            {task.busy ? (
              <ActivityIndicator size="small" color={p.muted} />
            ) : (
              <Text
                style={[
                  styles.submitText,
                  { color: !reason.trim() ? p.muted : p.onPrimary },
                ]}
              >
                Gửi báo cáo
              </Text>
            )}
          </Pressable>
        </View>
      )}

      <SafetyConfirmSheet
        kind={pendingConfirm?.kind ?? null}
        targetName={pendingConfirm?.targetName ?? targetName}
        busy={task.busy}
        onClose={() => setPendingConfirm(null)}
        onConfirm={handleConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eyebrowText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  compactWrap: { paddingVertical: 2 },
  compactRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionsList: { gap: 10 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  actionText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  reportForm: {
    gap: 10,
    marginTop: 4,
  },
  formLabel: {
    fontFamily: fonts.strong,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  reasonWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  reasonText: {
    fontFamily: fonts.strong,
    fontSize: 13,
    includeFontPadding: false,
  },
  submitBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontFamily: fonts.strong,
    fontSize: 14.5,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
});
