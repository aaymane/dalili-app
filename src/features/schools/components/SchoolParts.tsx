import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { BadgeCheck, GraduationCap } from '@/components/icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { toast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { ChevronRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius, lightPalette } from '@/theme/tokens';
import { track } from '@/lib/analytics';

import type { School } from '../api';
import { KenBurns } from './Motion';
import { useSendInterest } from '../hooks';

/** Initiales de l'école (« DC »), sur la couverture tant qu'il n'y a pas son logo. */
const monogram = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-ZÀ-Ý]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

/**
 * Couverture : la photo de l'école (servie par dalili.study), sinon un dégradé nuit DALILI avec ses initiales.
 * `cinematic` : lent zoom à l'ouverture de la fiche. Le voile du bas garde le titre lisible sur n'importe quelle photo.
 */
export function SchoolCover({
  school,
  height,
  compact,
  cinematic,
  children,
}: {
  school: School;
  height: number;
  compact?: boolean;
  cinematic?: boolean;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.cover, { height }]}>
      {school.coverUrl && cinematic ? (
        <KenBurns uri={school.coverUrl} duration={9000} />
      ) : school.coverUrl ? (
        <Image source={{ uri: school.coverUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} accessibilityIgnoresInvertColors />
      ) : (
        <LinearGradient colors={['#1B2470', '#245BFF', '#0B1233']} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
          <View
            style={[
              styles.halo,
              {
                width: height * 1.3,
                height: height * 1.3,
                end: -height * 0.45,
                top: -height * 0.55,
              },
            ]}
          />
          <View
            style={[
              styles.halo,
              {
                width: height * 0.8,
                height: height * 0.8,
                start: -height * 0.3,
                bottom: -height * 0.45,
                opacity: 0.07,
              },
            ]}
          />
          {compact ? null : (
            <View style={[styles.monogram, { top: height * 0.22 }]}>
              {school.logoUrl ? (
                <Image source={{ uri: school.logoUrl }} style={{ width: 44, height: 44 }} contentFit="contain" />
              ) : (
                <Text variant="h1" color={c.white}>
                  {monogram(school.name)}
                </Text>
              )}
            </View>
          )}
        </LinearGradient>
      )}
      {/* Voile : en mode cinéma, sur toute la hauteur (heure en haut, titre en bas lisibles sur n'importe quelle photo). */}
      <LinearGradient
        colors={cinematic ? ['rgba(11,18,51,0.6)', 'rgba(11,18,51,0.4)', 'rgba(11,18,51,0.94)'] : ['transparent', 'rgba(11,18,51,0.85)']}
        locations={cinematic ? [0, 0.4, 1] : undefined}
        style={cinematic ? StyleSheet.absoluteFill : styles.veil}
      />
      {children}
    </View>
  );
}

/** Le badge de confiance, partout où l'école apparaît. */
export function PartnerBadge({ dark }: { dark?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <View style={[styles.badge, dark && styles.badgeDark]}>
      <BadgeCheck size={13} color={dark ? c.white : c.electric} />
      <Text variant="caption" color={dark ? c.white : c.electric} style={{ letterSpacing: 0.4 }}>
        {t('schools.partner')}
      </Text>
    </View>
  );
}

