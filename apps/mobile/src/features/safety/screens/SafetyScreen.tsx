import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Api } from '../../../shared/api';
import { EmptyState } from '../../../shared/brand';
import {
  Button,
  Feedback,
  Label,
  Page,
  Title,
  useTask,
} from '../../../shared/ui';
import { BlockedUserRow } from '../components/BlockedUserRow';
import { getBlockedUsers, unblockUser } from '../safetyApi';

export { SafetyActions } from '../components/SafetyActions';

export default function Safety({
  api,
  onBack,
}: {
  api: Api;
  onBack?: () => void;
}) {
  const [blocked, setBlocked] = useState<
    { targetUserId: string; displayName?: string }[]
  >([]);
  const task = useTask();
  const [loaded, setLoaded] = useState(false);
  const epoch = useRef(0);

  const load = useCallback(async () => {
    const requestEpoch = epoch.current;
    const result = await getBlockedUsers(api);
    if (requestEpoch !== epoch.current) {
      return;
    }
    setBlocked(result);
    setLoaded(true);
  }, [api]);

  useEffect(() => {
    setBlocked([]);
    setLoaded(false);
    void task.run(load);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void task.run(load);
      }
    });
    return () => {
      epoch.current += 1;
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  return (
    <Page>
      <View style={styles.headerBlock}>
        {onBack && <Button compact label="Quay lại Hồ sơ" onPress={onBack} />}
        <Title>An toàn</Title>
        <Label muted>
          Bạn quyết định ai có thể kết nối với mình. Người bị chặn sẽ không thể
          tiếp tục trò chuyện hoặc xuất hiện trong khám phá của bạn.
        </Label>
      </View>

      <Feedback task={task} />

      <Button
        compact
        label="Tải lại danh sách chặn"
        disabled={task.busy}
        onPress={() => task.run(load)}
      />

      {!blocked.length && loaded && !task.busy && !task.error && (
        <View style={styles.emptyWrap}>
          <EmptyState
            title="Không gian của bạn, lựa chọn của bạn"
            detail="Bạn chưa chặn ai. Có thể quản lý những người bị chặn tại đây bất cứ lúc nào."
          />
        </View>
      )}

      {blocked.length > 0 && (
        <View style={styles.blockedList}>
          {blocked.map(item => (
            <BlockedUserRow
              key={item.targetUserId}
              displayName={item.displayName}
              targetUserId={item.targetUserId}
              busy={task.busy}
              onUnblock={() =>
                task.run(async () => {
                  await unblockUser(api, item.targetUserId);
                  await load();
                  task.setNotice('Đã bỏ chặn. Kết nối cũ vẫn kết thúc.');
                })
              }
            />
          ))}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 6, marginBottom: 4 },
  emptyWrap: { paddingVertical: 12 },
  blockedList: { gap: 10 },
});
