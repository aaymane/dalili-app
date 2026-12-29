import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/storage';

/**
 * L'accord pour envoyer une question aux services d'IA (Apple, règle 5.1.2 : dire qui reçoit quoi, et demander avant).
 * Rien ne part tant que ce n'est pas « oui ». Il s'efface avec les données du compte et se retire dans Confidentialité.
 */
export const useAiConsent = create<{ accepted: boolean; setAccepted: (v: boolean) => void }>()(
  persist((set) => ({ accepted: false, setAccepted: (accepted) => set({ accepted }) }), { name: 'dalili.ai-consent', storage: persistStorage }),
);
