import { nativeApplicationVersion } from 'expo-application';
import { router, type Href } from 'expo-router';
import { Ban, Bell, Languages, LogOut, RefreshCw, Scale, ShieldCheck, Siren, SunMoon } from '@/components/icons';
import { useState } from 'react';
import { Alert, Platform, Switch, View } from 'react-native';

import { ListIcon, ListRow, ListSection } from '@/components/ui/ListRow';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { resetLocalData } from '@/features/auth/account';
import { isDemoMode, useAuth } from '@/features/auth/store';
import { askNotifications, turnOffNotifications } from '@/features/notifications/push';
import { LANGUAGE_NAMES, useCurrentLanguage, useLanguage, useT } from '@/i18n';
import { useRoleTheme } from '@/theme';
import { makeStyles, useAppearance, useTheme } from '@/theme/scheme';

import { useProfile } from '../store';
import { LanguageSheet } from './LanguageSheet';

/** Les réglages, l'aide et la sortie : les mêmes pour l'étudiant et le mentor. */
export function Settings() {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const { accent } = useRoleTheme();
  const appearance = useAppearance((st) => st.preference);
  const setAppearance = useAppearance((st) => st.setPreference);
  const enabled = useProfile((s) => s.profile.notificationsEnabled);
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  const language = useCurrentLanguage();
  const languagePreference = useLanguage((s) => s.preference);
  const signOut = useAuth((s) => s.signOut);
  const [languageOpen, setLanguageOpen] = useState(false);
  const go = (h: Href) => () => router.push(h);

  const confirm = (title: string, msg: string, action: () => void) => {
    if (Platform.OS === 'web') return action();
    Alert.alert(title, msg, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), style: 'destructive', onPress: action },
    ]);
  };

  return (
    <>
      <ListSection title={t('profile.sectionSettings')} delay={140}>
        <ListRow
          icon={Bell}
          label={t('profile.notifications')}
          sub={isMentor ? t('profile.notificationsMentorSub') : t('profile.notificationsStudentSub')}
          right={
            <Switch
              value={enabled}
              onValueChange={(v) => {
                // Oui : on demande l'autorisation (ou on ouvre Réglages) et on inscrit le téléphone. Non : il ne reçoit plus rien.
                if (v) void askNotifications(true);
                else void turnOffNotifications();
              }}
              trackColor={{ true: accent, false: c.lineStrong }}
              thumbColor={c.white}
              accessibilityLabel={t('profile.notifications')}
            />
          }
        />
        <View style={styles.appearance}>
          <ListIcon icon={SunMoon} />
          <View style={{ flex: 1, gap: 10 }}>
            <Text variant="bodyStrong">{t('profile.appearance')}</Text>
            <Segmented
              kind="track"
              options={[
                { value: 'system', label: t('profile.appearanceAuto') },
                { value: 'light', label: t('profile.appearanceLight') },
                { value: 'dark', label: t('profile.appearanceDark') },
              ]}
              value={appearance}
              onChange={setAppearance}
            />
          </View>
        </View>
        <ListRow
          icon={Languages}
          label={t('language.title')}
          sub={languagePreference === 'system' ? t('language.systemShort', { name: LANGUAGE_NAMES[language] }) : LANGUAGE_NAMES[language]}
          onPress={() => setLanguageOpen(true)}
        />
      </ListSection>

      <ListSection title={t('profile.sectionHelp')} delay={180}>
        <ListRow icon={Siren} label={t('profile.sos')} sub={t('profile.sosSub')} onPress={go('/(app)/outils/sos')} />
        <ListRow icon={ShieldCheck} label={t('profile.privacy')} sub={t('profile.privacySub')} onPress={go('/(app)/confidentialite')} />
        <ListRow icon={Scale} label={t('profile.terms')} sub={t('profile.termsSub')} onPress={go('/conditions')} />
        <ListRow icon={Ban} label={t('profile.blocked')} sub={t('profile.blockedSub')} onPress={go('/(app)/bloques')} />
      </ListSection>

      <ListSection delay={220}>
        {isDemoMode ? (
          <ListRow
            icon={RefreshCw}
            label={t('profile.resetDemo')}
            sub={t('profile.resetDemoSub')}
            onPress={() =>
              confirm(t('profile.resetTitle'), t('profile.resetText'), () => {
                resetLocalData();
                signOut();
              })
            }
          />
        ) : null}
        <ListRow icon={LogOut} label={t('profile.signOut')} danger onPress={() => confirm(t('profile.signOutTitle'), t('profile.signOutText'), () => signOut())} />
      </ListSection>
      <Text variant="caption" color={c.muted} align="center">
        {t('profile.footer', { version: nativeApplicationVersion ?? '' })}
      </Text>
      <LanguageSheet visible={languageOpen} onClose={() => setLanguageOpen(false)} />
    </>
  );
}

const useStyles = makeStyles(() => ({
  appearance: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: 14, paddingVertical: 14 },
}));
