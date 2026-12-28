import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, ChevronDown, GraduationCap, House, Search, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/feedback/Skeleton';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { Input } from '@/components/ui/Input';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useContent, useMentors } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import type { Mentor } from '@/data/types';
import { categories, categoryLabel, categoryOf, type GuideCategory } from '@/features/guides/categories';
import { GuideRow } from '@/features/guides/components/GuideRow';
import { NowReading } from '@/features/guides/components/NowReading';
import { readsFor } from '@/features/guides/reading';
import { countryOf } from '@/features/journey/steps';
import { useJourney } from '@/features/journey/store';
import { ToolsGrid } from '@/features/home/ToolsGrid';
import { MentorRow } from '@/features/mentors/components/MentorCard';
import { MentorTrio } from '@/features/mentors/components/MentorTrio';
import { NeedSheet, type Need } from '@/features/mentors/components/NeedSheet';
import { helpersFor, pickThree, rankMentors, wantedForStep } from '@/features/mentors/match';
import { concernLabel } from '@/features/profile/types';
import { useShortlist } from '@/features/mentors/shortlist';
import { avatarTone } from '@/features/mentors/tone';
import { MentorsSoon } from '@/features/mentors/components/MentorsSoon';
import { useProfile } from '@/features/profile/store';
import { SchoolCard } from '@/features/schools/components/SchoolParts';
import { useSchools } from '@/features/schools/hooks';
import { useT } from '@/i18n';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';
import { leave, reflow, rise } from '@/theme/motion';
import { specialtyLabel } from '@/features/mentors/specialties';

/** La bibliothèque commence courte : 78 lignes d'un coup, c'est lourd à lire et à dessiner. */
const FIRST_GUIDES = 10;
/** Ce que la feuille des mentors déborde sous l'écran. */
const UNDER = 600;

type Tab = 'mentors' | 'guides' | 'schools' | 'hosts';

/** Recherche sur un mentor : prénom, nom, présentation et spécialités. */
function mentorMatches(m: Mentor, query: string) {
  const needle = query.trim().toLowerCase();
  return !needle || `${m.firstName} ${m.lastName} ${m.headline} ${m.specialties.map(specialtyLabel).join(' ')}`.toLowerCase().includes(needle);
}

