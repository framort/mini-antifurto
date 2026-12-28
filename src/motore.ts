/**
 * Il cuore di un antifurto, in piccolo.
 *
 * Una sola funzione senza effetti: riceve lo stato e un evento, restituisce lo
 * stato nuovo, le azioni da fare e il motivo. Niente orologio nascosto: il
 * tempo (in secondi) arriva dentro l'evento, quindi ogni caso si può provare.
 *
 * Zone, regole, tempi e soglie sono INVENTATI, di esempio.
 */

export type Modo = 'casa' | 'notte' | 'fuori';
export type Zona = 'strada' | 'vialetto' | 'giardino' | 'soggiorno';
export type Soggetto = 'persona' | 'auto';
export type Risposta = 'ignora' | 'avviso' | 'allarme';
export type Fonte = 'portachiavi' | 'sensore' | 'calendario';
export type Presenza = 'casa' | 'fuori' | 'sconosciuto';

export type Tempi = {
  /** Silenzio dopo il quale un episodio è finito. */
  episodio: number;
  /** Durata massima della sirena. Obbligatoria. */
  sirena: number;
  /** Per quanto tutte le fonti devono dire «fuori» prima di inserire. */
  uscita: number;
};

export const TEMPI_DI_ESEMPIO: Tempi = { episodio: 25, sirena: 15, uscita: 8 };
export const SIRENA_MASSIMA = 600;

export const REGOLE: Record<Modo, Record<Zona, Record<Soggetto, Risposta>>> = {
  casa: {
    strada: { persona: 'ignora', auto: 'ignora' },
    vialetto: { persona: 'avviso', auto: 'avviso' },
    giardino: { persona: 'ignora', auto: 'ignora' },
    soggiorno: { persona: 'ignora', auto: 'ignora' },
  },
  notte: {
    strada: { persona: 'ignora', auto: 'ignora' },
    vialetto: { persona: 'avviso', auto: 'avviso' },
    giardino: { persona: 'allarme', auto: 'ignora' },
    soggiorno: { persona: 'ignora', auto: 'ignora' },
  },
  fuori: {
    strada: { persona: 'ignora', auto: 'ignora' },
    vialetto: { persona: 'avviso', auto: 'avviso' },
    giardino: { persona: 'allarme', auto: 'ignora' },
    soggiorno: { persona: 'allarme', auto: 'ignora' },
  },
};

export type Episodio = {
  ultimo: number;
  livello: Exclude<Risposta, 'ignora'>;
  rilevamenti: number;
  zone: Zona[];
};

export type Stato = {
  modo: Modo;
  episodio: Episodio | null;
  /** Istante in cui la sirena si spegne da sola; null se è spenta. */
  sirenaFino: number | null;
  presenze: Record<Fonte, Presenza>;
  /** Da quando tutte le fonti dicono «fuori». */
  vuotaDa: number | null;
  /** L'inserimento automatico vale una volta per ogni uscita. */
  giaInserito: boolean;
};

export type Evento = { t: number } & (
  | { tipo: 'movimento'; zona: Zona; soggetto: Soggetto }
  | { tipo: 'modo'; modo: Modo }
  | { tipo: 'presenza'; fonte: Fonte; stato: Presenza }
  | { tipo: 'tempo' }
);

export type Azione = {
  tipo: 'avviso' | 'allarme' | 'aggiorna' | 'sirena-accesa' | 'sirena-spenta' | 'inserito';
  testo: string;
};

export type Esito = { stato: Stato; azioni: Azione[]; motivo: string };

export function statoIniziale(): Stato {
  return {
    modo: 'casa',
    episodio: null,
    sirenaFino: null,
    presenze: { portachiavi: 'casa', sensore: 'casa', calendario: 'casa' },
    vuotaDa: null,
    giaInserito: false,
  };
}

