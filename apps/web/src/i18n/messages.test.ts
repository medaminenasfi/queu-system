import { describe, expect, it } from 'vitest';
import ar from '../../messages/ar.json';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix + key;
    return typeof value === 'string'
      ? { ...all, [path]: value }
      : { ...all, ...flatten(value, `${path}.`) };
  }, {});
}

const placeholders = (text: string) => (text.match(/\{\w+(?=[,}])/g) ?? []).sort();

describe.each([
  ['ar', ar],
  ['en', en],
])('%s translations', (_, tree) => {
  const reference = flatten(fr);
  const other = flatten(tree);

  it('has the same keys as French', () => {
    expect(Object.keys(other).sort()).toEqual(Object.keys(reference).sort());
  });
  it('has no empty text and the same placeholders', () => {
    for (const [key, text] of Object.entries(other)) {
      expect(text.trim(), key).not.toBe('');
      expect(new Set(placeholders(text)), key).toEqual(new Set(placeholders(reference[key] ?? '')));
    }
  });
});
