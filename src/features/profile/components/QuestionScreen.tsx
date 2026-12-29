import type { ComponentProps, ReactNode } from 'react';
import { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useSharedValue } from 'react-native-reanimated';

import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { FlightPath } from '@/components/motion/FlightPath';
import { BackOrb } from '@/components/ui/BackOrb';
import { Text } from '@/components/ui/Text';
import { rise, slideIn } from '@/theme/motion';
import { SchemeContext } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

import { QuestionStage, stageHeight } from './QuestionStage';

type Props = {
  /** Change à chaque question : le titre et les réponses glissent, le ciel reste. */
  id: string | number;
  stage: Omit<ComponentProps<typeof QuestionStage>, 'top'>;
  overline: string;
  title: string;
  text: string;
  step: number;
  total: number;
  /** Côté d'où arrive la question (1 : l'avant, -1 : l'arrière), sens de lecture compris. */
  from?: number;
  accent?: string;
  onBack: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Une question par écran : la Terre et le trajet dans la nuit du haut, les réponses sur la feuille. Rien d'autre.
 */
export function QuestionScreen({ id, stage, overline, title, text, step, total, from = 1, accent = aurora.electric, onBack, footer, children }: Props) {
  const { width, height } = useWindowDimensions();
  // Chaque question se lit depuis le haut, même si la précédente avait défilé.
  const top = useSharedValue(-1);
  useEffect(() => {
    top.set((v) => (v === 0 ? 0.01 : 0));
  }, [id, top]);
  return (
    <Screen
      backdrop={<QuestionStage {...stage} />}
      keyboard
      padded={false}
      refreshable={false}
      goTo={top}
      header={
        <View style={{ paddingHorizontal: 20, height: 52, justifyContent: 'center' }}>
          <BackOrb onPress={onBack} />
        </View>
      }
      footer={footer}
    >
      <SchemeContext value="dark">
        <View style={{ paddingTop: stageHeight(height), paddingHorizontal: 22 }}>
          <Animated.View key={id} entering={slideIn(from)}>
            <Text variant="overline" color={aurora.ice}>
              {overline}
            </Text>
            <Text variant="hero" color="#fff" style={{ marginTop: 6 }}>
              {title}
            </Text>
            <Text variant="small" color="rgba(221,232,255,0.86)" style={{ marginTop: 6, maxWidth: 330 }}>
              {text}
            </Text>
          </Animated.View>
          <View style={{ alignSelf: 'center', marginTop: 10, marginBottom: 2 }}>
            <FlightPath width={Math.min(width, 560) - 44} progress={step / total} stops={total} color={accent} />
          </View>
        </View>
      </SchemeContext>
      <ArcSheet deep style={{ paddingHorizontal: 20, paddingTop: 2, minHeight: height * 0.6 }}>
        <Animated.View key={id} entering={rise(60)} style={{ gap: 12 }}>
          {children}
        </Animated.View>
      </ArcSheet>
    </Screen>
  );
}
