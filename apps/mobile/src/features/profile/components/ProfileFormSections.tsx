import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Profile } from '../../../shared/api';
import { Button, Chip, Choice, Field, Label, Panel, Title } from '../../../shared/ui';

function shiftBirthYear(current: string, deltaYears: number): string {
  const maxYear = new Date().getFullYear() - 18;
  const minYear = 1945;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(current.trim());
  const baseYear = match ? Number(match[1]) : 2000;
  const month = match ? match[2] : '06';
  const day = match ? match[3] : '15';
  const nextYear = Math.max(minYear, Math.min(maxYear, baseYear + deltaYears));
  return `${nextYear}-${month}-${day}`;
}

const QUICK_INTERESTS = [
  'Cà phê',
  'Du lịch',
  'Âm nhạc',
  'Đọc sách',
  'Thể thao',
  'Ẩm thực',
  'Chụp ảnh',
  'Phim ảnh',
];

export function ProfileFormSections({
  profile,
  busy,
  onEdit,
}: {
  profile: Profile;
  busy: boolean;
  onEdit: (patch: Partial<Profile>) => void;
}) {
  return (
    <>
      <Panel style={styles.sectionCard}>
        <Title>Thông tin cơ bản</Title>
        <Field
          label="Tên hiển thị"
          value={profile.displayName ?? ''}
          editable={!busy}
          onChangeText={value => onEdit({ displayName: value })}
        />
        <Field
          label="Ngày sinh YYYY-MM-DD (18+)"
          value={profile.dateOfBirth ?? ''}
          editable={!busy}
          onChangeText={value => onEdit({ dateOfBirth: value })}
        />
        <View style={styles.chipRow}>
          <Button
            compact
            pill
            secondary
            label="-1 năm"
            disabled={busy}
            onPress={() =>
              onEdit({
                dateOfBirth: shiftBirthYear(profile.dateOfBirth ?? '', -1),
              })
            }
          />
          <Button
            compact
            pill
            secondary
            label="+1 năm"
            disabled={busy}
            onPress={() =>
              onEdit({
                dateOfBirth: shiftBirthYear(profile.dateOfBirth ?? '', 1),
              })
            }
          />
          {(['1996-05-15', '1999-08-20', '2001-03-10', '2003-10-05'] as const).map(
            preset => (
              <Chip
                key={preset}
                label={preset.slice(0, 4)}
                selected={profile.dateOfBirth?.startsWith(preset.slice(0, 4))}
                disabled={busy}
                onPress={() => onEdit({ dateOfBirth: preset })}
              />
            ),
          )}
        </View>
        <Choice
          label="Giới tính"
          value={profile.gender}
          disabled={busy}
          options={[
            ['male', 'Nam'],
            ['female', 'Nữ'],
            ['other', 'Khác'],
          ]}
          onChange={value => onEdit({ gender: value })}
        />
        <Choice
          label="Bạn đang tìm kiếm"
          value={profile.datingGoal}
          disabled={busy}
          options={[
            ['relationship', 'Mối quan hệ lâu dài'],
            ['friendship', 'Tình bạn'],
            ['casual', 'Tìm hiểu nhẹ nhàng'],
            ['unsure', 'Chưa xác định'],
          ]}
          onChange={value => onEdit({ datingGoal: value })}
        />
      </Panel>

      <Panel style={styles.sectionCard}>
        <Title>Giới thiệu bản thân</Title>
        <Field
          label="Giới thiệu"
          value={profile.bio ?? ''}
          editable={!busy}
          multiline
          onChangeText={value => onEdit({ bio: value })}
        />
      </Panel>

      <Panel style={styles.sectionCard}>
        <Title>Sở thích & Lối sống</Title>
        <Field
          label="Sở thích (dấu phẩy)"
          value={profile.interests.join(',')}
          editable={!busy}
          onChangeText={value =>
            onEdit({ interests: value.split(',').map(item => item.trim()) })
          }
        />
        <Label muted>Chọn nhanh sở thích:</Label>
        <View style={styles.chipRow}>
          {QUICK_INTERESTS.map(tag => {
            const cleaned = profile.interests.map(item => item.trim()).filter(Boolean);
            const selected = cleaned.some(
              item => item.toLowerCase() === tag.toLowerCase(),
            );
            return (
              <Chip
                key={tag}
                label={tag}
                selected={selected}
                disabled={busy}
                onPress={() => {
                  const next = selected
                    ? cleaned.filter(
                        item => item.toLowerCase() !== tag.toLowerCase(),
                      )
                    : [...cleaned, tag];
                  onEdit({ interests: next });
                }}
              />
            );
          })}
        </View>
        <Field
          label="Cung hoàng đạo (tuỳ chọn)"
          value={profile.lifestyle?.zodiac ?? ''}
          editable={!busy}
          onChangeText={value =>
            onEdit({ lifestyle: { ...profile.lifestyle, zodiac: value } })
          }
        />
        {(['smoking', 'drinking'] as const).map(key => (
          <Choice
            key={key}
            label={key === 'smoking' ? 'Hút thuốc' : 'Uống rượu bia'}
            value={profile.lifestyle?.[key] ?? ''}
            disabled={busy}
            options={[
              ['', 'Chưa chọn'],
              ['never', 'Không'],
              ['sometimes', 'Thỉnh thoảng'],
              ['often', 'Thường xuyên'],
              ['prefer_not_to_say', 'Không chia sẻ'],
            ]}
            onChange={value =>
              onEdit({ lifestyle: { ...profile.lifestyle, [key]: value } })
            }
          />
        ))}
      </Panel>

      <Panel style={styles.sectionCard}>
        <Title>Thông tin mở rộng</Title>
        <Field
          label="Chiều cao (cm, tuỳ chọn)"
          numeric
          value={
            profile.advanced?.heightCm != null
              ? String(profile.advanced.heightCm)
              : ''
          }
          editable={!busy}
          onChangeText={value => {
            const trimmed = value.trim();
            const parsed = trimmed ? Number(trimmed) : null;
            onEdit({
              advanced: {
                ...profile.advanced,
                heightCm:
                  parsed !== null && Number.isFinite(parsed) ? parsed : null,
              },
            });
          }}
        />
        <Field
          label="Quê quán (tuỳ chọn)"
          value={profile.advanced?.hometown ?? ''}
          editable={!busy}
          onChangeText={value =>
            onEdit({
              advanced: { ...profile.advanced, hometown: value },
            })
          }
        />
        <Field
          label="Học vấn (tuỳ chọn)"
          value={profile.advanced?.education ?? ''}
          editable={!busy}
          onChangeText={value =>
            onEdit({
              advanced: { ...profile.advanced, education: value },
            })
          }
        />
        <Field
          label="Tôn giáo (tuỳ chọn)"
          value={profile.advanced?.religion ?? ''}
          editable={!busy}
          onChangeText={value =>
            onEdit({
              advanced: { ...profile.advanced, religion: value },
            })
          }
        />
        <Choice
          label="Con cái (tuỳ chọn)"
          value={profile.advanced?.children ?? ''}
          disabled={busy}
          options={[
            ['', 'Chưa chọn'],
            ['none', 'Chưa có con'],
            ['have', 'Đã có con'],
            ['want', 'Muốn có con'],
            ['unsure', 'Chưa chắc chắn'],
            ['prefer_not_to_say', 'Không chia sẻ'],
          ]}
          onChange={value =>
            onEdit({
              advanced: { ...profile.advanced, children: value || null },
            })
          }
        />
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  sectionCard: { padding: 18, gap: 14, borderRadius: 20 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
