import { Linking, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Flame, HandHeart, HeartHandshake, HeartPulse, Landmark, MessagesIcon, Phone, Pill, ShieldAlert, Stethoscope, type Icon } from '@/components/icons';
import { NightScreen } from '@/components/layout/NightScreen';
import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { IconGlass } from '@/components/ui/IconGlass';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius, type Tone } from '@/theme/tokens';

// `key` : le nom et la description dans `tools.sos` (i18n).
type Line = { n: string; key: 'n15' | 'n17' | 'n18' | 'n112' | 'n114' | 'n3114' | 'n3919' | 'n0800' | 'n3237'; display?: string; icon: Icon; tone: Tone };

const URGENT: Line[] = [
  { n: '15', key: 'n15', icon: HeartPulse, tone: 'red' },
  { n: '17', key: 'n17', icon: ShieldAlert, tone: 'blue' },
  { n: '18', key: 'n18', icon: Flame, tone: 'orange' },
];

const USEFUL: Line[] = [
  { n: '114', key: 'n114', icon: MessagesIcon, tone: 'blue' },
  { n: '3114', key: 'n3114', icon: HeartHandshake, tone: 'violet' },
  { n: '3919', key: 'n3919', icon: HandHeart, tone: 'red' },
  { n: '0800235236', key: 'n0800', display: '0 800 235 236', icon: Stethoscope, tone: 'green' },
  { n: '3237', key: 'n3237', icon: Pill, tone: 'amber' },
];

const call = (n: string) => void Linking.openURL(`tel:${n}`).catch(() => {});

/** SOS : dans la panique, un seul geste. Le 112 d'abord, en grand ; puis les numéros précis ; puis l'écoute. */
export default function Sos() {
  const { c, tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  const a11y = (l: Line) => t('tools.sos.callA11y', { number: l.display ?? l.n, name: t(`tools.sos.${l.key}.name`) });
  return (
    <NightScreen night="sos" title={t('tools.sos.title')} text={t('tools.sos.intro')} hero={<BigCall />} gap={26}>
      <ListGroup>
        {URGENT.map((u) => (
          <PressableScale key={u.n} haptic="press" scaleTo={0.985} onPress={() => call(u.n)} style={styles.row} accessibilityLabel={a11y(u)}>
            <Text variant="hero" color={tones[u.tone].ink} style={styles.number}>
              {u.n}
            </Text>
            <View style={{ flex: 1 }}>
              <Text variant="h3">{t(`tools.sos.${u.key}.name`)}</Text>
              <Text variant="small" color={c.subtle}>
                {t(`tools.sos.${u.key}.desc`)}
              </Text>
            </View>
            <View style={[styles.dot, { backgroundColor: tones[u.tone].ink }]}>
              <Phone size={18} color={c.card} fill={c.card} />
            </View>
          </PressableScale>
        ))}
      </ListGroup>
      <Animated.View entering={rise(120)} style={{ gap: 12 }}>
        <Text variant="h2">{t('tools.sos.listen')}</Text>
        <ListGroup>
          {USEFUL.map((u) => (
            <PressableScale key={u.n} scaleTo={0.985} onPress={() => call(u.n)} style={styles.row} accessibilityLabel={a11y(u)}>
              <IconGlass icon={u.icon} tone={u.tone} size={44} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{t(`tools.sos.${u.key}.name`)}</Text>
                <Text variant="small" color={c.subtle}>
                  {t(`tools.sos.${u.key}.desc`)}
                </Text>
              </View>
              <Text variant="h3" color={tones[u.tone].ink} style={{ direction: 'ltr' }}>
                {u.display ?? u.n}
              </Text>
            </PressableScale>
          ))}
        </ListGroup>
      </Animated.View>
      <View style={styles.consulate}>
        <IconGlass icon={Landmark} tone="slate" size={44} />
        <Text variant="small" color={c.subtle} style={{ flex: 1 }}>
          {t('tools.sos.consulate')}
        </Text>
      </View>
    </NightScreen>
  );
}

/** Le 112 : il marche partout en Europe, pour toute urgence. Donc le plus gros bouton de l'app. */
function BigCall() {
  const t = useT();
  const styles = useStyles();
  const { light, handlers } = useTouchLight();
  return (
    <PressableScale {...handlers} haptic="press" scaleTo={0.975} onPress={() => call('112')} style={styles.big} accessibilityLabel={t('tools.sos.callA11y', { number: '112', name: t('tools.sos.n112.name') })}>
      <TouchLight light={light} color="#FFC9D2" />
      <View style={{ flex: 1 }}>
        <Text variant="hero" color="#8E1230" style={{ fontSize: 60, lineHeight: 64, letterSpacing: -3 }}>
          112
        </Text>
        <Text variant="h3" color="#4A0A1B">
          {t('tools.sos.n112.name')}
        </Text>
        <Text variant="small" color="#7A3345">
          {t('tools.sos.n112.desc')}
        </Text>
      </View>
      <View style={styles.bigDot}>
        <Phone size={34} color="#fff" fill="#fff" />
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles(() => ({
  big: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, borderRadius: radius.xxl, overflow: 'hidden', backgroundColor: '#FFF1F3', boxShadow: 'inset 0px 1px 1px #FFFFFF, inset 0px -12px 20px -8px rgba(255,140,160,0.55)' },
  bigDot: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D01F45', boxShadow: '0px 10px 22px rgba(208,31,69,0.42), inset 0px 1px 1px rgba(255,255,255,0.6)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 72 },
  number: { minWidth: 48 },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  consulate: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 4 },
}));
