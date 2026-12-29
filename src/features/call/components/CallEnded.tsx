import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useMyReviewedBookings } from '@/features/mentors/hooks';
import { ReviewSheet } from '@/features/mentors/components/ReviewSheet';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { useCallMe } from '../hooks';
import { CallLine } from './CallLine';
import { CallBackdrop, type Face } from './CallParts';

/**
 * L'appel est fini (le mentor l'a terminé, ou la salle a fermé). L'étudiant est invité à noter son mentor — la
 * feuille s'ouvre d'elle-même s'il ne l'a pas encore fait — et peut réserver un autre appel tout de suite.
 * Le mentor est remercié et retrouve son agenda.
 */
export function CallEnded({
  bookingId,
  role,
  name,
  color,
  face,
  city,
  mentorId,
}: {
  bookingId: string;
  role: 'student' | 'mentor';
  name: string;
  color?: string;
  face?: Face;
  city?: string | null;
  mentorId?: string;
}) {
  const me = useCallMe();
  const t = useT();
  const { data: reviewed = [] } = useMyReviewedBookings();
  const canRate = role === 'student' && !!mentorId && !reviewed.includes(bookingId);
  const [rating, setRating] = useState(false);

  useEffect(() => {
    haptics.success();
    if (!canRate) return;
    const id = setTimeout(() => setRating(true), 700);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.root}>
      <CallBackdrop role={role} />
      <View style={styles.center}>
        <CallLine me={me} peer={{ name, label: name, color, face, city }} state="linked" />
        <Animated.View entering={rise(180)} style={styles.card}>
          <Text variant="h1" color="#fff" align="center">
            {t('call.endedTitle')}
          </Text>
          <Text variant="body" color="rgba(255,255,255,0.78)" align="center">
            {role === 'student' ? t('call.endedStudent', { name }) : t('call.endedMentor', { name })}
          </Text>
        </Animated.View>
        <Animated.View entering={rise(260)} style={styles.actions}>
          {role === 'student' ? (
            <>
              {canRate ? <Button label={t('call.rate', { name })} variant="white" onPress={() => setRating(true)} /> : null}
              <Button label={t('call.bookAgain')} variant={canRate ? 'glass' : 'white'} onPress={() => router.replace(mentorId ? { pathname: '/(app)/mentor/[id]', params: { id: mentorId } } : '/(app)/(tabs)/explorer')} />
              <Button label={t('call.backHome')} variant="glass" onPress={() => router.replace('/(app)/(tabs)')} />
            </>
          ) : (
            <Button label={t('call.backAgenda')} variant="white" onPress={() => router.replace('/(app)/(tabs)/agenda')} />
          )}
        </Animated.View>
      </View>
      {role === 'student' ? <ReviewSheet visible={rating} onClose={() => setRating(false)} bookingId={bookingId} mentorId={mentorId ?? null} name={name} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: aurora.abyss },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 16 },
  card: { alignItems: 'center', gap: 6, maxWidth: 340 },
  actions: { gap: 10, width: '100%', maxWidth: 360, marginTop: 8 },
});
