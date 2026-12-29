import { Redirect, router } from 'expo-router';
import { CalendarDays, Globe, MapPin, Users } from '@/components/icons';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { SuccessModal } from '@/components/feedback/SuccessModal';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Calendar } from '@/components/ui/Calendar';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { OptionCard } from '@/components/ui/OptionCard';
import { PressableScale } from '@/components/ui/PressableScale';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { DEFAULT_COVER } from '@/data/cover';
import { remoteCreateEvent, uploadCover } from '@/data/api';
import { useGroups } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import { EventInvite } from '@/features/community/components/GroupCard';
import { CoverPicker } from '@/features/community/cover';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { formatDayMonth, formatTime } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { refuseHurtful } from '@/lib/moderation';
import { useRoleTheme } from '@/theme';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

const HOURS = ['10:00', '13:00', '18:00', '19:30', '20:00', '21:00'];
const SEATS = [10, 20, 30, 50, 100];

/**
 * Création d'événement. En haut, le vrai billet que verront les étudiants : il se remplit pendant que tu écris.
 * Pour qui : tout le monde, ou les membres d'un de tes groupes (la base cache alors l'événement aux autres).
 */
/** Seuls les mentors validés créent les événements (la base le garantit aussi) : un étudiant revient à la Communauté. */
export default function NewEventRoute() {
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  if (!isMentor) return <Redirect href="/(app)/(tabs)/communaute" />;
  return <NewEvent />;
}

