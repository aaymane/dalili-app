import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { toast } from '@/components/feedback/Toast';
import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { remoteJoinGroup } from '@/data/api';
import { MY_GROUPS, type EventWithState, type GroupWithState } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import { t, useT } from '@/i18n';
import { formatTime, monthShort, relativeDays, weekdayName } from '@/lib/date';
import { makeStyles, useTheme } from '@/theme/scheme';
import { fonts, radius, tactile } from '@/theme/tokens';

import { Artwork, Emblem } from './Artwork';

const upperFirst = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/**
 * Rejoindre ou quitter un groupe. Avec un compte, la base est la vérité : l'écran change tout de suite, puis relit
 * la base (et revient en arrière si elle refuse). En démo, c'est ce téléphone qui s'en souvient.
 */
export function useJoinGroup() {
  const toggle = useLocalDb((s) => s.toggleGroup);
  const qc = useQueryClient();
  return (g: { id: string; name: string; isMember: boolean }) => {
    const join = !g.isMember;
    const before = qc.getQueryData<string[] | null>(MY_GROUPS);
    if (Array.isArray(before)) qc.setQueryData<string[]>(MY_GROUPS, join ? [...new Set([...before, g.id])] : before.filter((id) => id !== g.id));
    else toggle(g.id);
    toast(join ? t('community.welcome', { name: g.name }) : t('community.left', { name: g.name }), join ? 'success' : 'info');
    remoteJoinGroup(g.id, join)
      // Le fil se relit aussi : il était vide tant que tu n'étais pas membre (la base ne le montre qu'aux membres).
      .then(() => Promise.all([qc.invalidateQueries({ queryKey: ['groups'] }), qc.invalidateQueries({ queryKey: ['posts', g.id] })]))
      .catch(() => {
        if (Array.isArray(before)) qc.setQueryData(MY_GROUPS, before);
        else toggle(g.id);
        toast(t('community.joinFailed'), 'info');
      });
  };
}

const openGroup = (id: string) => router.push({ pathname: '/(app)/groupe/[id]', params: { id } });
const openEvent = (id: string) => router.push({ pathname: '/(app)/evenement/[id]', params: { id } });

/** Places prises sur la capacité : un filet qui se remplit, et le chiffre. `light` : sur une invitation en couleur. */
export function SeatsBar({ attendees, capacity, light }: { attendees: number; capacity: number; light?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const pct = capacity > 0 ? Math.min(100, Math.round((attendees / capacity) * 100)) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={[styles.track, { backgroundColor: light ? 'rgba(255,255,255,0.25)' : c.fill }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: light ? c.white : c.electric }]} />
      </View>
      <Text variant="caption" color={light ? 'rgba(255,255,255,0.85)' : c.muted}>
        {t('community.seats', { count: attendees, capacity })}
      </Text>
    </View>
  );
}

/** Un groupe dans une liste (ListGroup) : son icône, son nom, ses membres, et « Rejoindre » en un geste. */
export function GroupRow({ g }: { g: GroupWithState }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <PressableScale scaleTo={0.985} onPress={() => openGroup(g.id)} style={styles.row}>
      <Emblem colors={g.cover} emoji={g.emoji} uri={g.coverUrl} cacheKey={g.coverPath} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="h3" numberOfLines={1}>
          {g.name}
        </Text>
        <Text variant="small" color={c.muted} numberOfLines={1}>
          {t('community.group.membersCity', { count: g.members, city: g.city })}
        </Text>
      </View>
      {g.isMember ? (
        <ChevronRight size={16} color={c.muted} />
      ) : (
        <JoinPill g={g} />
      )}
    </PressableScale>
  );
}

/** « Rejoindre », en relief : bleu tant que tu n'y es pas, coche turquoise ensuite. */
function JoinPill({ g }: { g: GroupWithState }) {
  const t = useT();
  const styles = useStyles();
  const join = useJoinGroup();
  if (g.isMember)
    return (
      <View style={styles.member}>
        <Check size={13} color="#0E8F73" strokeWidth={3} />
        <Text variant="caption" color="#0A6B56">
          {t('community.member')}
        </Text>
      </View>
    );
  return (
    <PressableScale haptic="select" hitSlop={6} onPress={() => join(g)} accessibilityRole="button" accessibilityLabel={t('community.joinA11y', { name: g.name })}>
      <View style={styles.join}>
        <LinearGradient colors={tactile.electric.face} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.joinEdge]} />
        <Text variant="smallStrong" color="#fff">
          {t('community.join')}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Un groupe à découvrir : son affiche, son emblème posé sur l'arc de la carte, et « Rejoindre ». */
export function GroupPoster({ g, width }: { g: GroupWithState; width: number }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <PressableScale scaleTo={0.98} onPress={() => openGroup(g.id)} style={[styles.poster, { width }]} accessibilityLabel={`${g.name}. ${t('community.group.membersCity', { count: g.members, city: g.city })}`}>
      <View style={styles.posterClip}>
        <View style={{ height: 96 }}>
          <Artwork id={g.id} colors={g.cover} uri={g.coverUrl} cacheKey={g.coverPath} />
        </View>
        <Svg width={width} height={25} style={{ position: 'absolute', top: 72 }}>
          <Path d={`M0 25 V24 Q${width / 2} -20 ${width} 24 V25 Z`} fill={c.card} />
        </Svg>
        <View style={{ alignItems: 'center', marginTop: -46 }}>
          <View style={{ padding: 4, borderRadius: 40, backgroundColor: c.card }}>
            {/* La photo est déjà sur l'affiche : l'emblème garde le signe du groupe. */}
            <Emblem colors={g.cover} emoji={g.emoji} size={58} />
          </View>
        </View>
        <View style={styles.posterWords}>
          <View style={{ height: 48, justifyContent: 'center' }}>
            <Text variant="h3" align="center" numberOfLines={2}>
              {g.name}
            </Text>
          </View>
          <Text variant="caption" color={c.muted} align="center" numberOfLines={1} style={{ marginBottom: 10 }}>
            {t('community.group.membersCity', { count: g.members, city: g.city })}
          </Text>
          <JoinPill g={g} />
        </View>
      </View>
    </PressableScale>
  );
}

