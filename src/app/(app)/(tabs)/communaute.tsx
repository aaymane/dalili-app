import { router } from 'expo-router';
import { CalendarHeart, Plus, Search } from '@/components/icons';
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen, TAB_BAR_SPACE } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useEvents, useGroups, type EventWithState } from '@/data/hooks';
import { EventInvite, EventRow, GroupPoster, GroupRow, INVITE_W } from '@/features/community/components/GroupCard';
import { RequestsNotice } from '@/features/community/components/JoinRequests';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday } from '@/lib/date';
import { elide } from '@/lib/french';
import { useRoleTheme } from '@/theme';
import { enter, pop, rise } from '@/theme/motion';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';

/** Les invitations défilent et s'arrêtent net sur la suivante. */
function Invites({ list }: { list: EventWithState[] }) {
  const { width } = useWindowDimensions();
  // Une seule : elle prend toute la largeur, sans vide à côté.
  if (list.length === 1)
    return (
      <Animated.View entering={rise()} style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 18 }}>
        <EventInvite e={list[0]} width={width - 40} />
      </Animated.View>
    );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={INVITE_W + 12} decelerationRate="fast" style={{ overflow: 'visible' }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 18 }}>
      {list.map((e, i) => (
        <Animated.View key={e.id} entering={enter(i)}>
          <EventInvite e={e} />
        </Animated.View>
      ))}
    </ScrollView>
  );
}

/** Un événement reste visible jusqu'à 2 heures après son début. */
const STILL_ON_MS = 2 * 3_600_000;

/**
 * Communauté : ta ville d'abord (ses invitations, ses groupes), puis le reste de la France en listes.
 * Les mentors créent et animent ; les étudiants rejoignent en un geste.
 */
