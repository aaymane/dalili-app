import { MentorProfile } from '@/features/profile/MentorProfile';
import { useProfile } from '@/features/profile/store';
import { StudentProfile } from '@/features/profile/StudentProfile';

/** Profil : le passeport de l'étudiant, ou la carte du mentor. */
export default function Profil() {
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  return isMentor ? <MentorProfile /> : <StudentProfile />;
}
