// ==UserScript==
// @name         LinkedIn – Mostra RAL dell'offerta
// @namespace    https://github.com/icopot/dimmi-la-ral
// @version      1.0.0
// @description  Cerca la retribuzione nel testo dell'annuncio e la mostra in un pulsante dopo "Segnala (auto)" (es. "RAL 30 - 33k"). Se non la trova scrive "RAL NA" e colora di rosso "Segnala (auto)".
// @author       icopot
// @match        *://*.linkedin.com/jobs/*
// @run-at       document-idle
// @grant        none
// @license      MIT
// @noframes
// ==/UserScript==

/*
 * Derivato da "LinkedIn – Segnala offerta di lavoro" di raizer88 (MIT):
 * https://github.com/raizer88/fai-impazzire-hr
 *
 * Cosa mostra il pulsante
 * -----------------------
 *   RAL 30 - 33k       fascia annua
 *   RAL 36,9k          importo annuo singolo
 *   RAL max 40k        "fino a 40.000 €"
 *   RAL 1.800€/mese    importo mensile
 *   RAL 30 - 35k?      importo trovato, ma il contesto non è chiaro
 *   RAL NA             nessun importo nell'annuncio ("Segnala (auto)" diventa
 *                      rosso); le paghe orarie non vengono considerate
 *   …                  annuncio ancora in caricamento
 *   ?                  descrizione non trovata: lo script non sa dire nulla, quindi
 *                      NON colora "Segnala (auto)"
 *
 * Passando il mouse si legge la frase da cui viene l'importo; cliccando, la
 * pagina scorre fino a quel punto.
 *
 * Lo script funziona anche senza quello della segnalazione: in quel caso il
 * pulsante compare subito dopo "Salva". Non fa richieste di rete e non salva
 * nulla.
 *
 * Dove compare: /jobs/view/…, /jobs/search/…, /jobs/search-results/… e
 * /jobs/collections/…, mai dentro finestre o popup.
 *
 * Cronologia:
 *  v1.0.0 — prima versione.
 */

