import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Étoile à cinq branches, pointe en haut (ou tournée). */
const star = (x: number, y: number, r: number, turn = 0, inner = 0.382) =>
  `${Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + turn + (i * Math.PI) / 5;
    const k = i % 2 ? r * inner : r;
    return `${i ? 'L' : 'M'}${(x + k * Math.cos(a)).toFixed(2)} ${(y + k * Math.sin(a)).toFixed(2)}`;
  }).join(' ')} Z`;
/** Le pentagramme du Maroc : cinq traits entrelacés. */
const pentagram = (x: number, y: number, r: number) =>
  `${[0, 2, 4, 1, 3].map((k, i) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    return `${i ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ')} Z`;
/** Croissant ouvert vers la droite : un grand arc, un plus petit décalé. */
const crescent = (x: number, y: number, r: number, inner: number, shift: number) => {
  const cx = (r * r - inner * inner + shift * shift) / (2 * shift);
  const h = Math.sqrt(Math.max(0, r * r - cx * cx));
  return `M${x + cx} ${y - h} A${r} ${r} 0 1 0 ${x + cx} ${y + h} A${inner} ${inner} 0 1 1 ${x + cx} ${y - h} Z`;
};
const bands = (colors: string[], vertical = true) => colors.map((c, i) => <Rect key={i} x={vertical ? i * 16 : 0} y={vertical ? 0 : i * 16} width={vertical ? 16.2 : 48} height={vertical ? 48 : 16.2} fill={c} />);

function Design({ code }: { code: string }) {
  switch (code) {
    case 'MA':
      return (
        <>
          <Rect width={48} height={48} fill="#C1272D" />
          <Path d={pentagram(24, 25, 12)} fill="none" stroke="#006233" strokeWidth={2.4} strokeLinejoin="round" />
        </>
      );
    case 'DZ':
      return (
        <>
          <Rect width={24.2} height={48} fill="#006233" />
          <Rect x={24} width={24} height={48} fill="#FFFFFF" />
          <Path d={crescent(24, 24, 12, 9.6, 4)} fill="#D21034" />
          <Path d={star(29, 24, 6, -Math.PI / 10)} fill="#D21034" />
        </>
      );
    case 'TN':
      return (
        <>
          <Rect width={48} height={48} fill="#E70013" />
          <Circle cx={24} cy={24} r={13} fill="#FFFFFF" />
          <Path d={crescent(23, 24, 9.4, 7.6, 3)} fill="#E70013" />
          <Path d={star(27, 24, 5.2, -Math.PI / 10)} fill="#E70013" />
        </>
      );
    case 'SN':
      return (
        <>
          {bands(['#00853F', '#FDEF42', '#E31B23'])}
          <Path d={star(24, 24.6, 7)} fill="#00853F" />
        </>
      );
    case 'CI':
      return <>{bands(['#F77F00', '#FFFFFF', '#009E60'])}</>;
    case 'CM':
      return (
        <>
          {bands(['#007A5E', '#CE1126', '#FCD116'])}
          <Path d={star(24, 24.6, 7)} fill="#FCD116" />
        </>
      );
    case 'LB':
      return (
        <>
          <Rect width={48} height={48} fill="#FFFFFF" />
          <Rect width={48} height={12} fill="#ED1C24" />
          <Rect y={36} width={48} height={12} fill="#ED1C24" />
          <Path d="M24 12.6 L29 18.4 H27 L32.4 23.6 H29.6 L35.4 29.6 H25.4 V34.4 H22.6 V29.6 H12.6 L18.4 23.6 H15.6 L21 18.4 H19 Z" fill="#00A651" />
        </>
      );
    default:
      return (
        <>
          <Rect width={48} height={48} fill="#1B46C9" />
          <Path d="M2 24 H46 M24 2 C12 12 12 36 24 46 C36 36 36 12 24 2 M7 12 C16 17 32 17 41 12 M7 36 C16 31 32 31 41 36" fill="none" stroke="#CFE0FF" strokeWidth={2} />
        </>
      );
  }
}

/** Le drapeau d'un pays, frappé comme une médaille de verre : bord clair, reflet en haut. */
export function FlagCoin({ code, size = 52 }: { code: string; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <ClipPath id={`c${id}`}>
          <Circle cx={24} cy={24} r={22} />
        </ClipPath>
        <LinearGradient id={`g${id}`} x1="0.2" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
          <Stop offset="0.42" stopColor="#FFFFFF" stopOpacity={0.04} />
          <Stop offset="1" stopColor="#040817" stopOpacity={0.34} />
        </LinearGradient>
        <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.2} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.6} />
        </LinearGradient>
      </Defs>
      <G clipPath={`url(#c${id})`}>
        <Design code={code} />
        <Circle cx={24} cy={24} r={22} fill={`url(#g${id})`} />
      </G>
      <Circle cx={24} cy={24} r={22.2} fill="none" stroke={`url(#b${id})`} strokeWidth={1.4} />
    </Svg>
  );
}
