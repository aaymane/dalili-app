import type * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { openFromNotification } from '../push';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) } }));

const tap = (url: string) => ({ notification: { request: { content: { data: { url } } } } }) as unknown as Notifications.NotificationResponse;

describe('toucher une alerte', () => {
  beforeEach(() => jest.clearAllMocks());

  it('referme la fiche d’étape ouverte, puis ouvre l’écran de l’alerte par-dessus', () => {
    openFromNotification(tap('/(app)/messages/c1'), '/etape/cvec');
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/(app)/messages/c1');
    expect((router.back as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan((router.push as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('ne coupe jamais un appel vidéo en cours, ni un écran ordinaire', () => {
    openFromNotification(tap('/(app)/messages/c1'), '/appel/b1');
    openFromNotification(tap('/(app)/messages/c1'), '/');
    openFromNotification(tap('/(app)/messages/c1'));
    expect(router.back).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledTimes(3);
  });

  it('une alerte sans écran ne fait rien', () => {
    openFromNotification(tap(''), '/etape/cvec');
    expect(router.back).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});
