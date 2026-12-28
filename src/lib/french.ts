/** « de Alger » → « d'Alger ». Seulement devant une majuscule à voyelle : sans effet sur l'arabe et l'anglais. */
export const elide = (s: string) => s.replace(/(^|\s)([dD])e (?=[AEIOUYÀÂÉÈÊÎÔÛ])/g, '$1$2’');
