/** La pagina: traduce i tocchi in eventi per il motore e mostra cosa succede, sulla casa e sul telefono. */
import { creaMotore, statoIniziale, TEMPI_DI_ESEMPIO, type Evento, type Fonte, type Modo, type Soggetto, type Zona, type Azione } from '../motore.js';
import { controlla, nuovaSentinella, segnale } from '../sentinella.js';
import { creaPalco, type Attore } from './palco.js';
import { RIQUADRI } from './scena-dati.js';
import { istante, PRIMA, visibili, type Ora, type Tono, type Voce } from './diario.js';

const decidi = creaMotore();
const adesso = () => performance.now() / 1000;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as unknown as T;
const tutti = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));
const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;

type SenzaTempo = Evento extends infer E ? (E extends Evento ? Omit<E, 't'> : never) : never;

let stato = statoIniziale();
let sentinella = nuovaSentinella(adesso());
let corrente = true;
let soggetto: Soggetto = 'persona';
let ora: Ora = 'notte';
let scena = 0; // cambia a ogni scena nuova: ciò che era in programma prima non parte più
let scenaCorrente = '';
let timer: number[] = [];

const palco = creaPalco({ fermo, passa: (zona) => passa(zona) });

const MODI: Record<Modo, string> = { casa: 'In casa', notte: 'Notte', fuori: 'Fuori' };
const DOVE: Record<Zona, string> = { strada: 'in strada', vialetto: 'sul vialetto', giardino: 'in giardino', soggiorno: 'in soggiorno' };
const CHI: Record<Soggetto, string> = { persona: 'Una persona', auto: 'Un’auto' };
const RIPRESE: Record<string, { file: string; nome: string }> = {
  'persona-strada': { file: 'ingresso-persona-strada', nome: 'Ingresso' },
  'persona-vialetto': { file: 'ingresso-persona-vialetto', nome: 'Ingresso' },
  'persona-giardino': { file: 'ingresso-persona-giardino', nome: 'Ingresso' },
  'persona-soggiorno': { file: 'finestra-persona-soggiorno', nome: 'Finestra del soggiorno' },
  'auto-strada': { file: 'ingresso-auto-strada', nome: 'Ingresso' },
  'auto-vialetto': { file: 'vialetto-auto-vialetto', nome: 'Vialetto' },
};

// ------------------------------------------------------------------ orologio inventato: giovedì 26 novembre
const due = (n: number) => String(n).padStart(2, '0');
function orario(secondi = false) {
  const s = istante(ora, adesso());
  return `${due(Math.floor(s / 3600) % 24)}:${due(Math.floor(s / 60) % 60)}${secondi ? `:${due(s % 60)}` : ''}`;
}

// ------------------------------------------------------------------ parole
function verdetto(cosa: string, perche: string, tono: Tono = 'calmo', azione?: { testo: string; fai: () => void }) {
  $('#verdetto').className = `verdetto ${tono}`;
  $('#cosa').textContent = cosa;
  $('#perche').textContent = perche;
  const b = $<HTMLButtonElement>('#azione');
  b.hidden = !azione;
  if (azione) {
    b.textContent = azione.testo;
    b.onclick = azione.fai;
  }
}

const registro: Voce[] = [...PRIMA];
let mostrato = '';
function diario(testo: string, tono: Tono = 'calmo') {
  registro.push({ s: istante(ora, adesso()), testo, tono });
  scriviDiario(true);
}
function scriviDiario(nuova = false) {
  const voci = visibili(registro, istante(ora, adesso()));
  const firma = voci.map((v) => `${v.s}${v.testo}`).join('|');
  if (firma === mostrato) return;
  mostrato = firma;
  $('#diario').replaceChildren(...voci.map((v, i) => {
    const li = document.createElement('li');
    li.className = [nuova && i === 0 ? 'nuovo' : '', v.tono === 'calmo' ? '' : v.tono].join(' ').trim();
    const t = document.createElement('time');
    t.textContent = `${due(Math.floor(v.s / 3600) % 24)}:${due(Math.floor(v.s / 60) % 60)}`;
    const s = document.createElement('span');
    s.textContent = v.testo;
    li.append(t, s);
    return li;
  }));
}

