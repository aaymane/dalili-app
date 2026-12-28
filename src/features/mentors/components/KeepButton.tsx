import { Bookmark } from 'lucide-react-native';

import { toast } from '@/components/feedback/Toast';
import { PressableScale } from '@/components/ui/PressableScale';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';

import { useShortlist } from '../shortlist';

/** Le signet, le même que pour les guides : garder un mentor de côté. `framed` : dans un rond, à côté d'un bouton. */
export function KeepButton({ id, name, framed }: { id: string; name: string; framed?: boolean }) {
  const { c, scheme } = useTheme();
  const t = useT();
  const styles = useStyles();
  const on = useShortlist((s) => s.kept.includes(id));
  const keep = useShortlist((s) => s.keep);
  const drop = useShortlist((s) => s.drop);
  const rest = scheme === 'dark' ? '#fff' : c.muted;
  const ink = on ? (scheme === 'dark' ? '#fff' : c.electric) : rest;
  return (
    <PressableScale
      haptic="select"
      onPress={() => {
        if (on) return drop(id);
        keep(id);
        toast(t('choose.kept', { name }));
      }}
      style={[styles.hit, framed && [styles.framed, scheme === 'dark' && styles.night]]}
      accessibilityState={{ selected: on }}
      accessibilityLabel={t(on ? 'choose.dropA11y' : 'choose.keepA11y', { name })}>
      <Bookmark size={framed ? 22 : 20} color={ink} fill={on ? ink : 'transparent'} />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ c }) => ({
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  framed: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: c.line, backgroundColor: c.card },
  night: { borderColor: 'rgba(168,199,255,0.28)', backgroundColor: 'rgba(168,199,255,0.12)' },
}));
