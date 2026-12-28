import { describe, expect, it } from 'vitest';
import {
  creaMotore, REGOLE, SIRENA_MASSIMA, statoIniziale, TEMPI_DI_ESEMPIO,
  type Evento, type Fonte, type Modo, type Presenza, type Stato, type Zona,
} from '../src/motore';

const decidi = creaMotore();
const { sirena, episodio, uscita } = TEMPI_DI_ESEMPIO;
const MODI = Object.keys(REGOLE) as Modo[];
const ZONE = Object.keys(REGOLE.casa) as Zona[];
const FONTI: Fonte[] = ['portachiavi', 'sensore', 'calendario'];

const persona = (zona: Zona, t: number): Evento => ({ tipo: 'movimento', soggetto: 'persona', zona, t });
const presenza = (fonte: Fonte, stato: Presenza, t: number): Evento => ({ tipo: 'presenza', fonte, stato, t });
const tipi = (azioni: { tipo: string }[]) => azioni.map((a) => a.tipo);

function applica(eventi: Evento[], stato: Stato = statoIniziale()) {
  const azioni: string[] = [];
  let motivo = '';
  for (const evento of eventi) {
    const esito = decidi(stato, evento);
    stato = esito.stato;
    motivo = esito.motivo;
    azioni.push(...tipi(esito.azioni));
  }
  return { stato, azioni, motivo };
}
const inModo = (modo: Modo) => applica([{ tipo: 'modo', modo, t: 0 }]).stato;

describe('regole', () => {
  it.each(MODI.flatMap((modo) => ZONE.map((zona) => [modo, zona] as const)))(
    'un’auto non fa mai suonare la sirena (%s, %s)',
    (modo, zona) => {
      const { stato, azioni } = applica([{ tipo: 'movimento', soggetto: 'auto', zona, t: 1 }], inModo(modo));
      expect(azioni).not.toContain('sirena-accesa');
      expect(stato.sirenaFino).toBeNull();
    },
  );

  it.each(MODI)('chi passa in strada viene ignorato (%s)', (modo) => {
    expect(applica([persona('strada', 1)], inModo(modo)).azioni).toEqual([]);
  });

  it('di notte si può girare in casa, ma non in giardino', () => {
    expect(applica([persona('soggiorno', 1)], inModo('notte')).azioni).toEqual([]);
    expect(applica([persona('giardino', 1)], inModo('notte')).azioni).toEqual(['allarme', 'sirena-accesa']);
  });

  it('fuori casa anche il soggiorno fa allarme', () => {
    expect(applica([persona('soggiorno', 1)], inModo('fuori')).azioni).toContain('allarme');
  });

  it('spiega sempre il motivo', () => {
    expect(applica([persona('giardino', 1)]).motivo).toContain('non interessa');
  });

  it('non modifica lo stato ricevuto', () => {
    const prima = inModo('fuori');
    const copia = structuredClone(prima);
    decidi(prima, persona('giardino', 1));
    decidi(prima, presenza('sensore', 'fuori', 2));
    expect(prima).toEqual(copia);
  });
});

describe('un episodio, un avviso', () => {
  it('dieci rilevamenti ravvicinati danno un solo allarme', () => {
    const eventi = Array.from({ length: 10 }, (_, i) => persona('giardino', 1 + i));
    const { azioni, stato } = applica(eventi, inModo('fuori'));
    expect(azioni.filter((a) => a === 'allarme')).toHaveLength(1);
    expect(azioni.filter((a) => a === 'aggiorna')).toHaveLength(9);
    expect(stato.episodio?.rilevamenti).toBe(10);
  });

  it('se da avviso diventa allarme, lo dice', () => {
    const { azioni } = applica([persona('vialetto', 1), persona('giardino', 3)], inModo('fuori'));
    expect(azioni).toEqual(['avviso', 'allarme', 'sirena-accesa']);
  });

  it('dopo un silenzio lungo è un episodio nuovo', () => {
    const { azioni } = applica([persona('vialetto', 1), persona('vialetto', 2 + episodio)], inModo('fuori'));
    expect(azioni).toEqual(['avviso', 'avviso']);
  });
});

describe('sirena', () => {
  it('si spegne da sola al tempo massimo, anche se il movimento continua', () => {
    const eventi = Array.from({ length: sirena + 2 }, (_, i) => persona('giardino', i));
    const { stato, azioni } = applica(eventi, inModo('fuori'));
    expect(azioni.filter((a) => a === 'sirena-accesa')).toHaveLength(1);
    expect(azioni).toContain('sirena-spenta');
    expect(stato.sirenaFino).toBeNull();
  });

  it('si spegne passando in casa', () => {
    const { stato } = applica([persona('giardino', 1), { tipo: 'modo', modo: 'casa', t: 2 }], inModo('fuori'));
    expect(stato.sirenaFino).toBeNull();
  });

  it.each([0, -1, Infinity, NaN, SIRENA_MASSIMA + 1])('non si può configurare con durata %s', (durata) => {
    expect(() => creaMotore({ ...TEMPI_DI_ESEMPIO, sirena: durata })).toThrow(RangeError);
  });
});

describe('inserimento automatico', () => {
  const tuttiFuori = FONTI.map((f) => presenza(f, 'fuori', 0));
  const tempo = (t: number): Evento => ({ tipo: 'tempo', t });

  it('inserisce quando tutte le fonti concordano per abbastanza tempo', () => {
    const { stato, azioni } = applica([...tuttiFuori, tempo(uscita)]);
    expect(stato.modo).toBe('fuori');
    expect(azioni).toEqual(['inserito']);
  });

  it('non inserisce prima del tempo', () => {
    expect(applica([...tuttiFuori, tempo(uscita - 1)]).stato.modo).toBe('casa');
  });

  it.each(FONTI.flatMap((f) => (['casa', 'sconosciuto'] as const).map((s) => [f, s] as const)))(
    'non inserisce se la fonte %s dice «%s»',
    (fonte, valore) => {
      const { stato } = applica([...tuttiFuori, presenza(fonte, valore, 1), tempo(100)]);
      expect(stato.modo).toBe('casa');
    },
  );

  it('dopo aver disinserito a mano non reinserisce da solo', () => {
    const { stato } = applica([...tuttiFuori, tempo(uscita), { tipo: 'modo', modo: 'casa', t: 20 }, tempo(100)]);
    expect(stato.modo).toBe('casa');
  });

  it('non disinserisce mai da solo', () => {
    const { stato } = applica([presenza('portachiavi', 'casa', 1), tempo(100)], inModo('fuori'));
    expect(stato.modo).toBe('fuori');
  });
});
