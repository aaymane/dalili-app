import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Fragment } from 'react';
import { Text as RNText } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/scheme';
import { fonts, type TypeVariant } from '@/theme/tokens';

import { parseRich } from '../rich';
import { openTerm } from './GlossarySheet';

/** Un lien vers un guide du site s'ouvre dans l'app ; les autres dans le navigateur intégré. */
export function openLink(url: string) {
  haptics.tap();
  const guide = url.match(/^(?:https:\/\/dalili\.study)?\/blog\/([a-z0-9-]+)/);
  if (guide) router.push({ pathname: '/(app)/guide/[id]', params: { id: guide[1] } });
  else WebBrowser.openBrowserAsync(url.startsWith('/') ? `https://dalili.study${url}` : url);
}

/**
 * Texte enrichi :
 * - `[[CAF]]` devient un mot cliquable qui ouvre sa définition (le « mur du vocabulaire ») ;
 * - `**gras**` et `[libellé](url)` viennent des guides du site.
 */
export function RichText({ text, variant = 'body', color }: { text: string; variant?: TypeVariant; color?: string }) {
  const { c } = useTheme();
  const t = useT();
  color ??= c.navy;
  const parts = parseRich(text);
  return (
    <Text variant={variant} color={color}>
      {parts.map((p, i) => {
        const { term, url } = p;
        if (term)
          return (
            <RNText
              key={i}
              onPress={() => {
                haptics.select();
                openTerm(term);
              }}
              accessibilityRole="link"
              accessibilityHint={t('glossary.openHint')}
              style={{ color: c.electric, textDecorationLine: 'underline', textDecorationStyle: 'dotted', fontFamily: p.bold ? fonts.bodyBold : fonts.bodySemi }}>
              {p.text}
            </RNText>
          );
        if (url)
          return (
            <RNText
              key={i}
              onPress={() => openLink(url)}
              accessibilityRole="link"
              style={{ color: c.electric, textDecorationLine: 'underline', fontFamily: p.bold ? fonts.bodyBold : fonts.bodySemi }}>
              {p.text}
            </RNText>
          );
        if (p.bold)
          return (
            <RNText key={i} style={{ fontFamily: fonts.bodyBold }}>
              {p.text}
            </RNText>
          );
        return <Fragment key={i}>{p.text}</Fragment>;
      })}
    </Text>
  );
}
