import React, { useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { Palette } from '../theme/palette';
import SceneBackdrop from './SceneBackdrop';
import BrandLogo from './BrandLogo';
import { Mascot, type MascotPose } from './Mascot';
import { SpeechBubble } from './SpeechBubble';
import { styles } from './brandStyles';

const greetings = [
  'Mình là Mầm! Gieo một lời chào cùng mình nhé?',
  'Chạm một cái, Mầm chào lại. Còn lời chào của bạn thì sao?',
  'Không cần câu mở đầu hoàn hảo. Cứ là bạn trước đã.',
];
export function WelcomeArt({ pose = 'welcome' }: { pose?: MascotPose }) {
  const { width, fontScale } = useWindowDimensions();
  const p = React.useContext(Palette);
  const narrow = width < 370;
  const textScale = Math.max(1, fontScale);
  const [greeting, setGreeting] = useState(0);
  const currentPose =
    greeting === 0
      ? pose
      : (['welcome', 'celebrate', 'point'] as const)[greeting];
  const greet = () => setGreeting(value => (value + 1) % greetings.length);
  const size = narrow ? 215 : 248;
  // Reflow instead of clipping absolute layers when accessibility text grows.
  if (fontScale >= 1.4) {
    return (
      <View
        style={[styles.stage, styles.readingStage, { backgroundColor: p.bg }]}
      >
        <SceneBackdrop vivid />
        <BrandLogo size={52} animate />
        <Text
          accessibilityRole="header"
          style={[styles.readingTitle, { color: p.ink }]}
        >
          Gieo lời chào.
        </Text>
        <View style={styles.readingCharacter}>
          <Mascot size={190} lively pose={currentPose} onPress={greet} />
        </View>
        <SpeechBubble>{greetings[greeting]}</SpeechBubble>
        <Text
          accessibilityRole="header"
          style={[styles.readingTitle, { color: p.accent }]}
        >
          Gặp điều dễ thương.
        </Text>
      </View>
    );
  }
  return (
    <View
      style={[
        styles.stage,
        narrow ? styles.stageNarrow : styles.stageWide,
        { backgroundColor: p.bg, height: (narrow ? 405 : 434) * textScale },
      ]}
    >
      <SceneBackdrop vivid />
      <View style={styles.welcomeLogo}>
        <BrandLogo size={40} animate />
      </View>
      <Text
        accessible={false}
        style={[styles.ghost, narrow ? styles.ghostNarrow : styles.ghostWide]}
      >
        gặp.
      </Text>
      <Text
        accessibilityRole="header"
        style={[
          styles.first,
          narrow ? styles.firstNarrow : styles.firstWide,
          { color: p.ink },
        ]}
      >
        Gieo lời{'\n'}chào.
      </Text>
      <View
        style={[
          styles.welcomeBalloon,
          narrow ? styles.balloonNarrow : styles.balloonWide,
          { top: 177 * textScale },
        ]}
      >
        <SpeechBubble tail="right">{greetings[greeting]}</SpeechBubble>
      </View>
      <View
        style={[
          styles.welcomeMascot,
          narrow ? styles.mascotNarrow : styles.mascotWide,
          { top: 118 * textScale },
        ]}
      >
        <Mascot size={size} lively pose={currentPose} onPress={greet} />
      </View>
      <Text
        accessibilityRole="header"
        style={[
          styles.second,
          narrow ? styles.secondNarrow : styles.secondWide,
          { top: 321 * textScale },
          { color: p.accent },
        ]}
      >
        Gặp điều{'\n'}dễ thương.
      </Text>
    </View>
  );
}
