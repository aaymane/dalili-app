import { useLocalSearchParams } from 'expo-router';

import { StudentPage } from '@/features/mentors/notebook/StudentPage';

/** La page d'un étudiant suivi (espace mentor) : vos appels, tes notes privées, ce que tu dois faire pour lui. */
export default function Etudiant() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <StudentPage studentKey={key} />;
}
