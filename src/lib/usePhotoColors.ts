import { Skia } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { matterOf, toneOf } from './photo-tone';

type Pair = readonly [string, string];
/** Une photo n'est lue qu'une fois par ouverture de l'app (sa clé reste la même quand son lien signé change). */
const known = new Map<string, Promise<Pair | null>>();
const N = 24;

async function read(uri: string): Promise<Pair | null> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  const surface = image && Skia.Surface.Make(N, N);
  if (!image || !surface) return null;
  surface.getCanvas().drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, N, N), Skia.Paint());
  const px = surface.makeImageSnapshot().readPixels();
  const tone = px && toneOf(px);
  return tone ? matterOf(tone) : null;
}

/** Les couleurs assorties à une photo de profil ; sans photo, ou si elle est grise, celles qu'on donne. */
export function usePhotoColors(colors: Pair, uri?: string | null, cacheKey?: string | null): Pair {
  const key = uri ? cacheKey ?? uri : null;
  const [found, setFound] = useState<{ key: string; colors: Pair } | null>(null);
  useEffect(() => {
    if (!key || !uri) return;
    let alive = true;
    const job = known.get(key) ?? read(uri);
    known.set(key, job);
    job.then((c) => { if (alive && c) setFound({ key, colors: c }); }).catch(() => known.delete(key));
    return () => { alive = false; };
  }, [key, uri]);
  return found && found.key === key ? found.colors : colors;
}
