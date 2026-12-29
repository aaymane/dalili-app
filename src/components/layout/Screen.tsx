import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import Animated, { scrollTo, useAnimatedReaction, useAnimatedRef, useScrollOffset, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { ScrollContext } from '@/components/motion/scroll';
import { haptics } from '@/lib/haptics';

import { SchemeContext, useColors } from '@/theme/scheme';
import type { Sky } from '@/theme/tokens';

import { NightHero } from './NightHero';
import { devScroll, useBarFollowsScroll } from './chrome';

export const TAB_BAR_SPACE = 110;

type Props = {
  children: ReactNode;
  /** La nuit du rôle en haut (en-tête, titre), la feuille courbe dessous (tout le reste). */
  sky?: Sky;
  /** Le jour qui se lève sur l'horizon, d'un écran à étapes au suivant (0 → 1). */
  dawn?: number;
  /** Avec `sky` : le titre et sa phrase, posés sur la nuit. */
  title?: string;
  text?: string;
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
export function Screen({ children, sky, dawn, title, text, backdrop, scroll = true, header, footer, padded = true, tabBar, bg, scrollProps, keyboard, refreshable = true, goTo }: Props) {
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
  const { height } = useWindowDimensions();
  const night = !!sky && !backdrop;
  // La nuit porte l'en-tête et le titre ; ce qui se lit vit sur la feuille.
  const page = !night ? (
    children
  ) : (
    <>
      {title ? (
        <SchemeContext value="dark">
          <NightHero title={title} text={text} />
        </SchemeContext>
      ) : null}
      <ArcSheet deep={scroll} fill={!scroll} style={[{ paddingTop: 6 }, padded && styles.pad, scroll && { minHeight: height * 0.6 }]}>
        {children}
      </ArcSheet>
    </>
  );
  const bottom = (tabBar ? TAB_BAR_SPACE : 24) + (footer ? 0 : insets.bottom);
  const content = scroll ? (
    <Animated.ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshable ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.muted} colors={[c.electric]} /> : undefined}
      {...scrollProps}
      contentContainerStyle={[padded && !night && styles.pad, { paddingBottom: bottom }, scrollProps?.contentContainerStyle]}>
      {page}
    </Animated.ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && !night && styles.pad]}>{page}</View>
  );

  // L'en-tête lit aussi le défilement (liseré qui apparaît) : le contexte enveloppe tout l'écran.
  const body = (
    <ScrollContext value={scroll ? scrollY : null}>
      {backdrop}
      {night ? <NightSky role={sky === 'mentor' || sky === 'sos' ? sky : 'student'} part={0.55} dawn={dawn} /> : null}
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {night ? <SchemeContext value="dark">{header}</SchemeContext> : header}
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
