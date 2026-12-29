import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Trans } from 'react-i18next';
import Animated from 'react-native-reanimated';

import { Bus, Home, Smartphone, UtensilsCrossed } from '@/components/icons';
import { NightScreen } from '@/components/layout/NightScreen';
import { ArrowUpRight } from '@/components/ui/DirIcons';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { Segmented } from '@/components/ui/Segmented';
import { Chip } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { computeBudget, type BudgetHousing, type BudgetSituation } from '@/data/content';
import { useContent } from '@/data/hooks';
import { shareOf } from '@/features/budget/city-scale';
import { BudgetCity, type Expense } from '@/features/budget/components/BudgetCity';
import { openLink } from '@/features/guides/components/RichText';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { leave, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';

const SITUATIONS: BudgetSituation[] = ['aucune', 'autre_bourse', 'bcs', 'alternance', 'salarie'];
const HOUSINGS: BudgetHousing[] = ['crous', 'coloc', 'studio', 'habitant'];

/**
 * Ton mois dans ta ville : même formule et mêmes données que dalili.study/simulateur, vues comme une ville la nuit.
 * L'APL n'est comptée que si ta situation y ouvre droit (réforme du 1er juillet 2026).
 */
export default function Budget() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const profile = useProfile((s) => s.profile);
  const { data: tools } = useContent('tools');
  const { data: figures } = useContent('figures');
  const cfg = tools.budget;
  const [city, setCity] = useState(() => cfg.cities.find((x) => x.name === profile.destinationCity)?.slug ?? cfg.cities[0].slug);
  const [housing, setHousing] = useState<BudgetHousing>('crous');
  const [situation, setSituation] = useState<BudgetSituation>('aucune');
  const [picked, setPicked] = useState<string | null>(null);
  const level = profile.studyLevel === 'master' ? 'master' : profile.studyLevel === 'doctorat' ? 'doctorat' : 'licence';

  const b = useMemo(() => computeBudget({ city, housing, level, monthlyTuition: false, situation }, cfg), [city, housing, level, situation, cfg]);
  // Ta ville en premier : elle est visible sans faire défiler.
  const cities = useMemo(() => [...cfg.cities].sort((x, y) => Number(y.name === profile.destinationCity) - Number(x.name === profile.destinationCity)), [cfg.cities, profile.destinationCity]);
  const resources = figures.verified.compteBloqueMensuel;
  if (!b) return null;
  const cityName = cfg.cities.find((x) => x.slug === city)?.name ?? '';
  const savings = b.gross - b.net;
  const expenses: Expense[] = [
    { key: 'rent', label: t('tools.budget.rent'), value: b.housing, icon: Home },
    { key: 'food', label: t('tools.budget.food'), value: b.food, icon: UtensilsCrossed },
    { key: 'transport', label: t('tools.budget.transport'), value: b.transport, icon: Bus },
    { key: 'fixed', label: t('tools.budget.fixed'), value: b.fixed, icon: Smartphone },
  ];
  const focus = expenses.find((e) => e.key === picked);

  const hero = (
    <View style={{ marginHorizontal: -20 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {cities.map((x) => (
          <PressableScale key={x.slug} haptic="select" onPress={() => setCity(x.slug)} accessibilityState={{ selected: city === x.slug }} accessibilityLabel={x.name}>
            <Chip label={x.name} active={city === x.slug} />
          </PressableScale>
        ))}
      </ScrollView>
      <View style={styles.total} accessible accessibilityLabel={`${t('tools.budget.perMonth')} : ≈ ${b.net} €`}>
        <View style={styles.amount}>
          <Text variant="hero" color="rgba(168,199,255,0.9)" allowFontScaling={false} style={{ marginBottom: 9 }}>
            ≈{' '}
          </Text>
          <RollingNumber value={b.net} size={68} />
          <Text variant="hero" color="#fff" allowFontScaling={false} style={{ marginBottom: 9 }}>
            {' '}
            €
          </Text>
          <Text variant="small" color="rgba(226,240,255,0.80)" style={{ marginStart: 8, marginBottom: 12 }}>
            {t('tools.budget.perMonth')}
          </Text>
        </View>
        {/* Une seule ligne d'explication : le mois entier, ou l'immeuble touché. */}
        <View style={{ height: 40 }}>
          <Animated.View key={focus?.key ?? 'all'} entering={rise()} exiting={leave} style={StyleSheet.absoluteFill}>
            <Text variant="small" color="rgba(226,240,255,0.80)" numberOfLines={2}>
              {focus ? t('tools.budget.share', { label: focus.label, pct: shareOf(focus.value, b.gross) }) : t('tools.budget.beforeSavings', { gross: b.gross, savings })}
            </Text>
          </Animated.View>
        </View>
      </View>
      <View style={{ marginTop: -44 }}>
        <BudgetCity city={cityName} expenses={expenses} picked={picked} onPick={(key) => setPicked((p) => (p === key ? null : key))} />
      </View>
      <View style={{ paddingHorizontal: 20, marginTop: -8 }}>
        <Segmented kind="track" value={housing} onChange={setHousing} options={HOUSINGS.map((value) => ({ value, label: t(`tools.budget.housing.${value}`) }))} />
      </View>
    </View>
  );

  return (
    <NightScreen title={t('tools.budget.heroTitle', { city: cityName })} hero={hero} part={1.15} gap={26}>
      <View style={{ gap: 12 }}>
        <Text variant="h2">{t('tools.budget.situationTitle')}</Text>
        <View style={styles.wrap}>
          {SITUATIONS.map((s) => (
            <PressableScale key={s} haptic="select" onPress={() => setSituation(s)} accessibilityState={{ selected: situation === s }}>
              <Chip label={t(`tools.budget.situation.${s}`)} active={situation === s} />
            </PressableScale>
          ))}
        </View>
        <Text variant="small" color={c.subtle}>
          {b.aplEligible ? t('tools.budget.aplYes', { min: b.aplMin, max: b.aplMax }) : t('tools.budget.aplNo')}
        </Text>
      </View>

      <View style={{ gap: 12 }}>
        <Text variant="h2">{t('tools.budget.savingsTitle')}</Text>
        <ListGroup>
          <Saving label={t('tools.budget.savings')} value={savings - b.aplMid} />
          {b.aplEligible ? <Saving label={t('tools.budget.apl')} value={b.aplMid} /> : null}
        </ListGroup>
      </View>

      {resources ? (
        <View style={{ gap: 8 }}>
          <Text variant="h2">{t('tools.budget.visaTitle')}</Text>
          <Text variant="body" color={c.subtle}>
            <Trans t={t} i18nKey="tools.budget.visa" values={{ amount: resources.display, gross: b.gross, city: cityName }} components={{ strong: <Text variant="bodyStrong" /> }} />
          </Text>
          <PressableScale onPress={() => openLink(resources.current.source)} accessibilityRole="link" accessibilityLabel={t('tools.budget.source', { label: resources.current.sourceLabel })} style={styles.link}>
            <Text variant="smallStrong" color={c.electric}>
              {t('tools.budget.sourceLink')}
            </Text>
            <ArrowUpRight size={15} color={c.electric} />
          </PressableScale>
        </View>
      ) : null}

      <Text variant="small" color={c.muted}>
        {t('tools.budget.sameAsSite', { tuition: b.tuitionAnnual, cvec: b.cvec })}
      </Text>
    </NightScreen>
  );
}

function Saving({ label, value }: { label: string; value: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.saving}>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="h3" color={c.success}>
        −{value} €
      </Text>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  total: { paddingHorizontal: 20, paddingTop: 14 },
  amount: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'flex-start', direction: 'ltr' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, minHeight: 60 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
}));
