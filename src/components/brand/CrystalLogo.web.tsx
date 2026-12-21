import { LogoMark } from './Logo';

/** Sur le web (sans Skia) : le monogramme plat. */
export function CrystalLogo({ size = 150 }: { size?: number }) {
  return <LogoMark size={size * 0.8} />;
}
