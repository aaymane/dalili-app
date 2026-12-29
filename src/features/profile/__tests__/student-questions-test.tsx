import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { View as mockView } from 'react-native';

import { useJourneyStore } from '@/features/journey/store';

import { StudentQuestions } from '../components/StudentQuestions';
import { useProfile } from '../store';
import { emptyProfile } from '../types';

const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { back: () => mockBack(), replace: (x: unknown) => mockReplace(x) }, useLocalSearchParams: () => ({}) }));
// Le dessin (Skia, Terre) n'a rien à faire ici : on teste les réponses.
jest.mock('@/components/material/GlassIcon', () => ({ GlassIcon: () => null }));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('@/components/ui/Calendar', () => ({ Calendar: () => null }));
jest.mock('../components/CityPicker', () => ({ CityPicker: () => null }));
jest.mock('../components/HomePicker', () => ({ CountryPicker: () => null, HomeCityPicker: () => null }));
jest.mock('../components/QuestionScreen', () => ({
  QuestionScreen: ({ title, footer, children }: { title: string; footer: ReactNode; children: ReactNode }) => {
    const Box = mockView;
    return (
      <Box testID={title}>
        {children}
        {footer}
      </Box>
    );
  },
}));

const press = async (name: string | RegExp, role: 'button' | 'radio' = 'button') => {
  await act(async () => {
    fireEvent.press(screen.getByRole(role, { name }));
  });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
};
const start = async (patch: object, answer = false) => {
  useJourneyStore.getState().reset();
  useProfile.setState({ profile: { ...emptyProfile, situation: 'abroad', country: 'MA', studyLevel: 'licence', ...patch } });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } } });
  await render(
    <QueryClientProvider client={qc}>
      <StudentQuestions answer={answer} />
    </QueryClientProvider>,
  );
};

describe('le questionnaire suit la situation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('L3, choix envoyés, réponses attendues : aucune question sur la ville, et le début du parcours est fait', async () => {
    await start({ destinationCity: 'Paris' });
    await press('Continuer');
    await press('Continuer');
    await press('Continuer');
    await press(/J’attends/, 'radio');
    expect(screen.getByTestId(/inquiète/)).toBeTruthy();
    expect(useProfile.getState().profile).toMatchObject({ campusStatus: 'in_progress', destinationCity: null });
    await press(/Passer|Configurer/);
    await press('Plus tard');
    expect(useJourneyStore.getState().overrides).toMatchObject({ tcf: true, ecole: true, documents: true });
    expect(mockReplace).toHaveBeenCalled();
  });

  it('« j’ai ma réponse » : accepté, puis la ville, la date et le logement, et retour à l’accueil', async () => {
    await start({ campusStatus: 'in_progress' }, true);
    await press(/Je suis accepté/, 'radio');
    expect(screen.getByTestId(/valises/)).toBeTruthy();
    await press('Continuer');
    await press(/Je ne sais pas encore/, 'radio');
    await press('Continuer');
    await press(/Pas encore cherché/, 'radio');
    expect(useProfile.getState().profile.campusStatus).toBe('accepted');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
