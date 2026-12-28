import { router } from 'expo-router';
import { useRef } from 'react';
import type { ViewInstance } from 'react-native';

import type { Step } from '../steps';
import { useMorph, type Rect } from './state';

function measureView(view: ViewInstance) {
  return new Promise<Rect | null>((resolve) => {
    view.measureInWindow((x, y, width, height) => {
      resolve(width > 0 && height > 0 && Number.isFinite(x) && Number.isFinite(y) ? { x, y, width, height } : null);
    });
  });
}

export function useStepMorphSource(step: Step, radius: number, upcomingIndex?: number, tint?: string) {
  const cardRef = useRef<ViewInstance>(null);
  const titleRef = useRef<ViewInstance>(null);
  const opening = useRef(false);
  const active = useMorph((s) => s.open?.id === step.id && s.open.upcomingIndex === upcomingIndex);

  const measure = async () => {
    const card = cardRef.current;
    const title = titleRef.current;
    if (!card || !title) return null;
    const [bounds, heading] = await Promise.all([measureView(card), measureView(title)]);
    if (!bounds || !heading || cardRef.current !== card || titleRef.current !== title) return null;
    return { card: bounds, title: heading };
  };

  const openSheet = async () => {
    if (opening.current || useMorph.getState().open) return;
    opening.current = true;
    try {
      const origin = await measure();
      if (!cardRef.current || useMorph.getState().open) return;
      if (!origin) {
        router.push({ pathname: '/(app)/etape/[id]', params: { id: step.id } });
        return;
      }
      useMorph.getState().start({ ...origin, id: step.id, step, radius, upcomingIndex, tint, measure });
    } finally {
      opening.current = false;
    }
  };

  return { cardRef, titleRef, active, openSheet };
}
