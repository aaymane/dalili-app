import type { ComponentProps, ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { SchemeContext } from '@/theme/scheme';

import { AppHeader } from './AppHeader';
import { NightHero } from './NightHero';
import { Screen } from './Screen';

type Props = Omit<ComponentProps<typeof Screen>, 'sky' | 'dawn' | 'title' | 'text' | 'backdrop' | 'padded' | 'bg' | 'children'> & {
  title: string;
  text?: string;
  /** La couleur de la nuit : le rôle, ou l'urgence. */
  night?: 'student' | 'mentor' | 'sos';
  /** Ce qui vit sur la nuit, sous le titre : l'objet ou l'action principale de l'écran. */
  hero?: ReactNode;
  /** Part de l'écran que couvre la nuit (plus grande si `hero` est haut). */
  part?: number;
  /** Espace entre les blocs de la feuille. */
  gap?: number;
  children?: ReactNode;
};

/**
 * Le gabarit des écrans de DALILI : la nuit en haut (où tu es, et l'essentiel), la feuille courbe dessous (ce qui se lit).
 * Au défilement, le titre recule et s'efface derrière la feuille, comme un horizon qu'on dépasse.
 */
export function NightScreen({ title, text, night = 'student', hero, part = 0.7, gap = 18, header, children, ...rest }: Props) {
  const { height } = useWindowDimensions();
  return (
    <Screen {...rest} padded={false} backdrop={<NightSky role={night} part={part} />} header={<SchemeContext value="dark">{header ?? <AppHeader back line={false} />}</SchemeContext>}>
      <SchemeContext value="dark">
        <NightHero title={title} text={text}>
          {hero}
        </NightHero>
      </SchemeContext>
      <ArcSheet deep style={{ paddingHorizontal: 20, paddingTop: 6, gap, minHeight: height * 0.5 }}>
        {children}
      </ArcSheet>
    </Screen>
  );
}
