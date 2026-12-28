import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ListGroup } from '@/components/ui/ListGroup';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useMentors } from '@/data/hooks';
import { useJourney } from '@/features/journey/store';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';

import { useMoments } from '../hooks';
import { pickThree, wantedForStep } from '../match';
import { MentorRow } from './MentorCard';
import { MentorsSoon } from './MentorsSoon';

/** Sous un écran encore vide (messages, rendez-vous) : trois mentors choisis pour toi, avec leur prochain moment libre. */
export function MentorIdeas() {
  const t = useT();
  const profile = useProfile((s) => s.profile);
  const { data: mentors = [], isPending } = useMentors();
  const { current } = useJourney();
  const three = pickThree(mentors, profile, wantedForStep(current?.step.id));
  const moments = useMoments(three.map((x) => x.m.id));
  if (isPending) return null;
  return (
    <Animated.View entering={rise(160)} style={{ marginTop: 14 }}>
      {three.length ? (
        <>
          <SectionHeader title={t('mentors.ideas')} subtitle={t('mentors.ideasSub')} />
          <ListGroup>
            {three.map(({ m, why }) => (
              <MentorRow key={m.id} m={m} why={why} next={moments[m.id]?.[0]} />
            ))}
          </ListGroup>
        </>
      ) : (
        <View>
          <MentorsSoon />
        </View>
      )}
    </Animated.View>
  );
}
