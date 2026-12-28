/**
 * La casa: un fondale fotografico e, sopra, chi passa. Le persone sono fotogrammi veri di una
 * camminata, le auto scorrono; ogni figura porta la sua ombra ed è già coperta da ciò che le sta davanti.
 */
import type { Soggetto, Zona } from '../motore.js';
import { CAMMINI, LIVELLI, PUNTI } from './scena-dati.js';

export type Attore = keyof typeof CAMMINI | Exclude<keyof typeof LIVELLI, 'sirena'>;
type Ora = 'notte' | 'giorno';
type Riquadro = readonly number[];
type Presente = { chi: Attore; da: number; esce: number | null; arrivato: () => void; detto: boolean };

/** dal più lontano al più vicino: è l'ordine in cui si disegnano */
const PROFONDITA: Attore[] = ['persona-soggiorno', 'auto-vialetto', 'persona-giardino', 'persona-vialetto', 'persona-strada', 'auto-strada'];
const DURATA: Record<string, number> = { 'auto-strada': 3.6, 'auto-vialetto': 2.6, 'persona-soggiorno': 0.6 };
const PASSEGGIATA = 2.7;
const RESTA = 9;
const W = 2000;
const H = 1250;

export function creaPalco({ fermo, passa }: { fermo: boolean; passa: (z: Zona) => void }) {
  const $ = (s: string) => document.querySelector(s) as HTMLElement;
  const palco = $('#palco');
  const vista = $('#vista');
  const tela = $('#figure') as HTMLCanvasElement;
  const sirena = $('#luce-sirena') as HTMLImageElement;
  const penna = tela.getContext('2d')!;
  const immagini = new Map<string, HTMLImageElement>();
  let momento: Ora = 'notte';
  let presenti: Presente[] = [];
  let giro = 0;
  let fuoco = 0.38;
  let chi: Soggetto = 'persona';

  function carica(nome: string): Promise<HTMLImageElement> {
    let i = immagini.get(nome);
    if (!i) {
      i = new Image();
      i.src = `img/${nome}.webp`;
      immagini.set(nome, i);
    }
    const img = i;
    return img.decode().then(() => img, () => img);
  }
  const pronta = (nome: string) => {
    const i = immagini.get(nome);
    if (!i) void carica(nome).then(chiedi);
    return i?.complete && i.naturalWidth ? i : null;
  };

  /** il cartellino sopra chi passa: di notte e sul telefono si capisce al volo dov’è */
  function targa(testo: string, x: number, y: number) {
    const corpo = Math.min(54, Math.max(30, (13 * W) / (w || W)));
    penna.font = `700 ${corpo}px MPSans, sans-serif`;
    const largo = penna.measureText(testo).width + corpo * 1.1;
    const alto = corpo * 1.55;
    const su = Math.max(8, y - alto - corpo * 0.35);
    penna.fillStyle = '#ffb547';
    penna.beginPath();
    penna.roundRect(x - largo / 2, su, largo, alto, alto / 2);
    penna.moveTo(x - corpo * 0.3, su + alto - 1);
    penna.lineTo(x, su + alto + corpo * 0.35);
    penna.lineTo(x + corpo * 0.3, su + alto - 1);
    penna.fill();
    penna.fillStyle = '#1b1304';
    penna.textAlign = 'center';
    penna.textBaseline = 'middle';
    penna.fillText(testo, x, su + alto / 2 + corpo * 0.05);
  }

  function disegna(t: number) {
    penna.clearRect(0, 0, W, H);
    let ancora = false;
    presenti = presenti.filter((p) => p.esce === null || t - p.esce < 0.6);
    for (const nome of PROFONDITA) {
      for (const p of presenti.filter((q) => q.chi === nome)) {
        const passato = t - p.da;
        const durata = fermo ? 0 : (DURATA[nome] ?? PASSEGGIATA);
        const corsa = durata ? Math.min(1, passato / durata) : 1;
        if (p.esce === null && nome !== 'persona-soggiorno' && passato > (nome === 'auto-strada' ? durata : durata + RESTA)) p.esce = t;
        const entra = fermo ? 1 : Math.min(1, passato / 0.35);
        const esce = p.esce === null ? 1 : Math.max(0, 1 - (t - p.esce) / 0.6);
        penna.globalAlpha = entra * esce;
        if (nome in CAMMINI) {
          const c = CAMMINI[nome as keyof typeof CAMMINI][momento];
          const img = pronta(`passi-${nome}-${momento}`);
          const n = c.length - 1;
          const [sx, sy, w, h, x, y, testa] = c[Math.min(n, Math.floor(corsa * n))] as unknown as [number, number, number, number, number, number, number];
          if (img) {
            penna.drawImage(img, sx, sy, w, h, x, y, w, h);
            targa('Persona', x + testa, y - 14);
          }
        } else {
          const l = LIVELLI[nome as keyof typeof LIVELLI] as { pos: Record<Ora, Riquadro>; da?: Riquadro; a?: Riquadro };
          const img = pronta(`${nome}-${momento}`);
          const [x, y, w, h] = l.pos[momento] as [number, number, number, number];
          let dx = 0;
          let dy = 0;
          if (l.da && l.a && !fermo) {
            // in strada attraversa tutta la scena; nel vialetto arriva e si ferma, rallentando
            const [x0, y0] = l.da as [number, number];
            const [x1, y1] = l.a as [number, number];
            if (nome === 'auto-strada') {
              dx = x0 + (x1 - x0) * corsa;
              dy = y0 + (y1 - y0) * corsa;
              penna.globalAlpha = Math.min(1, corsa * 5, (1 - corsa) * 5);
            } else {
              const freno = 1 - (1 - corsa) ** 3;
              dx = x0 * (1 - freno);
              dy = y0 * (1 - freno);
            }
          }
          if (img) {
            penna.drawImage(img, (x + dx) * W, (y + dy) * H, w * W, h * H);
            if (nome !== 'persona-soggiorno') targa('Auto', (x + dx + w / 2) * W, (y + dy) * H - 6);
          }
        }
        if (!p.detto) {
          p.detto = true;
          p.arrivato();
        }
        if (corsa < 1 || entra < 1 || p.esce !== null) ancora = true;
      }
    }
    penna.globalAlpha = 1;
    return ancora || presenti.length > 0;
  }

  function ciclo() {
    giro = 0;
    if (disegna(performance.now() / 1000)) chiedi();
  }
  function chiedi() {
    if (!giro) giro = requestAnimationFrame(ciclo);
  }

  // ---------------- inquadratura: sul telefono la casa è più larga dello schermo e la vista la segue
  let w = 0;
  let spostato = 0;
  function inquadra() {
    const pw = palco.clientWidth;
    const ph = palco.clientHeight;
    w = Math.max(pw, (ph * W) / H);
    const h = (w * H) / W;
    spostato = Math.min(0, Math.max(pw - w, pw / 2 - fuoco * w));
    vista.style.width = `${w}px`;
    vista.style.height = `${h}px`;
    vista.style.transform = `translate(${spostato}px, ${Math.min(0, (ph - h) * 0.6)}px)`;
  }
  new ResizeObserver(inquadra).observe(palco);

  let presa: { x: number; fuoco: number } | null = null;
  palco.addEventListener('pointerdown', (e) => {
    if (w > palco.clientWidth + 2 && !(e.target as Element).closest('button')) presa = { x: e.clientX, fuoco: -spostato / w + palco.clientWidth / 2 / w };
  });
  addEventListener('pointermove', (e) => {
    if (!presa) return;
    fuoco = presa.fuoco - (e.clientX - presa.x) / w;
    vista.classList.add('a-mano');
    inquadra();
  });
  addEventListener('pointerup', () => { presa = null; vista.classList.remove('a-mano'); });
  addEventListener('pointercancel', () => { presa = null; vista.classList.remove('a-mano'); });

  // ---------------- i punti da toccare
  const NOMI: Record<Zona, string> = { strada: 'In strada', vialetto: 'Sul vialetto', giardino: 'In giardino', soggiorno: 'In soggiorno' };
  const punto = (z: Zona): readonly number[] => (z === 'vialetto' && chi === 'persona' ? [0.372, 0.6] : PUNTI[z]);
  const zone = (Object.keys(NOMI) as Zona[]).map((z) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'zona';
    b.dataset.zona = z;
    b.setAttribute('aria-label', `Fai passare: ${NOMI[z].toLowerCase()}`);
    b.innerHTML = `<i></i><span>${NOMI[z]}</span>`;
    b.addEventListener('click', () => passa(z));
    $('#zone').append(b);
    return b;
  });
  function segna() {
    for (const b of zone) {
      const z = b.dataset.zona as Zona;
      const [x, y] = punto(z) as [number, number];
      b.style.left = `${x * 100}%`;
      b.style.top = `${y * 100}%`;
      b.hidden = chi === 'auto' && (z === 'giardino' || z === 'soggiorno');
    }
  }
  segna();

  const FUOCO: Record<Attore, number> = {
    'persona-strada': 0.36, 'persona-vialetto': 0.38, 'persona-giardino': 0.28, 'persona-soggiorno': 0.3, 'auto-strada': 0.4, 'auto-vialetto': 0.8,
  };

  /** dopo il primo disegno si scaricano in disparte i fotogrammi, così le scene partono senza attese */
  function scorta() {
    const nomi = [...Object.keys(CAMMINI).map((n) => `passi-${n}`), ...Object.keys(LIVELLI)];
    for (const n of nomi) void carica(`${n}-${momento}`);
  }
  if (document.readyState === 'complete') scorta();
  else addEventListener('load', scorta, { once: true });

  return {
    /** si risolve quando la figura compare */
    entra(chi_: Attore): Promise<void> {
      fuoco = FUOCO[chi_];
      inquadra();
      const nome = chi_ in CAMMINI ? `passi-${chi_}-${momento}` : `${chi_}-${momento}`;
      return carica(nome).then(
        () => new Promise<void>((risolvi) => {
          const adesso = performance.now() / 1000;
          // una sola persona e una sola auto alla volta
          const tipo = chi_.split('-')[0]!;
          for (const p of presenti) if (p.chi.startsWith(tipo) && p.esce === null) p.esce = adesso - 0.35;
          presenti.push({ chi: chi_, da: adesso, esce: null, arrivato: risolvi, detto: false });
          chiedi();
        }),
      );
    },
    svuota() {
      presenti = [];
      fuoco = 0.38;
      inquadra();
      chiedi();
    },
    ora(nuova: Ora) {
      momento = nuova;
      for (const id of ['notte', 'giorno']) $(`#base-${id}`).classList.toggle('on', id === nuova);
      const g = $('#base-giorno img') as HTMLImageElement;
      if (nuova === 'giorno' && !g.getAttribute('src')) g.src = `img/base-giorno-${palco.clientWidth * devicePixelRatio > 900 ? 2000 : 1280}.avif`;
      sirena.dataset.ora = nuova;
      if (sirena.getAttribute('src')) sirena.src = `img/sirena-${nuova}.webp`;
      if (document.readyState === 'complete') scorta();
      chiedi();
    },
    soggetto(s: Soggetto) {
      chi = s;
      segna();
    },
    sirena(suona: boolean) {
      if (suona && !sirena.getAttribute('src')) sirena.src = `img/sirena-${momento}.webp`;
      sirena.classList.toggle('su', suona);
    },
    buio() {
      const b = $('#base-buio img') as HTMLImageElement;
      if (!b.getAttribute('src')) b.src = 'img/base-buio-1280.avif';
    },
  };
}
