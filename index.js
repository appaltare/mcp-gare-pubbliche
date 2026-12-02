#!/usr/bin/env node
// Server MCP «gare pubbliche»: permette agli assistenti AI (Claude, ChatGPT, Cursor…) di cercare le gare d'appalto
// pubbliche aperte in Italia e i CIG, usando l'API pubblica del Bollettino gare di Appaltare (https://gare.appaltare.com).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE = process.env.GARE_API_URL || "https://gare.appaltare.com/api";
const VERSIONE = "1.0.0";

async function chiama(percorso) {
  const r = await fetch(`${BASE}${percorso}`, { headers: { "User-Agent": `mcp-gare-pubbliche/${VERSIONE}` } });
  const corpo = await r.json().catch(() => ({ errore: `Risposta non valida (HTTP ${r.status})` }));
  if (!r.ok) throw new Error(corpo.errore || `Errore HTTP ${r.status}`);
  return corpo;
}

// punto delle migliaia anche a 4 cifre (Intl it-IT scrive «5000»)
const num = (v) => Math.round(v ?? 0).toLocaleString("it-IT").replace(/^(-?\d)(\d{3})$/, "$1.$2");
const euro = (v) => (v ? `${num(v)} €` : "importo non indicato");
const data = (iso) => (iso ? new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }) : "—");
const testo = (t) => ({ content: [{ type: "text", text: t }] });
const errore = (e) => ({ content: [{ type: "text", text: `Errore: ${e.message}` }], isError: true });

function rigaGara(g, i) {
  return [
    `${i + 1}. ${g.titolo}`,
    `   Ente: ${g.ente ?? "—"}${g.comune ? ` (${g.comune})` : ""}${g.regione ? `, ${g.regione}` : ""}`,
    `   Importo: ${euro(g.importo)} · Scadenza: ${data(g.scadenza)}${g.settore ? ` · Settore: ${g.settore}` : ""}${g.soa?.length ? ` · SOA: ${g.soa.join(", ")}` : ""}`,
    `   Scheda: ${g.url} (id ${g.id})`,
  ].join("\n");
}

const server = new McpServer({ name: "gare-pubbliche", version: VERSIONE });

server.registerTool(
  "cerca_gare",
  {
    title: "Cerca gare d'appalto aperte",
    description:
      "Cerca le gare d'appalto pubbliche ancora aperte in Italia (dati aggiornati ogni giorno dai portali ufficiali). " +
      "Filtri combinabili: parole chiave, regione, settore, categoria SOA. Risultati in ordine di scadenza.",
    inputSchema: {
      parole: z.string().max(80).optional().describe("Parole da cercare nel titolo, nella descrizione o nell'ente (es. «manutenzione strade», «mensa scolastica»)"),
      regione: z.string().optional().describe("Regione italiana, per nome o slug (es. «Lombardia», «emilia-romagna»)"),
      settore: z.string().optional().describe("Slug del settore (vedi lo strumento elenco_settori), es. «lavori-edili», «pulizia-sanificazione»"),
      soa: z.string().optional().describe("Categoria SOA richiesta, es. «OG1», «OS28»"),
      pagina: z.number().int().min(1).max(100).optional().describe("Pagina dei risultati (20 per pagina)"),
    },
  },
  async ({ parole, regione, settore, soa, pagina }) => {
    try {
      const p = new URLSearchParams();
      if (parole) p.set("q", parole);
      if (regione) p.set("regione", regione);
      if (settore) p.set("settore", settore);
      if (soa) p.set("soa", soa);
      p.set("pagina", String(pagina ?? 1));
      p.set("per_pagina", "20");
      const r = await chiama(`/gare?${p}`);
      if (!r.gare.length) return testo("Nessuna gara aperta trovata con questi filtri. Prova con meno parole o senza regione.");
      const inizio = (r.pagina - 1) * r.per_pagina;
      return testo(
        `${num(r.totale)} gare aperte trovate (pagina ${r.pagina}).\n\n${r.gare.map((g, i) => rigaGara(g, inizio + i)).join("\n\n")}\n\n` +
          "Fonte: Bollettino gare di Appaltare (gare.appaltare.com). Per partecipare fa fede il bando sul portale dell'ente.",
      );
    } catch (e) {
      return errore(e);
    }
  },
);

