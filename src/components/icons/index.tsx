import type { ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { SHAPES, type IconName } from './shapes';

/**
 * Les icônes de DALILI, toutes dessinées pour l'app : mêmes angles coupés à 45° que le monogramme, un trait de 1,8 et un
 * corps légèrement teinté (deux tons). Aucune bibliothèque : une icône manquante se dessine dans `shapes.ts`.
 * Les noms suivent ceux de lucide, pour rester faciles à retrouver.
 */
export type IconProps = {
  size?: number | string;
  color?: string;
  /** Remplace la teinte du corps (une couleur pleine, ou translucide). */
  fill?: string;
  strokeWidth?: number | string;
  style?: StyleProp<ViewStyle>;
};
export type Icon = ComponentType<IconProps>;

export type AuroraIconName = IconName;
/** Toutes les icônes (planche du labo). */
export const AURORA_ICONS = Object.keys(SHAPES) as IconName[];

/** Le détail de ces icônes vit HORS du corps : quand le corps se remplit, il garde la couleur du trait. */
const OUTSIDE = new Set<IconName>(['Profile', 'Bell', 'Journey', 'Community', 'Users', 'MessagesSquare', 'Siren', 'HandHeart', 'PenLine', 'Sunrise', 'Sun', 'Sparkles']);

type DrawProps = IconProps & {
  name: IconName;
  /** Forme pleine, détails découpés dans la couleur `cut`. */
  active?: boolean;
  cut?: string;
  /** Une seule des deux parties, pour les animer séparément. */
  part?: 'body' | 'detail';
};

export function AuroraIcon({ name, size = 24, color = '#0B1533', fill, strokeWidth = 1.8, active, cut = '#FFFFFF', part, style }: DrawProps) {
  const [body, detail] = SHAPES[name];
  const tint = fill && fill !== 'none' ? fill : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <G strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {body && part !== 'detail' ? <Path d={body} fill={active ? color : tint} fillOpacity={active || (fill && fill !== 'none') ? 1 : 0.16} stroke={color} /> : null}
        {detail && part !== 'body' ? <Path d={detail} fill="none" stroke={active && !OUTSIDE.has(name) ? cut : color} /> : null}
      </G>
    </Svg>
  );
}

const make = (name: IconName): Icon => {
  const Drawn = (props: IconProps) => <AuroraIcon name={name} {...props} />;
  Drawn.displayName = `Icon(${name})`;
  return Drawn;
};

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

