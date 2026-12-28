import { router, type Href } from 'expo-router';
import { CalendarHeart, CalendarX2, Hourglass, ListRestart, MessageCircle, PartyPopper, ShieldAlert, Sunrise, Video, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { useDawn } from '@/components/material/dawn';
import { NightSky } from '@/components/material/NightSky';
import { SpatialCard } from '@/components/material/SpatialCard';
import { SwipeAway } from '@/components/motion/SwipeAway';
import { ArrowRight, ChevronRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { FeedItem, FeedKind } from '@/features/notifications/feed';
import { useFeedStore } from '@/features/notifications/feed-store';
import { useFeed } from '@/features/notifications/useFeed';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { leave, reflow, rise } from '@/theme/motion';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import type { Tone } from '@/theme/tokens';

const LOOK: Record<FeedKind, { icon: LucideIcon; tone: Tone }> = {
  step: { icon: Sunrise, tone: 'blue' },
  catchUp: { icon: ListRestart, tone: 'amber' },
  paper: { icon: ShieldAlert, tone: 'amber' },
  call: { icon: Video, tone: 'green' },
  accepted: { icon: Video, tone: 'green' },
  cancelled: { icon: CalendarX2, tone: 'slate' },
  event: { icon: CalendarHeart, tone: 'violet' },
  message: { icon: MessageCircle, tone: 'blue' },
  request: { icon: Hourglass, tone: 'amber' },
  waiting: { icon: Hourglass, tone: 'slate' },
  welcome: { icon: PartyPopper, tone: 'violet' },
};

const open = (n: FeedItem) => router.push(n.href as Href);

/** La première chose à faire : une seule carte allumée, comme sur l'accueil. */
function Lead({ n }: { n: FeedItem }) {
  const dawn = useDawn((s) => s.dawn);
  const styles = useStyles();
  const Icon = LOOK[n.kind].icon;
  return (
    <PressableScale onPress={() => open(n)} haptic="press" accessibilityRole="button" accessibilityLabel={`${n.title}. ${n.sub}`}>
      <SpatialCard dawn={dawn} contentStyle={styles.lead}>
        <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon size={16} color="rgba(255,255,255,0.86)" />
          <Text variant="small" color="rgba(255,255,255,0.86)" numberOfLines={1} style={{ flex: 1 }}>
            {n.sub}
          </Text>
        </View>
          <Text variant="title" color="#fff" numberOfLines={3}>
            {n.title}
          </Text>
        </View>
        <View style={styles.go}>
          <ArrowRight size={20} color="#0B2BB8" />
        </View>
      </SpatialCard>
    </PressableScale>
  );
}

function Row({ n, fresh }: { n: FeedItem; fresh: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const { icon, tone } = LOOK[n.kind];
  return (
    <PressableScale scaleTo={0.985} onPress={() => open(n)} style={styles.row} accessibilityRole="button" accessibilityLabel={[fresh ? t('notifications.news') : '', n.title, n.sub].filter(Boolean).join('. ')}>
      <IconTile icon={icon} tone={tone} size={44} radius={14} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {n.title}
        </Text>
        <Text variant="small" color={c.muted} numberOfLines={2}>
          {n.sub}
        </Text>
      </View>
      {fresh ? <View style={styles.dot} /> : <ChevronRight size={16} color={c.muted} />}
    </PressableScale>
  );
}

/**
 * Notifications : ce qui demande un geste, puis ce qui vient de changer, puis ce qu'on attend des autres. Une phrase dit
 * où tu en es ; une ligne se range d'un glissé, et « Annuler » la remet.
 */
export default function Notifications() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  const feed = useFeed();
  const { markSeen, hide, restore } = useFeedStore.getState();
  // Les points bleus de cette visite : la pastille s'éteint tout de suite, eux restent le temps de lire.
  const [seenBefore] = useState(() => useFeedStore.getState().seen);
  const [last, setLast] = useState<string | null>(null);
  const ids = feed.map((n) => n.id).join('|');
  useEffect(() => {
    if (ids) markSeen(ids.split('|'));
  }, [ids, markSeen]);

  const now = feed.filter((n) => n.section === 'now');
  const [lead, ...others] = now;
  const fresh = (n: FeedItem) => !seenBefore.includes(n.id);
  const news = feed.filter((n) => n.section === 'news');
  const waiting = feed.filter((n) => n.section === 'waiting');
  const hero = now.length ? t('notifications.hero', { count: now.length }) : news.some(fresh) ? t('notifications.heroNews') : t('notifications.heroCalm');
  const away = (id: string) => {
    hide(id);
    setLast(id);
  };

  const list = (rows: FeedItem[], swipe: boolean) => (
    <ListGroup>
      {rows.map((n) => (
        <Animated.View key={n.id} exiting={leave} layout={reflow}>
          {swipe ? (
            <SwipeAway label={t('notifications.hide')} onAway={() => away(n.id)}>
              <Row n={n} fresh={fresh(n)} />
            </SwipeAway>
          ) : (
            <Row n={n} fresh={false} />
          )}
        </Animated.View>
      ))}
    </ListGroup>
  );

  return (
    <Screen
      backdrop={<NightSky role={isMentor ? 'mentor' : 'student'} part={0.6} />}
      padded={false}
      header={
        <SchemeContext value="dark">
          <AppHeader back hideActions />
        </SchemeContext>
      }>
      <Animated.View entering={rise()} style={styles.hero}>
        <Text variant="hero" color="#fff">
          {hero}
        </Text>
        <Text variant="small" color="rgba(226,240,255,0.80)">
          {now.length || news.length ? t('notifications.swipeHint') : t('notifications.calmText')}
        </Text>
      </Animated.View>
      <ArcSheet style={[styles.sheet, { minHeight: height - 250 }]}>
        {lead ? (
          <Animated.View entering={rise(60)} style={{ gap: 12 }}>
            <Text variant="h2">{t('notifications.now')}</Text>
            <Lead n={lead} />
            {others.length ? list(others, false) : null}
          </Animated.View>
        ) : null}
        {news.length || last ? (
          <Animated.View entering={rise(120)} layout={reflow} style={{ gap: 12 }}>
            <View style={styles.head}>
              <Text variant="h2" style={{ flex: 1 }}>
                {t('notifications.news')}
              </Text>
              {last ? (
                <Animated.View entering={rise()} exiting={leave}>
                  <PressableScale
                    onPress={() => {
                      restore(last);
                      setLast(null);
                    }}
                    haptic="select"
                    hitSlop={10}
                    style={styles.undo}>
                    <Text variant="smallStrong" color={c.electric}>
                      {t('notifications.undo')}
                    </Text>
                  </PressableScale>
                </Animated.View>
              ) : null}
            </View>
            {news.length ? (
              list(news, true)
            ) : (
              <Text variant="small" color={c.muted}>
                {t('notifications.calmText')}
              </Text>
            )}
          </Animated.View>
        ) : null}
        {waiting.length ? (
          <Animated.View entering={rise(180)} layout={reflow} style={{ gap: 12 }}>
            <Text variant="h2">{t('notifications.waiting')}</Text>
            {list(waiting, false)}
          </Animated.View>
        ) : null}
      </ArcSheet>
    </Screen>
  );
}

const useStyles = makeStyles(({ c }) => ({
  hero: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18, gap: 6 },
  sheet: { paddingHorizontal: 20, gap: 28 },
  lead: { padding: 20, gap: 22, minHeight: 196, justifyContent: 'space-between' },
  go: { alignSelf: 'flex-end', width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  undo: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 14, minHeight: 72 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: c.electric },
}));
