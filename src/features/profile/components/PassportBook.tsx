import { Canvas, Fill, makeImageFromView, Shader, Skia, ImageFormat } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, Share2 } from '@/components/icons';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Platform, Share, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LogoMark } from '@/components/brand/Logo';
import { toast } from '@/components/feedback/Toast';
import { useScrollY } from '@/components/motion/scroll';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { InkStamp, WearLayer } from '@/features/journey/components/InkStamp';
import { usePassportSlots, type PassportSlot } from '@/features/journey/passport';
import { useProfile } from '@/features/profile/store';
import { studyLevelLabel } from '@/features/profile/types';
import { useIsRTL, useT } from '@/i18n';
import { formatDayMonth } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { EASE_IN_OUT } from '@/theme/motion';
import { makeStyles } from '@/theme/scheme';
import { depth, fonts, motion, passportPaper as P } from '@/theme/tokens';

import { machineLines } from './machine-lines';

const COLS = 4;
const ROWS = 3;
const PER_PAGE = COLS * ROWS;
const EDGE = 6;
const RADIUS = 18;
/** L'espace entre l'en-tête et le livret, en haut de page (voir `StudentProfile`). */
const TOP_GAP = 6;
/** Le livret ne s'ouvre sous les yeux qu'une fois par lancement ; ensuite, il est déjà ouvert. */
let opened = false;

/** Le fond de sécurité d'une vraie page : des vagues fines qui se croisent et une rosace. Dessiné une fois, jamais animé. */
const guilloche = Skia.RuntimeEffect.Make(`
uniform float2 res;
half4 main(float2 p) {
  float a = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float y = p.y + 7.0 * sin(p.x * 0.031 + fk * 2.1) + 3.0 * sin(p.x * 0.083 + fk * 0.7);
    float d = abs(fract(y / 9.0 + fk * 0.5) - 0.5) * 9.0;
    a += (1.0 - smoothstep(0.0, 0.8, d)) * 0.13;
  }
  float2 c = p - float2(res.x * 0.82, res.y * 0.5);
  float r = length(c);
  float dr = abs(fract((r + 3.0 * sin(atan(c.y, c.x) * 12.0)) / 8.0) - 0.5) * 8.0;
  a += (1.0 - smoothstep(0.0, 0.8, dr)) * 0.16 * (1.0 - smoothstep(40.0, 130.0, r));
  return half4(half3(0.14, 0.32, 0.86) * a, a);
}`);

function Paper({ w, h, spine }: { w: number; h: number; /** Le côté de la pliure : l'ombre s'y creuse. */ spine: 'top' | 'bottom' }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: P.paper }]} pointerEvents="none">
      {guilloche ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <Shader source={guilloche} uniforms={{ res: [w, h] }} />
          </Fill>
        </Canvas>
      ) : null}
      <LinearGradient colors={spine === 'bottom' ? ['#0F1B4500', '#0F1B4538'] : ['#0F1B4538', '#0F1B4500']} style={{ position: 'absolute', left: 0, right: 0, height: 26, [spine]: 0 }} />
    </View>
  );
}

