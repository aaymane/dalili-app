import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { DaliliOrb, type OrbState } from '@/components/brand/DaliliOrb';
import { Globe, PLACES, useGlobeView } from '@/components/brand/Globe';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { AURORA_ICONS, AuroraIcon } from '@/components/icons';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { useDawn } from '@/components/material/dawn';
import { Glass } from '@/components/material/Glass';
import { SpatialCard } from '@/components/material/SpatialCard';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { FpsMeter } from '@/features/lab/shared/FpsMeter';
import { useRoleTheme } from '@/theme';
import { makeStyles, useAppearance, useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

const STATES: OrbState[] = ['rest', 'listen', 'think', 'answer', 'success', 'error'];
const SPRINGS = ['springLiquid', 'spring', 'springFirm', 'springSoft', 'springLight', 'springHeavy', 'springBouncy'] as const;

/** Banc d'essai du design system Aurora (dev uniquement, textes non traduits). Mode d'emploi : docs/AURORA.md. */
export function DesignLab() {
  const styles = useStyles();
  const { c, scheme } = useTheme();
  const { role } = useRoleTheme();
  const { width } = useWindowDimensions();
  const [state, setState] = useState<OrbState>('rest');
  const [signal, setSignal] = useState(0);
  const [sheet, setSheet] = useState(false);
  const dawn = useDawn((s) => s.dawn);
  const setDawn = useDawn((s) => s.setDawn);
  const view = useGlobeView({ lon: 4, lat: 38 });
  return (
    <View style={{ flex: 1 }}>
      <Screen sky={role} header={<AppHeader back title="Design Lab" hideActions onBack={() => router.back()} />}>
        <View style={{ gap: 30, paddingTop: 8 }}>
          <Section title="Aube" note="La lumière suit la progression du parcours.">
            <Segmented kind="track" options={['0', '0.35', '0.7', '1'].map((v) => ({ value: v, label: `${Number(v) * 100} %` }))} value={String(dawn)} onChange={(v) => setDawn(Number(v))} />
            <Button size="md" variant="secondary" label={scheme === 'dark' ? 'Passer en clair' : 'Passer en sombre'} onPress={() => useAppearance.getState().setPreference(scheme === 'dark' ? 'light' : 'dark')} />
          </Section>

          <Section title="Verre Aurora" note="Surface signature, une par écran. Pose le doigt et promène-le.">
            <SpatialCard dawn={dawn} contentStyle={{ padding: 22, minHeight: 190, justifyContent: 'space-between' }}>
              <Text variant="overline" color="rgba(255,255,255,0.72)">
                Prochaine démarche
              </Text>
              <Text variant="h1" color="#fff">
                Ta cotisation{'\n'}vie étudiante
              </Text>
            </SpatialCard>
          </Section>

          <Section title="Matériaux">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {(['solid', 'frosted', 'liquid', 'crystal'] as const).map((m) => (
                <Glass key={m} material={m} radius={24} style={{ width: (width - 52) / 2, height: 96 }} contentStyle={styles.center}>
                  <Text variant="smallStrong">{m}</Text>
                </Glass>
              ))}
            </View>
          </Section>

          <Section title="Orbe Dalili" note="Sa forme dit son état réel.">
            <View style={styles.stage}>
              <DaliliOrb size={210} state={state} signal={signal} surface={scheme} />
            </View>
            <View style={styles.wrap}>
              {STATES.map((s) => (
                <PressableScale key={s} onPress={() => setState(s)} style={[styles.chip, s === state && { backgroundColor: c.electric }]}>
                  <Text variant="smallStrong" color={s === state ? c.white : c.navy}>
                    {s}
                  </Text>
                </PressableScale>
              ))}
              <PressableScale onPress={() => setSignal((n) => n + 1)} style={styles.chip}>
                <Text variant="smallStrong">frappe</Text>
              </PressableScale>
            </View>
          </Section>

          <Section title="Globe" note="Se tourne au doigt, avec son inertie.">
            <View style={styles.night}>
              <Globe drift={14} width={width - 40} height={300} radius={210} cy={250} view={view} routes={[{ from: PLACES.Alger, to: PLACES.Lyon }, { from: PLACES.Casablanca, to: PLACES.Paris }, { from: PLACES.Tunis, to: PLACES.Marseille }]} />
            </View>
          </Section>

          <Section title="Icônes" note="Grille 24, trait 1,8, angles coupés du monogramme.">
            <View style={styles.wrap}>
              {AURORA_ICONS.map((n) => (
                <View key={n} style={styles.icon}>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <AuroraIcon name={n} size={28} color={c.navy} />
                    <AuroraIcon name={n} size={28} color={c.electric} active cut={c.card} />
                  </View>
                  <Text variant="caption" color={c.subtle}>
                    {n}
                  </Text>
                </View>
              ))}
            </View>
          </Section>

          <Section title="Boutons et feuille">
            <Button label="Continuer" onPress={() => setSheet(true)} />
            <Button label="Secondaire" variant="secondary" onPress={() => setSheet(true)} />
          </Section>

          <Section title="Ressorts" note="Touche une ligne pour la jouer.">
            {SPRINGS.map((s) => (
              <SpringRow key={s} name={s} />
            ))}
          </Section>
        </View>
      </Screen>
      <FpsMeter />
      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text variant="h2">Feuille</Text>
        <Text variant="body" color={c.subtle} style={{ marginTop: 8 }}>
          Elle suit le doigt et résiste vers le haut.
        </Text>
      </BottomSheet>
    </View>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text variant="h2">{title}</Text>
        {note ? (
          <Text variant="small" color={c.subtle}>
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function SpringRow({ name }: { name: (typeof SPRINGS)[number] }) {
  const { c } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [on, setOn] = useState(false);
  const x = useSharedValue(0);
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <PressableScale
      style={styles.spring}
      onPress={() => {
        x.set(withSpring(on ? 0 : width - 40 - 52, motion[name]));
        setOn(!on);
      }}>
      <Text variant="small" color={c.subtle} style={{ position: 'absolute', alignSelf: 'center' }}>
        {name}
      </Text>
      <Animated.View style={[{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.electric }, s]} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ c }) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { alignItems: 'center', height: 210 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.card, justifyContent: 'center' },
  night: { borderRadius: 28, overflow: 'hidden', backgroundColor: '#040817' },
  icon: { width: 100, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 18, backgroundColor: c.card },
  spring: { height: 52, borderRadius: 26, padding: 6, backgroundColor: c.card, justifyContent: 'center' },
}));
