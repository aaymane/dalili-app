import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookOpen, CheckCircle2, Clock, GraduationCap, House, Search, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { LexiconIcon } from '@/components/icons';
import { useDawn } from '@/components/material/dawn';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { SpatialCard } from '@/components/material/SpatialCard';
import { CATEGORY_ICON } from '@/features/guides/category-icons';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/feedback/Skeleton';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArrowRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { Input } from '@/components/ui/Input';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useContent, useMentors } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import type { Mentor } from '@/data/types';
import { categories, categoryLabel, categoryOf, type GuideCategory } from '@/features/guides/categories';
import { countryOf } from '@/features/journey/steps';
import { ToolsGrid } from '@/features/home/ToolsGrid';
import { MentorRow } from '@/features/mentors/components/MentorCard';
import { MentorDeck } from '@/features/mentors/components/MentorDeck';
import { rankMentors } from '@/features/mentors/match';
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
  const { c: colors, gradients, tones } = useTheme();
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
  const saved = useLocalDb((s) => s.savedGuides);
  const read = useLocalDb((s) => s.readGuides);
  const toggleSaved = useLocalDb((s) => s.toggleSavedGuide);
  const t = useT();
  const dawn = useDawn((s) => s.dawn);

  const kept = useShortlist((s) => s.kept);
  const keep = useShortlist((s) => s.keep);
  const drop = useShortlist((s) => s.drop);
  // Les plus proches de toi d'abord, dans la pile comme dans la liste.
  const ranked = useMemo(() => rankMentors(mentors, profile), [mentors, profile]);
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

  const title = t(tab === 'mentors' ? 'explorer.titleMentors' : tab === 'guides' ? 'explorer.titleGuides' : tab === 'schools' ? 'explorer.titleSchools' : 'explorer.titleHosts');

  const night = tab === 'mentors' && mentors.length > 0;
  const keptMentors = ranked.filter((x) => kept.includes(x.m.id));
  const pick = (id: string) => ({ on: kept.includes(id), onChange: (on: boolean) => (on ? keep(id) : drop(id)) });
  const search = <Input icon={<Search size={16} color={colors.electric} />} placeholder={tab === 'guides' ? t('explorer.searchGuides') : t('explorer.search')} value={q} onChangeText={setQ} />;
  const top = (
    <>
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Animated.View key={title} entering={FadeIn.duration(250)}>
          <Text variant="hero" color={night ? '#fff' : undefined}>
            {title}
          </Text>
        </Animated.View>
        {tab === 'guides' || tab === 'hosts' ? search : null}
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
      top={night ? undefined : tab === 'hosts' ? gradients.roleTop.host : gradients.roleTop.student}
      backdrop={night ? <NightSky part={1} /> : undefined}
      tabBar
      padded={false}
      header={
        night ? (
          <SchemeContext value="dark">
            <AppHeader />
          </SchemeContext>
        ) : (
          <AppHeader />
        )
      }>
      {night ? <SchemeContext value="dark">{top}</SchemeContext> : top}

      {tab === 'mentors' && !mentors.length ? (
        <View style={{ gap: 10, marginTop: 18, paddingHorizontal: 20 }}>{isLoading ? [0, 1, 2].map((i) => <Skeleton key={i} index={i} />) : <MentorsSoon />}</View>
      ) : null}

      {night ? (
        <>
          <Animated.View entering={rise(60)} style={{ marginTop: 18, marginBottom: 20 }}>
            <MentorDeck list={ranked} />
          </Animated.View>
          <ArcSheet style={{ gap: 26, minHeight: 420, paddingTop: 6 }}>
            <View style={{ gap: 12 }}>
              <Text variant="h2" style={{ paddingHorizontal: 20 }}>
                {t('choose.selection')}
              </Text>
              {keptMentors.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
                  {keptMentors.map(({ m, match }) => (
                    <Animated.View key={m.id} entering={rise()} exiting={leave} layout={reflow}>
                      <PressableScale onPress={() => router.push({ pathname: '/(app)/mentor/[id]', params: { id: m.id } })} style={styles.kept} accessibilityLabel={`${m.firstName} ${m.lastName}`}>
                        <RingPortrait name={`${m.firstName} ${m.lastName}`} uri={m.avatarUrl} cacheKey={m.avatarPath} size={76} color={avatarTone(`${m.firstName} ${m.lastName}`.trim())} progress={(match.percent ?? 0) / 100} on="day" />
                        <Text variant="smallStrong" numberOfLines={1}>
                          {m.firstName}
                        </Text>
                      </PressableScale>
                    </Animated.View>
                  ))}
                </ScrollView>
              ) : (
                <Text variant="small" color={colors.muted} style={{ paddingHorizontal: 20 }}>
                  {t('choose.selectionEmpty')}
                </Text>
              )}
            </View>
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
                        <MentorRow m={m} match={match} pick={pick(m.id)} />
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
                          <MentorRow m={m} match={match} pick={pick(m.id)} />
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

      {tab === 'guides' && (
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: 16, marginTop: 14, paddingHorizontal: 20 }}>
          <PressableScale onPress={() => router.push('/(app)/lexique')} >
            <SpatialCard dawn={dawn} contentStyle={styles.lexique}>
              <IconTile icon={LexiconIcon} tone="blue" size={46} radius={14} />
              <View style={{ flex: 1 }}>
                <Text variant="h3" color="#fff">
                  {t('explorer.lexicon')}
                </Text>
                <Text variant="small" color="rgba(255,255,255,0.82)">
                  {t('explorer.lexiconSub')}
                </Text>
              </View>
              <ArrowRight size={18} color="#fff" />
            </SpatialCard>
          </PressableScale>
          <ToolsGrid />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
            <PressableScale onPress={() => setCat(null)} haptic="select">
              <Chip label={t('explorer.allCategories')} active={!cat} />
            </PressableScale>
            {(Object.keys(categories) as GuideCategory[]).map((c) => (
              <PressableScale key={c} onPress={() => setCat(cat === c ? null : c)} haptic="select">
                <Chip label={categoryLabel(c)} active={cat === c} color={categories[c].color} />
              </PressableScale>
            ))}
          </ScrollView>
          <Animated.View layout={reflow} style={{ gap: 10 }}>
            {guideList.map((g, i) => {
              const gc = categoryOf(g.category);
              return (
                <Animated.View key={g.slug} entering={rise(Math.min(i, 6) * 40)} layout={reflow}>
                  <PressableScale onPress={() => router.push({ pathname: '/(app)/guide/[id]', params: { id: g.slug } })} style={styles.guide}>
                    <IconTile icon={CATEGORY_ICON[gc].icon} tone={CATEGORY_ICON[gc].tone} size={52} radius={17} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text variant="caption" color={tones[CATEGORY_ICON[gc].tone].ink}>
                        {categoryLabel(gc).toUpperCase()}
                      </Text>
                      <Text variant="bodyStrong" numberOfLines={2}>
                        {g.title}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} color={colors.muted} />
                        <Text variant="caption" color={colors.muted}>
                          {t('guide.minutes', { n: readMinutes(g.readTime) })}
                        </Text>
                        {read.includes(g.slug) ? (
                          <>
                            <CheckCircle2 size={12} color={colors.success} style={{ marginStart: 6 }} />
                            <Text variant="caption" color={colors.success}>
                              {t('guide.read')}
                            </Text>
                          </>
                        ) : null}
                      </View>
                    </View>
                    <PressableScale onPress={() => toggleSaved(g.slug)} haptic="select" hitSlop={10} accessibilityLabel={t('guide.saveA11y')}>
                      <Bookmark size={20} color={saved.includes(g.slug) ? colors.electric : colors.muted} fill={saved.includes(g.slug) ? colors.electric : 'transparent'} />
                    </PressableScale>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </Animated.View>
        </Animated.View>
      )}

      {tab === 'schools' && (
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: 14, marginTop: 14, paddingHorizontal: 20 }}>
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
        </Animated.View>
      )}

      {tab === 'hosts' && (
        <Animated.View entering={rise()} style={{ paddingHorizontal: 20, marginTop: 16 }}>
          <View style={styles.hostShadow}>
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
              <View style={styles.progress}>
                <View style={[styles.progressFill, { width: '68%' }]} />
              </View>
              <PressableScale onPress={() => toast(t('onboarding.mentor.hostSoon'), 'info')} haptic="select" style={styles.hostCta}>
                <Text variant="smallStrong" color="#fff" style={{ flex: 1 }}>
                  {t('explorer.hostCta')}
                </Text>
                <View style={styles.hostArrow}>
                  <ArrowRight size={16} color={colors.host} />
                </View>
              </PressableScale>
            </LinearGradient>
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 44, borderRadius: radius.pill },
  kept: { width: 92, alignItems: 'center', gap: 6, paddingVertical: 4 },
  tabIdle: { backgroundColor: c.card, ...shadow.sm },
  lexique: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, minHeight: 96 },
  guide: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.xl, backgroundColor: c.card, ...shadow.sm },
  hostShadow: { borderRadius: radius.xxl, ...shadow.md, shadowColor: c.host },
  hostCard: { borderRadius: radius.xxl, padding: 20, gap: 8, overflow: 'hidden' },
  soon: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' },
  progress: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)', marginTop: 18, overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: c.card, borderRadius: 3 },
  hostCta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  hostArrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
}));