function Field({ label, value, onPress, wide }: { label: string; value: string; onPress?: () => void; wide?: boolean }) {
  const t = useT();
  const text = (
    <>
      <Text variant="caption" color={P.soft} numberOfLines={1} style={{ fontSize: 10.5, lineHeight: 14 }}>
        {label}
      </Text>
      <Text variant={wide ? 'h2' : 'smallStrong'} color={P.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {value}
      </Text>
    </>
  );
  const box = { width: wide ? '100%' : '50%', paddingEnd: 8 } as const;
  if (!onPress) return <View style={box}>{text}</View>;
  return (
    <PressableScale onPress={onPress} scaleTo={0.97} hitSlop={4} style={box} accessibilityLabel={`${label} : ${value}. ${t('passport.editA11y', { field: label })}`}>
      {text}
    </PressableScale>
  );
}

/** La page d'identité : ta photo, d'où tu pars, où tu vas. Chaque ligne se touche pour être corrigée. */
function IdentityPage({ h, onPhoto, posing }: { h: number; onPhoto: () => void; /** On photographie le livret : l'appareil photo s'efface. */ posing: boolean }) {
  const t = useT();
  const styles = useStyles();
  const profile = useProfile((s) => s.profile);
  const edit = () => router.push('/(app)/profil-ia');
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const from = profile.originCity || '—';
  const to = profile.destinationCity ?? t('common.france');
  // La photo suit la hauteur de la page : sur un petit téléphone, elle laisse la place aux lignes.
  const tall = Math.min(112, Math.round(h * 0.46));
  const [l1, l2] = machineLines({ name, from: profile.originCity ?? '', to: profile.destinationCity ?? '', arrival: profile.arrivalDate });
  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <Text variant="caption" color={P.soft} numberOfLines={1}>
          {t('passport.title')}
        </Text>
        <LogoMark size={20} />
      </View>
      <View style={styles.identity}>
        <PressableScale onPress={onPhoto} accessibilityLabel={t(profile.avatarUri ? 'profile.changePhoto' : 'profile.addPhoto')}>
          <View style={[styles.photo, { width: tall * 0.785, height: tall }]}>
            {profile.avatarUri ? (
              <Image source={{ uri: profile.avatarUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />
            ) : (
              <>
                <LinearGradient colors={[P.cover, P.coverLow]} style={StyleSheet.absoluteFill} />
                <Text variant="h1" color="#fff">
                  {(profile.firstName.charAt(0) + profile.lastName.charAt(0)).toUpperCase() || '?'}
                </Text>
              </>
            )}
          </View>
          {posing ? null : (
            <View style={styles.camera}>
              <Camera size={13} color="#fff" />
            </View>
          )}
        </PressableScale>
        <View style={styles.fields}>
          <Field wide label={t('passport.name')} value={name || '—'} />
          <Field label={t('passport.from')} value={from} onPress={edit} />
          <Field label={t('passport.to')} value={to} onPress={edit} />
          <Field label={t('passport.level')} value={profile.studyLevel ? studyLevelLabel(profile.studyLevel) : '—'} onPress={edit} />
          <Field label={t('passport.arrival')} value={profile.arrivalDate ? formatDayMonth(profile.arrivalDate) : '—'} onPress={edit} />
        </View>
      </View>
      <View style={styles.machine} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[l1, l2].map((l, i) => (
          <Text key={i} numberOfLines={1} ellipsizeMode="clip" style={styles.code}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Une case : le tampon posé de travers, ou sa place en pointillés. Elle ouvre l'étape. */
function Slot({ s, w, h }: { s: PassportSlot; w: number; h: number }) {
  const t = useT();
  const styles = useStyles();
  const open = () => (s.stepId ? router.push({ pathname: '/(app)/etape/[id]', params: { id: s.stepId } }) : router.push('/(app)/parcours'));
  const a11y = s.stamp ? s.stamp.a11y : t(s.next ? 'passport.slotNext' : 'passport.slotTodo', { label: s.label });
  return (
    <PressableScale onPress={open} style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center', zIndex: s.stamp ? 0 : 2 }} accessibilityLabel={a11y}>
      {s.stamp ? (
        <View style={{ maxWidth: w + 6, transform: [{ translateX: s.stamp.jitter[0] }, { translateY: s.stamp.jitter[1] }, { rotate: `${s.stamp.rotate}deg` }] }}>
          <InkStamp size="sm" label={s.stamp.label} line={s.stamp.line} ink={s.stamp.ink} round={s.stamp.round} />
        </View>
      ) : (
        <View style={[styles.empty, { width: w - 10 }, s.next && styles.emptyNext]}>
          <Text variant="caption" color={s.next ? P.accent : P.soft} align="center" numberOfLines={s.next || !s.label.includes(' ') ? 1 : 2} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 10, lineHeight: 12 }}>
            {s.label}
          </Text>
          {s.next ? (
            <Text variant="caption" color={P.accent} numberOfLines={1} style={{ fontSize: 9, lineHeight: 12 }}>
              {t('passport.next')}
            </Text>
          ) : null}
        </View>
      )}
    </PressableScale>
  );
}

/** Une page de tampons : elle pivote sur son bord pour découvrir la suivante, sous le doigt. */
function StampPage({ i, count, pos, dir, front, slots, w, h, stamped }: { i: number; count: number; pos: SharedValue<number>; dir: number; front: boolean; slots: PassportSlot[]; w: number; h: number; stamped: number }) {
  const t = useT();
  const styles = useStyles();
  const turn = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, pos.get() - i));
    return { opacity: k > 0.55 ? 0 : 1, transform: [{ perspective: depth.perspective * 1.4 }, { rotateY: `${-k * 165 * dir}deg` }] };
  });
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, pos.get() - i)) * 0.5 }));
  const gw = w - 20;
  const gh = h - 50;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { zIndex: count - i, transformOrigin: dir === 1 ? 'left' : 'right', overflow: 'hidden', borderBottomLeftRadius: RADIUS - EDGE, borderBottomRightRadius: RADIUS - EDGE }, turn]}
      pointerEvents={front ? 'auto' : 'none'}
      accessibilityElementsHidden={!front}
      importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}>
      <Paper w={w} h={h} spine="top" />
      <View style={styles.stampHead}>
        <Text variant="h3" color={P.ink}>
          {stamped ? t('passport.count', { count: stamped }) : t('passport.none')}
        </Text>
        <Text variant="caption" color={P.soft}>
          {t('passport.page', { n: i + 1, total: count })}
        </Text>
      </View>
      <View style={{ width: gw, height: gh, marginHorizontal: 10, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' }}>
        {slots.map((s) => (
          <Slot key={s.key} s={s} w={Math.floor(gw / COLS)} h={gh / ROWS} />
        ))}
        {/* L'encre usée ne touche que les tampons : les cases vides passent au-dessus. */}
        {slots.some((s) => s.stamp) ? (
          <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]} pointerEvents="none">
            <WearLayer paper={P.paper} density={0.34} seed={3 + i} />
          </View>
        ) : null}
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: P.coverLow }, shade]} />
    </Animated.View>
  );
}

