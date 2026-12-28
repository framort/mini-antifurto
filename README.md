# mini-antifurto

**Il cuore di un antifurto intelligente, in piccolo e simulato.**

## [▶ Provalo nel browser](https://framort.github.io/mini-antifurto/)

[![La pagina di prova durante un allarme](immagini/pagina-allarme.png)](https://framort.github.io/mini-antifurto/)

Fai passare una persona o un’auto davanti a una casa disegnata, cambia modo, stacca la corrente. La pagina dice cosa decide e **perché**.

> Zone, regole, tempi e soglie sono inventati, di esempio. Non descrivono nessun impianto vero.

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
| [`src/pagina/app.ts`](src/pagina/app.ts) | Disegna lo stato e traduce i tocchi in eventi |

## In locale

Serve Node 24 o più recente.

```bash
npm ci
npm test
npm run avvia      # poi apri http://127.0.0.1:4173
```

## Il progetto vero

Questo è un esempio scritto da zero. L’antifurto completo da cui nasce l’idea è raccontato in [MP-Security](https://github.com/framort/mp-security).

## Licenza

MIT. Scritto da [Francesco Mortillaro](https://mp-software.org).
