import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components/brand/Logo';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';

import type { PassportStamp } from '../passport';
import { InkStamp, WearLayer } from './InkStamp';

const ROWS = 3;
/** Ordre de remplissage des cases : 7 est premier avec 12 et 15, les premiers tampons s'éparpillent sur la page. */
const SPREAD = 7;

/**
 * Le dos de la carte du Profil : une page de passeport. Un tampon par étape faite, posés de travers et qui se
 * chevauchent comme dans un vrai passeport (au-delà de 12 ou 15, une deuxième couche vient par-dessus), sous
 * une seule couche d'usure d'encre calée sur le dégradé du fond.
 */
export function PassportPage({ stamps }: { stamps: PassportStamp[] }) {
  const { c, gradients } = useTheme();
  const t = useT();
  const styles = useStyles();
  const [card, setCard] = useState({ w: 0, h: 0 });
  const [area, setArea] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const n = stamps.length;
  const cols = n > 12 ? 5 : 4;
  const cells = cols * ROWS;
  const cw = area.w / cols;
  const ch = area.h / ROWS;
  const ready = area.w > 0 && card.w > 0;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setCard({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={styles.head}>
        <Text variant="overline" color="rgba(255,255,255,0.6)" style={{ fontSize: 9 }}>
          {t('passport.title')}
        </Text>
        <Text variant="h2" color={c.white}>
          {n ? t('passport.count', { count: n }) : t('passport.none')}
        </Text>
      </View>
      <View
        style={styles.area}
        onLayout={(e) => {
          const { x, y, width: w, height: h } = e.nativeEvent.layout;
          setArea({ x, y, w, h });
        }}
        accessible
        accessibilityLabel={n ? t('passport.a11yStamps', { list: stamps.map((s) => s.a11y).join(' ; ') }) : t('passport.empty')}>
        <View style={styles.watermark} pointerEvents="none">
          <LogoMark size={120} color="rgba(255,255,255,0.045)" />
        </View>
        {ready && n === 0 ? (
          <View style={styles.empty}>
            <View style={styles.ghost}>
              <Text variant="overline" color="rgba(255,255,255,0.45)">
                {t('passport.emptyStamp')}
              </Text>
            </View>
            <Text variant="small" color="rgba(255,255,255,0.7)" align="center">
              {t('passport.empty')}
            </Text>
          </View>
        ) : null}
        {ready
          ? stamps.map((s, i) => {
              const cell = (i * SPREAD) % cells;
              const layer = Math.floor(i / cells);
              const col = cell % cols;
              const row = Math.floor(cell / cols);
              // La deuxième couche glisse vers le centre de la page, à cheval sur les tampons du dessous.
              const dx = s.jitter[0] * 1.5 + layer * (col < cols / 2 ? 1 : -1) * cw * 0.45;
              const dy = s.jitter[1] * 1.5 + layer * (row === 0 ? 1 : -1) * ch * 0.4;
              return (
                <View key={s.key} style={[styles.cell, { width: cw, height: ch, start: col * cw + dx, top: row * ch + dy }]}>
                  <View style={{ maxWidth: cw + 10, transform: [{ rotate: `${s.rotate}deg` }] }}>
                    <InkStamp size="sm" label={s.label} line={s.line} ink={s.ink} round={s.round} />
                  </View>
                </View>
              );
            })
          : null}
        {ready && n ? <WearLayer paper={gradients.night} offset={[area.x, area.y]} span={[card.w, card.h]} density={0.5} seed={3} /> : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  head: { paddingHorizontal: 20, paddingTop: 18, gap: 2, paddingEnd: 130 },
  area: { flex: 1, marginHorizontal: 18, marginTop: 8, marginBottom: 16 },
  watermark: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  empty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  ghost: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
    transform: [{ rotate: '-6deg' }],
  },
}));
