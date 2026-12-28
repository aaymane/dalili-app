/** « de Alger » → « d’Alger », « à Le Havre » → « au Havre ». Sans effet sur l'arabe et l'anglais. */
export const elide = (s: string) =>
  s
    .replace(/(^|\s)([dD])e (?=[AEIOUYÀÂÉÈÊÎÔÛ])/g, '$1$2’')
    .replace(/(^|\s)([dD])e Le /g, '$1$2u ')
    .replace(/(^|\s)À Le /g, '$1Au ')
    .replace(/(^|\s)à Le /g, '$1au ');
