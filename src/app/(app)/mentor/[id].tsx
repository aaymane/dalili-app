import { router, useLocalSearchParams } from 'expo-router';
import { Check, Flag, MapPin, ShieldCheck, Star } from '@/components/icons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { Missing } from '@/components/feedback/Missing';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { useScrollY } from '@/components/motion/scroll';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import { useMentor } from '@/data/hooks';
import type { Mentor } from '@/data/types';
import { MentorRoute } from '@/features/mentors/components/MentorRoute';
import { useReasonLabel } from '@/features/mentors/components/useReasonLabel';
import { KeepButton } from '@/features/mentors/components/KeepButton';
import { Moments } from '@/features/mentors/components/Moments';
import { bookMentor } from '@/features/mentors/book';
import { useMoments, useMyMentor } from '@/features/mentors/hooks';
import { matchMentor, uniqueSpecialties, wantedForStep } from '@/features/mentors/match';
import { useJourney } from '@/features/journey/store';
import { specialtyLabel } from '@/features/mentors/specialties';
import { avatarTone } from '@/features/mentors/tone';
import { useConversationWithMentor } from '@/features/messages/hooks';
import { useProfile } from '@/features/profile/store';
import { SafetySheet } from '@/features/safety/components/SafetySheet';
import { formatDecimal, useIsRTL, useT } from '@/i18n';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';
import { rise } from '@/theme/motion';

/** Diamètre du portrait ouvert, et sa taille une fois rangé dans l'en-tête. */
const PORTRAIT = 188;
const SMALL = 50;
const HEADER = 64;

/** L'en-tête de la fiche : le portrait ouvert, qui se range à côté du retour quand on lit, suivi par son prénom. */
function ProfileTop({ m }: { m: Mentor }) {
  const rtl = useIsRTL();
  const { width } = useWindowDimensions();
  const name = `${m.firstName} ${m.lastName}`.trim();
  return (
    <View style={{ zIndex: 2 }}>
      <SchemeContext value="dark">
        <AppHeader back hideActions />
      </SchemeContext>
      <Collapsing width={width} rtl={rtl} title={m.firstName}>
        <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={PORTRAIT} color={avatarTone(name)} />
      </Collapsing>
    </View>
  );
}

function Collapsing({ width, rtl, title, children }: { width: number; rtl: boolean; title: string; children: ReactNode }) {
  const y = useScrollY();
  // Suit le doigt : aucun ressort, le portrait est là où le défilement le met.
  const face = useAnimatedStyle(() => {
    const p = interpolate(y?.get() ?? 0, [0, 170], [0, 1], Extrapolation.CLAMP);
    const side = width / 2 - (20 + 44 + 12 + SMALL / 2);
    return { transform: [{ translateX: (rtl ? 1 : -1) * side * p * p }, { translateY: (30 - (HEADER + PORTRAIT / 2)) * p - Math.min(0, y?.get() ?? 0) }, { scale: 1 + (SMALL / PORTRAIT - 1) * p }] };
  });
  const words = useAnimatedStyle(() => ({ opacity: interpolate(y?.get() ?? 0, [140, 190], [0, 1], Extrapolation.CLAMP) }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[top.words, words]}>
        <Text variant="h3" color="#fff" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
      </Animated.View>
      <Animated.View style={[top.face, { left: (width - PORTRAIT) / 2 }, face]}>{children}</Animated.View>
    </View>
  );
}

const top = StyleSheet.create({
  face: { position: 'absolute', top: HEADER, width: PORTRAIT, height: PORTRAIT },
  words: { position: 'absolute', top: 8, height: 44, start: 20 + 44 + 12 + SMALL + 12, end: 20, flexDirection: 'row', alignItems: 'center' },
});

