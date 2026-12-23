import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import {
  Api,
  type AccountStatusSummary,
  type ContactBlockItem,
  type ReportSummary,
  type SafetyContentCheckResult,
  type SafetyKeywordItem,
  type SafetyResources,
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
  useTask,
} from '../../../shared/ui';
import { BlockedUserRow } from '../components/BlockedUserRow';
import {
  addContactBlocks,
  addSafetyKeyword,
  checkSafetyContent,
  deleteContactBlock,
  deleteSafetyKeyword,
  getAccountStatus,
  getBlockedUsers,
  getContactBlocks,
  getMyReports,
  getSafetyKeywords,
  getSafetyResources,
  submitAccountAppeal,
  unblockUser,
} from '../safetyApi';

export { SafetyActions } from '../components/SafetyActions';

export default function Safety({
  api,
  onBack,
}: {
  api: Api;
  onBack?: () => void;
}) {
  const p = React.useContext(Palette);
  const [blocked, setBlocked] = useState<
    { targetUserId: string; displayName?: string }[]
  >([]);
  const [resources, setResources] = useState<SafetyResources | null>(null);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [contactBlocks, setContactBlocks] = useState<ContactBlockItem[]>([]);

  const [checkText, setCheckText] = useState('');
  const [checkUseAi, setCheckUseAi] = useState(false);
  const [checkConsent, setCheckConsent] = useState(false);
  const [checkResult, setCheckResult] =
    useState<SafetyContentCheckResult | null>(null);

  const [contactPhone, setContactPhone] = useState('');
  const [contactLabel, setContactLabel] = useState('');
  const [contactConsent, setContactConsent] = useState(false);

  const [keywords, setKeywords] = useState<SafetyKeywordItem[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [accountStatus, setAccountStatus] =
    useState<AccountStatusSummary | null>(null);
  const [appealText, setAppealText] = useState('');
  const [section, setSection] = useState<
    'all' | 'guides' | 'blocks' | 'reports'
  >('all');

  const task = useTask();
  const [loaded, setLoaded] = useState(false);
  const epoch = useRef(0);

  const load = useCallback(async () => {
    const requestEpoch = epoch.current;
    const [
      blockedList,
      resData,
      reportList,
      contactList,
      keywordList,
      statusData,
    ] = await Promise.all([
      getBlockedUsers(api),
      getSafetyResources(api).catch(() => null),
      getMyReports(api).catch(() => [] as ReportSummary[]),
      getContactBlocks(api).catch(() => [] as ContactBlockItem[]),
      getSafetyKeywords(api).catch(() => [] as SafetyKeywordItem[]),
      getAccountStatus(api).catch(() => null),
    ]);
    if (requestEpoch !== epoch.current) {
      return;
    }
    setBlocked(blockedList);
    setResources(resData);
    setReports(reportList);
    setContactBlocks(contactList);
    setKeywords(keywordList);
    setAccountStatus(statusData);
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

  const handleContentCheck = () =>
    task.run(async () => {
      if (!checkText.trim()) {
        return;
      }
      const res = await checkSafetyContent(
        api,
        checkText.trim(),
        checkUseAi,
        checkConsent,
      );
      setCheckResult(res);
    });

  const handleAddContactBlock = () =>
    task.run(async () => {
      if (!contactPhone.trim() || !contactConsent) {
        return;
      }
      const res = await addContactBlocks(api, [
        {
          phone: contactPhone.trim(),
          label: contactLabel.trim() || undefined,
        },
      ]);
      setContactPhone('');
      setContactLabel('');
      await load();
      task.setNotice(res.notice);
    });

  return (
    <Page>
      <View style={styles.headerBlock}>
        {onBack && <Button compact label="Quay lại Hồ sơ" onPress={onBack} />}
        <Title>Trung tâm an toàn</Title>
        <Label muted>
          Bạn quyết định ai có thể kết nối với mình. Xem hướng dẫn an toàn,
          kiểm tra nội dung đáng ngờ và quản lý danh sách chặn.
        </Label>
      </View>

      <View style={styles.tabRow}>
        {(
          [
            ['all', 'Tất cả'],
            ['guides', 'An toàn & AI'],
            ['blocks', 'Chặn & Từ khóa'],
            ['reports', 'Báo cáo'],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            compact
            pill
            primary={section === key}
            secondary={section !== key}
            label={label}
            onPress={() => setSection(key)}
          />
        ))}
      </View>

      <Feedback task={task} />

      <Button
        compact
        label="Tải lại Trung tâm an toàn"
        disabled={task.busy}
        onPress={() => task.run(load)}
      />

      {(section === 'all' || section === 'guides') && resources && (
        <View style={styles.section}>
          <SectionHeader
            title="Hướng dẫn an toàn"
            subtitle="Cập nhật từ máy chủ"
          />
          {resources.guides.map(guide => (
            <Panel key={guide.id} style={styles.card}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                {guide.title}
              </Text>
              <Label muted>{guide.summary}</Label>
              {guide.tips.map((tip, idx) => (
                <Label key={idx}>• {tip}</Label>
              ))}
            </Panel>
          ))}
          <Panel style={styles.card}>
            <Text style={[styles.cardTitle, { color: p.ink }]}>
              Dấu hiệu cảnh báo cần chú ý
            </Text>
            {resources.redFlags.map((flag, idx) => (
              <Label key={idx}>• {flag}</Label>
            ))}
            <Label muted>{resources.disclaimer}</Label>
          </Panel>
        </View>
      )}

      {(section === 'all' || section === 'guides') && (
        <>
          <SectionHeader
            title="Kiểm tra nội dung đáng ngờ"
            subtitle="Phân tích theo bộ quy tắc an toàn hoặc AI (có consent)"
          />
          <Panel style={styles.card}>
            <Field
              label="Dán nội dung tin nhắn cần kiểm tra"
              value={checkText}
              editable={!task.busy}
              multiline
              onChangeText={setCheckText}
            />
            <Checkbox
              label="Kết hợp phân tích AI (tuỳ chọn)"
              checked={checkUseAi}
              disabled={task.busy}
              onChange={() => setCheckUseAi(v => !v)}
            />
            {checkUseAi && (
              <Checkbox
                label="Tôi đồng ý gửi đoạn văn bản này để AI kiểm tra rủi ro"
                checked={checkConsent}
                disabled={task.busy}
                onChange={() => setCheckConsent(v => !v)}
              />
            )}
            <Button
              compact
              pill
              primary
              label="Kiểm tra nội dung"
              disabled={
                task.busy || !checkText.trim() || (checkUseAi && !checkConsent)
              }
              onPress={handleContentCheck}
            />
            {checkResult && (
              <View style={styles.resultBox}>
                <View style={styles.rowBetween}>
                  <Chip
                    label={
                      checkResult.flagged
                        ? `Cảnh báo: ${checkResult.severity.toUpperCase()}`
                        : 'Chưa thấy rủi ro rõ rệt'
                    }
                    selected={checkResult.flagged}
                  />
                  <Label muted>Chế độ: {checkResult.mode}</Label>
                </View>
                {checkResult.reasons.map((reason, idx) => (
                  <Label key={idx}>• {reason}</Label>
                ))}
                <Label muted>{checkResult.guidance}</Label>
              </View>
            )}
          </Panel>
        </>
      )}

      {(section === 'all' || section === 'blocks') && (
        <>
          <SectionHeader
            title="Danh sách chặn tài khoản"
            subtitle="Người bị chặn không thể nhắn tin hoặc xuất hiện trong khám phá"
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

          <SectionHeader
            title="Chặn liên hệ theo số điện thoại"
            subtitle="Chỉ lưu mã băm một chiều theo consent; không lưu số thô"
          />
          <Panel style={styles.card}>
            <Field
              label="Số điện thoại (VD: 0901234567 hoặc +84901234567)"
              value={contactPhone}
              editable={!task.busy}
              onChangeText={setContactPhone}
            />
            <Field
              label="Nhãn gợi nhớ (tuỳ chọn)"
              value={contactLabel}
              editable={!task.busy}
              onChangeText={setContactLabel}
            />
            <Checkbox
              label="Tôi đồng ý băm một chiều số điện thoại này để chặn liên hệ"
              checked={contactConsent}
              disabled={task.busy}
              onChange={() => setContactConsent(v => !v)}
            />
            <Button
              compact
              pill
              secondary
              label="Thêm chặn liên hệ"
              disabled={task.busy || !contactPhone.trim() || !contactConsent}
              onPress={handleAddContactBlock}
            />
            {contactBlocks.map(item => (
              <View
                key={item.id}
                style={[styles.contactRow, { borderColor: p.border }]}
              >
                <View style={styles.flex1}>
                  <Label>{item.label ?? 'Liên hệ đã chặn'}</Label>
                  <Label muted>Mã băm: {item.hashPrefix}…</Label>
                </View>
                <Button
                  compact
                  label="Xóa"
                  disabled={task.busy}
                  onPress={() =>
                    task.run(async () => {
                      await deleteContactBlock(api, item.id);
                      await load();
                      task.setNotice('Đã xóa mục chặn liên hệ.');
                    })
                  }
                />
              </View>
            ))}
          </Panel>

          <SectionHeader
            title="Từ khóa cá nhân"
            subtitle="Tin nhắn đến chứa các từ khóa này sẽ được ẩn tự động để bạn chủ động chọn xem"
          />
          <Panel style={styles.card}>
            <Field
              label="Thêm từ khóa muốn hạn chế"
              value={newKeyword}
              editable={!task.busy}
              onChangeText={setNewKeyword}
            />
            <Button
              compact
              pill
              secondary
              label="Thêm từ khóa"
              disabled={task.busy || !newKeyword.trim()}
              onPress={() =>
                task.run(async () => {
                  await addSafetyKeyword(api, newKeyword.trim());
                  setNewKeyword('');
                  await load();
                  task.setNotice('Đã thêm từ khóa cá nhân.');
                })
              }
            />
            {keywords.map(item => (
              <View
                key={item.id}
                style={[styles.contactRow, { borderColor: p.border }]}
              >
                <View style={styles.flex1}>
                  <Label>{item.keyword}</Label>
                </View>
                <Button
                  compact
                  label="Xóa"
                  disabled={task.busy}
                  onPress={() =>
                    task.run(async () => {
                      await deleteSafetyKeyword(api, item.id);
                      await load();
                      task.setNotice('Đã xóa từ khóa cá nhân.');
                    })
                  }
                />
              </View>
            ))}
          </Panel>
        </>
      )}

      {(section === 'all' || section === 'reports') && accountStatus && (
        <>
          <SectionHeader
            title="Trạng thái tài khoản & Khiếu nại"
            subtitle="Kiểm tra giới hạn tài khoản từ máy chủ"
          />
          <Panel style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                Trạng thái: {accountStatus.restricted ? 'Bị hạn chế' : 'Bình thường'}
              </Text>
              <Chip
                label={accountStatus.accountStatus}
                selected={!accountStatus.restricted}
              />
            </View>
            {!!accountStatus.reason && <Label>{accountStatus.reason}</Label>}
            {accountStatus.canAppeal && (
              <>
                <Field
                  label="Nội dung khiếu nại"
                  value={appealText}
                  editable={!task.busy}
                  multiline
                  onChangeText={setAppealText}
                />
                <Button
                  compact
                  pill
                  primary
                  label="Gửi khiếu nại"
                  disabled={task.busy || !appealText.trim()}
                  onPress={() =>
                    task.run(async () => {
                      await submitAccountAppeal(api, appealText.trim());
                      setAppealText('');
                      await load();
                      task.setNotice('Đã gửi khiếu nại đến máy chủ.');
                    })
                  }
                />
              </>
            )}
          </Panel>
        </>
      )}

      {(section === 'all' || section === 'reports') && (
        <>
          <SectionHeader
            title="Báo cáo đã gửi"
            subtitle="Theo dõi mã tiếp nhận từ máy chủ"
          />
          {!reports.length ? (
            <Panel style={styles.card}>
              <Label muted>Bạn chưa gửi báo cáo nào.</Label>
            </Panel>
          ) : (
            <View style={styles.section}>
              {reports.map(report => (
                <Panel key={report.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardTitle, { color: p.ink }]}>
                      Lý do: {report.reasonCode}
                    </Text>
                    <Chip label={report.status} selected />
                  </View>
                  <Label muted>
                    Gửi lúc: {new Date(report.createdAt).toLocaleString('vi-VN')}
                  </Label>
                </Panel>
              ))}
            </View>
          )}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 6, marginBottom: 4 },
  tabRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  section: { gap: 10 },
  card: { padding: 16, borderRadius: 20, gap: 10 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  resultBox: { gap: 6, paddingTop: 6 },
  emptyWrap: { paddingVertical: 12 },
  blockedList: { gap: 10 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  flex1: { flex: 1 },
});
