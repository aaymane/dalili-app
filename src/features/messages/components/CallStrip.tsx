import { router } from 'expo-router';

import { Video } from '@/components/icons';
import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useMyBookings } from '@/data/hooks';
import { callIsOpen } from '@/features/call/window';
import { useMentorRequests } from '@/features/mentors/hooks';
import { splitAppointments } from '@/features/mentors/appointments';
import { useT } from '@/i18n';
import { formatLong, formatTime } from '@/lib/date';
import { makeStyles } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';

import type { Conversation } from '../api';

/** Votre prochain appel, en haut de la conversation. À l'heure, le même bandeau fait entrer dans l'appel. */
export function CallStrip({ c }: { c: Conversation }) {
  const t = useT();
  const styles = useStyles();
  const { data: mine } = useMyBookings();
  const { data: requests = [] } = useMentorRequests();
  const list = c.asRole === 'student' ? mine.filter((b) => b.mentorId === c.mentorId) : requests.filter((r) => r.id === c.bookingId);
  const next = splitAppointments<{ id: string; startsAt: string; status: (typeof list)[number]['status'] }>(list).upcoming.find((b) => b.status === 'confirmed');
  if (!next) return null;
  const open = callIsOpen(next.startsAt);
  return (
    <PressableScale
      onPress={() => (open ? router.push({ pathname: '/(app)/appel/[id]', params: { id: next.id } }) : router.push(c.asRole === 'student' ? '/(app)/rendez-vous' : '/(app)/(tabs)/agenda'))}
      scaleTo={0.98}
      style={[styles.strip, open && styles.open]}>
      <Video size={18} color={open ? aurora.abyss : aurora.glacier} />
      <Text variant="smallStrong" color={open ? aurora.abyss : '#fff'} style={{ flex: 1 }} numberOfLines={1}>
        {open ? t('messages.callNow') : t('messages.callAt', { when: `${formatLong(next.startsAt)} · ${formatTime(next.startsAt)}` })}
      </Text>
      <ChevronRight size={16} color={open ? aurora.abyss : aurora.glacier} />
    </PressableScale>
  );
}

const useStyles = makeStyles(() => ({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginHorizontal: 16, marginBottom: 10, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.22)' },
  open: { backgroundColor: aurora.dawn, borderColor: aurora.dawn },
}));