export function creaMotore(tempi: Tempi = TEMPI_DI_ESEMPIO) {
  if (!(tempi.sirena > 0 && tempi.sirena <= SIRENA_MASSIMA)) {
    throw new RangeError(`La sirena deve avere un tempo massimo, fra 1 e ${SIRENA_MASSIMA} secondi.`);
  }

  /** Ciò che succede solo perché il tempo passa. */
  function avanza(prima: Stato, t: number): { stato: Stato; azioni: Azione[] } {
    const stato = { ...prima };
    const azioni: Azione[] = [];
    if (stato.sirenaFino !== null && t >= stato.sirenaFino) {
      stato.sirenaFino = null;
      azioni.push({ tipo: 'sirena-spenta', testo: 'Sirena spenta: tempo massimo raggiunto.' });
    }
    if (stato.episodio && t - stato.episodio.ultimo > tempi.episodio) stato.episodio = null;
    if (stato.vuotaDa !== null && !stato.giaInserito && t - stato.vuotaDa >= tempi.uscita) {
      stato.giaInserito = true;
      if (stato.modo !== 'fuori') {
        stato.modo = 'fuori';
        stato.episodio = null;
        azioni.push({ tipo: 'inserito', testo: 'Inserito da solo: tutte le fonti dicono che non c’è nessuno.' });
      }
    }
    return { stato, azioni };
  }

  return function decidi(precedente: Stato, evento: Evento): Esito {
    const { stato, azioni } = avanza(precedente, evento.t);
    let motivo = azioni.map((a) => a.testo).join(' ');

    if (evento.tipo === 'modo') {
      stato.modo = evento.modo;
      stato.episodio = null;
      if (stato.sirenaFino !== null) {
        stato.sirenaFino = null;
        azioni.push({ tipo: 'sirena-spenta', testo: 'Sirena spenta: modo cambiato a mano.' });
      }
      motivo = `Modo «${evento.modo}» scelto a mano.`;
    }

    if (evento.tipo === 'presenza') {
      stato.presenze = { ...stato.presenze, [evento.fonte]: evento.stato };
      const fonti = Object.values(stato.presenze);
      if (fonti.every((p) => p === 'fuori')) {
        stato.vuotaDa ??= evento.t;
        motivo = `Tutte le fonti dicono «fuori»: aspetto ${tempi.uscita} secondi prima di inserire.`;
      } else {
        stato.vuotaDa = null;
        stato.giaInserito = false;
        motivo = fonti.includes('sconosciuto')
          ? 'Una fonte non sa rispondere: nel dubbio non inserisco.'
          : 'Almeno una fonte dice che c’è qualcuno: non inserisco.';
      }
    }

    if (evento.tipo === 'movimento') {
      const { zona, soggetto, t } = evento;
      const risposta = REGOLE[stato.modo][zona][soggetto];
      const chi = soggetto === 'persona' ? 'Persona' : 'Auto';
      if (risposta === 'ignora') {
        motivo = `${chi} in ${zona}: in modo «${stato.modo}» non interessa.`;
      } else {
        const aperto = stato.episodio;
        const sale = risposta === 'allarme' && aperto?.livello !== 'allarme';
        const episodio: Episodio = {
          ultimo: t,
          livello: aperto?.livello === 'allarme' ? 'allarme' : risposta,
          rilevamenti: (aperto?.rilevamenti ?? 0) + 1,
          zone: [...new Set([...(aperto?.zone ?? []), zona])],
        };
        stato.episodio = episodio;

        if (!aperto || sale) {
          azioni.push({ tipo: risposta, testo: `${chi} in ${zona}.` });
          motivo = `${chi} in ${zona} in modo «${stato.modo}»: ${risposta}.`;
          if (risposta === 'allarme') {
            stato.sirenaFino = t + tempi.sirena;
            azioni.push({ tipo: 'sirena-accesa', testo: `Sirena accesa per ${tempi.sirena} secondi al massimo.` });
          }
        } else {
          azioni.push({ tipo: 'aggiorna', testo: `Stesso episodio: ${episodio.rilevamenti} rilevamenti (${episodio.zone.join(', ')}).` });
          motivo = 'È lo stesso episodio di prima: aggiorno l’avviso, non ne mando un altro.';
        }
      }
    }

    return { stato, azioni, motivo };
  };
}
