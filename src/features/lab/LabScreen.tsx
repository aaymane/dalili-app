import { fonts } from '@/theme/tokens';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { haptics } from '@/lib/haptics';
import { enter, pop } from '@/theme/motion';

import { TerminalHome } from './a-terminal/TerminalHome';
import { LensHome } from './b-lens/LensHome';
import { CarnetHome } from './c-carnet/CarnetHome';
import type { Lang } from './copy';
import { persona } from './scenario';
import { FpsMeter } from './shared/FpsMeter';
import { labFonts, useLabFonts } from './shared/fonts';
import { LabContext, useLab, useLabValue, type Direction } from './store';

const DIRECTIONS: { id: Direction; name: string; tag: string; signature: string; bg: string; ink: string; sub: string; font: string; swatches: string[] }[] = [
  {
    id: 'a',
    name: 'Beyond Borders',
    tag: 'Le terminal · voyage, aéroport, cinéma',
    signature: 'Détacher au doigt le talon de la carte d’embarquement : un déclic par trou, le tampon « Embarqué », le tableau des départs qui tombe.',
    bg: '#05070F',
    ink: '#F5F7FF',
    sub: '#9AA3C4',
    font: labFonts.signageHeavy,
    swatches: ['#05070F', '#F2EEE4', '#FFB547', '#2F6BFF', '#7DE3B9'],
  },
  {
    id: 'b',
    name: 'Liquid Intelligence',
    tag: 'La lentille · verre, profondeur, contexte',
    signature: 'Glisser la goutte Dalili sur ce qui t’inquiète : elle s’étire, s’aimante, fond dans l’élément et ouvre l’IA sur ce sujet. Lentille du temps qui grossit le parcours.',
    bg: '#EEF2FF',
    ink: '#0B1233',
    sub: '#4A5378',
    font: labFonts.system ?? labFonts.bodySemi,
    swatches: ['#F7F8FF', '#0B1233', '#014DF8', '#7A5AF8', '#5CE1B5'],
  },
  {
    id: 'c',
    name: 'A New Chapter',
    tag: 'Le carnet · papier, encre, humanité',
    signature: 'Tourner la page du carnet au doigt, avec une vraie pliure calculée par la carte graphique. Cocher ses papiers à l’encre bleue.',
    bg: '#F4EEE2',
    ink: '#1F2850',
    sub: '#6B6457',
    font: labFonts.serifBold,
    swatches: ['#F4EEE2', '#1F2850', '#1F4FE0', '#1C7A57', '#C4532D'],
  },
];

/**
 * LABO V2 — écran de développement (route `/labo`, absente du build de production).
 * Trois prototypes de l'accueil étudiant sur la même situation fictive, à basculer d'un toucher.
 * Liens : `dalili://labo?d=a|b|c&lang=fr|ar|en&fps=1`.
 */
export function LabScreen() {
  const fontsReady = useLabFonts();
  const value = useLabValue();
  const direction = useLab((s) => s.direction);
  const fps = useLab((s) => s.fps);
  const params = useLocalSearchParams<{ d?: string; lang?: string; fps?: string }>();

  useEffect(() => {
    const st = useLab.getState();
    if (params.d === 'a' || params.d === 'b' || params.d === 'c') st.setDirection(params.d);
    if (params.d === 'index') st.setDirection(null);
    if (params.lang === 'fr' || params.lang === 'ar' || params.lang === 'en') st.setLang(params.lang);
    if (params.fps === '1' && !st.fps) st.toggleFps();
    if (params.fps === '0' && st.fps) st.toggleFps();
  }, [params.d, params.lang, params.fps]);

  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: '#05070F' }} />;

  return (
    <LabContext.Provider value={value}>
      <View style={{ flex: 1, direction: value.rtl ? 'rtl' : 'ltr', backgroundColor: '#05070F' }}>
        {direction === 'a' ? <TerminalHome key={`a-${value.lang}`} /> : null}
        {direction === 'b' ? <LensHome key={`b-${value.lang}`} /> : null}
        {direction === 'c' ? <CarnetHome key={`c-${value.lang}`} /> : null}
        {direction ? <LabChip /> : <LabIndex />}
        {fps ? <FpsMeter /> : null}
        <StatusBar style={direction === 'b' || direction === 'c' ? 'dark' : 'light'} />
      </View>
    </LabContext.Provider>
  );
}

