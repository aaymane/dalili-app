import { View } from 'react-native';

import { Text } from '@/components/ui/Text';

import { StepIconTile } from '../components/StepIcon';
import type { Step } from '../steps';

export function StepMorphHeading({ step, compact, heading }: { step: Step; compact?: boolean; heading?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <StepIconTile name={step.icon} />
      <Text accessibilityRole={heading ? 'header' : undefined} variant={compact ? 'h2' : 'title'} style={{ flex: 1 }}>
        {step.title}
      </Text>
    </View>
  );
}
