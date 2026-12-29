import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StepActions, StepBody, StepMissing, StepStampLayer, StepTags, useStepSheet } from '@/features/journey/components/StepDetail';
import { StepMorphHeading } from '@/features/journey/morph/StepMorphHeading';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

/**
 * Fiche de clarification, en feuille : le quoi, le pourquoi, le combien, le quand — et UNE action. Ouverte par un
 * lien, une notification ou la liste du parcours. Depuis la carte de l'accueil, la même fiche naît de la carte
 * (`features/journey/morph/StepMorphHost.tsx`). L'action et « C'est fait » restent dans une barre fixe en bas.
 */
export default function StepSheetRoute() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const s = useStepSheet(id, (then) => {
    router.back();
    if (then) setTimeout(then, 250);
  });
  if (!s) return <StepMissing />;

  return (
    // Deux enfants directs, sans conteneur : la feuille iOS a besoin que la liste qui défile soit le premier.
    <>
      <ScrollView
        style={{ backgroundColor: c.card }}
        contentContainerStyle={{ padding: 22, paddingTop: 26, gap: 24, maxWidth: 620, width: '100%', alignSelf: 'center', paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}>
        <Animated.View entering={rise()} style={{ gap: 12 }}>
          <StepTags s={s} />
          <StepMorphHeading step={s.step} heading />
        </Animated.View>
        <View style={{ gap: 24 }}>
          <StepBody s={s} delay={50} />
        </View>
      </ScrollView>
      <StepActions s={s} bottom={insets.bottom} delay={220} onStamped={() => router.back()} />
      <StepStampLayer s={s} />
    </>
  );
}
