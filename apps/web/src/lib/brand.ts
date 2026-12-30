import { DEFAULT_COLOR, type PublicBusiness } from '@dowr/shared';
import type { CSSProperties } from 'react';

/**
 * The business's colour replaces Dowr's blue inside an element that also has `data-brand`.
 * The API only accepts colours on which white text is readable.
 */
export function brandStyle({ color }: Pick<PublicBusiness, 'color'>): CSSProperties | undefined {
  if (!color || color === DEFAULT_COLOR) return undefined;
  return { '--primary': color } as CSSProperties;
}
