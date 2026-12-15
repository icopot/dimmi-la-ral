# Dimmi la RAL 💸

> Legge l'annuncio LinkedIn e ti mostra la RAL in un pulsante. Così non devi farlo tu!
>
> Reads the LinkedIn job posting and shows you the salary in a button. So you don't have to!

Uno script per [Tampermonkey](https://www.tampermonkey.net/) che cerca la retribuzione nel testo
dell'annuncio e la scrive accanto a **Candidati** e **Salva**: `RAL 30 - 33k`. Se non c'è, te lo
dice subito: `RAL NA`.

A [Tampermonkey](https://www.tampermonkey.net/) userscript that looks for the salary in the job
posting and shows it next to **Apply** and **Save**: `RAL 30 - 33k` ("RAL" is the Italian term for
gross annual salary). If there isn't one, it tells you right away: `RAL NA`.

Lo script è / The script is [linkedin-mostra-ral.user.js](linkedin-mostra-ral.user.js).

---
<p align="center">
  <img src="esempio-ral.png" alt="Esempio di bottone verde contenente la RAL" width="700">
  <br>
  <em>Esempio di bottone verde contenente la RAL</em>
</p>
---

## 🇮🇹 Italiano

### Com'è nato

L'idea viene da [fai-impazzire-hr](https://github.com/raizer88/fai-impazzire-hr) di
[raizer88](https://github.com/raizer88), lo script che aiuta a segnalare gli annunci senza
trasparenza salariale. Ma per sapere se la RAL manca bisogna prima leggersi tutto l'annuncio:
Dimmi la RAL lo fa al posto tuo.

I due script funzionano bene insieme, ma puoi usare questo anche da solo.

### Cosa mostra

| Nell'annuncio | Nel pulsante |
|---|---|
| `RANGE RAL 30.000€/33.000€` | `RAL 30 - 33k` |
| `Retribuzione Annua Lorda: da €. 36.000 a €. 43.000` | `RAL 36 - 43k` |
| `Gross Annual Salary […] start from €36.906,87` | `RAL 36,9k` |
| `RAL fino a 40.000€` | `RAL max 40k` |
| `Stipendio 1.800€ - 2.200€ al mese` | `RAL 1.800 - 2.200€/mese` |
| Un importo, ma il contesto non è chiaro | `RAL 30 - 35k?` |
| Nessuna retribuzione | `RAL NA` |

Se il pulsante mostra `…`, l'annuncio sta ancora caricando. Se mostra `?`, lo script non è riuscito
a trovare la descrizione.

### Requisiti

- Un browser con l'estensione **Tampermonkey**:
  - **Chrome** (e Chromium): [Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
  - **Firefox**: [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/) (non ancora provato)
- LinkedIn in italiano o in inglese.

### Installazione

1. Installa Tampermonkey dal link qui sopra.
2. Installa lo script con il link diretto:
   **[installa da GitHub](https://raw.githubusercontent.com/icopot/dimmi-la-ral/main/linkedin-mostra-ral.user.js)**.
   In alternativa copia il contenuto del file, crea un nuovo script nella Dashboard di
   Tampermonkey, incolla e salva con Ctrl+S.
3. Se su Chrome lo script non parte, apri i dettagli di Tampermonkey in `chrome://extensions` e
   attiva **"Consenti script utente"** (*Allow user scripts*).

### Uso

1. Apri un annuncio, da solo o dall'elenco dei risultati.
2. Guarda il pulsante verde. Fine.

In più:

- **passa il mouse** sul pulsante per leggere la frase da cui viene l'importo;
- **clicca** per scorrere fino a quel punto dell'annuncio;
- se usi anche fai-impazzire-hr, quando la RAL non c'è il pulsante **⚑ Segnala (auto)** diventa rosso.

### Note e limitazioni

- Compare nelle pagine con un annuncio aperto: `/jobs/view/…`, `/jobs/search/…`,
  `/jobs/search-results/…` e `/jobs/collections/…`.
- **`RAL NA` non vuol dire che l'annuncio sia irregolare.** La retribuzione può essere in
  un'immagine o scritta in un modo che lo script non riconosce. Leggi l'annuncio prima di segnalarlo.
- Le paghe orarie non vengono considerate: un annuncio che indica solo quella risulta `RAL NA`.
- Non invia dati, non salva nulla e non fa richieste di rete: legge solo la pagina che hai davanti.
- LinkedIn cambia spesso il suo HTML, quindi qualcosa potrebbe smettere di funzionare.
- Non è affiliato a LinkedIn né a Tampermonkey; usalo a tua responsabilità.

Hai trovato un annuncio letto male? [Apri una issue](https://github.com/icopot/dimmi-la-ral/issues)
e incolla la frase con la retribuzione.

---

## 🇬🇧 English

### How it started

The idea comes from [fai-impazzire-hr](https://github.com/raizer88/fai-impazzire-hr) by
[raizer88](https://github.com/raizer88), a script that helps you report job postings without pay
transparency. But to know whether the salary is missing, you first have to read the whole posting:
this script does it for you.

The two scripts work well together, but you can also use this one on its own.

### What it shows

| In the posting | In the button |
|---|---|
| `gross annual salary of €29,000` | `RAL 29k` |
| `Salary range: EUR 45,000 to EUR 60,000` | `RAL 45 - 60k` |
| `Salary up to €55k` | `RAL max 55k` |
| An amount, but the context is unclear | `RAL 30 - 35k?` |
| No salary | `RAL NA` |

`…` means the posting is still loading; `?` means the script couldn't find the description.

### Installation

1. Install Tampermonkey for
   [Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) or
   [Firefox](https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/) (Firefox not tested yet).
2. Install the script:
   **[install from GitHub](https://raw.githubusercontent.com/icopot/dimmi-la-ral/main/linkedin-mostra-ral.user.js)**.
   Or copy the file's content into a new script in the Tampermonkey Dashboard and save with Ctrl+S.
3. If the script doesn't run on Chrome, open Tampermonkey's details in `chrome://extensions` and
   enable **"Allow user scripts"**.

### Usage

Open a job posting in LinkedIn (in Italian or English) and look at the green button. Hover over it
to read the sentence the amount comes from, or click it to scroll there. If you also use
fai-impazzire-hr, its **⚑ Segnala (auto)** button turns red when no salary is found.

### Notes and limitations

- **`RAL NA` doesn't mean the posting breaks any rule.** The salary may be in an image or written in
  a way the script doesn't recognise. Read the posting before reporting it.
- Hourly rates are ignored: a posting with only an hourly rate shows `RAL NA`.
- It sends no data, stores nothing and makes no network requests: it only reads the page you have open.
- LinkedIn changes its HTML often, so things may break.
- Not affiliated with LinkedIn or Tampermonkey; use at your own responsibility.

---

MIT License — vedi / see [LICENSE](LICENSE). Basato su / based on
[fai-impazzire-hr](https://github.com/raizer88/fai-impazzire-hr), © raizer88.
