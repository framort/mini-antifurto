import { describe, expect, it } from 'vitest';
import { istante, PARTENZA, PRIMA, visibili, type Ora, type Voce } from '../src/pagina/diario.js';

/** le scene della pagina, nell'ora in cui succedono: aggiungono voci man mano che passa il tempo */
const SCENE: Record<string, [Ora, number[]]> = {
  apertura: ['notte', []],
  ladro: ['notte', [2, 6, 11]],
  auto: ['giorno', [1, 5]],
  corrente: ['notte', [0, 30]],
  usciamo: ['giorno', [1, 2, 3, 12]],
};

describe('registro del telefono', () => {
  const registro: Voce[] = [...PRIMA];
  for (const [nome, [ora, tempi]] of Object.entries(SCENE)) {
    for (const t of tempi) registro.push({ s: istante(ora, t), testo: nome, tono: 'calmo' });
  }

  for (const [nome, [ora, tempi]] of Object.entries(SCENE)) {
    it(`scena «${nome}»: niente dal futuro e in ordine, di giorno e di notte`, () => {
      for (const vista of ['giorno', 'notte'] as Ora[]) {
        const adesso = istante(vista, Math.max(0, ...tempi));
        const s = visibili(registro, adesso).map((v) => v.s);
        expect(s.every((x) => x <= adesso)).toBe(true);
        expect(s).toEqual([...s].sort((a, b) => b - a));
      }
      expect(ora in PARTENZA).toBe(true);
    });
  }

  it('alle 15:42 Nina non è ancora rientrata, la sera sì', () => {
    const testi = (ora: Ora) => visibili(PRIMA, istante(ora, 0)).map((v) => v.testo);
    expect(testi('giorno')).not.toContain('Nina è rientrata');
    expect(testi('notte')[0]).toBe('Nina è rientrata');
  });

  it('a parità di secondo vince l’ultima arrivata', () => {
    const due: Voce[] = [{ s: 1, testo: 'prima', tono: 'calmo' }, { s: 1, testo: 'dopo', tono: 'calmo' }];
    expect(visibili(due, 1).map((v) => v.testo)).toEqual(['dopo', 'prima']);
  });
});
