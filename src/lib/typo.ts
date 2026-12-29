/** Les titres du site ont des espaces simples : « 105 € » ou « Visa : » ne doivent pas se couper en fin de ligne. */
export const typo = (s: string) => s.replace(/ ([?!:;%€»])/g, '\u00a0$1').replace(/([«≈]) /g, '$1\u00a0');
