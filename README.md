# MCP gare pubbliche

**Server MCP (Model Context Protocol) per cercare le gare d'appalto pubbliche aperte in Italia** direttamente da Claude,
ChatGPT, Cursor e dagli altri assistenti AI che supportano MCP.

Chiedi all'assistente cose come:

- «Quali gare di manutenzione strade sono aperte in Lombardia?»
- «Gare con categoria SOA OG3 in Campania che scadono questo mese»
- «Cosa sappiamo del CIG B123456789? Chi l'ha vinta e con che ribasso?»
- «Quante gare pubbliche sono aperte oggi in Italia, regione per regione?»

I dati vengono dal [Bollettino gare di Appaltare](https://gare.appaltare.com/?utm_source=github&utm_medium=repo&utm_campaign=mcp):
migliaia di gare aperte raccolte ogni giorno dai portali ufficiali (ANAC, TED, MEPA, piattaforme regionali, albi dei comuni),
senza doppioni, più lo storico degli esiti per CIG. **Gratis, nessuna chiave API.**

## Strumenti

| Strumento | Cosa fa |
|---|---|
| `cerca_gare` | Cerca le gare aperte per parole, regione, settore e categoria SOA, in ordine di scadenza |
| `dettaglio_gara` | Scheda completa: ente, importo, scadenza, CIG, CPV, procedura, RUP, riassunto, link al bando |
| `cerca_cig` | Dato un CIG: la gara aperta oppure l'esito (base d'asta, importo aggiudicato, ribasso) |
| `numeri_gare` | Quante gare sono aperte oggi, nuove in 24 ore, in scadenza, per regione e settore |
| `elenco_settori` | I settori da usare nel filtro di `cerca_gare` |

## Installazione

Serve [Node.js](https://nodejs.org/) 18 o successivo.

### Claude Desktop

Nel file di configurazione (`claude_desktop_config.json`, da *Impostazioni → Sviluppatore → Modifica configurazione*):

```json
{
  "mcpServers": {
    "gare-pubbliche": {
      "command": "npx",
      "args": ["-y", "github:appaltare/mcp-gare-pubbliche"]
    }
  }
}
```

Riavvia Claude Desktop: tra gli strumenti compare «gare-pubbliche».

### Claude Code

```bash
claude mcp add gare-pubbliche -- npx -y github:appaltare/mcp-gare-pubbliche
```

### Cursor, Windsurf e altri client MCP

Stessa configurazione di Claude Desktop: comando `npx`, argomenti `-y github:appaltare/mcp-gare-pubbliche`.

### Senza MCP: l'API JSON

Lo stesso dato è disponibile come API JSON pubblica, utile anche per le GPT personalizzate di ChatGPT (Actions):

| Indirizzo | Risposta |
|---|---|
| `https://gare.appaltare.com/api/gare?q=&regione=&settore=&soa=&pagina=&per_pagina=` | gare aperte (max 50 per pagina) |
| `https://gare.appaltare.com/api/gara/<id>` | scheda di una gara |
| `https://gare.appaltare.com/api/cig/<CIG>` | gara aperta o esito per CIG |
| `https://gare.appaltare.com/api/numeri` | numeri per regione, settore e SOA |
| `https://gare.appaltare.com/api/settori` · `/api/regioni` | valori ammessi nei filtri |

## Note sui dati

- Sono pubblicazioni ufficiali degli enti: **per partecipare fa fede il bando** sul portale della stazione appaltante (link in ogni scheda).
- Riassunto, settore e categorie SOA sono letti dall'AI di Appaltare dal testo della gara: verificali sempre nel disciplinare.
- Aggiornamento più volte al giorno; le gare scadute escono dalle ricerche.

## Appaltare

[Appaltare](https://appaltare.com/?utm_source=github&utm_medium=repo&utm_campaign=mcp) è la piattaforma italiana per trovare le gare
pubbliche e preparare la documentazione con l'AI: avvisi gratuiti ogni mattina con le gare del tuo settore e, con i piani,
il Motore Analisi Gare che legge bando, disciplinare e capitolato e prepara 7 documenti, dal Go/No Go al pacchetto gara.

Altri progetti: [Awesome Appalti Pubblici](https://github.com/appaltare/awesome-appalti-pubblici) ·
[Strumenti PDF per le gare](https://github.com/appaltare/strumenti-pdf-gare-appalto) ·
[Dataset gare pubbliche](https://github.com/appaltare/dataset-gare-pubbliche)

Se ti è utile, lascia una ⭐.

## Licenza

Codice con licenza [MIT](LICENSE). Dati: Bollettino gare di Appaltare, citare la fonte.
