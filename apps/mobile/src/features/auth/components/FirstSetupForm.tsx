import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot, SpeechBubble } from '../../../shared/brand';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Choice,
  Field,
  Label,
  Palette,
  Panel,
  ProgressBar,
  Title,
} from '../../../shared/ui';

export function FirstSetupForm({
  name,
  birthday,
  gender,
  focused,
  busy,
  onFocusField,
  onChangeName,
  onChangeBirthday,
  onChangeGender,
  onSubmit,
  onLogout,
}: {
  name: string;
  birthday: string;
  gender: string;
  focused: string | null;
  busy: boolean;
  onFocusField: (field: string | null) => void;
  onChangeName: (value: string) => void;
  onChangeBirthday: (value: string) => void;
  onChangeGender: (value: string) => void;
  onSubmit: () => void;
  onLogout: () => void;
}) {
  const p = React.useContext(Palette);

  return (
    <>
      <View style={styles.setupProgress}>
        <Text style={[styles.stepTag, { color: p.accent }]}>
          THIẾT LẬP HỒ SƠ ĐẦU TIÊN
        </Text>
        <ProgressBar completed={1} total={1} />
      </View>
      <View style={styles.greeting}>
        <Mascot size={104} lively pose={focused ? 'listen' : 'point'} />
        <View style={styles.greetingText}>
          <SpeechBubble>Một chút về bạn, một khởi đầu mới.</SpeechBubble>
        </View>
      </View>
      <View style={styles.headingStack}>
        <Title>Rất vui được gặp bạn.</Title>
        <Label muted>
          Tên bạn muốn được gọi là gì? Hãy thêm ngày sinh để bắt đầu kết nối với
          những người từ 18 tuổi.
        </Label>
      </View>
      <Panel>
        <Field
          onFocus={() => onFocusField('name')}
          onBlur={() => onFocusField(null)}
          label="Tên hiển thị"
          placeholder="Ví dụ: Minh Anh"
          value={name}
          maxLength={60}
          editable={!busy}
          onChangeText={onChangeName}
        />
        <Field
          onFocus={() => onFocusField('birthday')}
          onBlur={() => onFocusField(null)}
          label="Ngày sinh YYYY-MM-DD (18+)"
          placeholder="2000-01-31"
          hint="Ngày sinh đầy đủ chỉ hiển thị với riêng bạn."
          value={birthday}
          maxLength={10}
          editable={!busy}
          onChangeText={onChangeBirthday}
        />
        <Choice
          label="Giới tính"
          value={gender}
          disabled={busy}
          onChange={onChangeGender}
          layout="segmented"
          options={[
            ['female', 'Nữ'],
            ['male', 'Nam'],
            ['other', 'Khác'],
          ]}
        />
        <Button
          label="Lưu hồ sơ và bắt đầu"
          primary
          pill
          disabled={
            busy || !name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)
          }
          onPress={onSubmit}
        />
      </Panel>
      <Button label="Đăng xuất" disabled={busy} onPress={onLogout} />
    </>
  );
}

const styles = StyleSheet.create({
  setupProgress: { gap: 8 },
  stepTag: { fontFamily: fonts.strong, fontSize: 11.5, letterSpacing: 1 },
  headingStack: { gap: 4 },
  greetingText: { flex: 1 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
