import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { Globe, MessagesIcon, ShieldCheck } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { IconGlass } from '@/components/ui/IconGlass';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { env } from '@/lib/env';
import { useTheme } from '@/theme/scheme';

const ROWS = [
  { key: 'sent', icon: MessagesIcon },
  { key: 'who', icon: Globe },
  { key: 'never', icon: ShieldCheck },
] as const;

/** Avant la toute première question : ce qui part, chez qui, et ce qui ne part jamais. */
export function AiConsentSheet({ visible, onAccept, onClose }: { visible: boolean; onAccept: () => void; onClose: () => void }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <BottomSheet visible={visible} onClose={onClose} scroll>
      <View style={{ gap: 18 }}>
        <Text variant="h1" accessibilityRole="header">
          {t('ai.consent.title')}
        </Text>
        {ROWS.map(({ key, icon }) => (
          <View key={key} style={{ flexDirection: 'row', gap: 14 }}>
            <IconGlass icon={icon} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{t(`ai.consent.${key}`)}</Text>
              <Text variant="small" color={c.muted}>
                {t(`ai.consent.${key}Text`)}
              </Text>
            </View>
          </View>
        ))}
        <View style={{ gap: 8 }}>
          <Button label={t('ai.consent.accept')} onPress={onAccept} />
          <Button label={t('ai.consent.later')} variant="secondary" onPress={onClose} />
          <PressableScale onPress={() => void WebBrowser.openBrowserAsync(`${env.siteUrl}/confidentialite`)} accessibilityRole="link" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="smallStrong" color={c.electric}>
              {t('privacy.policy')}
            </Text>
          </PressableScale>
        </View>
      </View>
    </BottomSheet>
  );
}