/** Dans Explorer : la carte d'une école partenaire. */
export function SchoolCard({ school }: { school: School }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const levels = [...new Set(school.programs.map((p) => p.level))].sort();
  const alternance = school.programs.some((p) => /alternance/i.test(p.format));
  return (
    <PressableScale
      scaleTo={0.98}
      onPress={() =>
        router.push({
          pathname: '/(app)/ecole/[slug]',
          params: { slug: school.slug },
        })
      }
      style={styles.card}
      accessibilityLabel={t('schools.cardA11y', { name: school.name, city: school.city })}
    >
      <SchoolCover school={school} height={168} compact>
        <View style={styles.cardTop}>
          <PartnerBadge dark />
        </View>
        <View style={styles.cardTitle}>
          <Text variant="h2" color={c.white}>
            {school.name}
          </Text>
          {school.tagline ? (
            <Text variant="small" color="rgba(255,255,255,0.75)" numberOfLines={1}>
              {school.tagline}
            </Text>
          ) : null}
        </View>
      </SchoolCover>
      <View style={styles.cardInfo}>
        <GraduationCap size={16} color={c.electric} />
        <Text variant="smallStrong" style={{ flex: 1 }} numberOfLines={1}>
          {[
            t('schools.programs', { count: school.programs.length }),
            levels.length > 1 ? t('schools.levelsRange', { from: levels[0], to: levels[levels.length - 1] }) : levels[0],
            alternance ? t('schools.alternance') : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <ChevronRight size={18} color={c.muted} />
      </View>
    </PressableScale>
  );
}

/**
 * « Je suis intéressé·e » : la formation qui t'attire (facultatif), une question, et ce que devient ta demande.
 * Elle reste chez DALILI : l'équipe te recontacte, rien n'est envoyé à l'école.
 */
export function InterestSheet({
  school,
  visible,
  initialProgram,
  onClose,
  onSent,
}: {
  school: School;
  visible: boolean;
  initialProgram?: string | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const send = useSendInterest();
  const [program, setProgram] = useState<string | null>(initialProgram ?? null);
  const [message, setMessage] = useState('');
  // La formation touchée sur la fiche arrive présélectionnée à chaque ouverture.
  const [openedWith, setOpenedWith] = useState<string | null | undefined>(undefined);
  if (visible && openedWith !== initialProgram) {
    setOpenedWith(initialProgram);
    setProgram(initialProgram ?? null);
  }

  const submit = () =>
    send.mutate(
      { schoolId: school.id, program, message },
      {
        onSuccess: () => {
          track('school_interest_sent', { school: school.slug, with_program: !!program });
          onClose();
          onSent();
        },
        onError: () => toast(t('schools.sheet.notSent'), 'info'),
      },
    );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scroll
      onClosed={() => {
        setMessage('');
        setOpenedWith(undefined);
      }}
    >
      <View style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <Text variant="h2">{t('schools.sheet.title', { name: school.name })}</Text>
          <Text variant="small" color={c.subtle}>
            {t('schools.sheet.text')}
          </Text>
        </View>
        <View style={{ gap: 8 }}>
          <Text variant="overline" color={c.muted}>
            {t('schools.sheet.program')}
          </Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {[...school.programs.map((p) => ({ name: p.name, value: p.name as string | null })), { name: t('schools.sheet.notSure'), value: null }].map(({ name, value }) => {
              const active = program === value;
              return (
                <PressableScale key={name} haptic="select" onPress={() => setProgram(value)} hitSlop={4} accessibilityRole="radio" accessibilityState={{ selected: active }}>
                  <Chip label={name} active={active} />
                </PressableScale>
              );
            })}
          </View>
        </View>
        <Input multiline placeholder={t('schools.sheet.placeholder')} value={message} onChangeText={setMessage} maxLength={500} />
        <View style={styles.privacy}>
          <BadgeCheck size={16} color={c.mentor} />
          <Text variant="caption" color={c.subtle} style={{ flex: 1 }}>
            {t('schools.sheet.privacy')}
          </Text>
        </View>
        <Button label={t('schools.sheet.send')} onPress={submit} loading={send.isPending} />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  cover: {
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: c.navyDeep,
  },
  halo: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: lightPalette.white,
    opacity: 0.1,
  },
  monogram: {
    position: 'absolute',
    alignSelf: 'center',
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: c.electricSoft,
  },
  badgeDark: {
    // Assez sombre pour se lire sur n'importe quelle photo d'école, même claire.
    backgroundColor: 'rgba(6,14,48,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  card: {
    borderRadius: radius.xxl,
    backgroundColor: c.card,
    overflow: 'hidden',
    ...shadow.md,
  },
  cardTop: { position: 'absolute', top: 14, start: 14 },
  cardTitle: { padding: 16, gap: 2 },
  cardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: c.mentorSoft,
  },
}));
