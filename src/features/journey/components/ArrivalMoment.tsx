import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { PlaneLanding } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TiltingStarField } from '@/components/brand/StarField';
import { celebrate } from '@/components/feedback/Confetti';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { SplitFlap, type FlapTileSize } from '@/features/home/mentor/SplitFlap';
import { effectiveArrival, useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { formatDayMonth } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { radius, stampInks } from '@/theme/tokens';

import { stampLine } from '../passport';
import { useJourneyStore } from '../store';
import { useTicket } from '../ticket';
import { StampBurst } from './InkStamp';

/** Le déroulé, en ms : la ville s'allume, puis le statut, puis le tampon tombe, puis on souhaite la bienvenue. */
const CITY_AT = 450;
const STATUS_AT = 950;
const STAGGER = 55;
const STAMP_AT = 2250;
const WELCOME_AT = STAMP_AT + 450;

/** Le statut et le tampon : la même encre menthe que le « fait » sur fond nuit. */
const INK = stampInks[0];
/** Le papier sous le tampon (le fond du tableau sur la nuit) : l'usure de l'encre prend sa couleur. */
const PAPER = '#0B1040';

const SCREEN_PAD = 20;
const BOARD_PAD = 18;
/** Un tableau a des colonnes de largeur fixe, qui remplissent sa largeur : les cases vides restent des palettes. */
const MAX_COLS = 14;
/** La largeur visée d'une tuile : assez grande pour être le héros de l'écran. */
const TILE_W = 32;

/** Les volets ne savent écrire que l'alphabet latin (une ville saisie en arabe s'affiche en texte). */
const LATIN = /^[A-Z0-9ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸ' .-]+$/;

/** Autant de cases que la largeur en permet (et au moins le mot le plus long), toutes de la même taille, bord à bord. */
function boardGrid(inner: number, longest: number): { cols: number; tile: FlapTileSize } {
  const cols = Math.min(MAX_COLS, Math.max(longest, Math.round((inner + 3) / (TILE_W + 3))));
  const gap = cols > 10 ? 2 : 3;
  const w = Math.floor((inner - (cols - 1) * gap) / cols);
  return { cols, tile: { w, h: Math.round(w * 1.42), font: Math.round(w * 0.98), r: Math.max(4, Math.round(w * 0.2)), gap, shadow: 3 } };
}

/**
 * Le jour J (docs/DIRECTION.md, « Le tableau des arrivées ») : une fois, à la première ouverture du jour d'arrivée.
 * Un tableau des arrivées s'allume en volets — la ville de départ, puis le statut qui se pose sur « ARRIVÉ » avec un
 * cliquetis —, un tampon d'entrée s'abat dessus (« ARRIVÉE · 14 DÉC · LYON », le même que dans le passeport), puis
 * « Bienvenue à Lyon ». Le billet de l'accueil porte ensuite ce tampon. Mouvement réduit : tout est posé d'emblée,
 * le tampon apparaît en fondu.
 */
export function ArrivalMoment() {
  const { c, gradients } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const tr = useT();
  const profile = useProfile((s) => s.profile);
  const markArrivalSeen = useJourneyStore((s) => s.markArrivalSeen);
  const { data } = useTicket();
  const [stamped, setStamped] = useState(false);

  const arrival = effectiveArrival(profile);
  const city = data.from.toLocaleUpperCase('fr-FR');
  const status = tr('arrival.landed');
  const cityTiles = LATIN.test(city) && city.length <= MAX_COLS;
  const { cols, tile } = boardGrid(width - SCREEN_PAD * 2 - BOARD_PAD * 2 - 2, Math.max(status.length, cityTiles ? city.length : 0));
  const stampLabel = tr('arrival.stamp').toLocaleUpperCase();

  useEffect(() => {
    if (profile.arrivalDate) markArrivalSeen(profile.arrivalDate.slice(0, 10));
    const timers = [
      setTimeout(() => setStamped(true), reduce ? 200 : STAMP_AT),
      // Le tampon vient de claquer : la victoire (la plus grande du parcours, elle a droit aux confettis).
      setTimeout(
        () => {
          haptics.success();
          celebrate();
        },
        reduce ? 400 : WELCOME_AT,
      ),
    ];
    return () => timers.forEach(clearTimeout);
  }, [markArrivalSeen, profile.arrivalDate, reduce]);

  return (
    <LinearGradient colors={gradients.night} style={styles.root}>
      <NightStatusBar />
      <TiltingStarField ignite origin={{ x: 0.5, y: 0.3 }} />
      <View style={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.stage}>
          <Animated.View entering={rise(150)}>
            <View
              style={styles.board}
              accessible
              accessibilityRole="header"
              accessibilityLabel={tr('arrival.a11y', { from: data.from, to: data.to, date: formatDayMonth(arrival) })}>
              <View style={styles.head}>
                <View style={styles.headStart}>
                  <PlaneLanding size={16} color={INK} />
                  <Text variant="overline" color={c.white}>
                    {tr('arrival.board')}
                  </Text>
                </View>
                <Text variant="overline" color="rgba(255,255,255,0.55)" numberOfLines={1} style={styles.headEnd}>
                  {`${data.to} · ${formatDayMonth(arrival)}`}
                </Text>
              </View>
              <View style={styles.rule} />
              <Text variant="overline" color="rgba(255,255,255,0.5)" style={styles.column}>
                {tr('arrival.from')}
              </Text>
              {cityTiles ? (
                <SplitFlap value={city.padEnd(cols)} label={data.from} size={tile} delay={CITY_AT} stagger={STAGGER} />
              ) : (
                <Text variant="h1" color={c.white} numberOfLines={1} adjustsFontSizeToFit>
                  {data.from}
                </Text>
              )}
              <Text variant="overline" color="rgba(255,255,255,0.5)" style={[styles.column, styles.columnNext]}>
                {tr('arrival.status')}
              </Text>
              <SplitFlap value={status.padEnd(cols)} label={status} size={tile} delay={STATUS_AT} stagger={STAGGER} tick color={INK} />
            </View>
            {stamped ? (
              <View style={styles.stamp} pointerEvents="none">
                <StampBurst size="lg" label={stampLabel} line={stampLine(profile, arrival)} ink={INK} rotate={-8} wear={{ paper: PAPER, seed: 7 }} />
              </View>
            ) : null}
          </Animated.View>

          <View style={styles.welcome}>
            <Animated.View entering={rise(WELCOME_AT)} accessible accessibilityRole="header">
              <Text variant="hero" color={c.white} align="center">
                {profile.firstName ? tr('arrival.titleName', { city: data.to, name: profile.firstName }) : tr('arrival.title', { city: data.to })}
              </Text>
            </Animated.View>
            <Animated.View entering={rise(WELCOME_AT + 120)} style={{ gap: 10 }}>
              <Text variant="body" color="rgba(255,255,255,0.75)" align="center">
                {tr('arrival.text')}
              </Text>
              <Text variant="small" color="rgba(255,255,255,0.5)" align="center">
                {tr('arrival.passport')}
              </Text>
            </Animated.View>
          </View>
        </View>

        <Animated.View entering={rise(WELCOME_AT + 300)}>
          <Button label={tr('arrival.go')} variant="white" onPress={() => router.back()} />
        </Animated.View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, paddingHorizontal: SCREEN_PAD },
  // Le tableau, son tampon et la bienvenue forment un seul bloc, centré au-dessus du bouton.
  stage: { flex: 1, justifyContent: 'center' },
  board: {
    padding: BOARD_PAD,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(6,10,38,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headStart: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headEnd: { flexShrink: 1 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 14, marginBottom: 16 },
  column: { fontSize: 9, marginBottom: 8 },
  columnNext: { marginTop: 18 },
  // Le tampon mord sur le bas du tableau et déborde dessous, de travers : un coup de tampon, pas un élément aligné.
  // Il ne cache pas le statut : c'est l'information.
  stamp: { position: 'absolute', end: 4, bottom: -64 },
  welcome: { gap: 14, marginTop: 92 },
});
