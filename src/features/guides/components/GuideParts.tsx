import { AlertTriangle, BadgeCheck, ChevronDown, ExternalLink, FileCheck2, Info, ShieldCheck } from '@/components/icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { FigureDisplay, Guide, GuideBlock } from '@/data/content';
import { useT } from '@/i18n';
import { formatFullDate } from '@/lib/date';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';
import { reflow } from '@/theme/motion';

import { RichText, openLink } from './RichText';

/** Un bloc de guide du site (titres, paragraphes, listes, tableaux, encadrés). */
export function GuideBlockView({ b }: { b: GuideBlock }) {
  const { c: colors } = useTheme();
  const styles = useStyles();
  switch (b.type) {
    case 'h2':
      return (
        <Text variant="h2" style={{ marginTop: 10 }}>
          {b.text}
        </Text>
      );
    case 'h3':
      return <Text variant="h3">{b.text}</Text>;
    case 'p':
      return <RichText text={b.text} />;
    case 'list':
      return (
        <View style={{ gap: 8 }}>
          {b.items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              {b.ordered ? (
                <Text variant="bodyStrong" color={colors.electric} style={{ minWidth: 18 }}>
                  {i + 1}.
                </Text>
              ) : (
                <View style={styles.bullet} />
              )}
              <View style={{ flex: 1 }}>
                <RichText text={it} />
              </View>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View style={styles.table}>
          {b.rows.map((row, r) => (
            <View key={r} style={[styles.tableRow, r > 0 && styles.tableDivider]}>
              {row.map((cell, c) => (
                <View key={c} style={{ gap: 2 }}>
                  <Text variant="caption" color={colors.muted}>
                    {b.header[c] ?? ''}
                  </Text>
                  <RichText text={cell} variant={c === 0 ? 'smallStrong' : 'small'} />
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    case 'callout':
      return (
        <View style={[styles.callout, { backgroundColor: b.tone === 'warning' ? colors.warningSoft : colors.electricSoft }]}>
          {b.tone === 'warning' ? <AlertTriangle size={18} color={colors.warning} /> : <Info size={18} color={colors.electric} />}
          <View style={{ flex: 1 }}>
            <RichText text={b.text} />
          </View>
        </View>
      );
  }
}

/** Chiffres officiels d'une étape, chacun avec sa source, ou « À vérifier ». */
/** `short` : la source tient sur deux lignes (elle reste un lien vers la page officielle). */
export function FigureList({ figures, short }: { figures: FigureDisplay[]; short?: boolean }) {
  const { c: colors } = useTheme();
  const t = useT();
  const styles = useStyles();
  if (!figures.length) return null;
  return (
    <View style={styles.card}>
      {figures.map((f, i) => (
        <View key={`${f.label}${i}`} style={[styles.figure, i > 0 && styles.tableDivider]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="small" color={colors.subtle}>
              {f.label}
            </Text>
            {f.source ? (
              <Text
                variant="caption"
                color={colors.muted}
                numberOfLines={short ? 2 : undefined}
                onPress={f.sourceUrl ? () => openLink(f.sourceUrl!) : undefined}
                accessibilityRole={f.sourceUrl ? 'link' : undefined}>
                {t('guide.source', { source: f.source })}
              </Text>
            ) : null}
          </View>
          <View style={[styles.value, f.toVerify && { backgroundColor: colors.warningSoft }]}>
            <Text variant="bodyStrong" color={f.toVerify ? colors.warningInk : colors.navy}>
              {f.value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Les points clés vérifiés du guide (bloc KeyFacts du site). */
export function KeyFactsCard({ guide }: { guide: Guide }) {
  const { c: colors } = useTheme();
  const t = useT();
  const styles = useStyles();
  if (!guide.keyFacts?.facts.length) return null;
  return (
    <View style={[styles.card, { gap: 10 }]}>
      <View style={styles.cardTitle}>
        <BadgeCheck size={18} color={colors.success} />
        <Text variant="bodyStrong">{t('guide.keyFacts')}</Text>
      </View>
      {guide.keyFacts.facts.map((f, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={[styles.bullet, { backgroundColor: colors.success }]} />
          <Text variant="small" style={{ flex: 1 }}>
            {f}
          </Text>
        </View>
      ))}
      {guide.keyFacts.source ? (
        <Text variant="caption" color={colors.muted}>
          {t('guide.sources', { source: guide.keyFacts.source })}
        </Text>
      ) : null}
    </View>
  );
}

export function DocumentsCard({ documents }: { documents: string[] }) {
  const { c: colors } = useTheme();
  const t = useT();
  const styles = useStyles();
  if (!documents.length) return null;
  return (
    <View style={[styles.card, { gap: 10 }]}>
      <View style={styles.cardTitle}>
        <FileCheck2 size={18} color={colors.electric} />
        <Text variant="bodyStrong">{t('guide.documents')}</Text>
      </View>
      {documents.map((d, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={styles.bullet} />
          <Text variant="small" style={{ flex: 1 }}>
            {d}
          </Text>
        </View>
      ))}
    </View>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const { c: colors } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <Animated.View layout={reflow} style={styles.faq}>
      <PressableScale haptic="select" onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.faqHead}>
        <Text variant="smallStrong" style={{ flex: 1 }}>
          {q}
        </Text>
        <ChevronDown size={18} color={colors.subtle} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
      </PressableScale>
      {open ? (
        <Animated.View entering={FadeIn.duration(180)} style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          <Text variant="small" color={colors.subtle}>
            {a}
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export function FaqList({ faq, limit }: { faq: Guide['faq']; limit?: number }) {
  const t = useT();
  if (!faq.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="h3">{t('guide.faq')}</Text>
      {faq.slice(0, limit ?? faq.length).map((f) => (
        <FaqItem key={f.question} q={f.question} a={f.answer} />
      ))}
    </View>
  );
}

/** Sources officielles + date de mise à jour : la preuve que l'info est vérifiée. */
export function SourcesCard({ guide }: { guide: Guide }) {
  const { c: colors } = useTheme();
  const t = useT();
  const styles = useStyles();
  const links = guide.sources.filter((s) => s.url);
  return (
    <View style={[styles.card, { gap: 10 }]}>
      <View style={styles.cardTitle}>
        <ShieldCheck size={18} color={colors.electric} />
        <Text variant="bodyStrong">{t('guide.whereFrom')}</Text>
      </View>
      <Text variant="small" color={colors.subtle}>
        {t('guide.checked', { date: formatFullDate(guide.updatedDate) })}
      </Text>
      {links.map((s) => (
        <PressableScale key={s.url} onPress={() => openLink(s.url)} style={styles.source} accessibilityRole="link">
          <Text variant="smallStrong" color={colors.electric} style={{ flex: 1 }} numberOfLines={1}>
            {s.label}
          </Text>
          <ExternalLink size={14} color={colors.electric} />
        </PressableScale>
      ))}
      <PressableScale onPress={() => openLink(guide.url)} style={styles.source} accessibilityRole="link">
        <Text variant="smallStrong" color={colors.electric} style={{ flex: 1 }}>
          {t('guide.readFull')}
        </Text>
        <ExternalLink size={14} color={colors.electric} />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.electric, marginTop: 8 },
  table: { borderRadius: radius.lg, backgroundColor: c.surface, paddingHorizontal: 14, ...shadow.sm },
  tableRow: { paddingVertical: 12, gap: 8 },
  tableDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
  callout: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.lg },
  card: { padding: 16, borderRadius: radius.xl, backgroundColor: c.surface, ...shadow.sm },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  value: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, backgroundColor: c.electricSoft },
  faq: { borderRadius: radius.lg, backgroundColor: c.surface, overflow: 'hidden', ...shadow.sm },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 48 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
}));
