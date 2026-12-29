import { Star } from '@/components/icons';
import { View } from 'react-native';

import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { Mentor } from '@/data/types';
import { formatDecimal, useT } from '@/i18n';
import { formatTime } from '@/lib/date';
import { makeStyles, useTheme } from '@/theme/scheme';

import { openMentor } from '../book';
import type { Match, Reason } from '../match';
import { avatarTone } from '../tone';
import { KeepButton } from './KeepButton';
import { shortDay } from './Moments';
import { useWhy } from './useReasonLabel';

/**
 * Un mentor dans une liste : son visage, pourquoi lui, son métier et sa ville. `next` : son prochain moment libre.
 * `keep` : le signet à la place du chevron.
 */
export function MentorRow({ m, match, why, next, keep }: { m: Mentor; match?: Match; why?: Reason | null; next?: Date; keep?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const say = useWhy();
  const name = `${m.firstName} ${m.lastName}`.trim();
  const reason = say(why ?? match?.reasons.find((r) => r.kind !== 'free'), m.specialties);
  const status = !m.availableThisWeek ? t('mentors.tile.full') : next ? t('choose.freeAt', { when: `${shortDay(next)}, ${formatTime(next)}` }) : '';
  return (
    <View style={styles.row}>
      <PressableScale scaleTo={0.985} onPress={() => openMentor(m.id)} style={styles.main} accessibilityLabel={[name, reason, m.headline, m.city, status].filter(Boolean).join('. ')}>
        <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={60} color={avatarTone(name)} on="day" />
        <View style={{ flex: 1, gap: 1 }}>
          <View style={styles.name}>
            <Text variant="h3" numberOfLines={1} style={{ flexShrink: 1 }}>
              {name}
            </Text>
            {m.sessions > 0 ? (
              <>
                <Star size={12} color={c.warning} fill={c.warning} style={{ marginStart: 4 }} />
                <Text variant="smallStrong">{formatDecimal(m.rating)}</Text>
              </>
            ) : null}
          </View>
          {reason ? (
            <Text variant="smallStrong" color={c.electric} numberOfLines={1}>
              {reason}
            </Text>
          ) : null}
          <Text variant="small" color={c.subtle} numberOfLines={1}>
            {status || [m.headline, m.city].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </PressableScale>
      {keep ? <KeepButton id={m.id} name={m.firstName} /> : <ChevronRight size={16} color={c.muted} />}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, paddingStart: 14, paddingEnd: 8 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
