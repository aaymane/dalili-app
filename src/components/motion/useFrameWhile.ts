import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { FrameCallback } from 'react-native-reanimated';

/** Une boucle ne tourne que si `on` est vrai et que l'app est au premier plan : rien ne calcule hors écran. */
export function useFrameWhile(frame: FrameCallback, on: boolean) {
  useEffect(() => {
    const update = (state: string | null | undefined) => frame.setActive(on && state === 'active');
    update(AppState.currentState);
    const sub = AppState.addEventListener('change', update);
    return () => {
      sub.remove();
      frame.setActive(false);
    };
  }, [frame, on]);
}
