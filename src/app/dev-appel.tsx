import { Redirect, useLocalSearchParams } from 'expo-router';

import { CallEnded } from '@/features/call/components/CallEnded';
import { CallWaiting } from '@/features/call/components/CallWaiting';
import type { LineState } from '@/features/call/components/CallLine';
import { useCallPeer } from '@/features/call/hooks';
import { useT } from '@/i18n';

/** Mode développement : /dev-appel?etat=early|waiting|offline|ended. Ces états viennent du site, le mode démo ne les atteint pas. */
export default function DevAppel() {
  const { etat = 'early' } = useLocalSearchParams<{ etat?: string }>();
  const t = useT();
  const peer = useCallPeer('demo');
  if (!__DEV__) return <Redirect href="/" />;
  const { name, color, face, city, mentorId } = peer;
  if (etat === 'ended') return <CallEnded bookingId="demo" role="student" name={name} color={color} face={face} city={city} mentorId={mentorId} />;
  const states: Record<string, { line: LineState; title: string; text: string }> = {
    early: { line: 'off', title: t('call.opensAt', { time: '17h45' }), text: t('call.earlyText', { name }) },
    waiting: { line: 'searching', title: t('call.waitingFor', { name }), text: t('call.mentorOpens', { name }) },
    offline: { line: 'cut', title: t('call.offlineTitle'), text: t('call.offlineText') },
  };
  const s = states[etat] ?? states.early;
  return <CallWaiting name={name} color={color} face={face} city={city} {...s} onRetry={etat === 'offline' ? () => {} : undefined} onWrite={etat === 'offline' ? undefined : () => {}} />;
}
