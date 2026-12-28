import { router } from 'expo-router';
import { View } from 'react-native';

import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import { useMentors } from '@/data/hooks';
import { openMentor } from '@/features/mentors/book';
import { Moments } from '@/features/mentors/components/Moments';
import { MentorsSoon } from '@/features/mentors/components/MentorsSoon';
import { useWhy } from '@/features/mentors/components/useReasonLabel';
import { useMoments } from '@/features/mentors/hooks';
import { pickThree, wantedForStep } from '@/features/mentors/match';
import { specialtyLabel } from '@/features/mentors/specialties';
import { avatarTone } from '@/features/mentors/tone';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { makeStyles } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

/**
 * Une seule personne, pas une liste : celle qui peut t'aider pour l'étape que tu regardes, et ses prochains moments
 * libres. Un appui sur un moment ouvre la demande d'appel déjà remplie.
 */
export function Guide({ stepId }: { stepId?: string }) {
  const t = useT();
  const styles = useStyles();
  const why = useWhy();
  const profile = useProfile((s) => s.profile);
  const { data: mentors = [] } = useMentors();
  const best = pickThree(mentors, profile, wantedForStep(stepId), 1)[0];
  const dates = useMoments(best ? [best.m.id] : [])[best?.m.id ?? ''];
  if (!best) return <MentorsSoon />;
  const { m } = best;
  const name = `${m.firstName} ${m.lastName}`.trim();
  // « Adnane peut t'aider » est déjà dit : pour un sujet, on ne garde que le sujet.
  const reason = best.why && best.why.kind !== 'topic' ? why(best.why, m.specialties) : best.why?.kind === 'topic' ? specialtyLabel(best.why.topic) : m.specialties[0] ? specialtyLabel(m.specialties[0]) : '';
  return (
    <View style={{ gap: 18 }}>
      <PressableScale scaleTo={0.985} onPress={() => openMentor(m.id)} style={styles.row} accessibilityLabel={t('choose.openA11y', { name })}>
        <RingPortrait name={name} uri={m.avatarUrl} cacheKey={m.avatarPath} size={92} color={avatarTone(name)} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="title" color="#fff">
            {t('voyage.help', { name: m.firstName })}
          </Text>
          {reason ? (
            <Text variant="smallStrong" color={aurora.glacier}>
              {reason}
            </Text>
          ) : null}
          <Text variant="small" color="rgba(255,255,255,0.84)" numberOfLines={2}>
            {[m.headline, m.city].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </PressableScale>
      {!m.availableThisWeek ? (
        <Text variant="small" color="rgba(255,255,255,0.84)">
          {t('mentors.tile.full')}
        </Text>
      ) : dates?.length ? (
        <Moments mentor={m} dates={dates} topic={best.why?.kind === 'topic' ? specialtyLabel(best.why.topic) : undefined} />
      ) : dates ? (
        <Text variant="small" color="rgba(255,255,255,0.84)">
          {t('choose.propose', { name: m.firstName })}
        </Text>
      ) : null}
      <PressableScale onPress={() => router.navigate('/(app)/(tabs)/explorer')} style={styles.more}>
        <Text variant="smallStrong" color={aurora.glacier}>
          {t('voyage.others')}
        </Text>
        <ChevronRight size={16} color={aurora.glacier} />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start', marginTop: -10 },
}));
