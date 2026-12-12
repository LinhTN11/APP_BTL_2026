import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot, SpeechBubble } from '../../../shared/brand';
import { LockIcon, PinIcon, ShieldIcon, SparkleIcon } from '../../../shared/icons';
import { fonts } from '../../../shared/theme/typography';
import { Chip, Palette, Panel, useSemanticColors } from '../../../shared/ui';
import type { PrototypeScreenSpec } from '../types';

export function PrototypeVisual({ spec }: { spec: PrototypeScreenSpec }) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();

  if (spec.type === 'camera') {
    return (
      <Panel style={styles.card}>
        <View style={styles.cameraFrame}>
          <Text style={styles.cameraText}>
            CAMERA PREVIEW · KHÔNG MỞ CAMERA
          </Text>
        </View>
      </Panel>
    );
  }

  if (spec.type === 'media') {
    return (
      <Panel style={styles.card}>
        <View style={styles.mediaRow}>
          {[0, 1, 2, 3].map(idx => (
            <View
              key={idx}
              style={[
                styles.mediaTile,
                {
                  backgroundColor:
                    idx === 0 ? semantic.accentSoft : p.soft,
                  borderColor: p.border,
                },
              ]}
            >
              <LockIcon size={16} color={p.muted} />
            </View>
          ))}
        </View>
        <Text style={[styles.micro, { color: p.muted }]}>
          Ảnh bị làm mờ · chỉ mở xem khi người dùng chủ động chọn
        </Text>
      </Panel>
    );
  }

  if (spec.type === 'places' || spec.type === 'date') {
    return (
      <Panel style={styles.card}>
        <View
          style={[
            styles.mapPreview,
            { backgroundColor: semantic.accentSoft, borderColor: p.border },
          ]}
        >
          <PinIcon size={22} color={p.accent} />
          <Text style={[styles.previewTitle, { color: p.ink }]}>
            {spec.type === 'places'
              ? 'BẢN ĐỒ / KHU VỰC TRUNG GIAN · MINH HỌA'
              : 'KẾ HOẠCH HẸN · MINH HỌA'}
          </Text>
        </View>
      </Panel>
    );
  }

  if (spec.type === 'sos' || spec.type === 'warning') {
    return (
      <Panel
        style={[
          styles.card,
          { backgroundColor: semantic.warningSoft, borderColor: semantic.warning },
        ]}
      >
        <View style={styles.iconTitleRow}>
          <ShieldIcon size={20} color={semantic.warning} />
          <Text style={[styles.previewTitle, { color: p.ink }]}>
            {spec.type === 'sos' ? 'MÔ PHỎNG AN TOÀN' : 'CẢNH BÁO NỘI DUNG'}
          </Text>
        </View>
        <Text style={[styles.micro, { color: p.muted }]}>
          {spec.type === 'sos'
            ? 'Không tự gửi SOS hay gọi cứu hộ từ bản xem trước.'
            : 'Bạn luôn là người quyết định bỏ qua, tiếp tục hoặc báo cáo.'}
        </Text>
      </Panel>
    );
  }

  if (spec.type === 'chat') {
    return (
      <Panel style={styles.card}>
        <Text style={[styles.eyebrow, { color: p.muted }]}>
          PHÒNG LUYỆN TẬP · ĐANG MÔ PHỎNG
        </Text>
        <View style={[styles.bubble, { backgroundColor: p.soft }]}>
          <Text style={[styles.bubbleText, { color: p.ink }]}>
            Chào bạn! Mình là persona luyện tập tách biệt hoàn toàn với inbox thật.
          </Text>
        </View>
        <View style={[styles.bubbleMine, { backgroundColor: p.primary }]}>
          <Text style={[styles.bubbleText, { color: p.onPrimary }]}>
            Mình muốn thử cách mở lời tự nhiên hơn.
          </Text>
        </View>
      </Panel>
    );
  }

  if (spec.type === 'ai') {
    return (
      <Panel style={styles.card}>
        <View style={styles.iconTitleRow}>
          <SparkleIcon size={18} color={p.accent} />
          <Text style={[styles.previewTitle, { color: p.ink }]}>
            Gợi ý nháp · Không tự gửi
          </Text>
        </View>
        <View style={styles.mascotRow}>
          <Mascot size={56} pose="point" />
          <View style={styles.mascotSpeech}>
            <SpeechBubble>
              Bạn chọn và tự chỉnh sửa trước khi gửi trong cuộc trò chuyện.
            </SpeechBubble>
          </View>
        </View>
      </Panel>
    );
  }

  if (spec.type === 'plan') {
    return (
      <Panel style={styles.card}>
        <View style={styles.chipRow}>
          <Chip label="Mô phỏng · Không thu tiền" selected />
          <Chip label={spec.feature} />
        </View>
        <Text style={[styles.micro, { color: p.muted }]}>
          Quyền lợi và thời hạn phải được xác thực từ máy chủ khi triển khai thật.
        </Text>
      </Panel>
    );
  }

  if (spec.type === 'quiz' || spec.type === 'result' || spec.type === 'game') {
    return (
      <Panel style={styles.card}>
        <View style={styles.chipRow}>
          <Chip
            label={
              spec.type === 'quiz'
                ? 'Câu hỏi minh họa'
                : spec.type === 'result'
                  ? 'Kết quả tham khảo'
                  : 'Trò chơi cần đồng thuận'
            }
            selected
          />
          <Chip label={spec.feature} />
        </View>
      </Panel>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10, borderRadius: 20 },
  cameraFrame: {
    height: 150,
    borderRadius: 16,
    backgroundColor: '#29252E',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  cameraText: {
    color: '#FFFFFF',
    fontFamily: fonts.strong,
    fontSize: 12,
    textAlign: 'center',
  },
  mediaRow: { flexDirection: 'row', gap: 10 },
  mediaTile: {
    flex: 1,
    height: 68,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPreview: {
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  iconTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewTitle: { fontFamily: fonts.strong, fontSize: 13.5 },
  micro: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18 },
  eyebrow: {
    fontFamily: fonts.strong,
    fontSize: 11,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    padding: 12,
    borderRadius: 16,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    padding: 12,
    borderRadius: 16,
  },
  bubbleText: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19 },
  mascotRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mascotSpeech: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
