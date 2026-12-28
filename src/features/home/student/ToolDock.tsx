import { router } from 'expo-router';

import { GlassDock } from '@/components/ui/GlassDock';
import { useT } from '@/i18n';

import { TOOLS } from '../ToolsGrid';

/** La trousse : les cinq outils d'un seul regard. */
export function ToolDock() {
  const t = useT();
  return <GlassDock items={TOOLS.map(({ id, href, icon }) => ({ key: id, label: t(`home.tool${id}`), icon, onPress: () => router.push(href) }))} />;
}
