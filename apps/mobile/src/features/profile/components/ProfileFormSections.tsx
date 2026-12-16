import React from 'react';
import { StyleSheet } from 'react-native';
import type { Profile } from '../../../shared/api';
import { Choice, Field, Panel, Title } from '../../../shared/ui';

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
});
