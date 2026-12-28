const WIDTH = 40;
/** Seulement des lettres sans accent, des chiffres et des chevrons, comme au bas d'un vrai passeport. */
const code = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<')
    .replace(/^<|<$/g, '');
const pad = (s: string) => s.slice(0, WIDTH).padEnd(WIDTH, '<');

/** Les deux lignes du bas de la page d'identité : un clin d'œil, jamais une information qu'on ne lit que là. */
export function machineLines({ name, from, to, arrival }: { name: string; from: string; to: string; arrival: string | null }): [string, string] {
  return [pad(['DALILI', code(name)].filter(Boolean).join('<<')), pad([code(from), code(to) || 'FRANCE', arrival ? code(arrival.slice(0, 10)).replace(/</g, '') : ''].filter(Boolean).join('<<'))];
}
