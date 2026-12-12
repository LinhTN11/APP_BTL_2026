import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Palette, useSemanticColors } from '../theme/palette';
import { s } from './styles';

export function Choice({
  label,
  value,
  options,
  onChange,
  disabled = false,
  layout = 'wrap',
}: {
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  onChange: (value: string) => void;
  disabled?: boolean;
  layout?: 'wrap' | 'segmented';
}) {
  const p = React.useContext(Palette);
  const semantic = useSemanticColors();
  const segmented = layout === 'segmented';
  return (
    <View style={s.field}>
      <Text style={[s.fieldLabel, { color: p.ink }]}>{label}</Text>
      <View
        style={
          segmented
            ? [s.segmentedTrack, { backgroundColor: p.soft, borderColor: p.border }]
            : s.row
        }
      >
        {options.map(([key, text]) => {
          const selected = value === key;
          return (
            <View
              key={key}
              style={[
                segmented ? s.segmentedItem : [s.control, s.choiceFrame],
                {
                  backgroundColor: segmented
                    ? selected
                      ? p.surface
                      : 'transparent'
                    : selected
                    ? semantic.accentSoft
                    : p.surface,
                  borderColor: segmented
                    ? selected
                      ? p.border
                      : 'transparent'
                    : selected
                    ? p.accent
                    : p.border,
                },
                segmented && selected && s.segmentedSelectedShadow,
              ]}
            >
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={`${label}: ${text}`}
                accessibilityState={{ checked: selected, disabled }}
                disabled={disabled}
                onPress={() => onChange(key)}
                style={segmented ? s.segmentedChoice : s.choice}
              >
                <View style={s.choiceContent}>
                  {!segmented && (
                    <View
                      style={[
                        s.radioOuter,
                        { borderColor: selected ? p.primary : p.muted },
                      ]}
                    >
                      {selected && (
                        <View
                          style={[
                            s.radioInner,
                            { backgroundColor: p.primary },
                          ]}
                        />
                      )}
                    </View>
                  )}
                  <Text
                    style={[
                      s.choiceText,
                      segmented && s.segmentedText,
                      selected && s.choiceTextSelected,
                      { color: selected ? (segmented ? p.ink : p.accent) : p.ink },
                    ]}
                  >
                    {text}
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}