function NewEvent() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const theme = useRoleTheme();
  const { width } = useWindowDimensions();
  const { data: groups } = useGroups();
  const mine = groups.filter((g) => g.isMine || g.isMember);
  const profile = useProfile((s) => s.profile);
  const addEvent = useLocalDb((s) => s.addEvent);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date(Date.now() + 7 * 86_400_000));
  const [hour, setHour] = useState('20:00');
  const [place, setPlace] = useState('');
  const [desc, setDesc] = useState('');
  const [link, setLink] = useState('');
  /** Réservé à ce groupe ; `null` = tout le monde. */
  const [groupId, setGroupId] = useState<string | null>(null);
  const [city, setCity] = useState(profile.mentorCity ?? profile.destinationCity ?? '');
  const [capacity, setCapacity] = useState(30);
  const [errors, setErrors] = useState<{ title?: string; city?: string; place?: string; when?: string }>({});
  const [loading, setLoading] = useState(false);
  const [price, setPrice] = useState<'free' | 'paid'>('free');
  const [dateOpen, setDateOpen] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  // Photo facultative : envoyée une fois l'événement créé (son dossier porte son identifiant).
  const [photo, setPhoto] = useState<string | null>(null);

  const at = (h: string) => {
    const [hh, mm] = h.split(':').map(Number);
    const d = new Date(date);
    d.setHours(hh, mm, 0, 0);
    return d;
  };
  const startsAt = at(hour);

  const publish = async () => {
    const e = {
      title: title.trim().length < 2 ? t('community.newEvent.needName') : undefined,
      city: city.trim() ? undefined : t('community.newGroup.needCity'),
      place: place.trim() ? undefined : t('community.newEvent.needPlace'),
      when: startsAt <= new Date() ? t('community.newEvent.needFuture') : undefined,
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      haptics.warning();
      return toast(Object.values(e).find(Boolean)!, 'info');
    }
    if (refuseHurtful(title, place)) return;
    setLoading(true);
    const base = {
      title: title.trim(),
      city: city.trim(),
      groupId: groupId ?? undefined,
      privacy: groupId ? ('private' as const) : ('public' as const),
      place: place.trim(),
      address: place.trim(),
      startsAt: startsAt.toISOString(),
      description: desc.trim(),
      capacity,
      price,
      link: link.trim() || undefined,
      cover: DEFAULT_COVER,
      emoji: '🎉',
    };
    try {
      const remote = await remoteCreateEvent(base);
      const e = remote ?? { ...base, id: `e-${Date.now()}`, attendees: 1 };
      addEvent(e);
      if (photo) await uploadCover('events', e.id, photo).catch(() => toast(t('community.cover.failedAfter'), 'info'));
      setCreated(e.id);
    } catch {
      toast(t('community.newEvent.failed'), 'info');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen sky={theme.role} keyboard padded={false} header={<AppHeader back title={t('community.createEvent')} hideActions />} footer={<Button label={t('community.publish')} accent={theme.gradient} icon={<ArrowRight size={18} color="#fff" />} loading={loading} onPress={publish} />}>
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        <View style={{ alignItems: 'center' }} pointerEvents="none" accessible accessibilityLabel={t('community.previewA11y')}>
          <EventInvite
            width={Math.min(width - 40, 380)}
            e={{
              id: 'draft', title: title.trim() || t('community.newEvent.name'), city: city.trim(), place: place.trim() || t('community.newEvent.place'), address: '', startsAt: startsAt.toISOString(),
              description: '', capacity, attendees: 1, price, cover: DEFAULT_COVER, emoji: '🎉', coverUrl: photo, isMine: false, isGoing: false, hostUrl: null, hostPath: null,
            }}
          />
        </View>
        <Input label={t('community.newEvent.name')} placeholder={t('community.newEvent.namePlaceholder')} value={title} onChangeText={setTitle} maxLength={100} error={errors.title} />
        <View style={styles.box}>
          <PressableScale onPress={() => setDateOpen(true)} style={[styles.pick, errors.when && { borderColor: c.danger }]}>
            <CalendarDays size={18} color={theme.accent} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>
              {formatDayMonth(date)}
            </Text>
            <Text variant="smallStrong" color={theme.accent}>
              {t('community.newEvent.change')}
            </Text>
          </PressableScale>
          <Chips items={HOURS} value={hour} onChange={setHour} label={(h) => formatTime(at(h).toISOString())} accent={theme.accent} />
        </View>
        <Input label={t('community.newEvent.place')} icon={<MapPin size={16} color={theme.accent} />} placeholder={t('community.newEvent.placePlaceholder')} value={place} onChangeText={setPlace} error={errors.place} />
        <Input label={t('community.newEvent.city')} placeholder={t('community.newGroup.cityPlaceholder')} value={city} onChangeText={setCity} error={errors.city} />
        <View style={styles.box}>
          <Text variant="bodyStrong">{t('community.newEvent.seats')}</Text>
          <Chips items={SEATS} value={capacity} onChange={setCapacity} label={String} accent={theme.accent} />
        </View>
        <Input label={t('community.description')} placeholder={t('community.newEvent.descPlaceholder')} value={desc} onChangeText={setDesc} multiline />
        <CoverPicker uri={photo} onChange={setPhoto} />
        <Input label={t('community.newEvent.link')} placeholder={t('community.newEvent.linkPlaceholder')} value={link} onChangeText={setLink} autoCapitalize="none" keyboardType="url" />
        <View style={styles.box}>
          <Text variant="bodyStrong">{t('community.newEvent.pricing')}</Text>
          <Segmented kind="track" value={price} onChange={setPrice} options={[{ value: 'free', label: t('community.newEvent.free') }, { value: 'paid', label: t('community.newEvent.paid') }]} />
        </View>
        {/* Sans groupe, il n'y a rien à choisir : l'événement est pour tout le monde. */}
        {mine.length ? (
          <View style={{ gap: 10 }}>
            <Text variant="h3">{t('community.newEvent.who')}</Text>
            <OptionCard title={t('community.newEvent.everyone')} subtitle={t('community.newEvent.publicSub')} icon={<Globe size={20} color={c.navy} />} selected={!groupId} onPress={() => setGroupId(null)} />
            {mine.map((g) => (
              <OptionCard key={g.id} title={g.name} subtitle={t('community.newEvent.privateSub')} icon={<Users size={20} color={c.navy} />} selected={groupId === g.id} onPress={() => setGroupId(g.id)} />
            ))}
          </View>
        ) : null}
      </View>
      <BottomSheet visible={dateOpen} onClose={() => setDateOpen(false)}>
        <Calendar selected={date} minDate={new Date()} onSelect={(d) => { setDate(d); setTimeout(() => setDateOpen(false), 150); }} />
      </BottomSheet>
      <SuccessModal
        visible={!!created}
        title={t('community.newEvent.successTitle')}
        message={t('community.newEvent.successText')}
        cta={t('community.newEvent.successCta')}
        onCta={() => {
          const id = created!;
          setCreated(null);
          router.replace({ pathname: '/(app)/evenement/[id]', params: { id } });
        }}
        onClose={() => {
          setCreated(null);
          router.back();
        }}
      />
    </Screen>
  );
}

/** Des valeurs à toucher, sur trois colonnes ou plus. */
function Chips<T extends string | number>({ items, value, onChange, label, accent }: { items: T[]; value: T; onChange: (v: T) => void; label: (v: T) => string; accent: string }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {items.map((v) => (
        <PressableScale key={v} haptic="select" onPress={() => onChange(v)} accessibilityState={{ selected: v === value }} style={[styles.chip, { flexBasis: items.length > 5 ? '30%' : 48 }, v === value && { backgroundColor: accent }]}>
          <Text variant="smallStrong" color={v === value ? c.white : c.navy}>
            {label(v)}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  box: { gap: 12, padding: 14, borderRadius: radius.xl, backgroundColor: c.card, ...shadow.sm },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.line },
  chip: { flexGrow: 1, alignItems: 'center', height: 44, borderRadius: 14, backgroundColor: c.fill, justifyContent: 'center' },
}));
