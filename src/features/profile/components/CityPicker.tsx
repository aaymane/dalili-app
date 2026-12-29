import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Check, Search } from '@/components/icons';
import { GlassIcon } from '@/components/material/GlassIcon';
import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { GlassChoice } from '@/components/ui/GlassChoice';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useContent } from '@/data/hooks';
import { cityNight } from '@/features/community/city-scene';
import { useT } from '@/i18n';
import { EASE_OUT, reflow } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';

/** Une ville, la nuit. Choisie, elle s'éclaire. */
function CityCard({ name, budget, selected, accent, onPress }: { name: string; budget: string; selected: boolean; accent?: string; onPress: () => void }) {
  const { light, handlers } = useTouchLight();
  const lit = useAnimatedStyle(() => ({ opacity: withTiming(selected ? 1 : 0, { duration: 260, easing: EASE_OUT }) }));
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: withTiming(selected ? 1.12 : 1, { duration: 600, easing: EASE_OUT }) }] }));
  return (
    <PressableScale onPress={onPress} haptic="select" scaleTo={0.97} accessibilityLabel={`${name}, ${budget}`} accessibilityState={{ selected }} {...handlers} style={styles.city}>
      <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
        <Image source={cityNight(name)} style={StyleSheet.absoluteFill} contentFit="cover" />
      </Animated.View>
      <LinearGradient colors={['rgba(4,8,23,0)', 'rgba(4,8,23,0.86)']} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
      <TouchLight light={light} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rimLit, accent ? { borderColor: accent } : null, lit]}>
        <View style={[styles.check, accent ? { backgroundColor: accent } : null]}>
          <Check size={14} color="#fff" strokeWidth={3} />
        </View>
      </Animated.View>
      <Text variant="bodyStrong" color="#fff" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {name}
      </Text>
      <Text variant="caption" color={aurora.ice} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {budget}
      </Text>
    </PressableScale>
  );
}

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Choix de ville : « je ne sais pas encore », recherche, et les villes en images. */
export function CityPicker({ value, onChange, allowUnknown = true, accent }: { accent?: string; value: string | null | undefined; onChange: (v: string | null) => void; allowUnknown?: boolean }) {
  const { c, scheme } = useTheme();
  const [q, setQ] = useState('');
  const t = useT();
  const { data: cities } = useContent('cities');
  const list = useMemo(() => cities.filter((x) => plain(x.name).includes(plain(q))), [q, cities]);
  return (
    <View style={{ gap: 14 }}>
      {allowUnknown && (
        <GlassChoice
          shape="row"
          title={t('cityPicker.unknown')}
          text={t('cityPicker.unknownText')}
          icon={(lit) => <GlassIcon name="compass" size={52} color={lit ? aurora.electric : '#6D4DFF'} onMatter={lit} lit={lit} assemble={140} />}
          selected={value === null}
          onPress={() => onChange(null)}
        />
      )}
      <Input icon={<Search size={16} color={scheme === 'dark' ? aurora.glacier : c.electric} />} placeholder={t('cityPicker.search')} value={q} onChangeText={setQ} autoCorrect={false} />
      <Animated.View layout={reflow} style={styles.grid}>
        {list.map((x) => (
          <Animated.View key={x.id} entering={FadeIn} layout={reflow} style={{ width: '48.3%' }}>
            <CityCard
              name={x.name}
              budget={t('cityPicker.budget', { min: x.monthlyBudget.min, max: x.monthlyBudget.max })}
              selected={value === x.name}
              accent={accent}
              onPress={() => onChange(x.name)}
            />
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  city: { height: 118, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end', padding: 12, backgroundColor: aurora.abyss },
  rim: { borderRadius: radius.lg, boxShadow: 'inset 0px 1px 0.5px rgba(221,241,255,0.45), inset 0px 0px 0px 1px rgba(168,199,255,0.18)' },
  rimLit: { borderRadius: radius.lg, borderWidth: 2.5, borderColor: '#7FA6FF', alignItems: 'flex-end', padding: 8 },
  check: { width: 26, height: 26, borderRadius: 13, backgroundColor: aurora.electric, alignItems: 'center', justifyContent: 'center' },
});
