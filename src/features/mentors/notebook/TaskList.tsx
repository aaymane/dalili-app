import { Check, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { leave, pop, reflow, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { fonts, radius } from '@/theme/tokens';

import { TASK_MAX, type Task } from './model';
import { useNotebook } from './store';

/** Tes choses à faire : une case qui s'enfonce, un champ toujours prêt en bas. `student` : seulement celles pour lui. */
export function TaskList({ student, names }: { student?: string; /** Nom de l'étudiant de chaque tâche, sur l'accueil. */ names?: Map<string, string> }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const all = useNotebook((s) => s.tasks);
  const { addTask, toggleTask, removeTask } = useNotebook.getState();
  const [text, setText] = useState('');
  const tasks = (student ? all.filter((x) => x.student === student) : all).slice().sort((a, b) => Number(a.done) - Number(b.done));
  const add = () => {
    if (!text.trim()) return;
    haptics.tap();
    addTask(text, student);
    setText('');
  };
  const row = (x: Task) => (
    <Animated.View key={x.id} entering={rise()} exiting={leave} layout={reflow} style={styles.row}>
      <PressableScale
        haptic={x.done ? 'select' : 'press'}
        onPress={() => toggleTask(x.id)}
        scaleTo={0.985}
        style={styles.main}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: x.done }}
        accessibilityLabel={x.text}>
        <View style={[styles.box, x.done && styles.boxOn]}>
          {x.done ? (
            <Animated.View entering={pop()}>
              <Check size={16} color="#fff" strokeWidth={3} />
            </Animated.View>
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="body" color={x.done ? c.muted : c.navy} style={x.done && { textDecorationLine: 'line-through' }}>
            {x.text}
          </Text>
          {x.student && names?.get(x.student) ? (
            <Text variant="caption" color={c.muted}>
              {names.get(x.student)}
            </Text>
          ) : null}
        </View>
      </PressableScale>
      {x.done ? (
        <PressableScale onPress={() => removeTask(x.id)} style={styles.trash} accessibilityLabel={t('mentorDesk.removeTaskA11y', { text: x.text })}>
          <Trash2 size={17} color={c.muted} />
        </PressableScale>
      ) : null}
    </Animated.View>
  );
  return (
    <Animated.View layout={reflow}>
      {tasks.map(row)}
      <View style={styles.row}>
        <View style={styles.main}>
          <View style={[styles.box, { alignItems: 'center', justifyContent: 'center' }]}>
            <Plus size={15} color={c.muted} strokeWidth={2.6} />
          </View>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={add}
            onBlur={add}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={TASK_MAX}
            placeholder={t('mentorDesk.addTask')}
            placeholderTextColor={c.muted}
            style={styles.input}
            accessibilityLabel={t('mentorDesk.addTask')}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c, scheme }) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6 },
  // Creuse au repos, bombée une fois cochée.
  box: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.fill, boxShadow: scheme === 'dark' ? 'inset 0px 2px 4px rgba(0,0,0,0.5)' : 'inset 0px 2px 4px rgba(30,50,110,0.20), inset 0px -1px 0px rgba(255,255,255,0.9)' },
  boxOn: { backgroundColor: '#129C7E', boxShadow: 'inset 0px 2px 2px rgba(190,255,238,0.6), inset 0px -3px 4px rgba(0,50,40,0.3), 0px 4px 8px rgba(18,156,126,0.35)' },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: c.navy, minHeight: 44, outlineStyle: 'none' } as any,
}));