server.registerTool(
  "dettaglio_gara",
  {
    title: "Dettaglio di una gara",
    description: "Scheda completa di una gara aperta: ente, importo, scadenza, CIG, CPV, procedura, RUP, riassunto, link al bando ufficiale.",
    inputSchema: { id: z.string().uuid().describe("Identificativo della gara (campo «id» restituito da cerca_gare)") },
  },
  async ({ id }) => {
    try {
      const g = await chiama(`/gara/${id}`);
      return testo(
        [
          g.titolo,
          `Ente: ${g.ente ?? "—"}${g.comune ? ` (${g.comune})` : ""}${g.regione ? `, ${g.regione}` : ""}`,
          `Importo: ${euro(g.importo)}`,
          `Scadenza offerte: ${data(g.scadenza)}${g.scaduta ? " (scaduta)" : ""}`,
          g.cig && `CIG: ${g.cig}`,
          g.cpv && `CPV: ${g.cpv}${g.cpv_descrizione ? ` – ${g.cpv_descrizione}` : ""}`,
          g.procedura && `Procedura: ${g.procedura}`,
          g.criterio && `Criterio: ${g.criterio}`,
          g.rup && `RUP: ${g.rup}`,
          g.soa?.length && `Categorie SOA indicate: ${g.soa.join(", ")}`,
          g.riassunto && `\nIn breve: ${g.riassunto}`,
          g.bando_ufficiale && `\nBando ufficiale: ${g.bando_ufficiale}`,
          `Scheda: ${g.url}`,
          `\n${g.nota}`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    } catch (e) {
      return errore(e);
    }
  },
);

server.registerTool(
  "cerca_cig",
  {
    title: "Cerca per CIG",
    description: "Dato un CIG (Codice Identificativo Gara, 10 caratteri) restituisce la gara aperta oppure l'esito dell'aggiudicazione (base d'asta, importo aggiudicato, ribasso).",
    inputSchema: { cig: z.string().regex(/^[A-Za-z0-9]{10}$/).describe("Il CIG, es. «B123456789»") },
  },
  async ({ cig }) => {
    try {
      const r = await chiama(`/cig/${cig.toUpperCase()}`);
      if (r.tipo === "gara_aperta") return testo(`Gara aperta con CIG ${r.cig}:\n${rigaGara(r, 0)}\nUsa dettaglio_gara con id ${r.id} per la scheda completa.`);
      return testo(
        [
          `Esito della gara CIG ${r.cig}`,
          r.oggetto && `Oggetto: ${r.oggetto}`,
          r.ente && `Stazione appaltante: ${r.ente}`,
          r.tipo_contratto && `Tipo di contratto: ${r.tipo_contratto}`,
          `Base d'asta: ${euro(r.base_asta)} · Aggiudicato: ${euro(r.importo_aggiudicato)}${r.ribasso_percentuale ? ` · Ribasso: ${r.ribasso_percentuale}%` : ""}`,
          r.data_aggiudicazione && `Aggiudicata il ${data(r.data_aggiudicazione)}`,
          r.rup && `RUP: ${r.rup}`,
          `Scheda: ${r.url}`,
          `Fonte: ${r.fonte}`,
        ]
          .filter(Boolean)
          .join("\n"),
      );
    } catch (e) {
      return errore(e);
    }
  },
);

server.registerTool(
  "numeri_gare",
  {
    title: "Numeri delle gare aperte",
    description: "Quante gare pubbliche sono aperte oggi in Italia, nuove nelle ultime 24 ore, in scadenza entro 7 giorni, per regione, settore e categoria SOA.",
    inputSchema: {},
  },
  async () => {
    try {
      const n = await chiama("/numeri");
      const regioni = n.per_regione.slice(0, 10).map((r) => `${r.regione}: ${num(r.n)}`).join(", ");
      const settori = n.per_settore.slice(0, 8).map((s) => `${s.nome}: ${num(s.n)}`).join(", ");
      return testo(
        `Gare pubbliche aperte in Italia: ${num(n.gare_aperte)} (aggiornato ${data(n.aggiornato)}).\n` +
          `Nuove nelle ultime 24 ore: ${num(n.nuove_ultime_24_ore)} · Scadono entro 7 giorni: ${num(n.scadono_entro_7_giorni)}\n` +
          `Valore dichiarato delle ${num(n.gare_con_importo)} gare con importo: ${n.valore_leggibile}\n` +
          `Regioni con più gare: ${regioni}\nSettori: ${settori}\nFonte: ${n.url}`,
      );
    } catch (e) {
      return errore(e);
    }
  },
);

server.registerTool(
  "elenco_settori",
  { title: "Settori disponibili", description: "Elenco dei settori (slug e nome) da usare nel filtro «settore» di cerca_gare.", inputSchema: {} },
  async () => {
    try {
      const s = await chiama("/settori");
      return testo(s.map((x) => `${x.slug} — ${x.nome}: ${x.comprende}`).join("\n"));
    } catch (e) {
      return errore(e);
    }
  },
);

await server.connect(new StdioServerTransport());