/** Le sommaire du labo : les trois directions, la langue, le moniteur d'images, la remise à zéro. */
function LabIndex() {
  const insets = useSafeAreaInsets();
  const setDirection = useLab((s) => s.setDirection);
  return (
    <ScrollView style={{ flex: 1, direction: 'ltr' }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: insets.bottom + 30, paddingHorizontal: 20, gap: 14 }}>
      <Animated.View entering={enter(0)}>
        <Text style={{ fontFamily: labFonts.monoBold, fontSize: 11, letterSpacing: 2.4, color: '#7C86A8' }}>DALILI · LABO V2 · DEV</Text>
        <Text style={{ fontFamily: fonts.displayBlack, fontSize: 34, lineHeight: 38, letterSpacing: -1.1, color: '#F5F7FF', marginTop: 10 }}>Trois directions pour l’accueil.</Text>
        <Text style={{ fontSize: 15, lineHeight: 22, color: '#AAB2CD', marginTop: 10 }}>
          Même situation partout : {persona.firstName}, {persona.fromCity} → {persona.toCity}, arrivée dans {persona.arrivalInDays} jours, visa à préparer, pas encore de logement.
        </Text>
      </Animated.View>
      {DIRECTIONS.map((d, i) => (
        <Animated.View key={d.id} entering={enter(i + 1)}>
          <PressableScale haptic="press" onPress={() => setDirection(d.id)} style={[styles.card, { backgroundColor: d.bg }]} accessibilityLabel={`${d.id.toUpperCase()}, ${d.name}. ${d.tag}`}>
            <View style={styles.cardTop}>
              <Text style={{ fontFamily: labFonts.monoBold, fontSize: 12, letterSpacing: 2, color: d.sub }}>{d.id.toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {d.swatches.map((c) => (
                  <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
                ))}
              </View>
            </View>
            <Text style={{ fontFamily: d.font, fontWeight: d.id === 'b' ? '700' : undefined, fontSize: d.id === 'a' ? 40 : 30, lineHeight: d.id === 'a' ? 40 : 34, letterSpacing: d.id === 'b' ? -0.8 : 0, color: d.ink, textTransform: d.id === 'a' ? 'uppercase' : 'none', marginTop: 10 }}>
              {d.name}
            </Text>
            <Text style={{ fontFamily: d.id === 'c' ? labFonts.hand : labFonts.bodySemi, fontSize: d.id === 'c' ? 20 : 13, color: d.sub, marginTop: 4 }}>{d.tag}</Text>
            <Text style={{ fontSize: 14, lineHeight: 20, color: d.ink, opacity: 0.86, marginTop: 12 }}>{d.signature}</Text>
          </PressableScale>
        </Animated.View>
      ))}
      <Animated.View entering={enter(4)}>
        <LabControls dark />
      </Animated.View>
      <Text style={{ fontSize: 12, lineHeight: 18, color: '#646D90', textAlign: 'center' }}>
        Écran de développement, absent du build de production. Données locales de démonstration : aucun appel au serveur, aucun store de l’app modifié.
      </Text>
    </ScrollView>
  );
}

