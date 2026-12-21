import { Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { leave, reflow, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';

import { REPLY_MAX } from './model';
import { useNotebook } from './store';

const BASE = ['hello', 'papers', 'confirm', 'thanks'] as const;

/**
 * Tes réponses prêtes : les tiennes d'abord, puis quatre de base. Depuis une conversation (`onPick`), on en touche une
 * et elle se pose dans le champ, à relire avant d'envoyer. Rien ne part tout seul.
 */
export function RepliesSheet({ visible, onClose, onPick, name }: { visible: boolean; onClose: () => void; onPick?: (text: string) => void; name?: string }) {
  const { c, gradients } = useTheme();
  const t = useT();
  const styles = useStyles();
  const mine = useNotebook((s) => s.replies);
  const { addReply, removeReply } = useNotebook.getState();
  const [text, setText] = useState('');
  const base = BASE.map((id) => ({ id, text: t(`mentorDesk.replies.${id}`, { name: name || t('mentorDesk.replies.someone') }) }));
  const item = (id: string, body: string, own: boolean) => (
    <Animated.View key={id} entering={rise()} exiting={leave} layout={reflow} style={styles.row}>
      <PressableScale disabled={!onPick} scaleTo={0.985} onPress={() => onPick?.(body)} style={[styles.text, !onPick && { opacity: 1 }]} accessibilityHint={onPick ? t('mentorDesk.replies.useHint') : undefined}>
        <Text variant="body">{body}</Text>
      </PressableScale>
      {own ? (
        <PressableScale onPress={() => removeReply(id)} style={styles.trash} accessibilityLabel={t('mentorDesk.replies.removeA11y')}>
          <Trash2 size={17} color={c.muted} />
        </PressableScale>
      ) : null}
    </Animated.View>
  );
  return (
    <BottomSheet visible={visible} onClose={onClose} scroll>
      <View style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text variant="h1">{t('mentorDesk.replies.title')}</Text>
          <Text variant="small" color={c.subtle}>
            {t(onPick ? 'mentorDesk.replies.pick' : 'mentorDesk.replies.text')}
          </Text>
        </View>
        <ListGroup>
          {mine.map((r) => item(r.id, r.text, true))}
          {base.map((r) => item(r.id, r.text, false))}
        </ListGroup>
        <Input multiline value={text} onChangeText={setText} maxLength={REPLY_MAX} placeholder={t('mentorDesk.replies.placeholder')} />
        <Button
          label={t('mentorDesk.replies.add')}
          accent={gradients.mentor}
          icon={<Plus size={18} color="#fff" />}
          disabled={!text.trim()}
          onPress={() => {
            addReply(text);
            setText('');
          }}
        />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, paddingHorizontal: 16, paddingVertical: 14, minHeight: 52, justifyContent: 'center' },
  trash: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
}));