/**
 * Ton passeport, ouvert à plat : en haut qui tu es, en bas une case par étape de ton parcours. Il s'ouvre à la
 * première visite ; quand on descend, la page d'identité se referme et laisse monter les tampons. La page du bas se
 * tourne au doigt. On peut en partager l'image.
 */
export function PassportBook({ onPhoto }: { onPhoto: () => void }) {
  const t = useT();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const scrollY = useScrollY();
  const dir = useIsRTL() ? -1 : 1;
  const slots = usePassportSlots();
  const profile = useProfile((s) => s.profile);
  const w = Math.min(width, 520) - 40 - EDGE * 2;
  const h = Math.round(w * 0.6);
  const pages = Math.max(1, Math.ceil(slots.length / PER_PAGE));
  const stamped = slots.filter((s) => s.stamp).length;
  const first = Math.max(0, Math.floor(slots.findIndex((s) => s.next) / PER_PAGE));
  const pos = useSharedValue(first);
  const shown = useSharedValue(first);
  const from = useSharedValue(first);
  const [page, setPage] = useState(first);
  const still = reduce || opened;
  const open = useSharedValue(still ? 1 : 0);
  const book = useRef<ViewInstance>(null);
  const [posing, setPosing] = useState(false);

  useEffect(() => {
    opened = true;
    if (!still) open.set(withDelay(260, withTiming(1, { duration: 1150, easing: EASE_IN_OUT })));
    // Une seule fois, à l'ouverture de l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flip = (p: number) => {
    setPage(p);
    haptics.select();
  };
  useAnimatedReaction(
    () => Math.max(0, Math.min(pages - 1, Math.round(pos.get()))),
    (now) => {
      if (now === shown.get()) return;
      shown.set(now);
      scheduleOnRN(flip, now);
    },
  );
  const pan = Gesture.Pan()
    .enabled(pages > 1)
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onStart(() => from.set(pos.get()))
    .onUpdate((e) => {
      const next = from.get() - (e.translationX * dir) / (w * 0.8);
      pos.set(next < 0 ? next * 0.1 : next > pages - 1 ? pages - 1 + (next - pages + 1) * 0.12 : next);
    })
    .onEnd((e) => {
      const v = (-e.velocityX * dir) / (w * 0.8);
      const base = Math.round(from.get());
      const to = Math.max(0, Math.min(pages - 1, Math.max(base - 1, Math.min(base + 1, Math.round(pos.get() + v * 0.2)))));
      pos.set(reduce ? withTiming(to, { duration: 1 }) : withSpring(to, { ...motion.springFirm, velocity: v }));
    });

  // Un œil assez loin pour que la page, dressée vers toi, ne dépasse jamais des bords de l'écran (≈ 9 % plus large au plus).
  const lens = (h + EDGE) * 12;
  // Comme un vrai livret, la page d'identité se referme vers toi quand on descend et se rouvre vers toi quand on remonte.
  // Son bord haut reste sous l'en-tête : l'angle est la solution exacte de « hauteur vue en perspective = place qui reste »,
  // rejointe en douceur sur les premiers points de défilement.
  const upper = useAnimatedStyle(() => {
    const o = open.get();
    if (o < 1) return { opacity: o > 0.5 ? 1 : 0, transform: [{ perspective: lens }, { rotateX: `${-(1 - o) * 180}deg` }] };
    const y = reduce ? 0 : Math.max(0, scrollY?.get() ?? 0);
    const left = 1 - Math.max(0, Math.min(1, (y - TOP_GAP) / (h + EDGE)));
    const q = left / 12;
    const angle = (Math.atan(q) + Math.acos(left / Math.sqrt(1 + q * q))) * interpolate(y, [0, 24], [0, 1], 'clamp');
    return { opacity: left > 0.01 ? 1 : 0, transform: [{ perspective: lens }, { rotateX: `${-angle}rad` }] };
  });
  // Plus la page se referme, moins elle prend la lumière.
  const dusk = useAnimatedStyle(() => ({ opacity: reduce ? 0 : interpolate(scrollY?.get() ?? 0, [TOP_GAP, h], [0, 0.55], 'clamp') }));
  // La couverture ne sert qu'à l'ouverture du livret, à la première visite.
  const cover = useAnimatedStyle(() => {
    const o = open.get();
    return { opacity: o > 0.5 ? 0 : 1, transform: [{ perspective: lens }, { rotateX: `${o * 180}deg` }] };
  });

  const share = async () => {
    const message = t('passport.shareText', { count: stamped, from: profile.originCity || t('home.fromHome'), to: profile.destinationCity ?? t('common.france') });
    try {
      // iPhone : l'image du passeport. Ailleurs, la feuille de partage n'accepte que du texte.
      // Le livret se pose sur sa première page, celle des premiers tampons, le temps de la photo.
      setPosing(true);
      pos.set(0);
      await new Promise((r) => setTimeout(r, 160));
      const image = Platform.OS === 'ios' ? await makeImageFromView(book as unknown as RefObject<number>) : null;
      setPosing(false);
      if (!image) {
        await Share.share({ message });
        return;
      }
      const file = new File(Paths.cache, 'passeport-dalili.png');
      if (file.exists) file.delete();
      file.create();
      await file.write(image.encodeToBytes(ImageFormat.PNG, 100));
      // « Enregistrer l'image » demande une autorisation (NSPhotoLibraryAddUsageDescription) que l'app installée n'a
      // pas : iOS la fermerait. On retire ce choix tant qu'une nouvelle version ne l'ajoute pas.
      await Share.share({ message, url: file.uri }, { excludedActivityTypes: ['com.apple.UIKit.activity.SaveToCameraRoll'] });
    } catch {
      setPosing(false);
      toast(t('passport.shareFailed'), 'info');
    }
  };

  // Développement : `/profil?page=2` tourne la page, `/profil?partage=1` ouvre le partage, pour les captures.
  const dev = useLocalSearchParams<{ page?: string; partage?: string }>();
  useEffect(() => {
    if (!__DEV__) return;
    if (dev.page) pos.set(withTiming(Number(dev.page) - 1, { duration: 900 }));
    const timer = dev.partage ? setTimeout(() => void share(), 300) : undefined;
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dev.page, dev.partage]);

  return (
    <View style={{ gap: 14 }}>
      <View ref={book} collapsable={false} style={{ width: w + EDGE * 2, height: h * 2 + EDGE * 2, alignSelf: 'center' }}>
        <View style={[styles.half, styles.lower, { top: h + EDGE, height: h + EDGE }]}>
          <GestureDetector gesture={pan}>
            <View style={{ width: w, height: h }} accessible={false}>
              {Array.from({ length: pages }, (_, i) =>
                Math.abs(i - page) <= 1 ? <StampPage key={i} i={i} count={pages} pos={pos} dir={dir} front={i === page} slots={slots.slice(i * PER_PAGE, (i + 1) * PER_PAGE)} w={w} h={h} stamped={stamped} /> : null,
              )}
            </View>
          </GestureDetector>
        </View>
        <Animated.View style={[styles.half, styles.upper, { top: 0, height: h + EDGE, transformOrigin: 'bottom' }, upper]}>
          <View style={{ width: w, height: h, overflow: 'hidden', borderTopLeftRadius: RADIUS - EDGE, borderTopRightRadius: RADIUS - EDGE }}>
            <Paper w={w} h={h} spine="bottom" />
            <IdentityPage h={h} onPhoto={onPhoto} posing={posing} />
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: P.coverLow }, dusk]} />
          </View>
        </Animated.View>
        {/* Le dessus de la couverture : ce qu'on voit quand le livret est fermé. */}
        <Animated.View pointerEvents="none" style={[styles.half, styles.lower, { top: h + EDGE, height: h + EDGE, transformOrigin: 'top' }, cover]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <LinearGradient colors={[P.cover, P.coverLow]} style={[StyleSheet.absoluteFill, styles.coverFace]}>
            <LogoMark size={64} color={P.foil} />
            <Text variant="h3" color={P.foil}>
              {t('passport.cover')}
            </Text>
          </LinearGradient>
        </Animated.View>
      </View>
      <View style={styles.actions}>
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {pages > 1 ? Array.from({ length: pages }, (_, i) => <View key={i} style={[styles.dot, i === page && styles.dotOn]} />) : null}
        </View>
        <PressableScale onPress={() => void share()} haptic="press" style={styles.share} accessibilityLabel={t('passport.share')}>
          <Share2 size={16} color="#fff" />
          <Text variant="smallStrong" color="#fff">
            {t('passport.share')}
          </Text>
        </PressableScale>
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  half: { position: 'absolute', left: 0, right: 0, alignItems: 'center', backgroundColor: P.cover, boxShadow: '0px 18px 40px rgba(0,0,0,0.4)' },
  upper: { paddingTop: EDGE, borderTopLeftRadius: RADIUS, borderTopRightRadius: RADIUS },
  lower: { borderBottomLeftRadius: RADIUS, borderBottomRightRadius: RADIUS },
  coverFace: { alignItems: 'center', justifyContent: 'center', gap: 14, borderBottomLeftRadius: RADIUS, borderBottomRightRadius: RADIUS },
  page: { flex: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  photo: { borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: P.line },
  camera: { position: 'absolute', end: -6, bottom: -6, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: P.accent, borderWidth: 2.5, borderColor: P.paper },
  fields: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  machine: { borderTopWidth: 1, borderTopColor: P.line, paddingTop: 6, direction: 'ltr' },
  code: { fontFamily: fonts.displayBold, fontSize: 11, lineHeight: 15, letterSpacing: 2.2, color: P.soft, textAlign: 'left' },
  stampHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40, paddingHorizontal: 16, paddingTop: 6 },
  empty: { minHeight: 34, paddingHorizontal: 5, paddingVertical: 4, borderRadius: 7, borderWidth: 1.2, borderStyle: 'dashed', borderColor: P.dash, alignItems: 'center', justifyContent: 'center' },
  emptyNext: { borderColor: P.accent, borderWidth: 1.6, backgroundColor: 'rgba(29,71,210,0.08)' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(168,199,255,0.4)' },
  dotOn: { width: 20, backgroundColor: '#fff' },
  share: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: 'rgba(168,199,255,0.14)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.28)' },
}));
