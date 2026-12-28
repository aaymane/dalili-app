import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { makeStyles } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type DockItem = { key: string; label: string; icon: LucideIcon; onPress: () => void; /** Un nombre à voir tout de suite (rendez-vous, guides…) ; rien si 0. */ count?: number };

/** Une rangée d'accès en verre, posée sur la nuit : tout se voit d'un seul regard, rien à faire glisser. */
export function GlassDock({ items }: { items: DockItem[] }) {
  const styles = useStyles();
  return (
    <View style={styles.dock}>
      {items.map(({ key, label, icon: Icon, onPress, count }) => (
        <PressableScale key={key} onPress={onPress} style={styles.item} accessibilityLabel={count ? `${label}, ${count}` : label}>
          <View style={styles.round}>
            <Icon size={24} color="#fff" />
            {count ? (
              <View style={styles.count}>
                <Text variant="caption" color={aurora.abyss} style={{ fontSize: 11, lineHeight: 14 }}>
                  {count > 9 ? '9+' : count}
                </Text>
              </View>
            ) : null}
          </View>
          <Text variant="caption" color="rgba(255,255,255,0.84)" numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  dock: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  item: { flex: 1, alignItems: 'center', gap: 8 },
  round: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(168,199,255,0.12)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)', boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.2)' },
  count: { position: 'absolute', top: -5, end: -5, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: aurora.glacier },
}));
