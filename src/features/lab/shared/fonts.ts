import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { useFonts } from 'expo-font';
import { Platform } from 'react-native';

/**
 * Polices des directions, chargées seulement à l'ouverture du labo (aucun coût au lancement de l'app).
 * A : Barlow Condensed (signalétique, grands chiffres) + IBM Plex Mono (codes, données d'embarquement).
 * B : la police du système (SF Pro sur iPhone, Roboto sur Android), celle de Liquid Glass et de Material.
 * C : Fraunces (titres éditoriaux chaleureux) + Caveat (notes manuscrites du grand frère).
 */
export function useLabFonts() {
  const [loaded] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_400Regular_Italic,
    Caveat_500Medium,
    Caveat_700Bold,
  });
  return loaded;
}

export const labFonts = {
  signage: 'BarlowCondensed_700Bold',
  signageSemi: 'BarlowCondensed_600SemiBold',
  signageHeavy: 'BarlowCondensed_800ExtraBold',
  mono: 'IBMPlexMono_500Medium',
  monoBold: 'IBMPlexMono_600SemiBold',
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
  serifItalic: 'Fraunces_400Regular_Italic',
  hand: 'Caveat_500Medium',
  handBold: 'Caveat_700Bold',
  /** Police du système : undefined laisse iOS et Android choisir (SF Pro, Roboto). */
  system: Platform.select({ ios: 'System', default: undefined }),
  body: 'OpenSans_400Regular',
  bodySemi: 'OpenSans_600SemiBold',
} as const;