function TabPill({ label, icon: Icon, active, onPress, color }: { label: string; icon: LucideIcon; active: boolean; onPress: () => void; color: string }) {
  const { c: colors, shadow } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale onPress={onPress} haptic="select" style={[styles.tab, active ? { backgroundColor: color, ...shadow.glow, shadowColor: color } : styles.tabIdle]}>
      <Icon size={14} color={active ? '#fff' : colors.navy} />
      <Text variant="smallStrong" color={active ? '#fff' : colors.navy}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Explorer : trouver un mentor, lire les guides, découvrir les écoles partenaires, (bientôt) trouver un hôte. */
export default function Explorer() {
  const { c: colors } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  // L'onglet suit le paramètre d'URL (?tab=guides) tant que l'utilisateur ne change pas d'onglet.
  const [picked, setPicked] = useState<{ from?: string; tab: Tab } | null>(null);
  const tab: Tab = picked && picked.from === params.tab ? picked.tab : (params.tab ?? 'mentors');
  const setTab = (next: Tab) => setPicked({ from: params.tab, tab: next });
  const profile = useProfile((s) => s.profile);
  const [q, setQ] = useState('');
  const [city, setCity] = useState<string | null>(profile.destinationCity);
  const [cat, setCat] = useState<GuideCategory | null>(null);
  const { data: mentors = [], isLoading } = useMentors();
  const schools = useSchools();
  const read = useLocalDb((s) => s.readGuides);
  const t = useT();

  const kept = useShortlist((s) => s.kept);
  const j = useJourney();
  // Pour quoi tu cherches quelqu'un : ton étape du jour, tant que tu ne choisis pas autre chose.
  const [need, setNeed] = useState<Need>('step');
  const [asking, setAsking] = useState(false);
  const stepWanted = wantedForStep(j.current?.step.id);
  const wanted = useMemo(() => (need === 'step' ? stepWanted : { need }), [need, stepWanted]);
  const trio = useMemo(() => pickThree(mentors, profile, wanted), [mentors, profile, wanted]);
  // L'étape ne se lit dans la question que si quelqu'un sait vraiment y aider.
  const stepHelped = !!stepWanted && helpersFor(mentors, stepWanted).length > 0;
  const needLabel = need === 'step' ? (stepHelped && j.current ? j.current.step.title : t('choose.needAll')) : concernLabel(need);
  const topic = need === 'step' ? (stepHelped ? j.current?.step.title : undefined) : concernLabel(need);
  // Les plus proches de toi d'abord.
  const ranked = useMemo(() => rankMentors(mentors, profile, wanted), [mentors, profile, wanted]);
  const mentorList = ranked.filter(({ m }) => (!city || m.city === city) && mentorMatches(m, q));
  // Peu de mentors dans ta ville : les appels se font en vidéo, ceux d'ailleurs peuvent aider aussi (sinon l'écran restait vide).
  const elsewhere = city ? ranked.filter(({ m }) => m.city !== city && mentorMatches(m, q)) : [];
  const showElsewhere = !isLoading && mentorList.length < 3 && elsewhere.length > 0;

  const { data: manifest } = useContent('manifest');
  const { data: cities } = useContent('cities');
  const country = countryOf(profile);
  const guideList = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // Les guides de ton pays et les guides communs (tous les pays, ou aucun pays précisé) ; ceux d'autres pays restent sur le site.
    return manifest.guides
      .filter((g) => !country || !g.countries.length || g.countries.includes(country))
      .filter((g) => (!cat || categoryOf(g.category) === cat) && (!needle || `${g.title} ${g.excerpt}`.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.countries.length === 1) - Number(a.countries.length === 1) || b.updatedDate.localeCompare(a.updatedDate));
  }, [cat, q, manifest, country]);

  const cityCounts = useMemo(() => {
    const c: Record<string, number> = {};
    mentors.forEach((m) => (c[m.city] = (c[m.city] ?? 0) + 1));
    return c;
  }, [mentors]);

  // Les guides rangés selon ton étape ; une recherche ou une catégorie cherche dans tous.
  const reads = useMemo(() => readsFor(j.all, read), [j.all, read]);
  const browsing = !!q.trim() || !!cat;
  const bySlug = (slugs: string[]) => slugs.flatMap((s) => manifest.guides.filter((g) => g.slug === s));
  const nowGuides = bySlug(reads.now);
  const nextGuides = bySlug(reads.next);
  const shownAbove = new Set(browsing ? [] : [...reads.now, ...reads.next]);
  // Ce qui est derrière toi passe à la fin ; on n'affiche que le début tant que tu ne demandes pas la suite.
  const library = guideList.filter((g) => !shownAbove.has(g.slug)).sort((a, b) => (browsing ? 0 : Number(reads.past.has(a.slug)) - Number(reads.past.has(b.slug))));
  const [allGuides, setAllGuides] = useState(false);
  const visible = allGuides || browsing ? library : library.slice(0, FIRST_GUIDES);
  const minHeight = useWindowDimensions().height - 260;

  const title = t(tab === 'mentors' ? (trio.length === 3 ? 'explorer.titleTrio' : 'explorer.titleMentors') : tab === 'guides' ? 'explorer.titleGuides' : tab === 'schools' ? 'explorer.titleSchools' : 'explorer.titleHosts');

  const deck = tab === 'mentors' && mentors.length > 0;
  const keptMentors = ranked.filter((x) => kept.includes(x.m.id));
  const search = <Input icon={<Search size={16} color={colors.electric} />} placeholder={tab === 'guides' ? t('explorer.searchGuides') : t('explorer.search')} value={q} onChangeText={setQ} />;
  const top = (
    <>
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Animated.View key={title} entering={FadeIn.duration(250)}>
          <Text variant="hero" color="#fff">
            {title}
          </Text>
        </Animated.View>
      </View>
      {/* Quatre onglets : la rangée défile sur les petits écrans, sans rien couper. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 4 }}>
        <TabPill label={t('explorer.tabMentors')} icon={Sparkles} active={tab === 'mentors'} onPress={() => setTab('mentors')} color={colors.electric} />
        <TabPill label={t('explorer.tabGuides')} icon={BookOpen} active={tab === 'guides'} onPress={() => setTab('guides')} color={colors.electric} />
        <TabPill label={t('explorer.tabSchools')} icon={GraduationCap} active={tab === 'schools'} onPress={() => setTab('schools')} color={colors.electric} />
        <TabPill label={t('explorer.tabHosts')} icon={House} active={tab === 'hosts'} onPress={() => setTab('hosts')} color={colors.host} />
      </ScrollView>
    </>
  );

  return (
    <Screen
      backdrop={<NightSky part={deck ? 1 : 0.6} />}
      tabBar
      padded={false}
      header={
        <SchemeContext value="dark">
          <AppHeader />
        </SchemeContext>
      }>
      <SchemeContext value="dark">{top}</SchemeContext>

      {tab === 'mentors' && !mentors.length ? (
        <ArcSheet style={[styles.sheet, { gap: 10, minHeight }]}>{isLoading ? [0, 1, 2].map((i) => <Skeleton key={i} index={i} />) : <MentorsSoon />}</ArcSheet>
      ) : null}

      {deck ? (
        <>
          <Animated.View entering={rise(60)} style={{ marginTop: 14, marginBottom: 20, gap: 6 }}>
            <PressableScale onPress={() => setAsking(true)} haptic="select" style={styles.need} accessibilityLabel={`${t('choose.needFor')} ${needLabel}. ${t('choose.needChange')}`}>
              <Text variant="small" color="rgba(255,255,255,0.84)">
                {t('choose.needFor')}
              </Text>
              <Text variant="smallStrong" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
                {needLabel}
              </Text>
              <ChevronDown size={16} color="#fff" />
            </PressableScale>
            <SchemeContext value="dark">
              <MentorTrio list={trio} topic={topic} />
            </SchemeContext>
          </Animated.View>
          {/* La feuille descend plus bas que la liste : la nuit ne réapparaît pas dessous. */}
          <ArcSheet style={{ gap: 26, minHeight: 420, paddingTop: 6, paddingBottom: UNDER, marginBottom: -UNDER }}>
            {keptMentors.length ? (
            <View style={{ gap: 12 }}>
              <Text variant="h2" style={{ paddingHorizontal: 20 }}>
                {t('choose.selection')}
              </Text>
                              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
                  {keptMentors.map(({ m }) => (
                    <Animated.View key={m.id} entering={rise()} exiting={leave} layout={reflow}>
                      <PressableScale onPress={() => router.push({ pathname: '/(app)/mentor/[id]', params: { id: m.id } })} style={styles.kept} accessibilityLabel={`${m.firstName} ${m.lastName}`}>
                        <RingPortrait name={`${m.firstName} ${m.lastName}`} uri={m.avatarUrl} cacheKey={m.avatarPath} size={76} color={avatarTone(`${m.firstName} ${m.lastName}`.trim())} on="day" />
                        <Text variant="smallStrong" numberOfLines={1}>
                          {m.firstName}
                        </Text>
                      </PressableScale>
                    </Animated.View>
                  ))}
                </ScrollView>
            </View>
            ) : null}
            <View style={{ gap: 14 }}>
              <View style={{ paddingHorizontal: 20, gap: 12 }}>
                <View style={{ gap: 2 }}>
                  <Text variant="h2">{t('choose.all')}</Text>
                  <Text variant="small" color={colors.muted}>
                    {t('choose.allSub')}
                  </Text>
                </View>
                {search}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
                <PressableScale onPress={() => setCity(null)} haptic="select">
                  <Chip label={t('explorer.allCities')} active={!city} />
                </PressableScale>
                {cities
                  .filter((c) => cityCounts[c.name])
                  .map((c) => (
                    <PressableScale key={c.id} onPress={() => setCity(city === c.name ? null : c.name)} haptic="select">
                      <Chip label={c.name} count={cityCounts[c.name]} active={city === c.name} />
                    </PressableScale>
                  ))}
              </ScrollView>
              <Animated.View layout={reflow} style={{ gap: 10, paddingHorizontal: 20 }}>
                {mentorList.length ? (
                  <ListGroup>
                    {mentorList.map(({ m, match }, i) => (
                      <Animated.View key={m.id} entering={rise(Math.min(i, 6) * 50)} layout={reflow}>
                        <MentorRow m={m} match={match} keep />
                      </Animated.View>
                    ))}
                  </ListGroup>
                ) : (
                  <EmptyState icon={Search} title={t('explorer.noMentor')} text={city ? t('explorer.noMentorCity', { city }) : t('explorer.noMentorWord')} />
                )}
                {showElsewhere ? (
                  <Animated.View entering={rise(120)} style={{ gap: 10, marginTop: 8 }}>
                    <View style={{ gap: 2 }}>
                      <Text variant="h3">{t('explorer.elsewhereTitle')}</Text>
                      <Text variant="small" color={colors.muted}>
                        {t('explorer.elsewhereText')}
                      </Text>
                    </View>
                    <ListGroup>
                      {elsewhere.map(({ m, match }, i) => (
                        <Animated.View key={m.id} entering={rise(160 + Math.min(i, 6) * 50)}>
                          <MentorRow m={m} match={match} keep />
                        </Animated.View>
                      ))}
                    </ListGroup>
                  </Animated.View>
                ) : null}
              </Animated.View>
            </View>
          </ArcSheet>
        </>
      ) : null}

      <NeedSheet visible={asking} value={need} step={stepHelped ? j.current?.step.title : undefined} mentors={mentors} onPick={setNeed} onClose={() => setAsking(false)} />

      {tab === 'guides' && (
        <ArcSheet style={[styles.sheet, { gap: 26, minHeight }]}>
          {search}
          {!browsing && nowGuides.length && j.current ? (
            <Animated.View entering={rise()}>
              <NowReading step={j.current.step.title} guides={nowGuides} />
            </Animated.View>
          ) : null}
          {!browsing && nextGuides.length ? (
            <Animated.View entering={rise(60)} style={{ gap: 12 }}>
              <Text variant="h2">{t('explorer.nextReads')}</Text>
              <ListGroup>
                {nextGuides.map((g) => (
                  <GuideRow key={g.slug} g={g} />
                ))}
              </ListGroup>
            </Animated.View>
          ) : null}
          {!browsing ? (
            <Animated.View entering={rise(120)}>
              <ToolsGrid except="Guides" />
            </Animated.View>
          ) : null}
          <View style={{ gap: 12 }}>
            {browsing ? null : <Text variant="h2">{t('explorer.allGuides')}</Text>}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
              <PressableScale onPress={() => setCat(null)} haptic="select">
                <Chip label={t('explorer.allCategories')} active={!cat} />
              </PressableScale>
              {(Object.keys(categories) as GuideCategory[]).map((c) => (
                <PressableScale key={c} onPress={() => setCat(cat === c ? null : c)} haptic="select">
                  <Chip label={categoryLabel(c)} active={cat === c} />
                </PressableScale>
              ))}
            </ScrollView>
            {visible.length ? (
              <ListGroup>
                {visible.map((g) => (
                  <GuideRow key={g.slug} g={g} />
                ))}
              </ListGroup>
            ) : (
              <EmptyState icon={Search} title={t('explorer.noGuide')} text={t('explorer.noMentorWord')} />
            )}
            {visible.length < library.length ? <Button label={t('explorer.moreGuides', { n: library.length - visible.length })} variant="secondary" onPress={() => setAllGuides(true)} /> : null}
          </View>
        </ArcSheet>
      )}

      {tab === 'schools' && (
        <ArcSheet style={[styles.sheet, { minHeight }]}>
          <Text variant="body" color={colors.subtle}>
            {t('explorer.schoolsText')}
          </Text>
          {schools.isPending
            ? [0, 1].map((k) => <Skeleton key={k} index={k} height={230} />)
            : (schools.data ?? []).map((sc, k) => (
                <Animated.View key={sc.id} entering={rise(k * 60)}>
                  <SchoolCard school={sc} />
                </Animated.View>
              ))}
          {!schools.isPending && !schools.data?.length ? (
            <EmptyState icon={GraduationCap} title={schools.isError ? t('explorer.noConnection') : t('explorer.schoolsSoon')} text={schools.isError ? t('explorer.checkNetwork') : t('explorer.schoolsSoonText')} />
          ) : null}
        </ArcSheet>
      )}

      {tab === 'hosts' && (
        <ArcSheet style={[styles.sheet, { minHeight }]}>
          <Animated.View entering={rise()} style={styles.hostShadow}>
            <LinearGradient colors={['#FB923C', '#EA580C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hostCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <IconTile size={44} bg="rgba(255,255,255,0.2)" radius={14}>
                  <House size={20} color="#fff" />
                </IconTile>
                <View style={styles.soon}>
                  <Text variant="caption" color="#fff">
                    {t('explorer.soon')}
                  </Text>
                </View>
              </View>
              <Text variant="h1" color="#fff" style={{ marginTop: 30 }}>
                {t('explorer.host')}
              </Text>
              <Text variant="body" color="rgba(255,255,255,0.85)">
                {t('explorer.hostText')}
              </Text>
              <PressableScale onPress={() => toast(t('onboarding.mentor.hostSoon'), 'info')} haptic="select" style={styles.hostCta}>
                <Text variant="smallStrong" color="#fff" style={{ flex: 1 }}>
                  {t('explorer.hostCta')}
                </Text>
                <View style={styles.hostArrow}>
                  <ArrowRight size={16} color={colors.host} />
                </View>
              </PressableScale>
            </LinearGradient>
          </Animated.View>
        </ArcSheet>
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  need: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, minHeight: 44, maxWidth: '90%', paddingHorizontal: 14 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 44, borderRadius: radius.pill },
  kept: { width: 92, alignItems: 'center', gap: 6, paddingVertical: 4 },
  tabIdle: { backgroundColor: c.card, ...shadow.sm },
  sheet: { paddingHorizontal: 20, paddingTop: 10, gap: 16 },
  hostShadow: { borderRadius: radius.xxl, ...shadow.md, shadowColor: c.host },
  hostCard: { borderRadius: radius.xxl, padding: 20, gap: 8, overflow: 'hidden' },
  soon: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' },
  hostCta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  hostArrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
}));
