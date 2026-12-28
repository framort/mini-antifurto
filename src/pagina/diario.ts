/**
 * Il registro del telefono. Regola: si vede solo ciò che è già successo all'ora mostrata,
 * dal più recente al più vecchio. Guardando di giorno, gli eventi della sera non esistono ancora.
 */
export type Ora = 'notte' | 'giorno';
export type Tono = 'calmo' | 'avviso' | 'allarme';
export type Voce = { s: number; testo: string; tono: Tono };

const alle = (ore: number, minuti: number) => ore * 3600 + minuti * 60;

/** l'orologio inventato di giovedì 26 novembre: da dove parte nelle due viste */
export const PARTENZA: Record<Ora, number> = { notte: alle(23, 14), giorno: alle(15, 42) };

/** secondi dalla mezzanotte; si ferma dopo tre quarti d'ora, così non scavalca il giorno */
export const istante = (ora: Ora, trascorsi: number) => PARTENZA[ora] + Math.min(2700, Math.floor(trascorsi));

/** ciò che era già successo prima di aprire la pagina */
export const PRIMA: readonly Voce[] = [
  { s: alle(18, 42), testo: 'Nina è rientrata', tono: 'calmo' },
  { s: alle(13, 5), testo: 'Qualcuno sul vialetto: era il corriere, ha lasciato il pacco a Marta', tono: 'calmo' },
  { s: alle(7, 58), testo: 'Paolo ha scelto «In casa»', tono: 'calmo' },
];

/** le voci da mostrare; a parità di istante vince l'ultima arrivata */
export function visibili(voci: readonly Voce[], adesso: number, quante = 7): Voce[] {
  return voci
    .map((voce, n) => ({ voce, n }))
    .filter(({ voce }) => voce.s <= adesso)
    .sort((a, b) => b.voce.s - a.voce.s || b.n - a.n)
    .slice(0, quante)
    .map(({ voce }) => voce);
}
