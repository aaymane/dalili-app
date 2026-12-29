import { router } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { CityPicker } from '@/features/profile/components/CityPicker';
import { QuestionScreen } from '@/features/profile/components/QuestionScreen';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

/** « Je veux aider » : une seule question, ta ville. La candidature (charte + documents) s'ouvre juste après. */
export default function MentorSetup() {
  const { c, gradients } = useTheme();
  const city = useProfile((s) => s.profile.mentorCity);
  const update = useProfile((s) => s.update);
  const t = useT();
  return (
    <QuestionScreen
      id="ville"
      stage={{ country: null, from: '', to: city, flight: false, here: true, progress: city ? 1 : 0.4 }}
      overline={t('onboarding.mentor.overline')}
      title={t('onboarding.mentor.cityTitle')}
      text={t('onboarding.mentor.cityText')}
      step={city ? 1 : 0}
      total={1}
      accent={c.mentor}
      onBack={() => router.back()}
      footer={
        city ? (
          <Animated.View entering={rise()}>
            <Button
              label={t('onboarding.mentor.become')}
              accent={gradients.mentor}
              icon={<ArrowRight size={18} color="#fff" />}
              onPress={() => {
                // Un compte est étudiant OU mentor : on reste étudiant (en France) le temps que l'équipe vérifie.
                update({ situation: 'in_france', roles: ['student'], activeRole: 'student', destinationCity: city });
                router.push({ pathname: '/(onboarding)/loading', params: { role: 'mentor' } });
              }}
            />
          </Animated.View>
        ) : undefined
      }>
      <CityPicker allowUnknown={false} accent={c.mentor} value={city} onChange={(v) => update({ mentorCity: v })} />
    </QuestionScreen>
  );
}