let spegniAvvisi = 0;
function avvisa(titolo: string, testo: string, tono: Tono = 'avviso') {
  clearTimeout(spegniAvvisi);
  for (const id of ['#notifica', '#volante']) {
    const n = $(id);
    n.querySelector('b')!.textContent = titolo;
    n.querySelector(id === '#notifica' ? 'p' : 'span')!.textContent = testo;
    n.classList.toggle('allarme', tono === 'allarme');
    n.classList.add('su');
  }
  spegniAvvisi = window.setTimeout(toglAvvisi, 6500);
}
function toglAvvisi() {
  $('#notifica').classList.remove('su');
  $('#volante').classList.remove('su');
}

// ------------------------------------------------------------------ telecamera del telefono
let ripresa: { file: string; nome: string; tipo?: Soggetto; allarme?: boolean } = { file: 'ingresso-vuota', nome: 'Ingresso' };
let tornaVuota = 0;
function riquadro(el: HTMLElement) {
  const q = RIQUADRI[ripresa.file];
  el.classList.toggle('su', !!q);
  el.classList.toggle('allarme', !!ripresa.allarme);
  if (!q) return;
  const [x, y, w, h] = q as [number, number, number, number];
  Object.assign(el.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
  el.querySelector('em')!.textContent = ripresa.tipo === 'auto' ? 'Auto' : 'Persona';
}
function mostraRipresa() {
  const src = `img/cam-${ripresa.file}-${ora}.webp`;
  const img = $<HTMLImageElement>('#cam-img');
  if (img.getAttribute('src') !== src) img.src = src;
  img.alt = `Telecamera ${ripresa.nome}: ${ripresa.tipo ?? 'nessuno'}`;
  $('#cam-nome').textContent = ripresa.nome;
  riquadro($('#riquadro'));
}
function inquadra(chiave: string | null, tipo?: Soggetto) {
  clearTimeout(tornaVuota);
  const r = chiave ? RIPRESE[chiave] : undefined;
  ripresa = r ? { ...r, tipo } : { file: 'ingresso-vuota', nome: 'Ingresso' };
  mostraRipresa();
  if (r) tornaVuota = window.setTimeout(() => inquadra(null), 11000);
}

// ------------------------------------------------------------------ motore
function invia(evento: SenzaTempo): Azione[] {
  if (!corrente) return [];
  const esito = decidi(stato, { ...evento, t: adesso() } as Evento);
  stato = esito.stato;
  for (const a of esito.azioni) {
    if (a.tipo === 'inserito') {
      diario('Si è inserito da solo: non c’è nessuno', 'avviso');
      avvisa('Impianto inserito', 'Tutte le fonti dicono che siete fuori.');
      verdetto('Si è inserito da solo.', `Portachiavi, sensore e calendario dicevano «fuori» da ${TEMPI_DI_ESEMPIO.uscita} secondi. Ora il soggiorno è protetto.`, 'avviso', {
        testo: 'E se entra qualcuno?',
        fai: () => passa('soggiorno', 'persona'),
      });
    }
    if (a.tipo === 'sirena-spenta') diario(a.testo.replace(/\.$/, ''));
  }
  if (evento.tipo === 'movimento') racconta(evento.zona, evento.soggetto, esito.azioni);
  disegna();
  return esito.azioni;
}

function racconta(zona: Zona, chi: Soggetto, azioni: Azione[]) {
  const titolo = `${chi === 'auto' ? 'Auto' : 'Persona'} ${DOVE[zona]}`;
  const tipo = azioni.find((a) => a.tipo === 'allarme' || a.tipo === 'avviso' || a.tipo === 'aggiorna')?.tipo;
  if (tipo === 'allarme') {
    const prima = stato.episodio!.zone.length > 1 ? 'Prima ti aveva solo avvisato. ' : '';
    const perche = stato.modo === 'fuori' ? 'Non siete in casa' : 'Di notte il giardino è zona protetta';
    ripresa.allarme = true;
    riquadro($('#riquadro'));
    verdetto(`Allarme: ${titolo.toLowerCase()}.`, `${prima}${perche}: suona la sirena, per ${TEMPI_DI_ESEMPIO.sirena} secondi al massimo.`, 'allarme');
    diario(`Allarme: ${titolo.toLowerCase()}`, 'allarme');
    apriPieno(titolo);
    avvisa('Allarme', `${titolo}. Sirena accesa.`, 'allarme');
  } else if (tipo === 'avviso') {
    const perche = chi === 'auto' ? 'Un’auto non fa mai suonare la sirena: ti avvisa e basta.'
      : 'Sul vialetto può arrivare chiunque, anche il corriere: ti avvisa senza svegliare nessuno.';
    verdetto(`Ti avviso: ${titolo.toLowerCase()}.`, perche, 'avviso');
    diario(titolo, 'avviso');
    avvisa(titolo, `${ripresa.nome} · ${orario()}. Nessuna sirena.`);
  } else if (tipo === 'aggiorna') {
    verdetto('È lo stesso episodio.', `${stato.episodio!.rilevamenti} rilevamenti, un avviso solo: aggiorno quello che hai già ricevuto.`, 'avviso');
    diario(`${titolo}, stesso episodio`);
  } else {
    const perche = zona === 'strada' ? 'La strada è di tutti: chi passa non interessa.'
      : chi === 'auto' ? `In modo «${MODI[stato.modo]}» un’auto lì non interessa.`
        : zona === 'soggiorno' ? 'In questo modo chi sta in soggiorno è di casa.' : 'Siete in casa: in giardino ci andate voi.';
    verdetto(`${titolo}: lascio stare.`, perche);
    diario(`${titolo}: ignorato`);
  }
}

// ------------------------------------------------------------------ chi passa
function passa(zona: Zona, chi: Soggetto = soggetto) {
  if (chi === 'auto' && (zona === 'giardino' || zona === 'soggiorno')) {
    verdetto('Lì un’auto non arriva.', 'Prova in strada o sul vialetto.');
    return;
  }
  const chiave = `${chi}-${zona}` as Attore;
  const questa = scena;
  void palco.entra(chiave).then(() => {
    if (questa !== scena) return;
    if (!corrente) {
      verdetto('Nessuno se ne accorge.', 'Senza corrente il centro non vede e non decide niente. Resta la sentinella.', 'avviso');
      return;
    }
    // il riconoscimento arriva un attimo dopo il movimento, e la decisione con lui
    programma(() => {
      inquadra(chiave, chi);
      invia({ tipo: 'movimento', zona, soggetto: chi });
    }, fermo ? 0 : 1100);
  });
}

// ------------------------------------------------------------------ allarme a tutto schermo
function apriPieno(titolo: string) {
  $('#pieno').hidden = false;
  $('#pieno-testo').textContent = `${titolo}. Telecamera: ${ripresa.nome}.`;
  const img = $<HTMLImageElement>('#pieno-img');
  img.src = `img/cam-${ripresa.file}-${ora}.webp`;
  img.alt = `Telecamera ${ripresa.nome}`;
  riquadro($('#pieno-riquadro'));
}
const chiudiPieno = () => { $('#pieno').hidden = true; };

// ------------------------------------------------------------------ stato a schermo
function disegna() {
  const t = adesso();
  const suona = corrente && stato.sirenaFino !== null;
  document.body.classList.toggle('sirena', suona);
  document.body.classList.toggle('buio', !corrente);
  palco.sirena(suona);
  if (!corrente) palco.buio();
  if (!suona) chiudiPieno();
  const resta = suona ? Math.max(0, Math.ceil(stato.sirenaFino! - t)) : 0;
  $('#pieno-conto').textContent = suona ? `Sirena accesa · ancora ${resta} s` : '';

  const casa = $('#stato-casa');
  const tono = !corrente ? 'spento' : suona ? 'allarme' : stato.episodio ? 'avviso' : '';
  casa.className = `stato-casa ${tono}`;
  const testo = !corrente ? 'Senza corrente' : suona ? `Sirena · ${resta} s` : `Modo ${MODI[stato.modo]}`;
  casa.querySelector('span')!.textContent = testo;
  $('#app-stato').textContent = !corrente ? 'Non risponde' : suona ? 'Allarme' : stato.episodio ? 'Movimento' : 'Tutto tranquillo';

  for (const b of tutti('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === stato.modo));
  for (const b of tutti('[data-soggetto]')) b.setAttribute('aria-pressed', String(b.dataset.soggetto === soggetto));
  for (const b of tutti('[data-scenario]:not(.vai)')) b.setAttribute('aria-pressed', String(b.dataset.scenario === scenaCorrente));
  for (const b of tutti('[data-passa]')) (b as HTMLButtonElement).disabled = soggetto === 'auto' && (b.dataset.passa === 'giardino' || b.dataset.passa === 'soggiorno');
  for (const b of tutti('[data-fonte]')) {
    const v = stato.presenze[b.dataset.fonte as Fonte];
    b.dataset.valore = v;
    b.querySelector('strong')!.textContent = v === 'casa' ? 'in casa' : v === 'fuori' ? 'fuori' : 'non sa';
  }
  $('#spina').textContent = corrente ? 'Stacca la corrente' : 'Ridai la corrente';
  $('#sentinella').classList.toggle('allarme', sentinella.allarmata);
  $('#vita').textContent = sentinella.allarmata ? 'Nessun segnale: avviso inviato.' : `Ultimo segnale ${Math.max(0, Math.floor(t - sentinella.ultimoSegnale))} s fa.`;
  $('#orologio').textContent = orario();
  $('#cam-ora').textContent = `26/11 ${orario(true)}`;
}

function setOra(nuova: Ora) {
  ora = nuova;
  document.body.dataset.ora = ora;
  $('#ora-testo').textContent = ora === 'notte' ? 'Guarda di giorno' : 'Guarda di notte';
  palco.ora(ora);
  // di giorno non si dorme: il modo «Notte» torna «In casa»
  if (ora === 'giorno' && stato.modo === 'notte') invia({ tipo: 'modo', modo: 'casa' });
  mostraRipresa();
  scriviDiario();
  disegna();
}

function programma(f: () => void, ms: number) {
  const questa = scena;
  timer.push(window.setTimeout(() => { if (questa === scena) f(); }, ms));
}

function daCapo() {
  scena++;
  for (const t of timer) clearTimeout(t);
  timer = [];
  stato = statoIniziale();
  corrente = true;
  sentinella = nuovaSentinella(adesso());
  scenaCorrente = '';
  palco.svuota();
  inquadra(null);
  chiudiPieno();
  toglAvvisi();
}

function staccaORidai() {
  corrente = !corrente;
  if (!corrente) {
    palco.sirena(false);
    diario('Corrente staccata', 'avviso');
    verdetto('È andata via la corrente.', 'Il centro è spento e non decide più niente. La sentinella, che sta fuori, sta contando.', 'avviso', { testo: 'Ridai la corrente', fai: staccaORidai });
  } else {
    diario('Corrente tornata');
    verdetto('La corrente è tornata.', 'Il centro riparte e ricomincia a dare segni di vita.');
  }
  disegna();
}

const SCENE: Record<string, () => void> = {
  ladro() {
    setOra('notte');
    invia({ tipo: 'modo', modo: 'notte' });
    verdetto('Sono le 23:14. Qualcuno si ferma davanti a casa.', 'Modo Notte. Guarda cosa fa, un passo alla volta.');
    passa('strada', 'persona');
    programma(() => passa('vialetto', 'persona'), fermo ? 2500 : 4300);
    programma(() => passa('giardino', 'persona'), fermo ? 5000 : 9000);
  },
  auto() {
    const modo: Modo = ora === 'notte' ? 'notte' : 'casa';
    invia({ tipo: 'modo', modo });
    verdetto('Arriva un’auto.', `Modo ${MODI[modo]}: vediamo quando ti disturba.`);
    passa('strada', 'auto');
    programma(() => passa('vialetto', 'auto'), fermo ? 2500 : 4600);
  },
  corrente() {
    staccaORidai();
  },
  usciamo() {
    setOra('giorno');
    verdetto('Uscite tutti.', 'Una alla volta, le tre fonti dicono «fuori».');
    (['portachiavi', 'sensore', 'calendario'] as Fonte[]).forEach((fonte, i) =>
      programma(() => {
        invia({ tipo: 'presenza', fonte, stato: 'fuori' });
        contoAllaRovescia();
      }, 700 + i * 900));
  },
};

function contoAllaRovescia() {
  if (stato.vuotaDa === null || stato.giaInserito) return;
  const manca = Math.max(1, Math.ceil(TEMPI_DI_ESEMPIO.uscita - (adesso() - stato.vuotaDa)));
  verdetto(`Fra ${manca} second${manca === 1 ? 'o' : 'i'} si inserisce.`, 'Aspetta un momento prima di farlo: qualcuno potrebbe aver solo dimenticato le chiavi.');
}

// ------------------------------------------------------------------ comandi
for (const b of tutti('[data-scenario]')) {
  b.addEventListener('click', () => {
    const nome = b.dataset.scenario!;
    daCapo();
    scenaCorrente = nome;
    SCENE[nome]!();
    disegna();
    const r = $('#palco').getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.5) $('#palco').scrollIntoView({ behavior: fermo ? 'auto' : 'smooth', block: 'start' });
  });
}
for (const b of tutti('[data-soggetto]')) b.addEventListener('click', () => { soggetto = b.dataset.soggetto as Soggetto; palco.soggetto(soggetto); disegna(); });
for (const b of tutti('[data-passa]')) {
  b.addEventListener('click', () => {
    scenaCorrente = '';
    passa(b.dataset.passa as Zona);
    $('#palco').scrollIntoView({ behavior: fermo ? 'auto' : 'smooth', block: 'start' });
  });
}
for (const b of tutti('[data-modo]')) {
  b.addEventListener('click', () => {
    const modo = b.dataset.modo as Modo;
    if (!corrente) return;
    invia({ tipo: 'modo', modo });
    diario(`Scelto a mano: ${MODI[modo]}`);
    const PERCHE: Record<Modo, string> = {
      casa: 'Siete in casa: ti avvisa solo di chi arriva sul vialetto.',
      notte: 'Dormite: in giardino nessuno deve esserci. Dentro casa vi muovete liberi.',
      fuori: 'Non c’è nessuno: giardino e soggiorno fanno suonare la sirena.',
    };
    verdetto(`Modo ${MODI[modo]}.`, PERCHE[modo]);
  });
}
for (const b of tutti('[data-fonte]')) {
  b.addEventListener('click', () => {
    const fonte = b.dataset.fonte as Fonte;
    const giro = { casa: 'fuori', fuori: 'sconosciuto', sconosciuto: 'casa' } as const;
    if (!corrente) return;
    invia({ tipo: 'presenza', fonte, stato: giro[stato.presenze[fonte]] });
    const fonti = Object.values(stato.presenze);
    if (stato.vuotaDa !== null) contoAllaRovescia();
    else if (fonti.includes('sconosciuto')) verdetto('Nel dubbio non si inserisce.', 'Una fonte non sa rispondere: potrebbe esserci qualcuno.');
    else verdetto('Resta com’è.', 'Almeno una fonte dice che c’è qualcuno: non si inserisce da solo.');
  });
}
$('#spina').addEventListener('click', staccaORidai);
$('#ora').addEventListener('click', () => setOra(ora === 'notte' ? 'giorno' : 'notte'));
$('#sono-io').addEventListener('click', () => {
  chiudiPieno();
  toglAvvisi();
  invia({ tipo: 'modo', modo: 'casa' });
  verdetto('Sirena spenta.', 'Hai detto che sei tu: l’impianto torna in modo In casa.');
});
$('#chiudi').addEventListener('click', chiudiPieno);

$('#durata').textContent = String(TEMPI_DI_ESEMPIO.sirena);

setInterval(() => {
  const t = adesso();
  const v = corrente ? segnale(sentinella, t) : controlla(sentinella, t);
  sentinella = v.sentinella;
  if (v.avviso) {
    diario(`Sentinella: ${sentinella.allarmata ? 'l’impianto non risponde' : 'l’impianto risponde di nuovo'}`, sentinella.allarmata ? 'allarme' : 'calmo');
    if (sentinella.allarmata) {
      verdetto('Se ne accorge qualcun altro.', v.avviso, 'allarme', { testo: 'Ridai la corrente', fai: staccaORidai });
      avvisa('La sentinella', v.avviso, 'allarme');
    } else avvisa('La sentinella', v.avviso);
  }
  if (corrente) {
    invia({ tipo: 'tempo' });
    if (scenaCorrente === 'usciamo' && stato.vuotaDa !== null) contoAllaRovescia();
  }
  disegna();
}, 500);
setOra('notte');