export default function Communaute() {
  const { c, gradients } = useTheme();
  const t = useT();
  const styles = useStyles();
  const { accent } = useRoleTheme();
  const profile = useProfile((s) => s.profile);
  const isMentor = profile.activeRole === 'mentor';
  const { data: groups } = useGroups();
  const { data: events } = useEvents();
  const [q, setQ] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const [fab, setFab] = useState(false);
  const [now] = useState(() => Date.now());
  const { width } = useWindowDimensions();
  const posterW = Math.floor((width - 40 - 12) / 2);

  const needle = q.trim().toLowerCase();
  const matches = (text: string, itemCity: string) => (!city || itemCity === city) && (!needle || `${text} ${itemCity}`.toLowerCase().includes(needle));
  const upcoming = events
    .filter((e) => new Date(e.startsAt).getTime() > now - STILL_ON_MS && matches(e.title, e.city))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const shown = groups.filter((g) => matches(g.name, g.city)).sort((a, b) => b.members - a.members);
  const mine = shown.filter((g) => g.isMember);
  const others = shown.filter((g) => !g.isMember);
  // Ta ville d'abord, le reste de la France ensuite. Une recherche ou une ville choisie montre tout d'un bloc.
  const home = city || needle ? null : (isMentor ? profile.mentorCity : null) ?? profile.destinationCity;
  const inCity = home ? upcoming.filter((e) => e.city === home) : upcoming;
  const away = home ? upcoming.filter((e) => e.city !== home) : [];
  const cityGroups = home ? others.filter((g) => g.city === home) : others;
  const awayGroups = home ? others.filter((g) => g.city !== home) : [];
  const arrived = !!profile.arrivalDate && daysFromToday(profile.arrivalDate) <= 0;
  const myCity = profile.destinationCity;
  // Ta ville d'arrivée d'abord, puis les autres de la plus active à la moins active.
  const cities = useMemo(() => {
    const size: Record<string, number> = {};
    [...groups, ...events].forEach((x) => (size[x.city] = (size[x.city] ?? 0) + 1));
    return Object.keys(size).sort((a, b) => Number(b === profile.destinationCity) - Number(a === profile.destinationCity) || size[b] - size[a]);
  }, [groups, events, profile.destinationCity]);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        backdrop={<NightSky role={isMentor ? 'mentor' : 'student'} part={0.6} />}
        tabBar
        padded={false}
        header={
          <SchemeContext value="dark">
            <AppHeader />
          </SchemeContext>
        }>
        <SchemeContext value="dark">
          <View style={{ paddingHorizontal: 20, gap: 16, paddingTop: 6 }}>
            <View style={{ gap: 4 }}>
              <Text variant="hero" color="#fff">
                {isMentor || !myCity ? t('community.title') : elide(t(arrived ? 'community.cityLife' : 'community.cityWaits', { city: myCity }))}
              </Text>
              <Text variant="small" color="rgba(226,240,255,0.80)">
                {isMentor ? t('community.mentorIntro') : t('community.byMentors')}
              </Text>
            </View>
            <Input icon={<Search size={16} color="#8FB4FF" />} placeholder={t('community.search')} value={q} onChangeText={setQ} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 22 }}>
            <PressableScale onPress={() => setCity(null)} haptic="select">
              <Chip label={t('explorer.allCities')} active={!city} />
            </PressableScale>
            {cities.map((name) => (
              <PressableScale key={name} onPress={() => setCity(city === name ? null : name)} haptic="select">
                <Chip label={name} active={city === name} />
              </PressableScale>
            ))}
          </ScrollView>
        </SchemeContext>

        <ArcSheet style={{ gap: 30, minHeight: 480 }}>
          {isMentor ? (
            <View style={[styles.gutter, { paddingTop: 10 }]}>
              <RequestsNotice groups={groups} onOpen={(id) => router.push({ pathname: '/(app)/groupe/[id]', params: { id } })} />
            </View>
          ) : null}
          <Animated.View entering={rise()} style={{ gap: 12 }}>
            <Text variant="h2" style={styles.gutter}>
              {home ? elide(t('community.eventsIn', { city: home })) : t('community.upcoming')}
            </Text>
            {inCity.length ? (
              <Invites list={inCity} />
            ) : home ? (
              <View style={styles.gutter}>
                <EmptyState icon={CalendarHeart} title={elide(t('community.quietCity', { city: home }))} text={t('community.quietCityText')} />
              </View>
            ) : (
              <Text variant="small" color={c.muted} style={styles.gutter}>
                {city ? t('community.noEventsCity', { city }) : t('community.noEvents')}
              </Text>
            )}
          </Animated.View>

          {mine.length ? (
            <Animated.View entering={rise(60)} style={[styles.gutter, { gap: 12 }]}>
              <Text variant="h2">{t('community.myGroups')}</Text>
              <ListGroup>
                {mine.map((g) => (
                  <GroupRow key={g.id} g={g} />
                ))}
              </ListGroup>
            </Animated.View>
          ) : null}

          {cityGroups.length || !home ? (
            <Animated.View entering={rise(120)} style={[styles.gutter, { gap: 12 }]}>
              <Text variant="h2">{home ? t('community.cityGroups') : mine.length ? t('community.moreGroups') : t('community.discover')}</Text>
              {cityGroups.length ? (
                <View style={styles.grid}>
                  {cityGroups.map((g) => (
                    <GroupPoster key={g.id} g={g} width={cityGroups.length === 1 ? width - 40 : posterW} />
                  ))}
                </View>
              ) : (
                <Text variant="small" color={c.muted}>
                  {t('community.noGroups')}
                </Text>
              )}
            </Animated.View>
          ) : null}

          {away.length || awayGroups.length ? (
            <Animated.View entering={rise(180)} style={{ gap: 14 }}>
              <Text variant="h2" style={styles.gutter}>
                {t('community.elsewhere')}
              </Text>
              <View style={[styles.gutter, { gap: 14 }]}>
                {away.length ? (
                  <ListGroup>
                    {away.map((e) => (
                      <EventRow key={e.id} e={e} city />
                    ))}
                  </ListGroup>
                ) : null}
                {awayGroups.length ? (
                  <ListGroup>
                    {awayGroups.map((g) => (
                      <GroupRow key={g.id} g={g} />
                    ))}
                  </ListGroup>
                ) : null}
              </View>
            </Animated.View>
          ) : null}
        </ArcSheet>
      </Screen>
      {isMentor ? (
        <Animated.View entering={pop(300)} style={[styles.fab, { bottom: TAB_BAR_SPACE - 4 }]}>
          <PressableScale onPress={() => setFab(true)} haptic="press" style={[styles.fabBtn, { borderColor: accent }]} accessibilityLabel={t('community.create')}>
            <Plus size={24} color={accent} />
          </PressableScale>
        </Animated.View>
      ) : null}
      <BottomSheet visible={fab} onClose={() => setFab(false)}>
        <Text variant="h2" style={{ marginBottom: 14 }}>
          {t('community.createSomething')}
        </Text>
        <View style={{ gap: 10 }}>
          <Button label={t('community.createGroup')} accent={gradients.mentor} onPress={() => { setFab(false); router.push('/(app)/groupe/nouveau'); }} />
          <Button label={t('community.createEvent')} variant="secondary" onPress={() => { setFab(false); router.push('/(app)/evenement/nouveau'); }} />
        </View>
      </BottomSheet>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  gutter: { paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fab: { position: 'absolute', end: 20 },
  fabBtn: { width: 54, height: 54, borderRadius: 27, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.electricSoft, ...shadow.md },
}));