/**
 * Une invitation (rail « Prochains événements ») : un vrai billet. En haut l'affiche et la date en très grand ; sous la
 * perforation, le talon : le titre, le lieu, l'heure et les places.
 */
export function EventInvite({ e }: { e: EventWithState }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const d = new Date(e.startsAt);
  return (
    <PressableScale scaleTo={0.98} onPress={() => openEvent(e.id)} style={styles.invite} accessibilityRole="button">
      <View style={styles.inviteClip}>
        <View style={styles.art}>
          <Artwork id={e.id} colors={e.cover} uri={e.coverUrl} cacheKey={e.coverPath} />
          <View style={styles.inviteTop}>
            <View style={styles.soon}>
              <Text variant="caption" color="#fff">
                {upperFirst(relativeDays(d))}
              </Text>
            </View>
            {e.isGoing ? (
              <View style={[styles.soon, styles.going]}>
                <Check size={12} color="#062B22" strokeWidth={3} />
                <Text variant="caption" color="#062B22">
                  {t('community.going')}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Text style={styles.day}>{d.getDate()}</Text>
            <View style={{ paddingBottom: 9 }}>
              <Text variant="smallStrong" color="#fff">
                {monthShort(d)}
              </Text>
              <Text variant="caption" color="rgba(255,255,255,0.85)">
                {weekdayName(d.getDay(), true)} · {formatTime(e.startsAt)}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.stub}>
          <View style={{ gap: 3 }}>
            <Text variant="h2" numberOfLines={1}>
              {e.title}
            </Text>
            <Text variant="small" color={c.subtle} numberOfLines={1}>
              {e.place} · {e.city}
            </Text>
          </View>
          <SeatsBar attendees={e.attendees} capacity={e.capacity} />
        </View>
        <View style={styles.perforation} accessible={false}>
          <View style={styles.dashes} />
        </View>
      </View>
      {/* Les deux encoches du billet : la couleur de la page. */}
      <View style={[styles.notch, { left: -11, backgroundColor: c.bg }]} />
      <View style={[styles.notch, { right: -11, backgroundColor: c.bg }]} />
    </PressableScale>
  );
}

/** Un événement dans une liste (ListGroup) : la date, le titre, le lieu et l'heure. */
export function EventRow({ e }: { e: EventWithState }) {
  const { c } = useTheme();
  const styles = useStyles();
  const d = new Date(e.startsAt);
  return (
    <PressableScale scaleTo={0.985} onPress={() => openEvent(e.id)} style={styles.row}>
      <View style={styles.dateBox}>
        <Artwork id={e.id} colors={e.cover} uri={e.coverUrl} cacheKey={e.coverPath} />
        <Text variant="h2" color="#fff">
          {d.getDate()}
        </Text>
        <Text variant="caption" color="#fff" style={{ fontSize: 10, lineHeight: 12 }}>
          {monthShort(d)}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="smallStrong" numberOfLines={2}>
          {e.title}
        </Text>
        <Text variant="caption" color={c.muted} numberOfLines={1}>
          {e.place} · {formatTime(e.startsAt)}
        </Text>
      </View>
      <ChevronRight size={16} color={c.muted} />
    </PressableScale>
  );
}

export const INVITE_W = 286;
const ART_H = 196;

const useStyles = makeStyles(({ c, shadow }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 14, minHeight: 72 },
  join: { height: 36, paddingHorizontal: 18, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  joinEdge: { borderRadius: 18, boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.6), inset 0px -3px 5px rgba(6,20,90,0.25)' },
  member: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#CFF5EA' },
  poster: { borderRadius: radius.xl, backgroundColor: c.card, ...shadow.sm },
  posterClip: { borderRadius: radius.xl, overflow: 'hidden', paddingBottom: 16 },
  posterWords: { alignItems: 'center', paddingHorizontal: 12, marginTop: 6 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  invite: { width: INVITE_W, borderRadius: radius.xl, backgroundColor: c.card, ...shadow.md },
  inviteClip: { borderRadius: radius.xl, overflow: 'hidden' },
  art: { height: ART_H, padding: 16, justifyContent: 'space-between' },
  inviteTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 11, height: 26, borderRadius: radius.pill, backgroundColor: 'rgba(6,14,48,0.5)' },
  going: { backgroundColor: '#7DF0D4' },
  day: { fontFamily: fonts.displayBold, fontSize: 76, lineHeight: 80, color: c.white, letterSpacing: -4 },
  stub: { padding: 16, paddingTop: 18, gap: 14 },
  perforation: { position: 'absolute', top: ART_H, left: 18, right: 18, height: 1, overflow: 'hidden' },
  // Un trait pointillé sur un seul bord ne s'affiche pas sur iOS : un cadre pointillé dont on ne garde que le haut.
  dashes: { height: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: c.lineStrong, borderRadius: 1 },
  notch: { position: 'absolute', top: ART_H - 11, width: 22, height: 22, borderRadius: 11 },
  dateBox: { width: 52, height: 58, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
}));
