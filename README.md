# mini-antifurto

**Il cuore di un antifurto intelligente, in piccolo e simulato.**

## [▶ Provalo nel browser](https://framort.github.io/mini-antifurto/)

<a href="https://framort.github.io/mini-antifurto/"><img src="immagini/notte.webp" width="100%" alt="La pagina di prova di notte: una persona davanti a casa, la sirena e il telefono in allarme"></a>
<a href="https://framort.github.io/mini-antifurto/"><img src="immagini/giorno.webp" width="100%" alt="La stessa casa di giorno, con un’auto che passa e il telefono tranquillo"></a>

Scegli una scena (arriva una persona, passa un’auto, va via la corrente, usciamo tutti) e guarda la casa, di giorno o di notte. La pagina dice cosa decide e **perché**. Funziona dal telefono, con la tastiera, e senza nessun suono.

*Try it in the browser: a tiny rule engine for a home alarm that tells you why it did what it did.*

> La casa è un render. Zone, regole, tempi e soglie sono inventati, di esempio: non descrivono nessun impianto vero.

## Cosa fa

- **Persona o auto**: un’auto non fa mai suonare la sirena.
- **Modi** casa, notte e fuori, ognuno con le sue regole.
- **Inserimento automatico** solo se tutte le fonti concordano; nel dubbio non inserisce.
- **Un episodio, un avviso**: dieci rilevamenti ravvicinati non diventano dieci notifiche.
- **Sirena con tempo massimo obbligato**: senza un limite valido il motore non parte.
- **Sentinella**: sta fuori dall’impianto e avvisa quando i segnali di vita smettono di arrivare.

## Come funziona

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="immagini/schema-scuro.svg">
  <img src="immagini/schema-chiaro.svg" width="560" alt="Schema: movimenti, presenze e modo entrano nel motore; avviso, sirena e sentinella esterna">
</picture>
</p>

Il motore è una funzione pura, senza dipendenze:

```ts
const decidi = creaMotore();
const { stato, azioni, motivo } = decidi(statoPrima, { tipo: 'movimento', zona: 'giardino', soggetto: 'persona', t: 12 });
```

Non legge orologi e non tocca niente: il tempo arriva dentro l’evento. Per questo ogni situazione si può provare in un test, senza aspettare.

| File | Cosa fa |
|---|---|
| [`src/motore.ts`](src/motore.ts) | Regole, episodio, sirena, inserimento automatico |
| [`src/sentinella.ts`](src/sentinella.ts) | Il controllo dall’esterno |
| [`src/pagina/app.ts`](src/pagina/app.ts) | Scene, telefono e diario: traduce i tocchi in eventi |
| [`src/pagina/palco.ts`](src/pagina/palco.ts) | La casa: livelli, passi, auto, sirena |

## In locale

Serve Node 24 o più recente.

```bash
npm ci
npm test
npm run avvia      # poi apri http://127.0.0.1:4173
```

## Il progetto vero

Questo è un esempio scritto da zero. L’antifurto completo da cui nasce l’idea è raccontato in [MP-Security](https://github.com/framort/mp-security).

## Crediti

La scena è costruita e renderizzata in Blender, con materiali CC0 di [Poly Haven](https://polyhaven.com) e [ambientCG](https://ambientcg.com). Caratteri Source Serif 4 e Source Sans 3 (licenza OFL).

## Licenza

MIT. Scritto da [Francesco Mortillaro](https://mp-software.org).
