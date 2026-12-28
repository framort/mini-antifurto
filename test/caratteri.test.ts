/**
 * Un carattere chiamato «Serif» o «Sans» senza virgolette non è il nostro: il browser legge la
 * parola chiave generica e il @font-face resta inutilizzato. Qui si controllano i nomi.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../pagina/stile.css', import.meta.url), 'utf8');
const GENERICI = ['serif', 'sans-serif', 'sans', 'monospace', 'cursive', 'fantasy', 'system-ui', 'math', 'emoji'];
const famiglie = [...css.matchAll(/@font-face\s*\{[^}]*?font-family:\s*([^;]+);/g)].map((m) => m[1]!.trim());

describe('caratteri della pagina', () => {
  it('nessun nome coincide con una parola chiave generica', () => {
    expect(famiglie.length).toBeGreaterThan(0);
    expect(famiglie.filter((f) => GENERICI.includes(f.toLowerCase()))).toEqual([]);
  });

  it('ogni carattere dichiarato è usato, e il suo file ha la licenza accanto', () => {
    const regole = css.replace(/@font-face\s*\{[^}]*\}/g, '');
    for (const f of new Set(famiglie)) expect(regole).toContain(f);
    for (const nome of ['source-sans-3', 'source-serif-4']) {
      expect(readFileSync(new URL(`../pagina/font/OFL-${nome}.txt`, import.meta.url), 'utf8')).toContain('SIL OPEN FONT LICENSE');
    }
  });
});