/** Profil public d'un mentor : qui, son trajet, ce qu'il a vécu, pour quoi il peut t'aider, ce qu'en disent les étudiants. */
export default function MentorProfile() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useMentor(id);
  const listed = query.data;
  // Ta propre fiche n'est pas dans la liste des mentors : tu la vois quand même, en aperçu.
  const { data: mine } = useMyMentor();
  const [reporting, setReporting] = useState(false);
  // Il a déjà accepté un de tes appels : vous pouvez vous écrire.
  const conversation = useConversationWithMentor(id);
  const own = !!mine && mine.id === id;
  const m = listed ?? (own ? mine : undefined);
  const profile = useProfile((s) => s.profile);
  const { current } = useJourney();
  const reason = useReasonLabel();
  const moments = useMoments(m && !own && m.availableThisWeek ? [m.id] : []);
  if (!m) return <Missing what="mentor" query={query} />;
  const name = `${m.firstName} ${m.lastName}`.trim();
  // Ce que vous avez en commun, d'après vos deux profils (rien sur ta propre fiche).
  const match = own ? null : matchMentor(m, profile, wantedForStep(current?.step.id));
  const dates = moments[m.id] ?? [];
  const topics = uniqueSpecialties(m.specialties);

  const book = (topic?: string) => bookMentor(m.id, { topic });
  const facts = [
    { value: formatDecimal(m.rating), label: t('mentors.profile.rating'), star: true },
    { value: String(m.sessions), label: t('mentors.profile.sessions') },
    { value: t('mentors.profile.hours', { n: m.responseHours }), label: t('mentors.profile.response') },
  ];

  return (
    <Screen
      backdrop={<NightSky part={0.6} />}
      padded={false}
      header={<ProfileTop m={m} />}
      footer={
        own ? (
          <Text variant="small" color={c.subtle} align="center">
            {t('mentors.profile.own')}
          </Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <KeepButton id={m.id} name={m.firstName} framed />
            {conversation ? (
              <Button
                label={t('mentors.profile.write')}
                variant="secondary"
                full={false}
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/(app)/messages/[id]', params: { id: conversation.id } })}
              />
            ) : null}
            <Button label={t('mentors.profile.book')} full={false} style={{ flex: conversation ? 1.4 : 1 }} onPress={() => book()} />
          </View>
        )
      }>
      {/* La place du portrait, qui vit dans l'en-tête : il se range en haut quand on lit la fiche. */}
      <View style={{ height: PORTRAIT + 14 }} />
      <ArcSheet style={{ paddingHorizontal: 20, gap: 28, minHeight: 520 }}>
        <Animated.View entering={rise()} style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="hero" align="center">
            {name}
          </Text>
          {m.headline ? (
            <Text variant="body" color={c.subtle} align="center">
              {m.headline}
            </Text>
          ) : null}
          <View style={styles.line}>
            <MapPin size={14} color={c.mentorInk} />
            <Text variant="small" color={c.subtle}>
              {m.city}
            </Text>
            <ShieldCheck size={14} color={c.mentorInk} style={{ marginStart: 10 }} />
            <Text variant="small" color={c.mentorInk}>
              {t('mentors.profile.verified')}
            </Text>
          </View>
          {match?.reasons.length ? (
            <View style={styles.reasons}>
              {match.reasons.slice(0, 5).map((r) => (
                <View key={reason(r)} style={styles.reason}>
                  <Check size={13} color={c.mentorInk} strokeWidth={3} />
                  <Text variant="caption" color={c.mentorInk}>
                    {reason(r)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Animated.View>

        {dates.length ? (
          <Animated.View entering={rise(60)} style={{ gap: 10 }}>
            <Text variant="h3">{t('choose.moments')}</Text>
            <Moments mentor={m} dates={dates} />
          </Animated.View>
        ) : null}

        {/* La carte d'identité : son trajet, puis trois chiffres. */}
        <Animated.View entering={rise(80)} style={styles.card}>
          {m.origin ? (
            <>
              <MentorRoute from={m.origin} to={m.city} />
              <View style={styles.separator} />
            </>
          ) : null}
          <View style={{ flexDirection: 'row' }}>
            {facts.map((f, i) => (
              <View key={f.label} style={[styles.fact, i > 0 && styles.factBorder]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  {f.star ? <Star size={14} color={c.warning} fill={c.warning} /> : null}
                  <Text variant="h2">{f.value}</Text>
                </View>
                <Text variant="caption" color={c.muted} align="center">
                  {f.label}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {m.quote ? (
          <Animated.View entering={rise(140)} style={styles.quote}>
            <Text variant="body" style={styles.quoteText}>
              {m.quote}
            </Text>
          </Animated.View>
        ) : null}

        {topics.length ? (
          <View style={{ gap: 12 }}>
            <Text variant="h3">{t('mentors.profile.specialties')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {topics.map((s) =>
                own ? (
                  <View key={s} style={styles.spec}>
                    <Text variant="smallStrong" color={c.electric}>
                      {specialtyLabel(s)}
                    </Text>
                  </View>
                ) : (
                  // Un sujet touché ouvre la demande d'appel avec ce sujet déjà rempli.
                  <PressableScale key={s} haptic="select" onPress={() => book(specialtyLabel(s))} style={styles.spec} accessibilityRole="button" accessibilityLabel={t('mentors.profile.topicA11y', { topic: specialtyLabel(s) })}>
                    <Text variant="smallStrong" color={c.electric}>
                      {specialtyLabel(s)}
                    </Text>
                  </PressableScale>
                ),
              )}
            </View>
          </View>
        ) : null}

        {m.journey.length ? (
          <View style={{ gap: 14 }}>
            <Text variant="h3">{t('mentors.profile.journey')}</Text>
            <View>
              {m.journey.map((s, i) => (
                <View key={s.year} style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={{ alignItems: 'center', width: 12 }}>
                    <View style={[styles.dot, i === m.journey.length - 1 && { backgroundColor: c.electric }]} />
                    {i < m.journey.length - 1 ? <View style={styles.rail} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 1, paddingBottom: i < m.journey.length - 1 ? 18 : 0 }}>
                    <Text variant="caption" color={c.muted}>
                      {s.year}
                    </Text>
                    <Text variant="bodyStrong">{s.title}</Text>
                    {s.detail ? (
                      <Text variant="small" color={c.subtle}>
                        {s.detail}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {m.languages.length ? (
          <View style={{ gap: 6 }}>
            <Text variant="h3">{t('mentors.profile.languages')}</Text>
            <Text variant="body" color={c.subtle}>
              {m.languages.map((l) => t(`mentors.lang.${l}`)).join(' · ')}
            </Text>
          </View>
        ) : null}

        {m.reviews.length ? (
          <View style={{ gap: 12 }}>
            <Text variant="h3">{t('mentors.profile.reviews')}</Text>
            <ListGroup>
              {m.reviews.map((r) => (
                <View key={r.id ?? r.author} style={styles.review}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Avatar name={r.author} size={30} color={c.muted} uri={r.avatarUrl} cacheKey={r.avatarPath} />
                    <Text variant="smallStrong" style={{ flex: 1 }}>
                      {r.author}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={t('mentors.profile.starsA11y', { n: r.rating })}>
                      {Array.from({ length: r.rating }, (_, i) => (
                        <Star key={i} size={11} color={c.warning} fill={c.warning} />
                      ))}
                    </View>
                  </View>
                  <Text variant="small" color={c.subtle}>
                    {r.text}
                  </Text>
                </View>
              ))}
            </ListGroup>
          </View>
        ) : null}

        {own ? null : (
          <PressableScale onPress={() => setReporting(true)} hitSlop={6} style={styles.report} accessibilityLabel={t('mentors.profile.reportA11y', { name: m.firstName })}>
            <Flag size={14} color={c.muted} />
            <Text variant="small" color={c.muted}>
              {t('mentors.profile.report', { name: m.firstName })}
            </Text>
          </PressableScale>
        )}
      </ArcSheet>
      <SafetySheet visible={reporting} onClose={() => setReporting(false)} target={{ mentorId: m.id }} name={m.firstName} onBlocked={() => router.back()} />
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 14 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, height: 29, borderRadius: radius.pill, backgroundColor: c.mentorSoft },
  card: { gap: 16, padding: 16, borderRadius: radius.xl, backgroundColor: c.card, ...shadow.sm },
  separator: { height: 1, backgroundColor: c.line },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  factBorder: { borderStartWidth: 1, borderStartColor: c.line },
  // La phrase du mentor, en citation : un filet bleu, pas d'encadré.
  quote: { borderStartWidth: 3, borderStartColor: c.electric, paddingStart: 14, paddingVertical: 2 },
  quoteText: { fontSize: 17, lineHeight: 26, color: c.navy },
  spec: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.electricSoft },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.electric, backgroundColor: c.card, marginTop: 2 },
  rail: { width: 2, flex: 1, backgroundColor: c.electricSoft, marginVertical: 2 },
  review: { gap: 8, padding: 14 },
  report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, alignSelf: 'center', paddingHorizontal: 12 },
}));
