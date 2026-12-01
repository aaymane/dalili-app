import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { toast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { Calendar } from '@/components/ui/Calendar';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { formatFullDate, toISODate } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { makeStyles, useTheme } from '@/theme/scheme';

import { CATEGORIES, suggestionById, type Category } from '../categories';
import { fromISODate } from '../expiry';
import { categoryName } from '../format';
import { useUpdateDocument } from '../hooks';
import type { VaultDoc } from '../store';

/** Renommer un document. */
export function RenameSheet({ doc, visible, onClose }: { doc: VaultDoc; visible: boolean; onClose: () => void }) {
  const t = useT();
  const update = useUpdateDocument();
  const [title, setTitle] = useState(doc.title);
  const save = () => {
    const next = title.trim();
    if (!next || next === doc.title) return onClose();
    update.mutate(
      { id: doc.id, patch: { title: next } },
      { onSuccess: () => toast(t('vault.renamed')), onError: () => toast(t('common.notSaved'), 'info') },
    );
    haptics.success();
    onClose();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={() => setTitle(doc.title)}>
      <View style={{ gap: 16 }}>
        <Text variant="h2">{t('vault.rename')}</Text>
        <Input label={t('vault.name')} value={title} onChangeText={setTitle} maxLength={80} autoFocus returnKeyType="done" onSubmitEditing={save} />
        <Button label={t('common.save')} size="lg" full disabled={!title.trim()} onPress={save} />
      </View>
    </BottomSheet>
  );
}

/** Changer de rubrique. Un document conseillé d'une autre rubrique n'y répond plus (la liste « À préparer » suit). */
export function MoveSheet({ doc, visible, onClose }: { doc: VaultDoc; visible: boolean; onClose: () => void }) {
  const t = useT();
  const styles = useStyles();
  const update = useUpdateDocument();
  const move = (category: Category) => {
    onClose();
    if (category === doc.category) return;
    const kind = suggestionById(doc.kind)?.category === category ? doc.kind : null;
    update.mutate(
      { id: doc.id, patch: { category, kind } },
      { onSuccess: () => toast(t('vault.moved', { category: categoryName(category) })), onError: () => toast(t('common.notSaved'), 'info') },
    );
  };
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: 16 }}>
        <Text variant="h2">{t('vault.move')}</Text>
        <View style={styles.chips}>
          {CATEGORIES.map((cat) => (
            <PressableScale key={cat} haptic="select" onPress={() => move(cat)} accessibilityRole="radio" accessibilityState={{ selected: doc.category === cat }}>
              <Chip label={categoryName(cat)} active={doc.category === cat} />
            </PressableScale>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

/**
 * Noter ou retirer la date d'expiration. L'année d'abord (un titre de séjour court souvent sur plusieurs années :
 * pas question de feuilleter 30 mois), puis le jour dans le calendrier.
 */
export function ExpirySheet({ doc, visible, onClose }: { doc: VaultDoc; visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const update = useUpdateDocument();
  const remindersOn = useProfile((s) => s.profile.notificationsEnabled);
  const saved = () => (doc.expiresOn ? fromISODate(doc.expiresOn) : null);
  const [picked, setPicked] = useState<Date | null>(saved);
  const [year, setYear] = useState(() => (saved() ?? new Date()).getFullYear());
  const thisYear = new Date().getFullYear();
  // L'an dernier (un papier déjà expiré) et les dix suivants.
  const years = Array.from({ length: 11 }, (_, i) => thisYear - 1 + i);
  const month = (picked ?? new Date()).getMonth();

  const save = (expiresOn: string | null) => {
    update.mutate(
      { id: doc.id, patch: { expiresOn } },
      { onSuccess: () => toast(expiresOn ? t('vault.expirySaved') : t('vault.expiryRemoved')), onError: () => toast(t('common.notSaved'), 'info') },
    );
    haptics.success();
    onClose();
  };

  const reset = () => {
    const d = saved();
    setPicked(d);
    setYear((d ?? new Date()).getFullYear());
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={reset}>
      <View style={{ gap: 14 }}>
        <View style={{ gap: 4 }}>
          <Text variant="h2">{t('vault.expiryTitle')}</Text>
          <Text variant="small" color={c.muted}>
            {remindersOn ? t('vault.expiryText') : t('vault.expiryTextOff')}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.years} accessibilityLabel={t('vault.expiryYears')}>
          {years.map((y) => (
            <PressableScale key={y} haptic="select" onPress={() => setYear(y)} accessibilityRole="radio" accessibilityState={{ selected: year === y }}>
              <Chip label={String(y)} active={year === y} />
            </PressableScale>
          ))}
        </ScrollView>
        {/* Changer d'année repart du même mois dans la nouvelle année. */}
        <Calendar
          key={year}
          selected={picked}
          initialMonth={new Date(year, month, 1)}
          onSelect={(d) => {
            setPicked(d);
            setYear(d.getFullYear());
          }}
        />
        <Button
          label={picked ? t('vault.expirySave', { date: formatFullDate(toISODate(picked)) }) : t('vault.expiryPick')}
          size="lg"
          full
          disabled={!picked}
          onPress={() => picked && save(toISODate(picked))}
        />
        {doc.expiresOn ? <Button label={t('vault.expiryRemove')} variant="ghost" full onPress={() => save(null)} /> : null}
      </View>
    </BottomSheet>
  );
}

/** Supprimer pour de bon, après confirmation. */
export function DeleteSheet({ doc, visible, onClose, onConfirm }: { doc: VaultDoc; visible: boolean; onClose: () => void; onConfirm: () => void }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: 14 }}>
        <Text variant="h2">{t('vault.deleteTitle', { name: doc.title })}</Text>
        <Text variant="body" color={c.muted}>
          {t('vault.deleteBody')}
        </Text>
        <Button label={t('vault.deleteConfirm')} variant="danger" size="lg" full onPress={onConfirm} />
        <Button label={t('common.cancel')} variant="ghost" full onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  years: { gap: 8, paddingVertical: 2 },
}));
