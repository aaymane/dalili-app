import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { TabBar } from '@/components/layout/TabBar';
import { MorphStage } from '@/features/journey/morph/MorphStage';
import { StepMorphHost } from '@/features/journey/morph/StepMorphHost';
import { useTheme } from '@/theme/scheme';

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    // Fond nuit derrière les onglets : quand une fiche s'ouvre, l'app recule et ses coins s'arrondissent dessus.
    <View style={{ flex: 1, backgroundColor: c.navyDeep }}>
      <MorphStage>
        <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, animation: 'shift' }}>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="explorer" />
          <Tabs.Screen name="ia" />
          <Tabs.Screen name="communaute" />
          <Tabs.Screen name="profil" />
          {/* Espace mentor : la barre n'affiche que les onglets du rôle (TabBar). */}
          <Tabs.Screen name="agenda" />
          <Tabs.Screen name="conversations" />
        </Tabs>
      </MorphStage>
      {/* Le geste signature : la fiche d'une démarche naît de sa carte, au-dessus de tout (barre d'onglets comprise). */}
      <StepMorphHost />
    </View>
  );
}
