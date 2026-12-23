import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Palette } from '../theme/palette';
import { fonts } from '../theme/typography';
import { Button } from './Button';

const QUICK_HOURS = [
  [9, 0, '09:00'],
  [14, 0, '14:00'],
  [18, 0, '18:00'],
  [19, 30, '19:30'],
  [20, 30, '20:30'],
] as const;

function parseDate(iso: string) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms)
    ? new Date(ms)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);
}

function nextWeekendDate(base: Date) {
  const d = new Date(base);
  const day = d.getDay();
  const add = day === 6 ? 7 : (6 - day + 7) % 7 || 7;
  d.setDate(d.getDate() + add);
  return d;
}

export function DateTimePickerField({
  label = 'Thời gian hẹn',
  value,
  disabled,
  onChange,
}: {
  label?: string;
  value: string;
  disabled?: boolean;
  onChange: (iso: string) => void;
}) {
  const p = React.useContext(Palette);
  const current = parseDate(value);

  const setDayOffset = (daysFromToday: number) => {
    const next = new Date();
    next.setDate(next.getDate() + daysFromToday);
    next.setHours(current.getHours(), current.getMinutes(), 0, 0);
    onChange(next.toISOString());
  };

  const shiftDays = (delta: number) => {
    const next = new Date(current);
    next.setDate(next.getDate() + delta);
    onChange(next.toISOString());
  };

  const shiftMinutes = (delta: number) => {
    const next = new Date(current.getTime() + delta * 60_000);
    onChange(next.toISOString());
  };

  const setHourMinute = (hour: number, minute: number) => {
    const next = new Date(current);
    next.setHours(hour, minute, 0, 0);
    onChange(next.toISOString());
  };

  const formatted = current.toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: p.ink }]}>{label}</Text>
      <View
        style={[
          styles.previewBox,
          { backgroundColor: p.soft, borderColor: p.border },
        ]}
      >
        <Text style={[styles.previewText, { color: p.ink }]}>{formatted}</Text>
        <View style={styles.stepperRow}>
          <Button
            compact
            pill
            label="-1 ngày"
            disabled={disabled}
            onPress={() => shiftDays(-1)}
          />
          <Button
            compact
            pill
            label="+1 ngày"
            disabled={disabled}
            onPress={() => shiftDays(1)}
          />
          <Button
            compact
            pill
            label="-30p"
            disabled={disabled}
            onPress={() => shiftMinutes(-30)}
          />
          <Button
            compact
            pill
            label="+30p"
            disabled={disabled}
            onPress={() => shiftMinutes(30)}
          />
        </View>
      </View>

      <View style={styles.chipRow}>
        <Button
          compact
          pill
          secondary
          label="Hôm nay"
          disabled={disabled}
          onPress={() => setDayOffset(0)}
        />
        <Button
          compact
          pill
          secondary
          label="Ngày mai"
          disabled={disabled}
          onPress={() => setDayOffset(1)}
        />
        <Button
          compact
          pill
          secondary
          label="Cuối tuần"
          disabled={disabled}
          onPress={() => {
            const w = nextWeekendDate(new Date());
            w.setHours(current.getHours(), current.getMinutes(), 0, 0);
            onChange(w.toISOString());
          }}
        />
      </View>

      <View style={styles.chipRow}>
        {QUICK_HOURS.map(([h, m, text]) => {
          const active = current.getHours() === h && current.getMinutes() === m;
          return (
            <Button
              key={text}
              compact
              pill
              primary={active}
              secondary={!active}
              label={text}
              disabled={disabled}
              onPress={() => setHourMinute(h, m)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontFamily: fonts.strong, fontSize: 13 },
  previewBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  previewText: { fontFamily: fonts.strong, fontSize: 15 },
  stepperRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
