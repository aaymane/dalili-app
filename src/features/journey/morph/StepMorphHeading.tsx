import { View } from 'react-native';

import { Text } from '@/components/ui/Text';

import { StepIconTile } from '../components/StepIcon';
import type { Step } from '../steps';

export function StepMorphHeading({ step, compact, heading, color }: { step: Step; compact?: boolean; heading?: boolean; /** Couleur du titre (blanc sur la carte Aurora). */ color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <StepIconTile name={step.icon} lit={color === '#fff'} />
      <Text accessibilityRole={heading ? 'header' : undefined} variant={compact ? 'h2' : 'title'} color={color} style={{ flex: 1 }}>
        {step.title}
      </Text>
    </View>
  );
}
