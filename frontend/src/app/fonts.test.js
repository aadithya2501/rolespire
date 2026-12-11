import { describe, expect, it } from 'vitest';
import { readStyles } from '@/test/styles';

// Until Anek and Mukta arrive, text is drawn in Arial resized to the same width and
// line metrics, so swapping fonts does not move the page (spec §9: CLS < 0.1).
describe('font fallbacks', () => {
  const base = readStyles('../styles/base/_base.scss');
  const tokens = readStyles('../styles/base/_tokens.scss');
  const faces = (family) =>
    [...base.matchAll(/@font-face\s*\{([^}]*)\}/g)]
      .map((match) => match[1])
      .filter((body) => body.includes(`'${family}'`));

  it.each(['Anek Latin Fallback', 'Mukta Fallback'])('%s is Arial matched to the web font', (family) => {
    expect(faces(family).length).toBeGreaterThan(0);
    for (const face of faces(family)) {
      expect(face).toMatch(/src:\s*local\('Arial/);
      expect(face).toMatch(/size-adjust:\s*\d+(\.\d+)?%;/);
      expect(face).toMatch(/ascent-override:\s*\d+(\.\d+)?%;/);
      expect(face).toMatch(/descent-override:\s*\d+(\.\d+)?%;/);
      expect(face).toMatch(/line-gap-override:\s*0%;/);
    }
  });

  it('lists each fallback straight after its web font', () => {
    expect(tokens).toMatch(/--font-sans:\s*'Mukta',\s*'Mukta Fallback',/);
    expect(tokens).toMatch(/--font-display:\s*'Anek Latin Variable',\s*'Anek Latin Fallback',/);
  });
});
