import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Api } from '../../../shared/api';
import {
  Button,
  Choice,
  Feedback,
  Field,
  Panel,
  Title,
  confirmAction,
  useTask,
  type Task,
} from '../../../shared/ui';
import { endMatch } from '../../matches/matchesApi';
import { blockUser, submitReport } from '../safetyApi';

export function SafetyActions({
  api,
  targetId,
  targetName,
  matchId,
  onEnded,
  task: sharedTask,
}: {
  api: Api;
  targetId: string;
  targetName: string;
  matchId?: string;
  onEnded: () => void;
  task?: Task;
}) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('other');
  const [detail, setDetail] = useState('');
  const ownTask = useTask();
  const task = sharedTask ?? ownTask;

  return (
    <Panel style={styles.actionPanel}>
      <Title>{`An toàn · ${targetName}`}</Title>
      <Feedback task={task} />
      <View style={styles.actionsList}>
        {matchId && (
          <Button
            label="Hủy ghép đôi"
            disabled={task.busy}
            onPress={() =>
              confirmAction(
                'Hủy ghép đôi?',
                'Kết nối kết thúc, không tự khôi phục; không gửi/đọc tiếp chat.',
                () => {
                  void task.run(async () => {
                    await endMatch(api, matchId);
                    onEnded();
                  });
                },
              )
            }
          />
        )}
        <Button
          label="Chặn người này"
          disabled={task.busy}
          onPress={() =>
            confirmAction(
              'Chặn người này?',
              'Kết nối kết thúc. Bỏ chặn không khôi phục kết nối cũ.',
              () => {
                void task.run(async () => {
                  await blockUser(api, targetId);
                  onEnded();
                });
              },
            )
          }
        />
        <Button
          compact
          label={reporting ? 'Đóng form báo cáo' : 'Báo cáo'}
          onPress={() => setReporting(value => !value)}
        />
      </View>
      {reporting && (
        <View style={styles.reportForm}>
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
            label="Gửi báo cáo"
            primary
            disabled={task.busy || !reason.trim()}
            onPress={() =>
              task.run(async () => {
                const result = await submitReport(api, {
                  targetUserId: targetId,
                  reasonCode: reason,
                  detail,
                  ...(matchId ? { matchId } : {}),
                });
                task.setNotice(
                  `Đã gửi. Mã tiếp nhận: ${result.data.id}. Báo cáo của bạn sẽ được xem xét.`,
                );
              })
            }
          />
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  actionPanel: { padding: 18, gap: 14, borderRadius: 20 },
  actionsList: { gap: 10 },
  reportForm: { gap: 12, marginTop: 6 },
});