(function () {
  'use strict';

  // ----------------------------- configurazione -----------------------------
  const PREFISSO = 'RAL ';             
  const TESTO_ASSENTE = 'NA';
  const ROSSO = '#e30022';
  const VERDE = '#01754f';
  const VERDE_SCURO = '#004c33';
  const BLU = '#0a66c2';
  const ATTESA_MAX = 12000;            // ms prima di arrendersi e mostrare "?"

  const BTN_ID = 'tm-li-ral-btn';
  const WRAP_ID = 'tm-li-ral-wrap';
  // ID usati dallo script "Segnala offerta di lavoro"
  const SEGNALA_BTN_ID = 'tm-li-segnala-btn';
  const SEGNALA_WRAP_ID = 'tm-li-segnala-wrap';
  const SEGNALA_PANEL_ID = 'tm-li-segnala-panel';

  // Solo dove c'è un annuncio aperto. Restano fuori /jobs/ (home), avvisi,
  // preferenze, candidature salvate e il percorso di candidatura (…/apply/).
  const PAGINE = /^\/jobs\/(?:view\/(?!.*\/apply(?:\/|$))|(?:search|search-results|collections)(?:\/|$))/;
  // Finestre e popup: anche lì può esserci un "Salva" (es. "Salvare questa
  // candidatura?"), ma non è quello dell'annuncio.
  const POPUP = 'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], [popover], .artdeco-modal';

  // ======================= INIZIO ANALISI DEL TESTO =========================
  const VALUTA = '(?:€|(?<![a-z])(?:euros?|eur|gbp|usd|chf)(?![a-z])|£|\\$)';
  const MIGLIAIA = '(?:k|mila)(?![a-zà-ù])';
  // 30.000 | 30,000 | 30 000 | 30'000 | 36.906,87 | 40.0000 (refuso) | 30000 | 30,5
  const NUMERO =
    "(?:\\d{1,3}(?:(?:[ ']\\d{3}|[.,]\\d{3,4})(?!\\d))+(?:[.,]\\d{1,2}(?!\\d))?|\\d+(?:[.,]\\d{1,2}(?!\\d))?)";
  // Gruppi: 1 k prima della valuta, 2 valuta, 3 k dopo la valuta, 4 numero,
  //         5 k/mila, 6 valuta dopo
  const IMPORTO =
    '(?:(?:(k)\\s?)?(' + VALUTA + ')\\s?[.:]?\\s{0,2}(?:(k)\\s)?|(?<![\\w.,]))' +
    '(' + NUMERO + ')(?![\\d])(?:\\s?(' + MIGLIAIA + '))?(?:\\s{0,2}(' + VALUTA + '))?';

  // Parole ammesse tra il primo importo e il separatore: "30.000 € lordi annui - …"
  const RIEMPITIVO =
    "(?:\\s*(?:lord[ioae]|nett[ioae]|annu[ioae]|annuali|gross|ral|al mese|mensili|all'anno|" +
    'per (?:year|annum|month)|/\\s?(?:anno|yr|year|mese|month|mo)(?![a-z])))*';
  const SEPARATORE =
    '\\s*(?:-|/|÷|~|>|max\\.?(?=\\s)|(?<![a-zà-ù])(?:(?:e )?(?:fino|sino) ad?|up to|to|and|ad?|ai|ed?|o|bis)(?![a-zà-ù]))' +
    '\\s*(?:(?:max\\.?|massimo|i|gli)\\s+)?';

  // Dopo un numero "nudo" queste parole dicono che non è denaro.
  const NON_DENARO =
    /^\s?(?:%|°|\+?\s?(?:ore|hours?|hrs?|h|giorn[io]|days?|gg|ann[io]|years?|mes[ie]|months?|mensilit|settiman|weeks?|person[ae]|dipendenti|employees|collaborator|client[ie]|customers|utenti|users|negozi|sedi|paesi|countries|km|mq|ticket|buoni)(?![a-z]))/i;
  const MILIONI = /^\s?(?:m|mln|mio|milion[ei]|million|mld|miliard[oi]|bn|billion|b)(?![a-zà-ù])/i;

  const CHIAVE =
    /\bral\b|retribu|stipend|salar|compens[oi]\b|compensation|remunera|rimunera|\bpaga\b|\bpay\b|\bwages?\b|\bote\b|\bctc\b|trattamento economico|offerta economica|proposta economica|pacchetto economico|(?:range|fascia) economic[ao]|condizioni economiche|economic (?:package|offer)|\bpackage\b|gehalt|salaire|rimborso spese|indennit/gi;
  const CHIAVE_DEBOLE =
    /\blord[ioae]\b|\bannu[ioae]\b|\bannual\b|\bgross\b|per (?:year|annum)|\/\s?(?:anno|yr|year)\b|all'anno|\bccnl\b|inquadramento|livello|offriamo|we offer|si offre|contratto|indeterminato/gi;
  // Importi che non sono la retribuzione.
  const ESCLUSI =
    /fatturat|ricav[io]|revenue|turnover|budget|capitale|finanziament|funding|investiment|investment|welfare|buon[io] pasto|\bticket|voucher|flexible benefit|fringe|referral|formazione|training|polizza|assicura|insurance|risparmi|saving|progett[io]|project|montepremi|donazion|\bstima\b|stimat|estimated/gi;
  // Parte variabile: accettata solo con riserva ("?").
  const VARIABILE = /bonus|\bpremi[oa]?\b|\bmbo\b|variabile|incentiv|provvigion|commission|sign[- ]?on/gi;
  const ESCLUSI_DOPO =
    /^\s*(?:lord[ioae]\s+|annu[ioae]\s+)*(?:(?:di|in|of|come|as|per)\s+(?:\S+\s+)?(?:fatturat|ricav|revenue|turnover|budget|welfare|buoni|bonus|premi|mbo|formazione|training|investiment|investment|incentiv|provvigion|variabil)|welfare|sign[- ]?on)/i;

  const MESE = /(?:\/|al|per|a)\s?(?:mese|month|mo)\b|\bmensil[ei]\b|\bmonthly\b/i;
  const GIORNO = /(?:\/|al|per)\s?(?:giorno|day|gg)\b|\bgiornalier[aeio]\b|\bdaily\b/i;

  function normalizza(testo) {
    return String(testo || '')
      .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
      .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '')
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/[\u2018\u2019\u00b4`]/g, "'")
      .replace(/\bR\.\s?A\.\s?L\b\.?/gi, 'RAL')
      .replace(/\r/g, '')
      .replace(/[ \t]+/g, ' ');
  }

  function leggiNumero(s) {
    const t = s.replace(/[ ']/g, '.');
    const m = /^(\d{1,3})((?:[.,]\d{3,4})+)(?:[.,](\d{1,2}))?$/.exec(t);
    if (m) {
      // slice(0, 3): "40.0000" è un refuso per 40.000
      const gruppi = m[2].split(/[.,]/).filter(Boolean).map((g) => g.slice(0, 3)).join('');
      return parseFloat(m[1] + gruppi + '.' + (m[3] || '0'));
    }
    return parseFloat(t.replace(',', '.'));
  }

  function simbolo(v) {
    const s = (v || '').toLowerCase();
    if (s === '£' || s === 'gbp') return '£';
    if (s === '$' || s === 'usd') return '$';
    if (s === 'chf') return 'CHF';
    return s ? '€' : '';
  }

  function importoIn(testo, pos, sticky) {
    const re = new RegExp(IMPORTO, sticky ? 'iy' : 'ig');
    re.lastIndex = pos;
    const m = re.exec(testo);
    if (!m) return null;
    const fine = m.index + m[0].length;
    const dopo = testo.slice(fine, fine + 20);
    const valuta = simbolo(m[2] || m[6]);
    const k = !!(m[1] || m[3] || m[5]);
    return {
      inizio: m.index, fine, valuta, k,
      n: leggiNumero(m[4]),
      scarta: MILIONI.test(dopo) || (!valuta && NON_DENARO.test(dopo)) || /^\s?%/.test(dopo),
    };
  }

  function ultimaPosizione(re, testo) {
    let pos = -1;
    for (const m of testo.matchAll(re)) pos = m.index;
    return pos;
  }

  function fmtMigliaia(v) {
    return String(Math.round(v / 100) / 10).replace('.', ',');
  }
  function fmtIntero(v) {
    const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
    return s.replace(/^(\d+)(\d{3})(?=,|$)/, '$1.$2');
  }

  function valutaImporto(riga, rigaPrima, a, b) {
    const inizio = a.inizio;
    const fine = b ? b.fine : a.fine;
    const val = a.valuta || (b && b.valuta) || '';
    let lo = a.n * (a.k ? 1000 : 1);
    let hi = b ? b.n * (b.k ? 1000 : 1) : null;

    // "30-35k", "30/35.000 €", "30k-35": l'unità vale per entrambi.
    if (b) {
      if (!a.k && lo < 1000 && hi >= 10000) lo *= 1000;
      else if (!b.k && hi < 1000 && lo >= 10000) hi *= 1000;
    }

    let prima = riga.slice(Math.max(0, inizio - 110), inizio);
    // Titoletto su una riga a sé: "Retribuzione" e sotto "30.000 - 35.000 €".
    if (prima.trim().length < 25 && rigaPrima) prima = rigaPrima.slice(-70) + ' : ' + prima;
    const dentro = riga.slice(inizio, fine);
    const dopo = riga.slice(fine, fine + 50);
    const dopoCorto = dopo.slice(0, 22);
    const frase = prima.split(/[;+•|]|\.\s|,\s|\)\s/).pop();

    if (ESCLUSI_DOPO.test(dopo)) return null;
    const pChiave = ultimaPosizione(CHIAVE, frase);
    if (ultimaPosizione(ESCLUSI, frase) > pChiave) return null;
    const variabile = ultimaPosizione(VARIABILE, frase) > pChiave;

    const chiavePrima = ultimaPosizione(CHIAVE, prima);
    const vicina = chiavePrima >= 0 && prima.length - chiavePrima <= 50;
    const chiaveDopo = /^[^.;\n]{0,30}?(?:\bral\b|retribu|stipend|salar|compensation)/i.test(dopo);
    const deboleDopo = ultimaPosizione(CHIAVE_DEBOLE, dentro + dopo.slice(0, 30)) >= 0;
    const debole = deboleDopo || ultimaPosizione(CHIAVE_DEBOLE, prima) >= 0;

    const contestoPeriodo = frase.slice(-45) + ' ' + dentro + ' ' + dopoCorto;
    const soloDopo = dentro + ' ' + dopoCorto;
    const tetto = !b && /(?:(?:fino|sino) ad?|\bmax\.?|\bmassim[oa]|\bentro i?|\bup to)\s*$/i.test(prima);
    const ok = (min, max) => lo >= min && lo <= max && (hi === null || (hi >= min && hi <= max));
    const fascia = (f) => (hi !== null && f(hi) !== f(lo) ? f(lo) + ' - ' + f(hi) : (tetto ? 'max ' : '') + f(lo));
    const esito = (testo, punti, incerto) => ({
      testo: testo + (incerto ? '?' : ''), punti, incerto: !!incerto, inizio, fine,
    });

    // --- importo giornaliero o mensile: serve la valuta ---
    if (val && !a.k && !variabile) {
      if (ok(40, 2000) && GIORNO.test(soloDopo)) return esito(fascia(fmtIntero) + val + '/giorno', 5);
      if (ok(300, 9999) && MESE.test(contestoPeriodo)) return esito(fascia(fmtIntero) + val + '/mese', 5);
      if (ok(500, 9999) && vicina) return esito(fascia(fmtIntero) + val, 3);
    }

    // --- "RAL 30-35", "RAL 35": migliaia sottintese ---
    if (!val && !a.k && !(b && b.k) && ok(15, 250)) {
      const ralSubito = /\bral\b[^\d;.]{0,25}$/i.test(frase);
      if (!ralSubito || variabile) return null;
      lo *= 1000;
      if (hi !== null) hi *= 1000;
      return esito(fascia(fmtMigliaia) + 'k', hi !== null ? 6 : 4, hi === null);
    }

    // --- importo annuo ---
    if (!ok(10000, 400000)) return null;
    const denaro = !!val || a.k || !!(b && b.k);
    if (!denaro && !(pChiave >= 0 && frase.length - pChiave <= 60) && !chiaveDopo && !deboleDopo) return null;
    if (!val && chiavePrima < 0 && !chiaveDopo && !deboleDopo) return null;

    let punti = 0;
    if (vicina) punti += 4; else if (chiavePrima >= 0) punti += 2;
    if (chiaveDopo) punti += 4;
    if (debole) punti += 1;
    if (hi !== null) punti += 1;
    if (variabile) {
      if (!punti || chiavePrima < 0 || lo < 18000) return null;
      punti -= 3;
    }
    let incerto = variabile;
    if (chiavePrima < 0 && !chiaveDopo && !deboleDopo) {
      // Importo in valuta senza parole chiave: lo mostro con "?" solo se è una
      // fascia o se la riga contiene praticamente solo quello.
      const rigaBreve = riga.trim().length <= dentro.length + 12;
      if (hi === null && !rigaBreve) return null;
      incerto = true;
    }
    const coda = val && val !== '€' ? ' ' + val : '';
    return esito(fascia(fmtMigliaia) + 'k' + coda, punti, incerto);
  }

  // Restituisce { testo, incerto, frase } oppure null.
  function trovaRetribuzione(testoGrezzo) {
    const righe = normalizza(testoGrezzo).split('\n').map((r) => r.trim()).filter(Boolean);
    const reSep = new RegExp(RIEMPITIVO + SEPARATORE, 'iy');
    let migliore = null;
    righe.forEach((riga, i) => {
      let pos = 0;
      for (;;) {
        const a = importoIn(riga, pos, false);
        if (!a) break;
        pos = a.fine;
        if (a.scarta) continue;
        let b = null;
        reSep.lastIndex = a.fine;
        const s = reSep.exec(riga);
        if (s) {
          b = importoIn(riga, reSep.lastIndex, true);
          if (b) {
            const va = a.n * (a.k ? 1000 : 1);
            const vb = b.n * (b.k ? 1000 : 1);
            const unitaSottintesa =
              (!a.k && va < 1000 && vb >= 10000) ||
              (!b.k && vb < 1000 && va >= 10000 && b.n > va / 1000 && /[-/]/.test(s[0]));
            // "RAL 30.000 e 5.000 di bonus" non è una fascia.
            if (b.scarta || !(vb >= va || unitaSottintesa) || (va >= 10000) !== (vb >= 10000) && !unitaSottintesa) b = null;
          }
        }
        const r = valutaImporto(riga, righe[i - 1] || '', a, b);
        if (b && r) pos = b.fine;
        if (r && (!migliore || r.punti > migliore.punti)) {
          const da = Math.max(0, r.inizio - 70);
          const al = Math.min(riga.length, r.fine + 50);
          migliore = {
            testo: r.testo, incerto: r.incerto, punti: r.punti,
            importo: riga.slice(r.inizio, r.fine).trim(),
            frase: (da ? '…' : '') + riga.slice(da, al).trim() + (al < riga.length ? '…' : ''),
          };
        }
      }
    });
    return migliore;
  }
  // ======================== FINE ANALISI DEL TESTO ==========================

  // -------------------------- lettura della pagina --------------------------
  const norm = (s) =>
    String(s || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

  function isVisible(el) {
    if (!el || !el.isConnected || !el.getClientRects().length) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  // Pulsante "Salva" dell'annuncio (stessi criteri dello script di segnalazione).
  function trovaSalva() {
    return Array.from(document.querySelectorAll('button, a')).find((el) => {
      const text = norm(el.textContent);
      const label = norm(el.getAttribute('aria-label'));
      const ok =
        text === 'salva' || text === 'save' || text === 'salvato' || text === 'saved' ||
        label.indexOf("salva l'offerta") === 0 ||
        label.indexOf('save this job') === 0 || label.indexOf('save job') === 0;
      return ok && isVisible(el) && !el.closest('#' + SEGNALA_PANEL_ID) && !el.closest(POPUP);
    }) || null;
  }

  // Sezione "Informazioni sull'offerta di lavoro" dell'annuncio aperto.
  // Parto dal titolo e salgo finché trovo del testo: così restano fuori la
  // lista dei risultati, gli annunci simili e la presentazione dell'azienda.
  function trovaDescrizione(salva) {
    const titolo = Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"]')).find((el) =>
      /^(?:informazioni sull'(?:offerta(?: di lavoro)?|annuncio)|about the job|about this job)$/.test(norm(el.textContent)) &&
      isVisible(el) && !el.closest(POPUP)
    );
    if (!titolo) return null;
    const minimo = titolo.textContent.length + 30;
    let livello = 0;
    for (let el = titolo.parentElement; el && el !== document.body; el = el.parentElement) {
      livello++;
      if (salva && el.contains(salva)) return null; // testo non ancora caricato
      if (el.textContent.length <= minimo) continue;
      // Troppo in alto: è il testo di un altro riquadro, la descrizione manca ancora.
      const vicino = livello <= 5 || el.querySelector('[data-testid="expandable-text-box"]');
      return vicino ? { titolo, el } : null;
    }
    return null;
  }

  // Testata (titolo, luogo, etichette): LinkedIn a volte mette qui lo stipendio.
  function trovaTestata(salva, titolo) {
    let buono = null;
    for (let el = salva && salva.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.contains(titolo)) return buono;
      buono = el;
    }
    return null;
  }

  // Come innerText, ma legge anche il testo nascosto dietro "…altro".
  function testoDi(radice) {
    let out = '';
    (function visita(nodo) {
      if (nodo.nodeType === Node.TEXT_NODE) { out += nodo.data.replace(/\n/g, ' '); return; }
      if (nodo.nodeType !== Node.ELEMENT_NODE) return;
      if (nodo.tagName === 'BR') { out += '\n'; return; }
      if (/^(?:SCRIPT|STYLE|NOSCRIPT)$/.test(nodo.tagName)) return;
      if (nodo.id === WRAP_ID || nodo.id === BTN_ID || nodo.id === SEGNALA_WRAP_ID) return;
      const blocco = !/^(?:inline|contents)/.test(window.getComputedStyle(nodo).display);
      if (blocco) out += '\n';
      nodo.childNodes.forEach(visita);
      if (blocco) out += '\n';
    })(radice);
    return out;
  }

  // --------------------------------- stato ----------------------------------
  let cacheChiave = null;
  let cacheEsito = null;
  let attesaDa = 0;
  let sezione = null;

  // stato: 'trovata' | 'assente' | 'attesa' | 'ignoto'
  function analizza(salva) {
    const desc = trovaDescrizione(salva);
    sezione = desc && desc.el;
    if (!desc) {
      if (!attesaDa) attesaDa = Date.now();
      return { stato: Date.now() - attesaDa > ATTESA_MAX ? 'ignoto' : 'attesa' };
    }
    attesaDa = 0;
    const testata = trovaTestata(salva, desc.titolo);
    const chiave = desc.el.textContent + '\u0000' + (testata ? testata.textContent.replace(/[^\d€$£]/g, '') : '');
    if (chiave === cacheChiave) return cacheEsito;
    const r = trovaRetribuzione(testoDi(desc.el)) || (testata && trovaRetribuzione(testoDi(testata)));
    cacheChiave = chiave;
    cacheEsito = r ? { stato: 'trovata', r } : { stato: 'assente' };
    console.info('[RalLinkedIn] ' + (r ? r.testo + ' ← ' + r.frase : 'nessuna retribuzione trovata'));
    return cacheEsito;
  }

  // -------------------------------- pulsante --------------------------------
  function vaiAllImporto() {
    if (!sezione || !sezione.isConnected) return;
    const r = cacheEsito && cacheEsito.r;
    let meta = sezione;
    if (r) {
      const cifra = (/\d[\d.,']*/.exec(r.importo) || [''])[0];
      const w = document.createTreeWalker(sezione, NodeFilter.SHOW_TEXT);
      while (cifra && w.nextNode()) {
        if (normalizza(w.currentNode.data).indexOf(cifra) !== -1) { meta = w.currentNode.parentElement; break; }
      }
    }
    meta.scrollIntoView({ behavior: 'smooth', block: r ? 'center' : 'start' });
  }

  function creaPulsante() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = BTN_ID;
    btn.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;' +
      'box-sizing:border-box;margin:0;min-height:32px;padding:4px 12px;border:0;' +
      'border-radius:24px;background:' + VERDE + ';color:#fff;' +
      'font-family:inherit;font-size:100%;font-weight:600;line-height:1.25;' +
      'cursor:pointer;vertical-align:middle;white-space:nowrap;';
    btn.addEventListener('mouseenter', () => { btn.style.background = VERDE_SCURO; });
    btn.addEventListener('mouseleave', () => { btn.style.background = VERDE; });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      vaiAllImporto();
    });
    return btn;
  }

  // Elemento dopo cui mettere il pulsante: "Segnala (auto)" se c'è, altrimenti "Salva".
  function trovaAncora(salva) {
    const segnala = document.getElementById(SEGNALA_WRAP_ID) || document.getElementById(SEGNALA_BTN_ID);
    if (segnala && segnala.isConnected && !segnala.closest(POPUP)) return segnala;
    if (!salva || !salva.parentElement) return null;
    return salva.parentElement.children.length === 1 ? salva.parentElement : salva;
  }

  function posiziona(salva) {
    const ancora = trovaAncora(salva);
    let wrap = document.getElementById(WRAP_ID);
    if (!ancora) {
      if (wrap && wrap.closest(POPUP)) { wrap.remove(); return null; }
      return wrap ? wrap.firstElementChild : null;
    }
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = WRAP_ID;
      wrap.appendChild(creaPulsante());
    }
    if (wrap.previousElementSibling !== ancora) {
      const isSlot = ancora.tagName === 'DIV';
      wrap.className = isSlot ? ancora.className : '';
      wrap.style.cssText = isSlot ? ancora.style.cssText : 'display:inline-block;margin-left:8px;';
      ancora.insertAdjacentElement('afterend', wrap);
    }
    return wrap.firstElementChild;
  }

  function coloraSegnala(rosso) {
    const b = document.getElementById(SEGNALA_BTN_ID);
    if (!b || (b.dataset.ralAssente === '1') === rosso) return;
    b.dataset.ralAssente = rosso ? '1' : '0';
    // "important" serve a vincere sul colore :hover dello script di segnalazione.
    b.style.setProperty('background', rosso ? ROSSO : BLU, rosso ? 'important' : '');
    b.style.setProperty('border-color', rosso ? ROSSO : BLU, rosso ? 'important' : '');
  }

  function aggiorna() {
    if (!PAGINE.test(window.location.pathname)) {
      const w = document.getElementById(WRAP_ID);
      if (w) w.remove();
      return;
    }
    const salva = trovaSalva();
    const btn = posiziona(salva);
    if (!btn) return;
    const { stato, r } = analizza(salva);
    const testo =
      stato === 'trovata' ? PREFISSO + r.testo :
      stato === 'assente' ? PREFISSO + TESTO_ASSENTE :
      stato === 'attesa' ? '…' : '?';
    const titolo =
      stato === 'trovata' ? (r.incerto ? 'Da verificare, contesto poco chiaro: ' : 'Trovato nell\'annuncio: ') + '"' + r.frase + '"' :
      stato === 'assente' ? 'Nessuna retribuzione trovata nel testo dell\'annuncio' :
      stato === 'attesa' ? 'Leggo l\'annuncio…' : 'Descrizione dell\'annuncio non trovata: controlla a mano';
    if (btn.textContent !== testo) btn.textContent = testo;
    if (btn.title !== titolo) {
      btn.title = titolo;
      btn.setAttribute('aria-label', 'Retribuzione: ' + testo + '. ' + titolo);
    }
    coloraSegnala(stato === 'assente');
  }

  // --------------------------------- avvio ----------------------------------
  function aggiornaSicuro() {
    try { aggiorna(); } catch (e) { console.error('[RalLinkedIn]', e); }
  }
  function init() {
    aggiornaSicuro();
    let in_coda = false;
    new MutationObserver(() => {
      if (in_coda) return;
      in_coda = true;
      setTimeout(() => { in_coda = false; aggiornaSicuro(); }, 300);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(aggiornaSicuro, 3000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
