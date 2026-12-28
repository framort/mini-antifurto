/** La pagina: disegna lo stato e traduce i tocchi in eventi per il motore. */
import { creaMotore, statoIniziale, TEMPI_DI_ESEMPIO, type Evento, type Fonte, type Modo, type Soggetto, type Zona } from '../motore.js';
import { controlla, nuovaSentinella, segnale } from '../sentinella.js';

const decidi = creaMotore();
const adesso = () => performance.now() / 1000;
const $ = <T extends Element = HTMLElement>(selettore: string) => document.querySelector<T & Element>(selettore) as T;
const tutti = (selettore: string) => Array.from(document.querySelectorAll<HTMLElement>(selettore));

let stato = statoIniziale();
let sentinella = nuovaSentinella(adesso());
let corrente = true;
let soggetto: Soggetto = 'persona';

const NOMI: Record<Zona, string> = { strada: 'Strada', vialetto: 'Vialetto', giardino: 'Giardino', soggiorno: 'Soggiorno' };

function scrivi(testo: string, tono: 'calmo' | 'avviso' | 'allarme') {
  const voce = document.createElement('li');
  voce.className = tono;
  const ora = document.createElement('time');
  ora.textContent = new Date().toLocaleTimeString('it-IT');
  voce.append(ora, ` ${testo}`);
  $('#diario').prepend(voce);
  while ($('#diario').children.length > 8) $('#diario').lastElementChild?.remove();
}

function decisione(titolo: string, motivo: string, tono: 'calmo' | 'avviso' | 'allarme') {
  $('#decisione').className = tono;
  $('#titolo').textContent = titolo;
  $('#motivo').textContent = motivo;
}

type SenzaTempo = Evento extends infer E ? (E extends Evento ? Omit<E, 't'> : never) : never;

function invia(evento: SenzaTempo) {
  if (!corrente) {
    decisione('Nessuna reazione', 'Senza corrente il centro non vede e non decide niente. Guarda la sentinella.', 'avviso');
    return;
  }
  const esito = decidi(stato, { ...evento, t: adesso() } as Evento);
  stato = esito.stato;
  const principale = esito.azioni.find((a) => a.tipo !== 'sirena-accesa');
  const tono = esito.azioni.some((a) => a.tipo === 'allarme') ? 'allarme'
    : esito.azioni.some((a) => a.tipo === 'avviso' || a.tipo === 'inserito') ? 'avviso' : 'calmo';

  if (evento.tipo !== 'tempo') {
    const titolo = { allarme: 'Allarme', avviso: 'Avviso', aggiorna: 'Stesso episodio', inserito: 'Inserito', 'sirena-spenta': 'Sirena spenta', 'sirena-accesa': 'Sirena' };
    decisione(principale ? titolo[principale.tipo] : evento.tipo === 'movimento' ? 'Ignorato' : 'Preso nota', esito.motivo, tono);
  } else if (principale) {
    decisione(principale.tipo === 'inserito' ? 'Inserito' : 'Sirena spenta', principale.testo, tono);
  }
  for (const azione of esito.azioni) {
    scrivi(azione.testo, azione.tipo === 'allarme' || azione.tipo === 'sirena-accesa' ? 'allarme' : azione.tipo === 'avviso' ? 'avviso' : 'calmo');
  }
  if (evento.tipo === 'movimento' && esito.azioni.length === 0) scrivi(esito.motivo, 'calmo');
  disegna();
}