export const Bell = make('Bell');
export const Check = make('Check');
export const X = make('X');
export const Plus = make('Plus');
export const ChevronDown = make('ChevronDown');
export const ChevronLeft = make('ChevronLeft');
export const ChevronRight = make('ChevronRight');
export const ChevronsRight = make('ChevronsRight');
export const ArrowUp = make('ArrowUp');
export const ArrowDown = make('ArrowDown');
export const ArrowRight = make('ArrowRight');
export const ArrowUpRight = make('ArrowUpRight');
export const ArrowUpLeft = make('ArrowUpLeft');
export const Menu = make('Menu');
export const MoreHorizontal = make('MoreHorizontal');
export const RotateCcw = make('RotateCcw');
export const RefreshCw = make('RefreshCw');
export const Undo2 = make('Undo2');
export const ListRestart = make('ListRestart');
export const ListChecks = make('ListChecks');
export const Quote = make('Quote');
export const CircleCheck = make('CircleCheck');
export const BadgeCheck = make('BadgeCheck');
export const CircleDot = make('CircleDot');
export const Info = make('Info');
export const AlertCircle = make('AlertCircle');
export const AlertTriangle = make('AlertTriangle');
export const Ban = make('Ban');
export const ShieldCheck = make('ShieldCheck');
export const ShieldAlert = make('ShieldAlert');
export const Lock = make('Lock');
export const KeyRound = make('KeyRound');
export const Eye = make('Eye');
export const EyeOff = make('EyeOff');
export const Flag = make('Flag');
export const Trophy = make('Trophy');
export const Star = make('Star');
export const Sparkles = make('Sparkles');
export const Zap = make('Zap');
export const UserRoundCog = make('UserRoundCog');
export const Users = make('Users');
export const Heart = make('Heart');
export const HeartHandshake = make('HeartHandshake');
export const HeartPulse = make('HeartPulse');
export const HandHeart = make('HandHeart');
export const Handshake = make('Handshake');
export const BrainCircuit = make('BrainCircuit');
export const ThumbsUp = make('ThumbsUp');
export const ThumbsDown = make('ThumbsDown');
export const MessageCircle = make('MessageCircle');
export const MessagesSquare = make('MessagesSquare');
export const MessageOff = make('MessageOff');
export const MessageReply = make('MessageReply');
export const Reply = make('Reply');
export const Mail = make('Mail');
export const Phone = make('Phone');
export const PhoneCall = make('PhoneCall');
export const PhoneOff = make('PhoneOff');
export const Video = make('Video');
export const VideoOff = make('VideoOff');
export const Mic = make('Mic');
export const MicOff = make('MicOff');
export const Volume2 = make('Volume2');
export const Send = make('Send');
export const Share = make('Share');
export const Link = make('Link');
export const ExternalLink = make('ExternalLink');
export const Languages = make('Languages');
export const Clock = make('Clock');
export const Hourglass = make('Hourglass');
export const History = make('History');
export const Calendar = make('Calendar');
export const CalendarDays = make('CalendarDays');
export const CalendarClock = make('CalendarClock');
export const CalendarPlus = make('CalendarPlus');
export const CalendarX2 = make('CalendarX2');
export const CalendarHeart = make('CalendarHeart');
export const Sun = make('Sun');
export const SunMoon = make('SunMoon');
export const Moon = make('Moon');
export const Sunrise = make('Sunrise');
export const FileText = make('FileText');
export const FileClock = make('FileClock');
export const FileUp = make('FileUp');
export const Folder = make('Folder');
export const FolderLock = make('FolderLock');
export const FolderInput = make('FolderInput');
export const FolderCheck = make('FolderCheck');
export const FolderOpen = make('FolderOpen');
export const Bookmark = make('Bookmark');
export const BookPlus = make('BookPlus');
export const BookCheck = make('BookCheck');
export const Paperclip = make('Paperclip');
export const Pencil = make('Pencil');
export const PenLine = make('PenLine');
export const SquarePen = make('SquarePen');
export const NotebookPen = make('NotebookPen');
export const Save = make('Save');
export const Trash2 = make('Trash2');
export const IdCard = make('IdCard');
export const Stamp = make('Stamp');
export const ScanLine = make('ScanLine');
export const Ticket = make('Ticket');
export const Receipt = make('Receipt');
export const Camera = make('Camera');
export const Image = make('Image');
export const ImagePlus = make('ImagePlus');
export const Images = make('Images');
export const Play = make('Play');
export const Square = make('Square');
export const MapPin = make('MapPin');
export const Map = make('Map');
export const Globe = make('Globe');
export const Plane = make('Plane');
export const PlaneLanding = make('PlaneLanding');
export const Bus = make('Bus');
export const TramFront = make('TramFront');
export const Bike = make('Bike');
export const House = make('House');
export const HousePlus = make('HousePlus');
export const Landmark = make('Landmark');
export const LogOut = make('LogOut');
export const GraduationCap = make('GraduationCap');
export const Briefcase = make('Briefcase');
export const Wallet = make('Wallet');
export const CreditCard = make('CreditCard');
export const Stethoscope = make('Stethoscope');
export const UtensilsCrossed = make('UtensilsCrossed');
export const Pill = make('Pill');
export const Microscope = make('Microscope');
export const Smartphone = make('Smartphone');
export const WifiOff = make('WifiOff');
export const Flame = make('Flame');
export const Sprout = make('Sprout');
export const PartyPopper = make('PartyPopper');
export const LifeBuoy = make('LifeBuoy');
export const Lightbulb = make('Lightbulb');
export const Scale = make('Scale');
export const Siren = make('Siren');
export const BarChart3 = make('BarChart3');
export const Search = make('Search');

// Un seul dessin pour les noms voisins.
export const Home = House;
export const User = ProfileIcon;
export const UserRound = ProfileIcon;
export const UsersRound = Users;
export const Globe2 = Globe;
export const Earth = Globe;
export const CheckCircle2 = CircleCheck;
export const CircleCheckBig = CircleCheck;
export const TriangleAlert = AlertTriangle;
export const ImageIcon = Image;
export const LockKeyhole = Lock;
export const RefreshCcw = RefreshCw;
export const MessageSquareText = MessagesIcon;
export const BookOpen = GuidesIcon;
export const BookOpenCheck = BookCheck;
export const BellRing = Bell;
export const CalendarCheck2 = AgendaIcon;
export const MessageCircleOff = MessageOff;
export const MessageSquareOff = MessageOff;
export const MessageSquareReply = MessageReply;
export const Share2 = Share;
export const Link2 = Link;
export const SendHorizontal = Send;
export const PencilLine = PenLine;
export const FileCheck2 = DocumentsIcon;
export const BriefcaseBusiness = Briefcase;
export const Route = JourneyIcon;
