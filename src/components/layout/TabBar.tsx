import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { DaliliOrb } from '@/components/brand/DaliliOrb';
import { AuroraIcon, type AuroraIconName } from '@/components/icons';
import { Glass, GlassLight } from '@/components/material/Glass';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useUnreadCount } from '@/features/messages/hooks';
import { useProfile } from '@/features/profile/store';
import { useIsRTL, useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { useRoleTheme } from '@/theme';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, motion } from '@/theme/tokens';

import { barCompact } from './chrome';
import { LivingIcon } from './LivingIcon';

const ICONS = { index: 'Home', explorer: 'Explore', communaute: 'Community', profil: 'Profile', agenda: 'Agenda', conversations: 'Messages' } as const satisfies Record<string, AuroraIconName>;

/** Un compte est étudiant OU mentor : chacun ses onglets. L'étudiant a Dalili IA au centre. */
const TABS = {
  student: ['index', 'explorer', 'ia', 'communaute', 'profil'],
  mentor: ['index', 'agenda', 'communaute', 'conversations', 'profil'],
} as const;
type TabName = keyof typeof ICONS | 'ia';

const HEIGHT = 66;
const PAD = 6;
const MARGIN = 14;

/** Une rangée d'onglets. Dessinée deux fois : au repos, et « vue à travers la lentille » (couleur, pleine, agrandie). */
function Row({ tabs, lens, color, width, unread, current }: { current?: string; unread: boolean; tabs: readonly TabName[]; lens?: boolean; color: string; width: number }) {
  const { c, scheme } = useTheme();
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', width, height: HEIGHT - PAD * 2 }}>
      {tabs.map((name) => (
        <View key={name} style={styles.cell}>
          <View style={[styles.icon, lens && { transform: [{ scale: 1.1 }] }]}>
            {name === 'ia' ? (
              <View style={{ margin: -10 }}>
                <DaliliOrb size={46} still surface={scheme} />
              </View>
            ) : (
              lens ? <LivingIcon name={ICONS[name]} on={name === current} color={color} cut={c.card} /> : <AuroraIcon name={ICONS[name]} size={24} color={color} />
            )}
            {unread && name === 'conversations' ? <View style={[styles.unread, { backgroundColor: c.danger, borderColor: c.card }]} /> : null}
          </View>
          <Text variant="caption" color={color} style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {t(`tabs.${name}`)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * La barre de verre. Une lentille glisse sous l'onglet actif : ce qu'on voit au travers est coloré et grossi, découpé au
 * pixel près pendant le trajet. On peut aussi la prendre au doigt et la faire glisser d'un onglet à l'autre.
 * Elle se tasse quand on lit vers le bas (`barCompact`).
 */
export function TabBar(props: BottomTabBarProps) {
  // Dalili IA et l'accueil étudiant sont toujours nuit : la barre s'accorde à l'écran.
  const mentor = useProfile((s) => s.profile.activeRole === 'mentor');
  const name = props.state.routes[props.state.index]?.name;
  const night = name === 'ia' || (name === 'index' && !mentor);
  return (
    <SchemeContext value={night ? 'dark' : null}>
      <Bar {...props} />
    </SchemeContext>
  );
}

function Bar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, scheme } = useTheme();
  const themed = useStyles();
  const t = useT();
  const rtl = useIsRTL();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { accent } = useRoleTheme();
  const role = useProfile((s) => s.profile.activeRole);
  const tabs: readonly TabName[] = role === 'mentor' ? TABS.mentor : TABS.student;

  const unread = useUnreadCount();

  const width = Math.min(screen.width - MARGIN * 2, 520);
  const inner = width - PAD * 2;
  const cell = inner / tabs.length;
  const current = tabs.indexOf(state.routes[state.index]?.name as TabName);
  const slot = rtl ? tabs.length - 1 - current : current;

  const pos = useSharedValue(slot);
  const target = useSharedValue(slot);
  const grab = useSharedValue(0);

  useEffect(() => {
    barCompact.set(withTiming(0, { duration: 200 }));
    if (current < 0) return;
    target.set(slot);
    pos.set(reduce ? slot : withSpring(slot, motion.springLiquid));
  }, [slot, current, pos, target, reduce]);

  const go = (name: TabName) => {
    const index = state.routes.findIndex((r) => r.name === name);
    const route = state.routes[index];
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (state.index !== index && !event.defaultPrevented) navigateToTab(route.key);
  };
  const drop = (i: number) => {
    const name = tabs[rtl ? tabs.length - 1 - i : i];
    if (name) go(name);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-24, 24])
    .onStart(() => {
      grab.set(withSpring(1, motion.spring));
    })
    .onUpdate((e) => {
      const x = Math.min(tabs.length - 1, Math.max(0, (e.x - PAD) / cell - 0.5));
      if (Math.round(x) !== Math.round(target.get())) scheduleOnRN(haptics.select);
      target.set(x);
      pos.set(withSpring(x, motion.springFirm));
    })
    .onEnd(() => {
      const i = Math.round(target.get());
      target.set(i);
      pos.set(withSpring(i, motion.springLiquid));
      scheduleOnRN(drop, i);
    })
    .onFinalize(() => {
      grab.set(withSpring(0, motion.spring));
    });

  const bar = useAnimatedStyle(() => {
    const k = barCompact.get();
    return { transform: [{ translateY: k * 9 }, { scale: 1 - k * 0.07 }] };
  });
  // La matière s'étire dans le sens du trajet, puis se repose ; la découpe, elle, suit sans se déformer.
  const drop3d = useAnimatedStyle(() => {
    const stretch = Math.min(0.24, Math.abs(target.get() - pos.get()) * 0.24);
    const g = grab.get() * 0.06;
    return { transform: [{ translateX: pos.get() * cell }, { scaleX: 1 + stretch + g }, { scaleY: 1 - stretch * 0.35 + g }] };
  });
  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: pos.get() * cell }] }));
  const counter = useAnimatedStyle(() => ({ transform: [{ translateX: -pos.get() * cell }] }));

  const lensStyle = [styles.lens, { width: cell }];
  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: insets.bottom > 0 ? insets.bottom - 10 : 12 }]}>
      {/* Le contenu s'éteint avant de passer sous la barre : rien ne se lit à moitié dessous. */}
      <LinearGradient pointerEvents="none" colors={[`${c.bg}00`, `${c.bg}E6`, c.bg]} locations={[0, 0.62, 0.88]} style={StyleSheet.absoluteFill} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ width, height: HEIGHT }, bar]}>
          <Glass material="liquid" radius={HEIGHT / 2} style={StyleSheet.absoluteFill} />
          <View style={styles.inside}>
            {current >= 0 ? (
              <Animated.View pointerEvents="none" style={[lensStyle, themed.lens, drop3d]}>
                <GlassLight radius={(HEIGHT - PAD * 2) / 2} material="crystal" />
              </Animated.View>
            ) : null}
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Row tabs={tabs} unread={unread > 0} color={c.subtle} width={inner} />
            </View>
            {current >= 0 ? (
              <Animated.View pointerEvents="none" style={[lensStyle, styles.clip, { backgroundColor: 'transparent' }, clip]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <View style={[StyleSheet.absoluteFill, themed.lensFill]} />
                <Animated.View style={[{ width: inner, position: 'absolute', left: 0, top: 0 }, counter]}>
                  <Row tabs={tabs} current={state.routes[state.index]?.name} unread={unread > 0} lens color={scheme === 'dark' && role !== 'mentor' ? aurora.glacier : accent} width={inner} />
                </Animated.View>
              </Animated.View>
            ) : null}
            <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]} accessibilityRole="tablist">
              {tabs.map((name) => {
                const focused = state.routes[state.index]?.name === name;
                return (
                  <PressableScale
                    key={name}
                    haptic="select"
                    scaleTo={1}
                    onPress={() => go(name)}
                    style={{ flex: 1 }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: focused }}
                    accessibilityLabel={name === 'conversations' && unread ? t('common.messagesUnread', { count: unread }) : t(name === 'ia' ? 'tabs.ai' : `tabs.${name}`)}
                  />
                );
              })}
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: 26 },
  inside: { position: 'absolute', left: PAD, right: PAD, top: PAD, bottom: PAD },
  lens: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: (HEIGHT - PAD * 2) / 2 },
  clip: { overflow: 'hidden' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  icon: { height: 26, alignItems: 'center', justifyContent: 'center' },
  unread: { position: 'absolute', top: 0, end: -4, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  label: { fontSize: 10.5, lineHeight: 13, paddingHorizontal: 2 },
});

const useStyles = makeStyles(({ scheme }) => ({
  // Opaque : la rangée au repos disparaît sous la lentille, seule la rangée colorée s'y voit.
  lensFill: { backgroundColor: scheme === 'dark' ? '#1B2A5C' : '#FFFFFF' },
  lens: { boxShadow: scheme === 'dark' ? '0px 4px 14px rgba(0,0,0,0.35)' : '0px 4px 14px rgba(36,91,255,0.16)' },
}));
