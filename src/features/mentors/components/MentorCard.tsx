import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { MapPin, Star } from 'lucide-react-native';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ChevronRight } from '@/components/ui/DirIcons';
import { PickSwitch } from '@/components/ui/PickSwitch';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { Mentor } from '@/data/types';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius, studentNight, tactile } from '@/theme/tokens';

import { SHOWN_FROM, type Match } from '../match';
import { avatarTone } from '../tone';

const open = (id: string) => router.push({ pathname: '/(app)/mentor/[id]', params: { id } });

/** Note du mentor : l'étoile et le chiffre, rien d'autre. */
function Rating({ value }: { value: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Star size={12} color={c.warning} fill={c.warning} />
      <Text variant="smallStrong">{value.toFixed(1)}</Text>
    </View>
  );
}

/** « 72 % en commun », ou ce qu'il fait quand on n'a pas de quoi comparer. */
function MatchLine({ m, match }: { m: Mentor; match?: Match }) {
  const { c } = useTheme();
  const t = useT();
  const strong = match?.percent != null && match.percent >= SHOWN_FROM;
  return (
    <Text variant="caption" color={strong || m.availableThisWeek ? c.mentorInk : c.muted} numberOfLines={1}>
      {strong ? t('choose.match', { n: match.percent }) : m.availableThisWeek ? t('mentors.tile.available') : t('mentors.tile.full')}
    </Text>
  );
}

/** Carte verticale (carrousel « Mentors pour toi ») : la nuit, l'arc de la fiche, et le visage posé entre les deux. */
export function MentorTile({ m, match }: { m: Mentor; match?: Match }) {
  const { c } = useTheme();
  const styles = useStyles();
  const name = `${m.firstName} ${m.lastName}`.trim();
  return (
    <PressableScale onPress={() => open(m.id)} style={styles.tile}>
      <View style={styles.tileClip}>
        <LinearGradient colors={[studentNight[1], studentNight[2], studentNight[3]]} start={{ x: 0.1, y: 0 }} end={{ x: 0.7, y: 1 }} style={styles.tileSky} />
        <Svg width={TILE_W} height={29} style={styles.tileArc}>
          <Path d={`M0 29 V28 Q${TILE_W / 2} -24 ${TILE_W} 28 V29 Z`} fill={c.card} />
        </Svg>
        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <View style={{ borderRadius: 60, padding: 4, backgroundColor: c.card }}>
            <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={98} color={avatarTone(name)} progress={(match?.percent ?? 0) / 100} on="day" />
          </View>
        </View>
        <View style={styles.tileWords}>
          <Text variant="h3" numberOfLines={1} align="center">
            {name}
          </Text>
          <MatchLine m={m} match={match} />
          <Text variant="small" color={c.subtle} numberOfLines={1} align="center" style={{ marginTop: 6 }}>
            {m.headline || m.study}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <MapPin size={12} color={tactile.turquoise.face[1]} />
              <Text variant="caption" color={c.subtle}>
                {m.city}
              </Text>
            </View>
            <Rating value={m.rating} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

/**
 * Ligne de la liste Explorer (dans un ListGroup) : son visage, ce que vous avez en commun, son métier et sa ville.
 * `pick` : l'interrupteur « garder dans ma sélection ».
 */
export function MentorRow({ m, match, pick }: { m: Mentor; match?: Match; pick?: { on: boolean; onChange: (on: boolean) => void } }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const name = `${m.firstName} ${m.lastName}`.trim();
  return (
    <View style={styles.row}>
      <PressableScale
        scaleTo={0.985}
        onPress={() => open(m.id)}
        style={styles.rowMain}
        accessibilityLabel={`${name}, ${m.headline}, ${m.city}. ${m.availableThisWeek ? t('mentors.tile.available') : t('mentors.tile.full')}`}>
        <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={64} color={avatarTone(name)} progress={(match?.percent ?? 0) / 100} on="day" />
        <View style={{ flex: 1, gap: 1 }}>
          <Text variant="h3" numberOfLines={1}>
            {name}
          </Text>
          <MatchLine m={m} match={match} />
          <Text variant="small" color={c.subtle} numberOfLines={1} style={{ marginTop: 3 }}>
            {m.headline ? `${m.headline} · ` : ''}
            {m.city}
          </Text>
        </View>
      </PressableScale>
      {pick ? <PickSwitch on={pick.on} onChange={pick.onChange} accessibilityLabel={t('choose.keepA11y', { name: m.firstName })} /> : <ChevronRight size={16} color={c.muted} />}
    </View>
  );
}

const TILE_W = 188;

const useStyles = makeStyles(({ c, shadow }) => ({
  tile: { width: TILE_W, borderRadius: radius.xxl, backgroundColor: c.card, ...shadow.sm },
  tileClip: { borderRadius: radius.xxl, overflow: 'hidden', paddingBottom: 16 },
  tileSky: { position: 'absolute', left: 0, right: 0, top: 0, height: 86 },
  tileArc: { position: 'absolute', top: 58 },
  tileWords: { alignItems: 'center', paddingHorizontal: 12, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
}));
