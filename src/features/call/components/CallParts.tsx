import { Flag, Mic, MicOff, Phone, RefreshCcw, Video, VideoOff } from '@/components/icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NightSky } from '@/components/material/NightSky';
import { Avatar } from '@/components/ui/Avatar';
import { ChevronLeft } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';
import { lightPalette } from '@/theme/tokens';

/** La photo de l'autre (lien temporaire et chemin pour le cache), si on la voit. Sinon, ses initiales. */
export type Face = { uri?: string | null; cacheKey?: string | null };

/** Le même ciel que le reste de l'app, du haut en bas. */
export function CallBackdrop({ role = 'student' }: { role?: 'student' | 'mentor' }) {
  return <NightSky role={role} part={1} />;
}

/** En haut : la personne, l'état ou la durée de l'appel, et le drapeau Signaler / Bloquer. */
export function CallTop({ name, color, face, status, onFlag }: { name: string; color?: string; face?: Face; status: string; onFlag?: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
      <View style={styles.pill}>
        <Avatar name={name} color={color} uri={face?.uri} cacheKey={face?.cacheKey} size={34} />
        <View>
          <Text variant="smallStrong" color={c.white}>
            {name}
          </Text>
          <Text variant="caption" color="rgba(255,255,255,0.6)">
            {status}
          </Text>
        </View>
      </View>
      {onFlag ? (
        <PressableScale onPress={onFlag} style={styles.flag} accessibilityLabel={t('call.reportA11y', { name })}>
          <Flag size={18} color={c.white} />
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Micro, caméra, raccrocher, changer de caméra. */
export function CallControls({
  micOn,
  camOn,
  onMic,
  onCam,
  onHangUp,
  onFlip,
}: {
  micOn: boolean;
  camOn: boolean;
  onMic: () => void;
  onCam: () => void;
  onHangUp: () => void;
  onFlip: () => void;
}) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <View style={styles.controls}>
      <Control label={micOn ? t('call.mic') : t('call.off')} onPress={onMic} off={!micOn} a11y={micOn ? t('call.micOff') : t('call.micOn')}>
        {micOn ? <Mic size={22} color={c.white} /> : <MicOff size={22} color={lightPalette.navy} />}
      </Control>
      <Control label={camOn ? t('call.cam') : t('call.off')} onPress={onCam} off={!camOn} a11y={camOn ? t('call.camOffA11y') : t('call.camOnA11y')}>
        {camOn ? <Video size={22} color={c.white} /> : <VideoOff size={22} color={lightPalette.navy} />}
      </Control>
      <Control label={t('call.flipShort')} onPress={onFlip} a11y={t('call.flip')}>
        <RefreshCcw size={22} color={c.white} />
      </Control>
      <Control label={t('call.hangUp')} onPress={onHangUp} hang a11y={t('call.hangUp')}>
        {/* Le combiné reposé. */}
        <View style={{ transform: [{ rotate: '135deg' }] }}>
          <Phone size={24} color={c.white} />
        </View>
      </Control>
    </View>
  );
}

/** Un bouton d'appel et son nom : on ne devine pas une icône quand on est stressé. */
function Control({ label, a11y, onPress, off, hang, children }: { label: string; a11y: string; onPress: () => void; off?: boolean; hang?: boolean; children: ReactNode }) {
  const styles = useStyles();
  return (
    <PressableScale haptic={hang ? 'press' : 'select'} onPress={onPress} style={styles.control} accessibilityLabel={a11y}>
      <View style={[styles.ctrl, off && styles.ctrlOff, hang && styles.hang]}>{children}</View>
      <Text variant="caption" color="rgba(255,255,255,0.82)" numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Quand l'appel n'a pas commencé : juste le retour, en haut. */
export function CallBack() {
  const t = useT();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
      <PressableScale onPress={() => router.back()} style={styles.flag} accessibilityLabel={t('common.back')}>
        <ChevronLeft size={20} color="#fff" />
      </PressableScale>
    </View>
  );
}

/** « 03:27 » */
export const duration = (secs: number) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

const useStyles = makeStyles(({ c }) => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, zIndex: 2 },
  flag: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', padding: 8, paddingEnd: 16, borderRadius: 999, backgroundColor: 'rgba(10,15,42,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  controls: { flexDirection: 'row', alignSelf: 'center', alignItems: 'flex-start', gap: 6, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 10, borderRadius: 34, backgroundColor: 'rgba(10,15,42,0.62)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.2)' },
  control: { width: 76, alignItems: 'center', gap: 6 },
  ctrl: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.13)', alignItems: 'center', justifyContent: 'center' },
  ctrlOff: { backgroundColor: lightPalette.white },
  hang: { backgroundColor: c.danger },
}));
