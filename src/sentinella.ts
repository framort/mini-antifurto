/**
 * La sentinella sta FUORI dall'impianto e ascolta solo un segnale di vita.
 *
 * Un antifurto spento e uno tranquillo, visti da fuori, sono uguali: per
 * distinguerli serve qualcuno che si accorga quando il segnale non arriva più.
 */

/** Secondi di silenzio tollerati (valore di esempio). */
export const SILENZIO_DI_ESEMPIO = 6;

export type Sentinella = { ultimoSegnale: number; allarmata: boolean };
export type Verdetto = { sentinella: Sentinella; avviso: string | null };

export const nuovaSentinella = (t: number): Sentinella => ({ ultimoSegnale: t, allarmata: false });

export function segnale(s: Sentinella, t: number): Verdetto {
  return {
    sentinella: { ultimoSegnale: t, allarmata: false },
    avviso: s.allarmata ? 'L’impianto è tornato a rispondere.' : null,
  };
}

export function controlla(s: Sentinella, t: number, silenzio = SILENZIO_DI_ESEMPIO): Verdetto {
  if (s.allarmata || t - s.ultimoSegnale <= silenzio) return { sentinella: s, avviso: null };
  // Un solo avviso: resta allarmata finché il segnale non torna.
  return { sentinella: { ...s, allarmata: true }, avviso: 'L’impianto non dà segni di vita: controlla corrente e rete.' };
}
