import { Redirect, router } from 'expo-router';
import { Globe, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { SuccessModal } from '@/components/feedback/SuccessModal';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { OptionCard } from '@/components/ui/OptionCard';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { DEFAULT_COVER } from '@/data/cover';
import { remoteCreateGroup, uploadCover } from '@/data/api';
import { useLocalDb } from '@/data/local-db';
import { Emblem } from '@/features/community/components/Artwork';
import { Cover } from '@/features/community/components/Cover';
import { CoverPicker } from '@/features/community/cover';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/scheme';

const COVERS: { colors: readonly [string, string]; emoji: string }[] = [
  { colors: DEFAULT_COVER, emoji: '👋' },
  { colors: ['#F59E0B', '#1E1B4B'], emoji: '🗼' },
  { colors: ['#38BDF8', '#065F46'], emoji: '🌿' },
  { colors: ['#A855F7', '#1E3A8A'], emoji: '💻' },
  { colors: ['#FB7185', '#7C2D12'], emoji: '🎶' },
  { colors: ['#245BFF', '#0A1440'], emoji: '⚽' },
  { colors: ['#DC2626', '#14532D'], emoji: '🍵' },
];

/** Création de groupe : couverture, ville, nom, description, confidentialité. */
/** Seuls les mentors validés créent les groupes (la base le garantit aussi) : un étudiant revient à la Communauté. */
export default function NewGroupRoute() {
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  if (!isMentor) return <Redirect href="/(app)/(tabs)/communaute" />;
  return <NewGroup />;
}

function NewGroup() {
  const { c: colors } = useTheme();
  const t = useT();
  const profile = useProfile((s) => s.profile);
  const addGroup = useLocalDb((s) => s.addGroup);
  const [cover, setCover] = useState(0);
  const [name, setName] = useState('');
  const [city, setCity] = useState(profile.destinationCity ?? profile.mentorCity ?? '');
  const [desc, setDesc] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [created, setCreated] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Photo facultative : envoyée une fois le groupe créé (son dossier porte son identifiant).
  const [photo, setPhoto] = useState<string | null>(null);

  const create = async () => {
    if (!name.trim() || !city.trim()) return toast(t('community.newGroup.required'), 'info');
    setLoading(true);
    const base = { name: name.trim(), city: city.trim(), description: desc.trim(), tags: [], privacy, cover: COVERS[cover].colors, emoji: COVERS[cover].emoji };
    try {
      const remote = await remoteCreateGroup(base);
      const g = remote ?? { ...base, id: `g-${Date.now()}`, members: 1 };
      addGroup(g);
      if (photo) await uploadCover('groups', g.id, photo).catch(() => toast(t('community.cover.failedAfter'), 'info'));
      setCreated(g.id);
    } catch {
      toast(t('community.newGroup.failed'), 'info');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen sky="student" keyboard padded={false} header={<AppHeader back title={t('community.createGroup')} hideActions />} footer={<Button label={t('community.create')} icon={<ArrowRight size={18} color="#fff" />} loading={loading} onPress={create} />}>
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        {photo ? null : <Cover city={city} colors={COVERS[cover].colors} emoji={COVERS[cover].emoji} height={150} label={t('community.groupBadge')} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {COVERS.map((c, i) => (
            <PressableScale key={i} haptic="select" onPress={() => setCover(i)} accessibilityLabel={t('community.newGroup.coverA11y', { n: i + 1 })} accessibilityState={{ selected: cover === i }} style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: cover === i ? colors.electric : 'transparent' }}>
              <Emblem colors={c.colors} emoji={c.emoji} size={36} />
            </PressableScale>
          ))}
        </View>
        <CoverPicker uri={photo} onChange={setPhoto} />
        <Input label={t('community.newGroup.name')} placeholder={t('community.newGroup.namePlaceholder')} value={name} onChangeText={setName} />
        <Input label={t('community.newGroup.city')} placeholder={t('community.newGroup.cityPlaceholder')} value={city} onChangeText={setCity} />
        <Input label={t('community.description')} placeholder={t('community.newGroup.descPlaceholder')} value={desc} onChangeText={setDesc} multiline />
        <Text variant="h3">{t('community.privacy')}</Text>
        <OptionCard title={t('community.public')} subtitle={t('community.newGroup.publicSub')} icon={<Globe size={20} color={colors.navy} />} selected={privacy === 'public'} onPress={() => setPrivacy('public')} />
        <OptionCard title={t('community.private')} subtitle={t('community.newGroup.privateSub')} icon={<Lock size={20} color={colors.navy} />} selected={privacy === 'private'} onPress={() => setPrivacy('private')} />
      </View>
      <SuccessModal
        visible={!!created}
        title={t('community.newGroup.successTitle')}
        message={t('community.newGroup.successText')}
        cta={t('community.newGroup.successCta')}
        onCta={() => {
          const id = created!;
          setCreated(null);
          router.replace({ pathname: '/(app)/groupe/[id]', params: { id } });
        }}
        onClose={() => {
          setCreated(null);
          router.back();
        }}
      />
    </Screen>
  );
}