/** Réglages du labo, partagés par le sommaire et la pastille. */
function LabControls({ dark }: { dark?: boolean }) {
  const lang = useLab((s) => s.lang);
  const fps = useLab((s) => s.fps);
  const setLang = useLab((s) => s.setLang);
  const toggleFps = useLab((s) => s.toggleFps);
  const reset = useLab((s) => s.reset);
  const langs: { id: Lang; label: string }[] = [
    { id: 'fr', label: 'Français' },
    { id: 'ar', label: 'العربية' },
    { id: 'en', label: 'English' },
  ];
  const ink = dark ? '#F5F7FF' : '#F5F7FF';
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.seg}>
        {langs.map((l) => (
          <PressableScale key={l.id} haptic="select" onPress={() => setLang(l.id)} style={[styles.segItem, lang === l.id && styles.segOn]} accessibilityState={{ selected: lang === l.id }}>
            <Text style={{ fontFamily: labFonts.bodySemi, fontSize: 13.5, color: lang === l.id ? '#05070F' : ink }}>{l.label}</Text>
          </PressableScale>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PressableScale haptic="select" onPress={toggleFps} style={[styles.btn, fps && styles.btnOn]} accessibilityRole="switch" accessibilityState={{ checked: fps }}>
          <Text style={{ fontFamily: labFonts.bodySemi, fontSize: 13.5, color: fps ? '#05070F' : ink }}>Images/s {fps ? 'activé' : 'coupé'}</Text>
        </PressableScale>
        <PressableScale
          haptic="press"
          onPress={() => {
            reset();
            haptics.success();
          }}
          style={styles.btn}>
          <Text style={{ fontFamily: labFonts.bodySemi, fontSize: 13.5, color: ink }}>Remettre la situation</Text>
        </PressableScale>
      </View>
    </View>
  );
}

/** Pastille du labo, dans la zone de l'heure : changer de direction sans quitter le prototype. */
function LabChip() {
  const insets = useSafeAreaInsets();
  const direction = useLab((s) => s.direction);
  const setDirection = useLab((s) => s.setDirection);
  const [open, setOpen] = useState(false);
  const top = Math.max(insets.top - 34, 4);
  return (
    <View style={[StyleSheet.absoluteFill, { direction: 'ltr' }]} pointerEvents="box-none">
      {open ? <PressableScale haptic={false} scaleTo={1} onPress={() => setOpen(false)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2,3,10,0.4)' }]} accessibilityLabel="Fermer le labo" /> : null}
      <PressableScale haptic="select" onPress={() => setOpen(!open)} style={[styles.chip, { top }]} accessibilityLabel="Réglages du labo" hitSlop={10}>
        <Text style={{ fontFamily: labFonts.monoBold, fontSize: 11, letterSpacing: 1.4, color: '#FFFFFF' }}>LAB · {direction?.toUpperCase()}</Text>
      </PressableScale>
      {open ? (
        <Animated.View entering={pop()} style={[styles.panel, { top: top + 34 }]}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {DIRECTIONS.map((d) => (
              <PressableScale
                key={d.id}
                haptic="select"
                onPress={() => {
                  setDirection(d.id);
                  setOpen(false);
                }}
                style={[styles.dirBtn, { backgroundColor: d.bg, borderColor: direction === d.id ? '#FFB547' : 'rgba(255,255,255,0.14)' }]}>
                <Text style={{ fontFamily: labFonts.monoBold, fontSize: 15, color: d.ink }}>{d.id.toUpperCase()}</Text>
                <Text style={{ fontSize: 10, color: d.sub }} numberOfLines={1}>
                  {d.name.split(' ')[0]}
                </Text>
              </PressableScale>
            ))}
          </View>
          <LabControls />
          <PressableScale
            haptic="tap"
            onPress={() => {
              setDirection(null);
              setOpen(false);
            }}
            style={styles.btn}>
            <Text style={{ fontFamily: labFonts.bodySemi, fontSize: 13.5, color: '#F5F7FF' }}>Sommaire du labo</Text>
          </PressableScale>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(128,128,128,0.35)' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: '#F5F7FF' },
  btn: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 10 },
  btnOn: { backgroundColor: '#7DE3B9', borderColor: '#7DE3B9' },
  chip: { position: 'absolute', left: 14, height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: 'rgba(5,8,20,0.78)', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  panel: { position: 'absolute', left: 12, right: 12, padding: 14, borderRadius: 22, backgroundColor: '#0D1329', gap: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  dirBtn: { flex: 1, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, gap: 2 },
});
