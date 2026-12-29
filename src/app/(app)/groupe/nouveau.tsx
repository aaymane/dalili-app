import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Users } from '@/components/icons';

import { SuccessModal } from '@/components/feedback/SuccessModal';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { DEFAULT_COVER } from '@/data/cover';
import { remoteCreateGroup, uploadCover } from '@/data/api';
import { useLocalDb } from '@/data/local-db';
import { Emblem } from '@/features/community/components/Artwork';
import { GroupPoster } from '@/features/community/components/GroupCard';
import { CoverPicker } from '@/features/community/cover';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { useRoleTheme } from '@/theme';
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

/**
 * Création de groupe. En haut, la vraie carte que verront les étudiants : elle se remplit pendant que tu écris.
 * Pas de choix « privé » : dans la base, tout étudiant peut rejoindre un groupe. On dit donc ce qui est vrai.
 */
/** Seuls les mentors validés créent les groupes (la base le garantit aussi) : un étudiant revient à la Communauté. */
export default function NewGroupRoute() {
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  if (!isMentor) return <Redirect href="/(app)/(tabs)/communaute" />;
  return <NewGroup />;
}

function NewGroup() {
  const { c: colors } = useTheme();
  const t = useT();
  const theme = useRoleTheme();
  const { width } = useWindowDimensions();
  const [errors, setErrors] = useState<{ name?: string; city?: string }>({});
  const profile = useProfile((s) => s.profile);
  const addGroup = useLocalDb((s) => s.addGroup);
  const [cover, setCover] = useState(0);
  const [name, setName] = useState('');
  const [city, setCity] = useState(profile.mentorCity ?? profile.destinationCity ?? '');
  const [desc, setDesc] = useState('');
  const [created, setCreated] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Photo facultative : envoyée une fois le groupe créé (son dossier porte son identifiant).
  const [photo, setPhoto] = useState<string | null>(null);

  const create = async () => {
    const e = { name: name.trim().length < 2 ? t('community.newGroup.needName') : undefined, city: city.trim() ? undefined : t('community.newGroup.needCity') };
    setErrors(e);
    if (e.name || e.city) return haptics.warning();
    setLoading(true);
    const base = { name: name.trim(), city: city.trim(), description: desc.trim(), tags: [], privacy: 'public' as const, cover: COVERS[cover].colors, emoji: COVERS[cover].emoji };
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
    <Screen sky={theme.role} keyboard padded={false} header={<AppHeader back title={t('community.createGroup')} hideActions />} footer={<Button label={t('community.create')} accent={theme.gradient} icon={<ArrowRight size={18} color="#fff" />} loading={loading} onPress={create} />}>
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        <View style={{ alignItems: 'center' }} pointerEvents="none" accessible accessibilityLabel={t('community.previewA11y')}>
          <GroupPoster
            width={Math.min(width - 96, 300)}
            g={{ id: 'draft', name: name.trim() || t('community.newGroup.name'), city: city.trim(), description: '', tags: [], members: 1, privacy: 'public', cover: COVERS[cover].colors, emoji: COVERS[cover].emoji, coverUrl: photo, isMine: false, isMember: false }}
          />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {COVERS.map((c, i) => (
            <PressableScale key={i} haptic="select" onPress={() => setCover(i)} accessibilityLabel={t('community.newGroup.coverA11y', { n: i + 1 })} accessibilityState={{ selected: cover === i }} style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: cover === i ? theme.accent : 'transparent' }}>
              <Emblem colors={c.colors} emoji={c.emoji} size={36} />
            </PressableScale>
          ))}
        </View>
        <CoverPicker uri={photo} onChange={setPhoto} />
        <Input label={t('community.newGroup.name')} placeholder={t('community.newGroup.namePlaceholder')} value={name} onChangeText={setName} maxLength={80} error={errors.name} />
        <Input label={t('community.newGroup.city')} placeholder={t('community.newGroup.cityPlaceholder')} value={city} onChangeText={setCity} error={errors.city} />
        <Input label={t('community.description')} placeholder={t('community.newGroup.descPlaceholder')} value={desc} onChangeText={setDesc} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 }}>
          <Users size={18} color={colors.subtle} />
          <Text variant="small" color={colors.subtle} style={{ flex: 1 }}>
            {t('community.newGroup.who')}
          </Text>
        </View>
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
