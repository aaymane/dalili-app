import { isHurtful } from '../moderation';

describe('filtre des contenus publiés', () => {
  it('arrête insultes et haine, avec accents, majuscules ou ponctuation', () => {
    ['Espèce de CONNARD !', 'enculé', 'fils  de… pute', 'you fucking idiot', 'يا قحبة'].forEach((s) => expect(isHurtful(s)).toBe(true));
  });
  it('laisse passer les phrases normales, même avec des mots proches', () => {
    ['Je dispute un match à Pau', 'Réputation de l’école', 'Montant du loyer et du garant', 'Le dossier est encore en cours', 'مرحبا بكم في باريس', 'Quartier Saint-Denis'].forEach((s) => expect(isHurtful(s)).toBe(false));
  });
});
