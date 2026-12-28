import { router } from 'expo-router';
import { BookOpen, MessagesSquare, UsersRound, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ChevronRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { Artwork } from '@/features/community/components/Artwork';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { enter } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius, type Tone } from '@/theme/tokens';

/** La ville le soir, quand on cherche où dormir. */
const EVENING = '2026-01-01T20:00:00';

/** Les hôtes ne sont pas encore là : on le dit, et on aide quand même à passer les premières nuits. */
export function HostsSoon({ onMentors }: { onMentors: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const mine = useProfile((s) => s.profile.destinationCity);
  const city = mine ?? t('common.france');
  const rows: { icon: LucideIcon; tone: Tone; title: string; sub: string; go: () => void }[] = [
    { icon: BookOpen, tone: 'blue', title: t('explorer.hostGuide'), sub: t('explorer.hostGuideSub'), go: () => router.push({ pathname: '/(app)/guide/[id]', params: { id: 'trouver-logement-france-depuis-etranger' } }) },
    { icon: UsersRound, tone: 'green', title: t('explorer.hostMentor'), sub: t('explorer.hostMentorSub'), go: onMentors },
    { icon: MessagesSquare, tone: 'slate', title: t('explorer.hostGroups', { city }), sub: t('explorer.hostGroupsSub'), go: () => router.navigate('/(app)/(tabs)/communaute') },
  ];
  return (
    <View style={{ gap: 28 }}>
      <Animated.View entering={enter(0)} style={styles.shadow}>
        <View style={styles.card}>
          <Artwork city={mine ?? ''} at={EVENING} />
          <View style={styles.soon}>
            <Text variant="caption" color="#fff">
              {t('explorer.soon')}
            </Text>
          </View>
          <View style={{ gap: 6 }}>
            <Text variant="h1" color="#fff">
              {t('explorer.host')}
            </Text>
            <Text variant="body" color="rgba(255,255,255,0.88)">
              {t('explorer.hostText', { city })}
            </Text>
          </View>
        </View>
      </Animated.View>
      <Animated.View entering={enter(1)}>
        <SectionHeader title={t('explorer.hostMeanwhile')} />
        <ListGroup>
          {rows.map((r) => (
            <PressableScale key={r.title} scaleTo={0.985} onPress={r.go} style={styles.row} accessibilityRole="button">
              <IconTile icon={r.icon} tone={r.tone} size={42} radius={13} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{r.title}</Text>
                <Text variant="small" color={c.subtle}>
                  {r.sub}
                </Text>
              </View>
              <ChevronRight size={18} color={c.muted} />
            </PressableScale>
          ))}
        </ListGroup>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  shadow: { borderRadius: radius.xxl, backgroundColor: c.navyDeep, ...shadow.md },
  card: { height: 340, borderRadius: radius.xxl, overflow: 'hidden', padding: 20, justifyContent: 'space-between' },
  soon: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: c.host },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 66 },
}));
