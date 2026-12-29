import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MessageCircle } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { useCallMe } from '../hooks';
import { CallLine, type LineState } from './CallLine';
import { CallBack, CallBackdrop, type Face } from './CallParts';

type Props = {
  name: string;
  color?: string;
  face?: Face;
  city?: string | null;
  line: LineState;
  title: string;
  text: string;
  onRetry?: () => void;
  /** Écrire à l'autre en attendant. */
  onWrite?: () => void;
};

/** Pas (encore) d'appel : trop tôt, l'autre n'est pas là, ou pas de connexion. La ligne le montre, la phrase l'explique. */
export function CallWaiting({ name, color, face, city, line, title, text, onRetry, onWrite }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const me = useCallMe();
  return (
    <View style={styles.root}>
      <CallBackdrop />
      <CallBack />
      <View style={styles.center}>
        <CallLine me={me} peer={{ name, label: name, color, face, city }} state={line} />
        <Animated.View key={title} entering={rise(80)} style={styles.words} accessibilityLiveRegion="polite">
          <Text variant="h1" color="#fff" align="center">
            {title}
          </Text>
          <Text variant="body" color="rgba(255,255,255,0.78)" align="center">
            {text}
          </Text>
        </Animated.View>
      </View>
      <View style={[styles.actions, { paddingBottom: insets.bottom + 16 }]}>
        {onRetry ? <Button label={t('common.retry')} variant="white" onPress={onRetry} /> : null}
        {onWrite ? <Button label={t('call.write', { name })} variant="glass" iconLeft={<MessageCircle size={18} color="#fff" />} onPress={onWrite} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: aurora.abyss },
  center: { flex: 1, justifyContent: 'center', gap: 22, paddingHorizontal: 16 },
  words: { alignItems: 'center', alignSelf: 'center', gap: 8, maxWidth: 340 },
  actions: { gap: 10, paddingHorizontal: 22 },
});