function disegna() {
  const t = adesso();
  const suona = corrente && stato.sirenaFino !== null;
  document.body.classList.toggle('sirena', suona);
  document.body.classList.toggle('buio', !corrente);
  $('#conto').textContent = suona ? `Sirena: ${Math.max(0, Math.ceil(stato.sirenaFino! - t))} s` : '';
  for (const b of tutti('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === stato.modo));
  for (const b of tutti('[data-soggetto]')) b.setAttribute('aria-pressed', String(b.dataset.soggetto === soggetto));
  for (const b of tutti('[data-fonte]')) {
    const valore = stato.presenze[b.dataset.fonte as Fonte];
    b.dataset.valore = valore;
    b.querySelector('strong')!.textContent = valore === 'casa' ? 'in casa' : valore === 'fuori' ? 'fuori' : 'non sa';
  }
  $('#spina').textContent = corrente ? 'Stacca la corrente' : 'Ridai la corrente';
  $('#sentinella').className = sentinella.allarmata ? 'allarme' : 'calmo';
  $('#vita').textContent = sentinella.allarmata
    ? 'Nessun segnale: avviso inviato.'
    : `Ultimo segnale ${Math.max(0, Math.floor(t - sentinella.ultimoSegnale))} s fa.`;
}

function passa(zona: Zona) {
  if (soggetto === 'auto' && (zona === 'giardino' || zona === 'soggiorno')) {
    decisione('Qui l’auto non arriva', 'Prova la strada o il vialetto.', 'calmo');
    return;
  }
  const figura = $(`#figura-${soggetto}`);
  const area = $<SVGGElement>(`[data-zona="${zona}"] rect`);
  const x = Number(area.getAttribute('x')), y = Number(area.getAttribute('y'));
  const w = Number(area.getAttribute('width')), h = Number(area.getAttribute('height'));
  figura.animate(
    [
      { transform: `translate(${x + 30}px, ${y + h / 2}px)`, opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { opacity: 1, offset: 0.85 },
      { transform: `translate(${x + w - 30}px, ${y + h / 2}px)`, opacity: 0 },
    ],
    { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1800, easing: 'linear' },
  );
  invia({ tipo: 'movimento', zona, soggetto });
}

for (const g of tutti('[data-zona]')) {
  const zona = g.dataset.zona as Zona;
  g.addEventListener('click', () => passa(zona));
  g.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      passa(zona);
    }
  });
  g.setAttribute('aria-label', `Fai passare in: ${NOMI[zona]}`);
}
for (const b of tutti('[data-soggetto]')) b.addEventListener('click', () => { soggetto = b.dataset.soggetto as Soggetto; disegna(); });
for (const b of tutti('[data-modo]')) b.addEventListener('click', () => invia({ tipo: 'modo', modo: b.dataset.modo as Modo }));
for (const b of tutti('[data-fonte]')) {
  b.addEventListener('click', () => {
    const fonte = b.dataset.fonte as Fonte;
    const giro = { casa: 'fuori', fuori: 'sconosciuto', sconosciuto: 'casa' } as const;
    invia({ tipo: 'presenza', fonte, stato: giro[stato.presenze[fonte]] });
  });
}
$('#spina').addEventListener('click', () => {
  corrente = !corrente;
  scrivi(corrente ? 'Corrente tornata.' : 'Corrente staccata.', corrente ? 'calmo' : 'avviso');
  decisione(
    corrente ? 'Corrente tornata' : 'Corrente staccata',
    corrente ? 'Il centro riparte e ricomincia a dare segni di vita.' : 'Il centro tace. La sentinella, che sta fuori, sta contando.',
    corrente ? 'calmo' : 'avviso',
  );
  disegna();
});

$('#durate').textContent = `sirena ${TEMPI_DI_ESEMPIO.sirena} s, episodio ${TEMPI_DI_ESEMPIO.episodio} s, uscita ${TEMPI_DI_ESEMPIO.uscita} s`;

setInterval(() => {
  const t = adesso();
  const verdetto = corrente ? segnale(sentinella, t) : controlla(sentinella, t);
  sentinella = verdetto.sentinella;
  if (verdetto.avviso) {
    scrivi(`Sentinella: ${verdetto.avviso}`, sentinella.allarmata ? 'allarme' : 'calmo');
    decisione('La sentinella avvisa', verdetto.avviso, sentinella.allarmata ? 'allarme' : 'calmo');
  }
  if (corrente) invia({ tipo: 'tempo' });
  disegna();
}, 500);
disegna();
