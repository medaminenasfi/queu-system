import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** Our own names from globals.css. Unknown to the library, they would be mistaken for colours. */
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['display', 'title', 'heading', 'subheading', 'lead', 'caption'],
      shadow: ['float'],
      animate: ['rise', 'called'],
    },
  },
});

export function cn(...classes: ClassValue[]) {
  return merge(clsx(classes));
}
