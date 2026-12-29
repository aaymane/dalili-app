/**
 * Les icônes qui indiquent un sens (retour, suite, ouvrir) : retournées en arabe, pour pointer du bon côté.
 * À importer d'ici plutôt que de `@/components/icons` : `import { ChevronRight } from '@/components/ui/DirIcons'`.
 */
import { ArrowRight as LArrowRight, ArrowUpRight as LArrowUpRight, ChevronLeft as LChevronLeft, ChevronRight as LChevronRight, type Icon, type IconProps } from '@/components/icons';

import { useIsRTL } from '@/i18n';

const MIRROR = { transform: [{ scaleX: -1 }] };

function mirrored(Icon: Icon): Icon {
  function Directional({ style, ...props }: IconProps) {
    const rtl = useIsRTL();
    return <Icon {...props} style={rtl ? [style, MIRROR] : style} />;
  }
  return Directional as Icon;
}

export const ArrowRight = mirrored(LArrowRight);
export const ArrowUpRight = mirrored(LArrowUpRight);
export const ChevronLeft = mirrored(LChevronLeft);
export const ChevronRight = mirrored(LChevronRight);
