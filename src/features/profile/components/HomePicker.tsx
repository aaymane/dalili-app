import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { FlagCoin } from '@/components/brand/FlagCoin';
import { ChevronDown, MapPin } from '@/components/icons';
import { GlassChoice } from '@/components/ui/GlassChoice';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { enter, reflow, rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

import { HOME_CITIES, MAIN_COUNTRIES } from '../questions';
import { countries, countryLabel, type Country } from '../types';

/** Le pays : les trois au cœur de DALILI d'abord, les autres se déplient. Un appui suffit. */
export function CountryPicker({ value, onChange }: { value: Country | null; onChange: (v: { country: Country; originCity: string }) => void }) {
  const t = useT();
  const { c } = useTheme();
  const [more, setMore] = useState(!!value && !MAIN_COUNTRIES.includes(value));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} accessibilityRole="radiogroup">
        {countries
          .filter((x) => more || MAIN_COUNTRIES.includes(x.id))
          .map((x, i) => (
            <Animated.View key={x.id} entering={i > 2 ? rise((i - 3) * 45) : enter(i + 1)} layout={reflow} style={{ width: '31.3%', flexGrow: 1 }}>
              <GlassChoice
                center
                title={countryLabel(x.id)}
                icon={<FlagCoin code={x.id} size={58} />}
                selected={value === x.id}
                // Le même pays : on garde la ville déjà donnée.
                onPress={() => onChange({ country: x.id, originCity: x.city })}
                style={{ minHeight: 136, alignItems: 'center' }}
              />
            </Animated.View>
          ))}
      </View>
      {!more && (
        <PressableScale onPress={() => setMore(true)} haptic="select" style={{ minHeight: 48, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="smallStrong" color={c.electric}>
            {t('onboarding.student.otherCountries')}
          </Text>
          <ChevronDown size={16} color={c.electric} />
        </PressableScale>
      )}
    </View>
  );
}

/** La ville de départ : les grandes villes étudiantes en un appui ; le clavier seulement pour les autres. */
export function HomeCityPicker({ country, city, onPick, onType }: { country: Country | null; city: string; onPick: (v: string) => void; onType: (v: string) => void }) {
  const t = useT();
  const { c } = useTheme();
  const fallback = countries.find((x) => x.id === country)?.city ?? '';
  const suggested = (country && HOME_CITIES[country]) || [];
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} accessibilityRole="radiogroup">
        {suggested.map((name, i) => (
          <Animated.View key={name} entering={enter(i + 1)} style={{ width: '48%', flexGrow: 1 }}>
            <GlassChoice pill title={name} selected={city === name} onPress={() => onPick(name)} />
          </Animated.View>
        ))}
      </View>
      <Input
        icon={<MapPin size={16} color={c.electric} />}
        accessibilityLabel={t('onboarding.student.homeCityPlaceholder')}
        placeholder={t(suggested.length ? 'onboarding.student.homeCityOther' : 'onboarding.student.homeCityPlaceholder')}
        value={suggested.includes(city) ? '' : city}
        // Champ vidé : on revient à la grande ville du pays.
        onChangeText={(v) => onType(v || fallback)}
        maxLength={40}
        autoCorrect={false}
        returnKeyType="done"
      />
    </View>
  );
}
