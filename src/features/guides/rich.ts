/** Un morceau de texte enrichi : du texte, en gras ou non, un lien, ou un mot du lexique. */
export type RichPart = { text: string; bold?: boolean; url?: string; term?: string };

const BOLD = /(\*\*(?:(?!\*\*).)+\*\*)/g;
const INLINE = /(\[\[[^\]]+\]\]|\[[^\]]+\]\([^)\s]+\))/g;

/**
 * Découpe un texte des guides du site : `**gras**`, `[libellé](url)`, `[[CAF]]`. Le gras se lit en premier : un lien ou
 * un mot du lexique peut donc vivre DANS un passage en gras (« **Crée ton compte sur [MesServices](https://…)** »).
 */
export function parseRich(text: string): RichPart[] {
  // Un libellé écrit en gras (`[**CAF**](url)`) : le gras passe autour du lien, pour n'avoir qu'un seul cas.
  const flat = text.replace(/\[\*\*([^\]*]+)\*\*\]\(([^)\s]+)\)/g, '**[$1]($2)**').replace(/\*{4}/g, '');
  const out: RichPart[] = [];
  for (const chunk of flat.split(BOLD)) {
    if (!chunk) continue;
    const bold = chunk.length > 4 && chunk.startsWith('**') && chunk.endsWith('**');
    for (const p of (bold ? chunk.slice(2, -2) : chunk).split(INLINE)) {
      if (!p) continue;
      const term = p.match(/^\[\[([^\]]+)\]\]$/);
      const link = p.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const part: RichPart = term ? { text: term[1], term: term[1] } : link ? { text: link[1], url: link[2] } : { text: p };
      out.push(bold ? { ...part, bold } : part);
    }
  }
  return out;
}
