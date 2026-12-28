import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, View, type ScrollViewProps } from 'react-native';
import Animated, { scrollTo, useAnimatedReaction, useAnimatedRef, useScrollOffset, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Horizon } from '@/components/material/Horizon';
import { ScrollContext } from '@/components/motion/scroll';
import { haptics } from '@/lib/haptics';

import { useColors } from '@/theme/scheme';
import type { Sky } from '@/theme/tokens';

import { devScroll, useBarFollowsScroll } from './chrome';

export const TAB_BAR_SPACE = 110;

type Props = {
  children: ReactNode;
  /** Le ciel en haut de l'écran : celui du rôle, qui s'éclaircit avec le parcours. */
  sky?: Sky;
  /** Une autre avancée que celle du parcours (0 → 1). */
  dawn?: number;
  /** Un décor à la place du ciel (fixe, derrière l'en-tête et le contenu). */
  backdrop?: ReactNode;
  scroll?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
  /** Ajoute l'espace sous le contenu pour la tab bar flottante. */
  tabBar?: boolean;
  bg?: string;
  scrollProps?: ScrollViewProps;
  keyboard?: boolean;
  /** Tirer vers le bas relit les données de l'écran (oui par défaut ; non pour un formulaire, par exemple). */
  refreshable?: boolean;
  /** Pour amener l'écran à un endroit précis (reprendre une lecture). */
  goTo?: SharedValue<number>;
};

/** Gabarit d'écran : dégradé haut, safe-area, scroll (tirer pour actualiser), footer collant. */
export function Screen({ children, sky, dawn, backdrop, scroll = true, header, footer, padded = true, tabBar, bg, scrollProps, keyboard, refreshable = true, goTo }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  // Tirer vers le bas : tout ce que l'écran affiche est relu (publications, groupes, rendez-vous…).
  const refresh = async () => {
    setRefreshing(true);
    haptics.select();
    try {
      await qc.refetchQueries({ type: 'active' });
    } finally {
      setRefreshing(false);
    }
  };
  // Position de défilement suivie sur le thread UI : parallaxe et apparitions (`Reveal`) s'y calent.
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollOffset(scrollRef);
  useBarFollowsScroll(scrollY, !!tabBar && scroll);
  useAnimatedReaction(
    () => devScroll.get(),
    (y, prev) => {
      if (__DEV__ && prev !== null && y !== prev && y >= 0) scrollTo(scrollRef, 0, y, false);
    },
  );
  useAnimatedReaction(
    () => goTo?.get() ?? -1,
    (y, prev) => {
      if (y >= 0 && y !== prev) scrollTo(scrollRef, 0, y, true);
    },
  );
  const bottom = (tabBar ? TAB_BAR_SPACE : 24) + (footer ? 0 : insets.bottom);
  const content = scroll ? (
    <Animated.ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshable ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.muted} colors={[c.electric]} /> : undefined}
      {...scrollProps}
      contentContainerStyle={[padded && styles.pad, { paddingBottom: bottom }, scrollProps?.contentContainerStyle]}>
      {children}
    </Animated.ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && styles.pad]}>{children}</View>
  );

  // L'en-tête lit aussi le défilement (liseré qui apparaît) : le contexte enveloppe tout l'écran.
  const body = (
    <ScrollContext value={scroll ? scrollY : null}>
      {backdrop}
      {sky ? <Horizon sky={sky} dawn={dawn} base={bg ?? c.bg} /> : null}
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {header}
        {content}
        {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>{footer}</View> : null}
      </View>
    </ScrollContext>
  );

  return (
    <View style={[styles.root, { backgroundColor: bg ?? c.bg }]}>
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { paddingHorizontal: 20 },
  footer: { paddingHorizontal: 20, paddingTop: 10 },
});
