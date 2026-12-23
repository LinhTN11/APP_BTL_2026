import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Clock,
} from 'phosphor-react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { fonts } from '../theme/typography';
import { JellyPillBar } from './JellyPillBar';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const HOURS = Array.from({ length: 24 }, (_, idx) => idx);
const MINUTES = Array.from({ length: 60 }, (_, idx) => idx);
const WHEEL_ITEM_HEIGHT = 40;
const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ROWS;
const WHEEL_PAD = WHEEL_ITEM_HEIGHT * 2;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function parseDate(iso: string) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms)
    ? new Date(ms)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);
}

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatWeekdayShort(d: Date) {
  const day = d.getDay();
  return day === 0 ? 'CN' : `Th ${day + 1}`;
}

function buildMonthGrid(year: number, month: number): Array<Date | null> {
  const firstDay = new Date(year, month, 1);
  // Monday-first index (0 = Mon .. 6 = Sun)
  const leadingBlanks = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<Date | null> = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(new Date(year, month, d));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

function WheelColumn({
  values,
  selectedValue,
  unitLabel,
  disabled,
  inkColor,
  onPrimaryColor,
  onSelect,
}: {
  values: readonly number[];
  selectedValue: number;
  unitLabel: string;
  disabled?: boolean;
  inkColor: string;
  onPrimaryColor: string;
  onSelect: (value: number) => void;
}) {
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const draggingRef = useRef(false);
  const selectedIndex = Math.max(0, values.indexOf(selectedValue));
  const [liveIndex, setLiveIndex] = useState(selectedIndex);

  useEffect(() => {
    if (draggingRef.current) {
      return;
    }
    setLiveIndex(selectedIndex);
    scrollRef.current?.scrollTo({
      y: selectedIndex * WHEEL_ITEM_HEIGHT,
      animated: false,
    });
  }, [selectedIndex]);

  const commitOffset = (offsetY: number, snap: boolean) => {
    const idx = clamp(Math.round(offsetY / WHEEL_ITEM_HEIGHT), 0, values.length - 1);
    setLiveIndex(idx);
    if (snap) {
      scrollRef.current?.scrollTo({
        y: idx * WHEEL_ITEM_HEIGHT,
        animated: true,
      });
    }
    const nextVal = values[idx];
    if (nextVal !== selectedValue) {
      onSelect(nextVal);
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = clamp(
      Math.round(event.nativeEvent.contentOffset.y / WHEEL_ITEM_HEIGHT),
      0,
      values.length - 1,
    );
    if (idx !== liveIndex) {
      setLiveIndex(idx);
    }
  };

  const handleMomentumEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    draggingRef.current = false;
    commitOffset(event.nativeEvent.contentOffset.y, false);
  };

  const handleEndDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const vy = Math.abs(event.nativeEvent.velocity?.y ?? 0);
    if (vy < 0.05) {
      draggingRef.current = false;
      commitOffset(event.nativeEvent.contentOffset.y, true);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      nestedScrollEnabled
      scrollEnabled={!disabled}
      snapToInterval={WHEEL_ITEM_HEIGHT}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      contentOffset={{ x: 0, y: selectedIndex * WHEEL_ITEM_HEIGHT }}
      contentContainerStyle={styles.wheelContent}
      onScrollBeginDrag={() => {
        draggingRef.current = true;
      }}
      onScroll={handleScroll}
      onScrollEndDrag={handleEndDrag}
      onMomentumScrollEnd={handleMomentumEnd}
      style={styles.wheelScroll}
    >
      {values.map((val, idx) => {
        const dist = Math.abs(idx - liveIndex);
        const textStyle =
          dist === 0
            ? [styles.wheelTextActive, { color: onPrimaryColor }]
            : dist === 1
              ? [styles.wheelTextNear, { color: inkColor }]
              : [styles.wheelTextFar, { color: inkColor }];
        return (
          <Pressable
            key={val}
            accessibilityRole="button"
            accessibilityLabel={`${pad2(val)} ${unitLabel}`}
            disabled={disabled}
            onPress={() => {
              setLiveIndex(idx);
              scrollRef.current?.scrollTo({
                y: idx * WHEEL_ITEM_HEIGHT,
                animated: true,
              });
              onSelect(val);
            }}
            style={styles.wheelItem}
          >
            <Text style={textStyle}>{pad2(val)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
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
  const { isDark, accentSoft } = useSemanticColors();
  const current = parseDate(value);
  const today = startOfLocalDay(new Date());

  const [mode, setMode] = useState<'date' | 'time'>('date');
  const [viewYear, setViewYear] = useState(current.getFullYear());
  const [viewMonth, setViewMonth] = useState(current.getMonth());

  const cardBg = isDark ? '#1B1E26' : p.soft;
  const trackBg = isDark ? '#12141A' : p.surface;
  const quickBg = isDark ? '#242833' : p.surface;

  const calendarCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewMonth, viewYear],
  );

  const commitDate = (next: Date) => {
    if (disabled) {
      return;
    }
    onChange(next.toISOString());
  };

  const setDayOffset = (daysFromToday: number) => {
    const next = new Date();
    next.setDate(next.getDate() + daysFromToday);
    next.setHours(current.getHours(), current.getMinutes(), 0, 0);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    commitDate(next);
  };

  const selectCalendarDay = (day: Date) => {
    const next = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      current.getHours(),
      current.getMinutes(),
      0,
      0,
    );
    commitDate(next);
  };

  const setHour = (hour: number) => {
    const next = new Date(current);
    next.setHours(hour, current.getMinutes(), 0, 0);
    commitDate(next);
  };

  const setMinute = (minute: number) => {
    const next = new Date(current);
    next.setHours(current.getHours(), minute, 0, 0);
    commitDate(next);
  };

  const shiftMonth = (delta: number) => {
    const moved = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(moved.getFullYear());
    setViewMonth(moved.getMonth());
  };

  const weekdayText = formatWeekdayShort(current);
  const shortDateText = `${pad2(current.getDate())}/${pad2(current.getMonth() + 1)}/${current.getFullYear()}`;
  const timeText = `${pad2(current.getHours())}:${pad2(current.getMinutes())}`;
  const isTodaySelected = isSameLocalDay(current, today);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrowSelected = isSameLocalDay(current, tomorrow);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: p.ink }]}>{label}</Text>

      <View style={[styles.container, { backgroundColor: cardBg }]}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryLeft}>
            <View
              style={[styles.summaryIconBadge, { backgroundColor: accentSoft }]}
            >
              <CalendarBlank size={16} color={p.accent} weight="fill" />
            </View>
            <View style={styles.summaryCopy}>
              <Text
                numberOfLines={1}
                style={[styles.summaryTopLine, { color: p.ink }]}
              >
                {weekdayText}
                <Text style={[styles.summaryTimeInline, { color: p.accent }]}>
                  {` · ${timeText}`}
                </Text>
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.summaryDate, { color: p.muted }]}
              >
                {shortDateText}
              </Text>
            </View>
          </View>
          <View style={styles.quickRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hôm nay"
              disabled={disabled}
              onPress={() => setDayOffset(0)}
              style={[
                styles.quickPill,
                { backgroundColor: isTodaySelected ? p.primary : quickBg },
              ]}
            >
              <Text
                style={[
                  styles.quickText,
                  { color: isTodaySelected ? p.onPrimary : p.ink },
                ]}
              >
                Hôm nay
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ngày mai"
              disabled={disabled}
              onPress={() => setDayOffset(1)}
              style={[
                styles.quickPill,
                { backgroundColor: isTomorrowSelected ? p.primary : quickBg },
              ]}
            >
              <Text
                style={[
                  styles.quickText,
                  { color: isTomorrowSelected ? p.onPrimary : p.ink },
                ]}
              >
                Ngày mai
              </Text>
            </Pressable>
          </View>
        </View>

        <JellyPillBar
          trackColor={trackBg}
          pillColor={p.primary}
          pillHeight={34}
          activeKey={mode}
          onSelect={key => setMode(key as 'date' | 'time')}
          tabs={[
            {
              key: 'date',
              accessibilityLabel: 'Chọn ngày',
              renderItem: ({ highlighted }) => (
                <View style={styles.modeTabContent}>
                  <CalendarBlank
                    size={15}
                    color={highlighted ? p.onPrimary : p.muted}
                    weight="fill"
                  />
                  <Text
                    style={[
                      styles.modeTabLabel,
                      { color: highlighted ? p.onPrimary : p.muted },
                    ]}
                  >
                    Ngày
                  </Text>
                </View>
              ),
            },
            {
              key: 'time',
              accessibilityLabel: 'Chọn giờ',
              renderItem: ({ highlighted }) => (
                <View style={styles.modeTabContent}>
                  <Clock
                    size={15}
                    color={highlighted ? p.onPrimary : p.muted}
                    weight="fill"
                  />
                  <Text
                    style={[
                      styles.modeTabLabel,
                      { color: highlighted ? p.onPrimary : p.muted },
                    ]}
                  >
                    Giờ
                  </Text>
                </View>
              ),
            },
          ]}
        />

        {mode === 'date' ? (
          <View style={styles.calendarBox}>
            <View style={styles.monthHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng trước"
                disabled={disabled}
                onPress={() => shiftMonth(-1)}
                style={({ pressed }) => [
                  styles.monthNavBtn,
                  { backgroundColor: quickBg },
                  pressed && styles.pressed,
                ]}
              >
                <CaretLeft size={16} color={p.ink} weight="bold" />
              </Pressable>
              <Text style={[styles.monthTitle, { color: p.ink }]}>
                {`Tháng ${pad2(viewMonth + 1)}, ${viewYear}`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng sau"
                disabled={disabled}
                onPress={() => shiftMonth(1)}
                style={({ pressed }) => [
                  styles.monthNavBtn,
                  { backgroundColor: quickBg },
                  pressed && styles.pressed,
                ]}
              >
                <CaretRight size={16} color={p.ink} weight="bold" />
              </Pressable>
            </View>

            <View style={styles.weekdayRow}>
              {WEEKDAYS.map(day => (
                <View key={day} style={styles.weekdayCell}>
                  <Text style={[styles.weekdayText, { color: p.muted }]}>
                    {day}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const selected = isSameLocalDay(cell, current);
                const isToday = isSameLocalDay(cell, today);
                const isPast = cell.getTime() < today.getTime();
                return (
                  <View key={cell.toISOString()} style={styles.dayCell}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${cell.getDate()}/${cell.getMonth() + 1}/${cell.getFullYear()}`}
                      accessibilityState={{
                        selected,
                        disabled: disabled || isPast,
                      }}
                      disabled={disabled || isPast}
                      onPress={() => selectCalendarDay(cell)}
                      style={({ pressed }) => [
                        styles.dayCircle,
                        selected && { backgroundColor: p.primary },
                        !selected &&
                          isToday && [
                            styles.todayRing,
                            { borderColor: p.accent },
                          ],
                        pressed && !disabled && !isPast && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          selected
                            ? [styles.dayTextStrong, { color: p.onPrimary }]
                            : isPast
                              ? [styles.dayPast, { color: p.muted }]
                              : isToday
                                ? [styles.dayTextStrong, { color: p.accent }]
                                : { color: p.ink },
                        ]}
                      >
                        {cell.getDate()}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.timeBox}>
            <View style={styles.wheelLabelsRow}>
              <Text style={[styles.colHeader, { color: p.muted }]}>Giờ</Text>
              <Text style={[styles.colHeader, { color: p.muted }]}>Phút</Text>
            </View>

            <View style={[styles.wheelFrame, { backgroundColor: trackBg }]}>
              <View
                pointerEvents="none"
                style={[styles.centerHighlight, { backgroundColor: p.primary }]}
              />
              <View style={styles.wheelColumnsRow}>
                <WheelColumn
                  values={HOURS}
                  selectedValue={current.getHours()}
                  unitLabel="giờ"
                  disabled={disabled}
                  inkColor={p.ink}
                  onPrimaryColor={p.onPrimary}
                  onSelect={setHour}
                />
                <Text
                  pointerEvents="none"
                  style={[styles.wheelColon, { color: p.onPrimary }]}
                >
                  :
                </Text>
                <WheelColumn
                  values={MINUTES}
                  selectedValue={current.getMinutes()}
                  unitLabel="phút"
                  disabled={disabled}
                  inkColor={p.ink}
                  onPrimaryColor={p.onPrimary}
                  onSelect={setMinute}
                />
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: {
    fontFamily: fonts.strong,
    fontSize: 13,
    paddingHorizontal: 2,
  },
  container: {
    borderRadius: 20,
    padding: 12,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  summaryIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCopy: { flex: 1, minWidth: 0 },
  summaryTopLine: {
    fontFamily: fonts.strong,
    fontSize: 14,
    lineHeight: 19,
  },
  summaryTimeInline: {
    fontFamily: fonts.strong,
  },
  summaryDate: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickPill: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: { fontFamily: fonts.strong, fontSize: 11.5 },
  modeTabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeTabLabel: {
    fontFamily: fonts.strong,
    fontSize: 13,
  },
  calendarBox: { gap: 8 },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontFamily: fonts.strong, fontSize: 14.5 },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 2,
  },
  weekdayText: { fontFamily: fonts.strong, fontSize: 11.5 },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayRing: {
    borderWidth: 1.5,
  },
  dayText: {
    fontFamily: fonts.body,
    fontSize: 13.5,
  },
  dayTextStrong: {
    fontFamily: fonts.strong,
  },
  dayPast: {
    opacity: 0.35,
  },
  timeBox: { gap: 6 },
  wheelLabelsRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
  },
  colHeader: {
    flex: 1,
    fontFamily: fonts.strong,
    fontSize: 12,
    textAlign: 'center',
  },
  wheelFrame: {
    height: WHEEL_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  centerHighlight: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: WHEEL_PAD,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 999,
  },
  wheelColumnsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  wheelScroll: {
    flex: 1,
    height: WHEEL_HEIGHT,
  },
  wheelContent: {
    paddingVertical: WHEEL_PAD,
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelTextActive: {
    fontFamily: fonts.strong,
    fontSize: 19,
  },
  wheelTextNear: {
    fontFamily: fonts.body,
    fontSize: 16,
    opacity: 0.6,
  },
  wheelTextFar: {
    fontFamily: fonts.body,
    fontSize: 14,
    opacity: 0.28,
  },
  wheelColon: {
    fontFamily: fonts.strong,
    fontSize: 19,
    width: 18,
    textAlign: 'center',
  },
  pressed: { opacity: 0.65 },
});
