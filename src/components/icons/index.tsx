import type { LucideIcon, LucideProps } from 'lucide-react-native';
import Svg, { G, Path } from 'react-native-svg';

/**
 * Les icônes signature. Grille de 24, marge de 3,5, trait de 1,8 : chaque contour a les angles coupés à 45° du
 * monogramme. Active : la forme principale se remplit, les détails se découpent dedans. Même interface que lucide
 * (size, color, fill, strokeWidth) : utilisables partout, `IconTile` compris.
 */
type Shape = { body: string; detail?: string; /** Détail plein (aiguille, point). */ solid?: string };

const SHAPES = {
  Home: { body: 'M4 10.5 L12 3.5 L20 10.5 V17.5 L17 20.5 H7 L4 17.5 Z', detail: 'M9.5 20.5 V15 L12 12.5 L14.5 15 V20.5' },
  Explore: { body: 'M8.2 3.5 H15.8 L20.5 8.2 V15.8 L15.8 20.5 H8.2 L3.5 15.8 V8.2 Z', detail: 'M15.8 8.2 L13.4 13.4 L8.2 15.8 L10.6 10.6 Z' },
  Community: { body: 'M3.5 7 L6 4.5 H13.5 L16 7 V11 L13.5 13.5 H8.5 L5.5 16.5 V13 L3.5 11 Z', detail: 'M19 9.5 L20.5 11 V15 L18.5 17 V20.2 L15.5 17 H11.5' },
  Profile: { body: 'M12 3.5 L16 6 V9.8 L12 12.3 L8 9.8 V6 Z', detail: 'M4.5 20.5 V18.5 L8 15.5 H16 L19.5 18.5 V20.5' },
  Agenda: { body: 'M6 5 H18 L20.5 7.5 V18 L18 20.5 H6 L3.5 18 V7.5 Z', detail: 'M8 3 V6.5 M16 3 V6.5 M8.8 14 L11 16.2 L15.2 12' },
  Messages: { body: 'M6 4.5 H18 L20.5 7 V14 L18 16.5 H12 L7.5 20.5 V16.5 H6 L3.5 14 V7 Z', detail: 'M8.5 9 H15.5 M8.5 12.2 H13' },
  Bell: { body: 'M12 3.5 L17 7 V12.5 L19.5 16.5 H4.5 L7 12.5 V7 Z', detail: 'M10 19.5 L12 20.8 L14 19.5' },
  Journey: { body: 'M6 15.5 L8.5 18 L6 20.5 L3.5 18 Z M18 3.5 L20.5 6 L18 8.5 L15.5 6 Z', detail: 'M8.5 18 H14.5 L17 15.5 L14.5 12.5 H9.5 L7 9.5 L9.5 6 H15.5' },
  Guides: { body: 'M12 6.5 L9 4 H3.5 V17.5 H9 L12 20 L15 17.5 H20.5 V4 H15 Z', detail: 'M12 6.5 V20' },
  Lexicon: { body: 'M6 3.5 H15.5 L20.5 8.5 V18 L18 20.5 H6 L3.5 18 V6 Z', detail: 'M8 16.5 L11.5 8 L15 16.5 M9.3 13.5 H13.7' },
  Budget: { body: 'M8.5 3.5 H15.5 L20.5 8.5 V15.5 L15.5 20.5 H8.5 L3.5 15.5 V8.5 Z', detail: 'M15.5 9 L14 7.8 H11.5 L9.5 10 V14 L11.5 16.2 H14 L15.5 15 M7.8 11 H12.6 M7.8 13.2 H12.6' },
  Documents: { body: 'M6.5 3.5 H13.5 L19 9 V18 L16.5 20.5 H6.5 L4.5 18.5 V5.5 Z', detail: 'M13.5 3.5 V9 H19 M8.5 14.5 L10.8 16.8 L14.8 12.8' },
  Sos: { body: 'M12 3 L20 6.5 V12.5 L12 21 L4 12.5 V6.5 Z', detail: 'M12 8 V12.6 M12 15.6 V15.8' },
} satisfies Record<string, Shape>;

export type AuroraIconName = keyof typeof SHAPES;

/** `active` : forme pleine, détails découpés dans la couleur `cut`. */
export function AuroraIcon({ name, size = 24, color = '#245BFF', fill = 'none', strokeWidth = 1.8, active, cut = '#FFFFFF', style }: { name: AuroraIconName; size?: number; color?: string; fill?: string; strokeWidth?: number; active?: boolean; cut?: string; style?: LucideProps['style'] }) {
  const { body, detail } = SHAPES[name];
  // Le détail de ces trois icônes vit HORS de la forme : il garde la couleur du trait.
  const outside = name === 'Profile' || name === 'Bell' || name === 'Journey' || name === 'Community';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <G strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        <Path d={body} fill={active ? color : fill} stroke={color} />
        {detail ? <Path d={detail} fill="none" stroke={active && !outside ? cut : color} /> : null}
      </G>
    </Svg>
  );
}

const make = (name: AuroraIconName) =>
  function Icon({ size, color, fill, strokeWidth, style }: LucideProps) {
    return <AuroraIcon name={name} size={Number(size ?? 24)} color={color as string} fill={fill as string} strokeWidth={Number(strokeWidth ?? 1.8)} style={style} />;
  } as unknown as LucideIcon;

export const HomeIcon = make('Home');
export const ExploreIcon = make('Explore');
export const CommunityIcon = make('Community');
export const ProfileIcon = make('Profile');
export const AgendaIcon = make('Agenda');
export const MessagesIcon = make('Messages');
export const BellIcon = make('Bell');
export const JourneyIcon = make('Journey');
export const GuidesIcon = make('Guides');
export const LexiconIcon = make('Lexicon');
export const BudgetIcon = make('Budget');
export const DocumentsIcon = make('Documents');
export const SosIcon = make('Sos');
export const AURORA_ICONS = Object.keys(SHAPES) as AuroraIconName[];
