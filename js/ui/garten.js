// Bildschirm Garten (Start) nach UI.md Abschnitt 1: Tagesrest, Woche, Szene, Serie, Wochen-Challenges.
// Dazu: Pflanze, Möbel oder Deko antippen (Blatt mit Verschieben, Leveln, Drehen, Verkaufen), der Bewegungsmodus
// (lange drücken, Objekte ziehen und drehen, wie auf dem iPhone-Home-Bildschirm) und die Platzwahl nach einem Kauf
// im Shop (param.platzieren).

import * as L from '../logik.js';
import { zeichneSzene, phaseAus, vorschau, einpassen, feldAusPunkt, punktAusOrt, FELD_PX, erntereif, ERNTE_WARTE_TAGE } from '../szene.js';
import { iso } from '../grafik/hilfen.js';
import { TOEPFE } from '../grafik/toepfe.js';
import { mitTopf } from '../grafik/topfwahl.js';
import { beetErnten, reifImBeet, topfAuswahl, topfKaufenUndSetzen, topfWechseln, topfVon, topfWechselbar, dekoBreite, gewaehlteKategorie, meidbareKategorien, kategorieWaehlen, welk, challengesDerWoche, challengeStatus, freiePlaetze, kaufen, platzieren, moebelSetzen, pflanzeLeveln, verkaufen, raritaetPflanzen, saatPflanzen, saatSeltenheit, ernten, aktiveSaison, saisonKatalog, PREISE_PFLANZEN, PREISE_MOEBEL, PREISE_DEKO, einlagern, lagerPlatzieren, lagerListe, schmuecken, SCHMUCK } from '../spiel.js';
import { PFLANZEN } from '../grafik/pflanzen.js';
import { PFLANZEN2 } from '../grafik/pflanzen2.js';
import { RARITAETEN } from '../grafik/raritaeten.js';
import { MOEBEL } from '../grafik/moebel.js';
import { MOEBEL2 } from '../grafik/moebel2.js';
import { DEKO } from '../grafik/deko.js';
import { DEKO2 } from '../grafik/deko2.js';
import { SAAT } from '../grafik/saat.js';
import { SAISON } from '../grafik/saison.js';
import { el, euro, muenzSvg, svgBox, vorzeichen, tage, kurzDatum, zahl } from './bausteine.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Grafiken aus allen Quellen (SPEC-2): Grundbestand plus Beete, Spaetspiel und Saison
const MOEBEL_ALLE = { ...MOEBEL, ...MOEBEL2 };
const PFLANZEN_ALLE = { ...PFLANZEN, ...PFLANZEN2 };
const DEKO_ALLE = { ...DEKO, ...DEKO2 };
// Eintrag nur, wenn der Typ wirklich in der Tabelle steht
const hat = (tabelle, typ) => (Object.prototype.hasOwnProperty.call(tabelle, typ) ? tabelle[typ] : null);
// Saisonartikel mit Grafik-Eintrag einer Art (pflanze, deko, saat), sonst null
const saisonEintrag = (typ, art) => {
  const e = hat(SAISON, typ);
  return e && e.art === art ? e : null;
};
const pflanzenDef = (p) => {
  if (p.rar) return hat(RARITAETEN, p.typ);
  if (p.saat) return hat(SAAT, p.typ) || saisonEintrag(p.typ, 'saat');
  return hat(PFLANZEN_ALLE, p.typ) || saisonEintrag(p.typ, 'pflanze');
};
const dekoDef = (typ) => hat(DEKO_ALLE, typ) || saisonEintrag(typ, 'deko');
// Seltenheit der Saat (Schluessel aus spiel.js) mit Anzeigetext; Farben stehen in styles.css (g20-selten-*)
const SELTEN_TEXT = { gewoehnlich: 'gewöhnlich', selten: 'selten', episch: 'episch', legendaer: 'legendär' };
// Bewegungsmodus: Zeit bis zum Start (ms), Abstand (px) ab dem eine Bewegung als Ziehen gilt, Dauer des Zurückgleitens (ms)
const LANG_DRUCK = 500;
const SCHWELLE = 8;
const GLEITZEIT = 200;
// Anheben beim Ziehen, Farben der Vorschau
const LUPE = 1.06;
const FARBE_GUT = '#6fae6a';
const FARBE_SCHLECHT = '#d9625a';

// Bewegungsmodus und zuletzt angefasstes Objekt bleiben bei Bildschirmwechseln erhalten
let bewegen = false;
let gewaehlt = null;   // {art, id}
// Laufende Geste: Langdruck (Modus aus) oder Ziehen und Tippen (Modus an). Wird beim Loslassen beendet.
let zug = null;
// Zurückgleiten läuft gerade (neue Gesten sind dann gesperrt)
let gleitet = false;
// Nach einem Kauf im Shop: Blätter-Konfetti beim nächsten Zeichnen (bei einer Rarität in Gold)
let konfettiNaechstes = false;
// Probeplatzierung bei der Platzwahl: {schluessel, ort, daten}. Der Garten wird mit diesen Daten gezeichnet,
// gespeichert und bezahlt wird erst mit dem Haken.
let probe = null;
// Zuletzt erzeugtes Bild der Szene mit Schlüssel (Garten, Tageszeit, Zoom) für den sofortigen Wechsel in den Garten
let gartenBild = null;
let konfettiGold = false;
// Zoom der Szene: s = Faktor (1 bis ZOOM_MAX), cx/cy = Mitte des Ausschnitts in SVG-Einheiten (null = Mitte).
// Bleibt über Neuzeichnen hinweg erhalten (nach jedem Speichern wird der Garten neu aufgebaut).
let zoom = { s: 1, cx: null, cy: null };
const ZOOM_MAX = 3;

// ---------- Budgetkarte (Woche und Monat, SPEC-3 Abschnitt 6) ----------

const BUDGET_WEG = 'Budget aufgebraucht';
const WOCHENTAG_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

// Chip rechts oben: Tagesbetrag oder Hinweis, wenn nichts mehr übrig ist
export function tagesChip(proTag) {
  return proTag > 0 ? '≈ ' + euro(proTag) + ' pro Tag' : BUDGET_WEG;
}

// Prognosezeile für die Woche (w aus L.wochenStand). Endet die Woche vor Sonntag, steht dort der Wochentag.
export function wochenPrognoseText(w) {
  if (w.prognoseAusgaben === null || w.prognoseAusgaben === undefined) return 'Ab morgen siehst du hier eine Prognose.';
  const tag = L.wochentag(w.bis);
  const zeitpunkt = tag === 6 ? 'Sonntag' : 'am ' + WOCHENTAG_LANG[tag];
  if (w.prognoseRest >= 0) return `Bei deinem Tempo bleiben ${zeitpunkt} noch ${euro(w.prognoseRest)} übrig.`;
  return `Bei deinem Tempo fehlen ${zeitpunkt} ${euro(-w.prognoseRest)}.`;
}

// Budgetkarte: Kopf mit Symbol, Titel und Chip, Fortschrittsbalken mit Prognosemarke, Beträge darunter.
// Füllung grün bis 85 %, senf bis 100 %, darüber rot. Budget 0 oder weniger: leerer Balken mit roter Spur.
export function budgetKarte({ symbol, titel, chip, ausgegeben, budget, prognoseAusgaben, rest, prognoseText, fusszeile, kopf }) {
  const hat = budget > 0;
  const anteil = hat ? ausgegeben / budget : 0;
  const prozent = hat ? Math.max(0, Math.min(1, anteil)) * 100 : 0;
  const farbe = anteil > 1 ? 'wk-rot' : anteil > 0.85 ? 'wk-senf' : 'wk-gruen';

  const fuellung = el('span', { class: 'wk-fuellung ' + (hat ? farbe : 'wk-gruen'), style: 'width:0%' });
  const markierungen = [fuellung];
  if (hat && prognoseAusgaben !== null && prognoseAusgaben !== undefined) {
    const pa = prognoseAusgaben / budget;
    markierungen.push(el('span', {
      class: 'wk-prognose' + (pa > 1 ? ' wk-ueber' : ''),
      style: `left:${(Math.max(0, Math.min(1, pa)) * 100).toFixed(1)}%`
    }));
  }
  const spur = el('div', {
    class: 'wk-balken' + (hat ? '' : ' wk-spur-rot'), role: 'img',
    'aria-label': hat ? `${Math.round(anteil * 100)} Prozent des Budgets ausgegeben` : 'Das Budget ist aufgebraucht'
  }, markierungen);
  // Füllung läuft beim Erscheinen von 0 auf den Stand
  requestAnimationFrame(() => requestAnimationFrame(() => { fuellung.style.width = prozent.toFixed(1) + '%'; }));

  const kopfZeile = el('div', { class: 'wk-kopf' },
    el('span', { class: 'wk-symbol', 'aria-hidden': 'true', text: symbol }),
    el('div', { class: 'wk-kopf-mitte' }, kopf || el('span', { class: 'wk-titel', text: titel })),
    chip ? el('span', { class: 'wk-chip' + (chip === BUDGET_WEG ? ' wk-chip-rot' : ''), text: chip }) : null
  );

  const verplant = !hat;
  return el('section', { class: 'karte wk-karte' },
    kopfZeile,
    spur,
    el('div', { class: 'wk-zeile' },
      el('div', { class: 'wk-links' },
        el('div', { class: 'wk-klein' }, el('b', { text: euro(ausgegeben) }), ' ausgegeben'),
        verplant
          ? el('div', { class: 'wk-klein wk-verplant', text: 'Das Geld ist schon verplant' })
          : el('div', { class: 'wk-klein' }, 'von ', el('b', { text: euro(budget) }))
      ),
      el('div', { class: 'wk-rechts' },
        el('div', { class: 'wk-rest ' + (rest < 0 ? 'negativ' : 'positiv'), text: euro(rest) }),
        el('div', { class: 'wk-klein', text: rest < 0 ? 'drüber' : 'noch übrig' })
      )
    ),
    prognoseText ? el('p', { class: 'wk-hinweis', text: prognoseText }) : null,
    fusszeile ? el('p', { class: 'wk-fuss' }, fusszeile) : null
  );
}

export function zeige(container, ctx, param) {
  const d = ctx.daten;
  const hd = ctx.heute;
  const h = L.heute(d, hd);
  const w = L.wochenStand(d, hd);
  const wochenStart = L.wochenbeginn(hd);
  const wochenEnde = L.datumPlusTage(wochenStart, 6);
  const aktion = aktionAus(param);
  // Platzwahl nach dem Kauf schließt den Bewegungsmodus aus
  if (aktion) { bewegen = false; gewaehlt = null; }
  // Probe gehört nur zur laufenden Platzwahl desselben Teils
  if (!aktion || (probe && probe.schluessel !== aktionSchluessel(aktion))) probe = null;

  // Hinweisleiste oben bei Platzwahl
  if (aktion) container.append(hinweisLeiste(ctx, aktion));

  // Wochenkarte: Budget der Woche mit Prognose, darunter der Stand von heute (nicht während der Platzwahl)
  if (!aktion) container.append(budgetKarte({
    symbol: '🗓️',
    titel: 'Diese Woche',
    chip: tagesChip(w.proTag),
    ausgegeben: w.ausgegeben,
    budget: w.W,
    prognoseAusgaben: w.prognoseAusgaben,
    rest: w.rest,
    prognoseText: wochenPrognoseText(w),
    fusszeile: [
      `🌱 Tagesziel für den Garten: ${euro(h.B)}. Heute ausgegeben ${euro(h.ausgegeben)}, `,
      el('span', { class: vorzeichen(h.rest), text: h.rest >= 0 ? `noch ${euro(h.rest)}` : `${euro(-h.rest)} drüber` }),
      '.'
    ]
  }));

  // Gestern: Ergebnis des Vortags als kurze Zeile, damit sichtbar bleibt, was das Budget bringt
  const gesternE = (d.spiel.bewertet.tage || []).find(t => t.datum === L.datumPlusTage(hd, -1));
  if (gesternE && !aktion) {
    container.append(el('div', { class: 'karte gs-karte' + (gesternE.erfuellt ? ' gs-gut' : '') },
      el('span', { 'aria-hidden': 'true', text: gesternE.erfuellt ? '✅' : '🌧️' }),
      el('span', { text: gesternE.erfuellt
        ? `Gestern im Budget: +${gesternE.samen} Samen${d.spiel.serie >= 2 ? `, ${d.spiel.serie} Tage in Folge` : ''}`
        : 'Gestern über dem Budget: keine Samen. Heute zählt neu.' })));
  }

  // Einrichten-Knopf über der Szene (nicht während einer Platzwahl oder im Bewegungsmodus)
  if (!aktion && !bewegen) container.append(einrichtenLeiste(ctx));

  // Leeres Gewächshaus beim Start: erklären, wie es mit den Start-Gutscheinen losgeht
  const ghStart = d.spiel.gewaechshaus;
  if (!aktion && !ghStart.moebel.length && !ghStart.pflanzen.length) {
    const hatGutschein = (d.spiel.gutscheine || []).length > 0;
    container.append(el('section', { class: 'karte wk-start' },
      el('div', { class: 'wk-start-titel', text: '🌱 Dein Gewächshaus ist noch leer' }),
      el('p', { class: 'klein', text: hatGutschein
        ? 'Zum Start hast du einen Gutschein für ein Möbel nach Wahl und eine Efeutute. Stell zuerst das Möbel auf, dann pflanzt du die Efeutute darauf. Samen verdienst du mit jedem Tag im Budget.'
        : 'Im Shop findest du Möbel und Pflanzen. Samen verdienst du mit jedem Tag im Budget.' }),
      el('button', { type: 'button', class: 'knopf knopf-primaer knopf-voll', text: 'Zum Shop', onclick: () => ctx.navigiere('shop') })
    ));
  }

  // Szene: mobile Ansicht mit ausschnitt, Größe aus dem Gewächshaus
  // Bei einer Probeplatzierung zeigt die Szene den Garten so, als wäre schon gekauft
  const gh = probe ? probe.daten.spiel.gewaechshaus : d.spiel.gewaechshaus;
  const platz = el('div', { class: 'szene-platz zi12-platz' });
  const karte = el('section', { class: 'karte szene-karte ga-szene' }, platz);
  container.append(karte);
  const zustand = {
    ...gh,
    groesse: gh.groesse,
    welk: welk(d, hd),
    ausschnitt: true,
    design: d.spiel.design,
    saison: aktiveSaison(hd),
    markierungen: markierungenFuer(d, aktion, hd)
  };
  // Sofort-Bild: Hat sich seit dem letzten Besuch nichts geändert (Garten, Tageszeit, Zoom), zeigt der Garten zuerst das
  // gemerkte Bild der Szene und setzt das SVG direkt danach ein. Der Wechsel in den Garten wirkt dann sofort.
  const schluessel = JSON.stringify([zustand, phaseAus(new Date())]);
  const sofort = !aktion && !bewegen && zoom.s <= 1.001 && gartenBild && gartenBild.schluessel === schluessel ? gartenBild : null;
  if (sofort) {
    const c = sofort.canvas;
    c.style.width = `${sofort.breite}px`;
    c.style.height = `${sofort.hoehe}px`;
    c.style.transform = 'none';
    platz.style.height = `${sofort.hoehe}px`;
    platz.append(c);
    setTimeout(() => {
      if (!platz.isConnected) return;
      zeichneSzene(platz, zustand);
      platz.append(c);
      platz.style.removeProperty('height');
      zoomEinrichten(platz, karte, schluessel);
      requestAnimationFrame(() => requestAnimationFrame(() => { if (c.parentNode === platz) c.remove(); }));
    }, 30);
  } else {
    zeichneSzene(platz, zustand);
    zoomEinrichten(platz, karte, schluessel);
  }
  platz.addEventListener('click', (e) => szeneKlick(e, ctx, aktion));
  // Im Bewegungsmodus gehört jeder Klick den Zeigerereignissen, nicht dem Blatt
  platz.addEventListener('click', (e) => { if (bewegen) { e.stopPropagation(); e.preventDefault(); } }, true);
  platz.addEventListener('pointerdown', (e) => zeigerRunter(e, ctx, platz, aktion));
  platz.addEventListener('contextmenu', (e) => e.preventDefault());
  if (bewegen) bewegungsAufbau(ctx, container, karte, platz);
  if (konfettiNaechstes) {
    konfettiNaechstes = false;
    konfettiStarten(karte, konfettiGold);
    konfettiGold = false;
  }

  // Serie
  const serie = d.spiel.serie;
  container.append(
    el('section', { class: 'karte serie' },
      el('span', { class: 'serie-flamme', 'aria-hidden': 'true', text: '🔥' }),
      el('div', {},
        el('div', { class: 'serie-titel', text: serie > 0 ? `${tage(serie)} in Folge im Budget` : 'Noch keine Serie' }),
        el('div', { class: 'klein', text: `Bestwert: ${tage(d.spiel.besteSerie)}` })
      )
    )
  );

  // Wochen-Challenges: zwei kleine Karten
  container.append(el('div', { class: 'abschnitt', text: `Wochen-Challenges · ${kurzDatum(wochenStart)} bis ${kurzDatum(wochenEnde)}` }));
  const challenges = challengesDerWoche(wochenStart, d).map(c => challengeKarte(c, challengeStatus(d, c, wochenStart, hd), ctx, wochenStart));
  container.append(el('div', { class: 'raster' }, challenges));
}

const ZUSTAND_TEXT = { geschafft: 'Geschafft', auf_kurs: 'Auf Kurs', gefaehrdet: 'Gefährdet', verpasst: 'Verpasst', offen: 'Wählen' };

// Challenge-Karte: farbige Marke für den Zustand, Fortschrittsbalken mit Text (ist von soll)
function challengeKarte(c, s, ctx, wb) {
  const prozent = s.soll > 0 ? Math.min(100, (s.ist / s.soll) * 100) : (s.ist > 0 ? 100 : 0);
  const beloh = el('div', { class: 'klein challenge-lohn' }, svgBox(muenzSvg(16), 'muenze-klein'), ` ${zahl(c.samen)} Samen`);
  // „Eine Kategorie meiden“: vor der Wahl ist die Karte ein Knopf, danach steht die Kategorie im Text
  const meiden = c.id === 'kategorie_meiden';
  const gewaehlt = meiden ? gewaehlteKategorie(ctx.daten, wb) : null;
  const kat = gewaehlt ? (ctx.daten.kategorien || []).find(k => k.id === gewaehlt) : null;
  const text = kat ? `Keine Ausgabe in ${kat.emoji} ${kat.name}` : c.text;
  const offen = meiden && s.zustand === 'offen';
  return el(offen ? 'button' : 'section', {
    class: 'karte challenge sp11-karte sp11-' + s.zustand + (offen ? ' ch-waehlbar' : ''),
    type: offen ? 'button' : null,
    onclick: offen ? () => kategorieWahlBlatt(ctx, wb) : null
  },
    el('div', { class: 'sp11-marke sp11-' + s.zustand, text: ZUSTAND_TEXT[s.zustand] }),
    el('div', { class: 'challenge-text', text }),
    beloh,
    el('div', { class: 'sp11-balken', role: 'img', 'aria-label': s.text }, el('span', { style: 'width:' + prozent.toFixed(1) + '%' })),
    el('div', { class: 'sp11-fortschritt klein', text: s.text })
  );
}

// Blatt zur Wahl der Kategorie für „Eine Kategorie diese Woche meiden“ (Kategorien mit Ausgaben in den 4 Wochen davor)
function kategorieWahlBlatt(ctx, wb) {
  const liste = meidbareKategorien(ctx.daten, wb);
  const inhalt = el('div', { class: 'ch-wahl' },
    el('h2', { class: 'sh-titel', text: 'Welche Kategorie meidest du diese Woche?' }),
    el('p', { class: 'klein', text: 'Die ganze Woche zählt, auch die Tage seit Montag. Die Wahl gilt bis Sonntag und lässt sich nicht ändern.' }),
    el('div', { class: 'ch-wahl-liste' }, liste.map(k => el('button', {
      type: 'button',
      class: 'knopf knopf-voll ch-wahl-knopf',
      text: `${k.emoji} ${k.name}`,
      onclick: () => {
        const r = kategorieWaehlen(ctx.daten, wb, k.id);
        if (r.fehler) { ctx.toast(r.fehler); return; }
        if (blatt) blatt.schliessen();
        ctx.speichern(r.daten);
        ctx.toast(`Diese Woche ohne ${k.name}. Viel Erfolg!`);
      }
    })))
  );
  const blatt = blattOeffnen(ctx, inhalt);
}

// ---------- Modus: Platzwahl (Shop) und Bewegungsmodus ----------

// param.platzieren = {kategorie, typ} (Kauf im Shop) oder {kategorie, typ, lagerId} (Lager, gratis)
function aktionAus(param) {
  if (param && param.platzieren) return { ...param.platzieren };
  return null;
}

// Schlüssel einer Platzwahl, damit eine Probe nicht in eine andere Platzwahl hinüberrutscht
function aktionSchluessel(aktion) {
  return [aktion.kategorie, aktion.typ, aktion.lagerId || ''].join('|');
}

// Leiste oben: ✕ bricht ab, ✓ kauft bzw. platziert (erst nach einer Probeplatzierung aktiv)
function hinweisLeiste(ctx, aktion) {
  const preis = !aktion.lagerId && aktion.preis > 0 ? aktion.preis : 0;
  return el('section', { class: 'karte ga-hinweis ga-probe', role: 'status' },
    el('button', {
      type: 'button', class: 'ga-rund ga-abbruch', 'aria-label': 'Abbrechen', text: '✕',
      onclick: () => { probe = null; ctx.navigiere('garten'); }
    }),
    el('span', { class: 'ga-probe-luecke', 'aria-hidden': 'true' }),
    el('button', {
      type: 'button',
      class: 'ga-rund ga-ok' + (probe ? '' : ' ga-aus'),
      'aria-label': preis ? `Für ${zahl(preis)} Samen kaufen` : 'Hier platzieren',
      disabled: probe ? null : true,
      onclick: () => probeBestaetigen(ctx, aktion)
    }, el('span', { 'aria-hidden': 'true', text: '✓' }),
      preis ? el('span', { class: 'ga-ok-preis' }, svgBox(muenzSvg(18), 'muenze-klein'), zahl(preis)) : null)
  );
}

function einrichtenLeiste(ctx) {
  return el('div', { class: 'ga-werkzeug zi12-einrichten' },
    el('button', {
      type: 'button',
      class: 'knopf',
      text: '🛠️ Einrichten',
      onclick: () => { bewegen = true; gewaehlt = null; neuZeichnen(ctx); }
    })
  );
}

// Oben im Bewegungsmodus: Hinweis und Fertig
function bewegungsLeiste(ctx) {
  return el('section', { class: 'karte zi12-leiste', role: 'status' },
    el('span', { text: 'Bewegungsmodus · Ziehen zum Verschieben' }),
    el('button', { type: 'button', class: 'knopf knopf-primaer zi12-fertig', text: 'Fertig', onclick: () => beendeBewegen(ctx) })
  );
}

// Markierungen nur bei der Platzwahl nach einem Kauf oder einer Saat
function markierungenFuer(d, aktion, hd) {
  if (!aktion) return [];
  const kat = platzKategorie(d, aktion, hd);
  if (!kat) return [];
  // Steht eine Probe, werden die übrigen Plätze dezent und der gewählte Platz nur umrandet
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return freiePlaetze(d, kat, aktion.typ).map(ort => ({
    ort, ok: true, typ: aktion.typ,
    stil: !probe ? 'normal' : gleich(ort, probe.ort) ? 'gewaehlt' : 'dezent'
  }));
}

// Lagerteil: Saat wird wie Saat auf dem Beet geprüft, sonst zählt die Kategorie des Lagereintrags
function lagerArt(d, lagerId) {
  const e = (d.spiel.lager || []).find(x => x.id === lagerId);
  if (!e) return null;
  return e.kategorie === 'pflanze' && e.eigenschaften && e.eigenschaften.saat ? 'saat' : e.kategorie;
}

// Name eines Lagerteils für die Hinweisleiste
function lagerName(d, lagerId) {
  const e = lagerListe(d).find(x => x.lagerId === lagerId);
  return e ? e.name : 'das Teil';
}

// Kategorie für freiePlaetze: Lagerteil nach seinem Eintrag, Saat auf 'saat', Saisonartikel nach seiner Art (pflanze oder deko), sonst die Kategorie selbst
function platzKategorie(d, aktion, hd) {
  if (aktion.lagerId) return lagerArt(d, aktion.lagerId);
  if (aktion.kategorie !== 'saison') return aktion.kategorie;
  const s = saisonKatalog(d, hd).find(x => x.typ === aktion.typ);
  return s && s.art !== 'saat' ? s.art : null;
}

// Tippen auf eine Markierung: Platz wählen. Tippen auf ein Objekt: Blatt (nur ohne Platzwahl).
function szeneKlick(e, ctx, aktion) {
  const markierung = e.target.closest('[data-ort]');
  if (markierung) {
    if (aktion) zielGewaehlt(ctx, aktion, JSON.parse(markierung.dataset.ort));
    return;
  }
  const objekt = e.target.closest('[data-art][data-id]');
  if (objekt && !aktion) oeffneBlatt(ctx, objekt.dataset.art, objekt.dataset.id);
}

// Platz gewählt: nur zur Probe aufstellen. Die Aktion (Kauf, Rarität, Saat, Lager) wird auf einer Kopie
// gerechnet und angezeigt, aber noch nicht gespeichert. Ein anderer Platz ersetzt die Probe.
function zielGewaehlt(ctx, aktion, ort) {
  const r = platzAktion(ctx, aktion, ort);
  if (r.fehler) return ctx.toast(r.fehler);
  probe = { schluessel: aktionSchluessel(aktion), ort, daten: r.daten };
  const y = window.scrollY;
  ctx.navigiere('garten', { platzieren: aktion });
  window.scrollTo(0, y);
}

// Haken: jetzt erst kaufen und speichern (gerechnet auf den aktuellen Daten, falls sich etwas geändert hat)
function probeBestaetigen(ctx, aktion) {
  if (!probe) return;
  const r = platzAktion(ctx, aktion, probe.ort);
  if (r.fehler) return ctx.toast(r.fehler);
  probe = null;
  ctx.navigiere('garten');  // Platzwahl beenden, bevor gespeichert und neu gezeichnet wird
  konfettiNaechstes = true;
  konfettiGold = aktion.kategorie === 'raritaet';
  return ctx.speichern(r.daten);
}

function platzAktion(ctx, aktion, ort) {
  if (aktion.lagerId) return lagerPlatzieren(ctx.daten, aktion.lagerId, ort);
  if (aktion.kategorie === 'raritaet') return raritaetPflanzen(ctx.daten, aktion.typ, ort);
  if (aktion.kategorie === 'saat') return saatPflanzen(ctx.daten, aktion.typ, ort);
  return kaufen(ctx.daten, aktion.kategorie, aktion.typ, ort, ctx.heute);
}

// Aus dem Blatt: Blatt schließen und den Bewegungsmodus mit diesem Objekt ausgewählt starten
function verschiebenStarten(ctx, kategorie, id, schliessen) {
  schliessen();
  bewegen = true;
  gewaehlt = { art: kategorie, id };
  neuZeichnen(ctx);
}

// Bildschirm neu zeichnen, die Scroll-Position bleibt erhalten
function neuZeichnen(ctx) {
  const y = window.scrollY;
  ctx.navigiere('garten');
  window.scrollTo(0, y);
}

function beendeBewegen(ctx) {
  zugBeenden();
  bewegen = false;
  gewaehlt = null;
  neuZeichnen(ctx);
}

// Bewegungsmodus einrichten (auch beim Langdruck, ohne neu zu zeichnen): Leiste oben, Wackeln, Hervorhebung, Dreh-Knopf.
// Idempotent: entfernt vorher, was es selbst angelegt hat.
function bewegungsAufbau(ctx, container, karte, platz) {
  const gh = ctx.daten.spiel.gewaechshaus;
  container.querySelectorAll('.zi12-leiste').forEach(e => e.remove());
  // Einrichten-Knopf nur unsichtbar machen, nicht entfernen: sonst springt die Szene unter dem Finger
  container.querySelectorAll('.zi12-einrichten').forEach(e => { e.style.visibility = 'hidden'; });
  karte.querySelectorAll('.zi12-dreh').forEach(e => e.remove());
  container.prepend(bewegungsLeiste(ctx));
  platz.classList.add('zi12-bewegen');
  const svg = platz.querySelector('svg');
  if (!svg) return;
  // Nur äußerste Objekte wackeln; Pflanzen auf einem Möbel wackeln mit dem Möbel
  const ziele = [...svg.querySelectorAll('[data-art][data-id]')].filter(g => !g.parentElement.closest('[data-id]'));
  ziele.forEach((g, i) => {
    if (g.querySelector(':scope > .zi12-kippen')) return;
    const huelle = svgNeu('g', { class: 'zi12-kippen', style: `animation-delay:${(-((i * 0.07) % 0.28)).toFixed(2)}s` });
    while (g.firstChild) huelle.append(g.firstChild);
    g.append(huelle);
  });
  svg.querySelectorAll('.zi12-gewaehlt').forEach(g => g.classList.remove('zi12-gewaehlt'));
  if (gewaehlt) {
    const g = gruppeVon(svg, gewaehlt.art, gewaehlt.id);
    if (g) g.classList.add('zi12-gewaehlt');
    if (g && gewaehlt.art === 'moebel') {
      const m = gh.moebel.find(x => x.id === gewaehlt.id);
      if (m) karte.append(drehKnopf(ctx, m, svg, karte));
    }
  }
}

// Runder Knopf über dem Möbel: dreht 0 und 90 Grad
function drehKnopf(ctx, m, svg, karte) {
  const def = hat(MOEBEL_ALLE, m.typ);
  const breite = def ? def.breite : 1;
  const tiefe = def ? def.tiefe : 1;
  const [w, h] = m.drehung === 90 ? [tiefe, breite] : [breite, tiefe];
  const p = iso(m.gx + w / 2, m.gy + h / 2, 110);
  const pt = svg.createSVGPoint();
  pt.x = p[0];
  pt.y = p[1];
  const s = pt.matrixTransform(svg.getScreenCTM());
  const kr = karte.getBoundingClientRect();
  const neue = m.drehung === 90 ? 0 : 90;
  const knopf = el('button', {
    type: 'button',
    class: 'zi12-dreh',
    'aria-label': neue === 90 ? 'Auf 90 Grad drehen' : 'Zurück auf 0 Grad drehen',
    text: '⟳',
    onclick: () => {
      const r = moebelSetzen(ctx.daten, m.id, m.gx, m.gy, neue);
      if (r.fehler) return ctx.toast(r.fehler);
      ctx.speichern(r.daten);
    }
  });
  knopf.style.left = `${s.x - kr.left}px`;
  knopf.style.top = `${s.y - kr.top}px`;
  return knopf;
}

// ---------- Bewegungsmodus: Zeiger ----------

function svgNeu(tag, attr) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attr || {})) e.setAttribute(k, v);
  return e;
}

// Bildschirmpunkt (Client-Koordinaten) in SVG-Einheiten
function punktIm(svg, x, y) {
  const pt = svg.createSVGPoint();
  pt.x = x;
  pt.y = y;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

// ---------- Zoom: zwei Finger zum Zoomen, ein Finger zum Verschieben (nur gezoomt), Doppeltipp ----------

function zoomEinrichten(platz, karte, schluessel = null) {
  const svg = platz.querySelector('svg');
  if (!svg) return;
  // Ebene mit bewegten Teilchen (Staub, Schnee usw.), liegt über der Szene und folgt dem Ausschnitt
  const ueber = platz.querySelector('svg.szene-ueber');
  const vb0 = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
  const [x0, y0, w0, h0] = vb0;
  if (zoom.cx === null) zoom = { s: 1, cx: x0 + w0 / 2, cy: y0 + h0 / 2 };

  // Schnelles Zoomen (gemessen ~18-mal mehr Bilder pro Sekunde): Während einer Geste wird nicht das SVG mit seinen
  // tausenden Elementen neu gezeichnet, sondern ein vorher erzeugtes Bild der Szene per CSS-Transform verschoben und
  // skaliert (Grafikkarte). Beim Loslassen wird der Ausschnitt einmal scharf ins SVG übernommen.
  let bild = null;      // { canvas, cx, cy, s }: Bild der Szene im Ausschnitt, in dem es erzeugt wurde
  let geste = null;     // { bild, raf } während einer Geste mit Bild
  let bildTimer = 0;
  const rahmen = () => platz.getBoundingClientRect();
  const vbText = () => {
    const w = w0 / zoom.s, h = h0 / zoom.s;
    return `${(zoom.cx - w / 2).toFixed(2)} ${(zoom.cy - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`;
  };
  // Bild der Szene in Ruhe erzeugen (kostet je nach Gerät ein paar hundert ms, deshalb nie während einer Geste)
  const bildPlanen = () => {
    clearTimeout(bildTimer);
    bild = null;
    const los = () => bildErzeugen().catch(() => { bild = null; });
    // Erst nach 1,5 s Ruhe, damit ein schneller Wechsel in einen anderen Bereich nicht in die Erzeugung fällt
    bildTimer = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(los, { timeout: 2000 }) : los()), 1500);
  };
  const bildErzeugen = async () => {
    if (!svg.isConnected || geste) return;
    const stand = { cx: zoom.cx, cy: zoom.cy, s: zoom.s };
    const r = rahmen();
    if (!r.width) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      // Doppelte Auflösung als Reserve fürs Hineinzoomen, begrenzt auf eine sichere Canvas-Größe
      const k = Math.min(2 * (window.devicePixelRatio || 1), 4096 / Math.max(r.width, r.height));
      const c = document.createElement('canvas');
      c.width = Math.round(r.width * k);
      c.height = Math.round(r.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.className = 'szene-bild';
      c.setAttribute('aria-hidden', 'true');
      // Nur gültig, wenn sich der Ausschnitt inzwischen nicht geändert hat
      if (stand.cx === zoom.cx && stand.cy === zoom.cy && stand.s === zoom.s) {
        bild = { canvas: c, ...stand };
        // Für den nächsten Wechsel in den Garten merken (eigene Kopie, das Zoom-Bild wird während Gesten bewegt)
        if (schluessel && zoom.s <= 1.001) {
          const kopie = document.createElement('canvas');
          kopie.width = c.width;
          kopie.height = c.height;
          kopie.getContext('2d').drawImage(c, 0, 0);
          kopie.className = 'szene-bild';
          kopie.setAttribute('aria-hidden', 'true');
          gartenBild = { schluessel, canvas: kopie, breite: r.width, hoehe: r.height };
        }
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  // Geste beginnen: Bild über das SVG legen und das SVG unsichtbar machen (gemessen genauso schnell wie Entfernen).
  // Das SVG muss in der Seite bleiben: Auf dem iPhone gehen die weiteren Fingerbewegungen an das Element, das der Finger
  // zuerst berührt hat. Ist es entfernt, kommen sie hier nicht mehr an und das iPhone zoomt die ganze Seite.
  const gesteStarten = () => {
    if (geste || !bild || bild.cx !== zoom.cx || bild.cy !== zoom.cy || bild.s !== zoom.s) return;
    const r = rahmen();
    const c = bild.canvas;
    c.style.width = `${r.width}px`;
    c.style.height = `${r.height}px`;
    c.style.transform = 'none';
    geste = { bild, raf: 0 };
    platz.append(c);
    svg.style.visibility = 'hidden';
    if (ueber) ueber.style.visibility = 'hidden';
  };
  // Transform des Bilds aus Ausschnitt des Bilds und aktuellem Ausschnitt
  const bildZeigen = () => {
    if (!geste) return;
    if (geste.raf) return;
    geste.raf = requestAnimationFrame(() => {
      geste.raf = 0;
      const b = geste.bild;
      const r = rahmen();
      const wB = w0 / b.s, hB = h0 / b.s;
      const k = zoom.s / b.s;
      const w = w0 / zoom.s, h = h0 / zoom.s;
      const tx = k * ((b.cx - wB / 2) - (zoom.cx - w / 2)) * r.width / wB;
      const ty = k * ((b.cy - hB / 2) - (zoom.cy - h / 2)) * r.height / hB;
      b.canvas.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(4)})`;
    });
  };
  // Geste beenden: SVG mit neuem Ausschnitt wieder sichtbar; das Bild bleibt kurz darüber, bis das SVG gezeichnet ist
  const gesteBeenden = () => {
    if (!geste) return;
    const c = geste.bild.canvas;
    if (geste.raf) cancelAnimationFrame(geste.raf);
    geste = null;
    svg.style.removeProperty('visibility');
    if (ueber) ueber.style.removeProperty('visibility');
    anwenden();
    requestAnimationFrame(() => requestAnimationFrame(() => c.remove()));
  };

  // Ausschnitt setzen; Mitte so begrenzen, dass er im ursprünglichen Bild bleibt
  const anwenden = () => {
    zoom.s = Math.min(ZOOM_MAX, Math.max(1, zoom.s));
    const w = w0 / zoom.s, h = h0 / zoom.s;
    zoom.cx = Math.min(x0 + w0 - w / 2, Math.max(x0 + w / 2, zoom.cx));
    zoom.cy = Math.min(y0 + h0 - h / 2, Math.max(y0 + h / 2, zoom.cy));
    // Gezoomt: Seite scrollt nicht unter dem Finger, ein Finger verschiebt den Ausschnitt
    if (zoom.s > 1.001) svg.style.touchAction = 'none';
    else svg.style.removeProperty('touch-action');
    knopf.hidden = zoom.s <= 1.001;
    if (geste) return bildZeigen();
    const t = vbText();
    if (svg.getAttribute('viewBox') !== t) {
      svg.setAttribute('viewBox', t);
      if (ueber) ueber.setAttribute('viewBox', t);
      bildPlanen();
    }
  };
  // SVG-Einheiten je Bildschirmpixel und Bildschirmpunkt in SVG-Koordinaten (Rahmen des Platzes, auch während der Geste gültig)
  const einheit = () => (w0 / zoom.s) / rahmen().width;
  const svgPunkt = (x, y) => {
    const r = rahmen();
    const w = w0 / zoom.s, h = h0 / zoom.s;
    return [zoom.cx - w / 2 + (x - r.left) * w / r.width, zoom.cy - h / 2 + (y - r.top) * h / r.height];
  };

  // Knopf zum Zurücksetzen, nur sichtbar, wenn gezoomt
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'zoom-zurueck';
  knopf.textContent = 'Ganzes Gewächshaus';
  knopf.setAttribute('aria-label', 'Zoom zurücksetzen');
  knopf.addEventListener('click', (e) => { e.stopPropagation(); zoom.s = 1; anwenden(); });
  karte.append(knopf);
  anwenden();
  bildPlanen();
  animationenSteuern(platz);

  let pinch = null;   // { d0, s0, anker: [svgX, svgY] }
  let pan = null;     // { x, y, bewegt }
  let klickSperre = false;
  let letzterTipp = null;
  const abstand = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const mitte = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
  const aufObjekt = (el) => !!(el && el.closest && el.closest('[data-id]'));

  platz.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2 && !(zug && zug.drag)) {
      // Zweiter Finger: ein angefangener Langdruck wird abgebrochen, jetzt wird gezoomt
      if (zug && zug.modus === 'druck') zugBeenden();
      e.preventDefault();
      const m = mitte(e.touches);
      pinch = { d0: abstand(e.touches), s0: zoom.s, anker: svgPunkt(m[0], m[1]) };
      pan = null;
      gesteStarten();
    } else if (e.touches.length === 1 && zoom.s > 1.001 && !bewegen) {
      // Gezoomt verschiebt ein Finger überall, auch auf Pflanzen und Möbeln; ein Tipp ohne Bewegung öffnet weiter das Objekt
      pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, bewegt: false };
    }
  }, { passive: false });

  platz.addEventListener('touchmove', (e) => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      const m = mitte(e.touches);
      zoom.s = Math.min(ZOOM_MAX, Math.max(1, pinch.s0 * abstand(e.touches) / pinch.d0));
      // Der Punkt unter der Fingermitte bleibt unter der Fingermitte
      const r = rahmen();
      const w = w0 / zoom.s, h = h0 / zoom.s;
      zoom.cx = pinch.anker[0] - (m[0] - r.left) * w / r.width + w / 2;
      zoom.cy = pinch.anker[1] - (m[1] - r.top) * h / r.height + h / 2;
      anwenden();
    } else if (pan && e.touches.length === 1) {
      e.preventDefault();
      const t = e.touches[0];
      const k = einheit();
      if (Math.abs(t.clientX - pan.x) + Math.abs(t.clientY - pan.y) > 2) {
        if (!pan.bewegt) gesteStarten();
        pan.bewegt = true;
      }
      zoom.cx -= (t.clientX - pan.x) * k;
      zoom.cy -= (t.clientY - pan.y) * k;
      pan.x = t.clientX;
      pan.y = t.clientY;
      anwenden();
    }
  }, { passive: false });

  platz.addEventListener('touchend', (e) => {
    if (pinch && e.touches.length < 2) {
      pinch = null;
      klickSperre = true;
      setTimeout(() => { klickSperre = false; }, 350);
      // Ein Finger bleibt liegen: direkt mit ihm weiterschieben
      if (e.touches.length === 1 && zoom.s > 1.001 && !bewegen) {
        pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, bewegt: true };
      }
    }
    if (pan && e.touches.length === 0) {
      if (pan.bewegt) { klickSperre = true; setTimeout(() => { klickSperre = false; }, 350); }
      pan = null;
    }
    if (!pinch && !pan && e.touches.length === 0) gesteBeenden();
    // Doppeltipp auf freie Fläche: hineinzoomen (Faktor 2 an dieser Stelle) oder zurück auf das ganze Gewächshaus
    if (e.touches.length === 0 && e.changedTouches.length === 1 && !bewegen && !aufObjekt(e.target)) {
      const t = e.changedTouches[0];
      const jetzt = Date.now();
      if (letzterTipp && jetzt - letzterTipp.zeit < 320 && Math.hypot(t.clientX - letzterTipp.x, t.clientY - letzterTipp.y) < 30) {
        e.preventDefault();
        if (zoom.s > 1.001) zoom.s = 1;
        else { const [px, py] = svgPunkt(t.clientX, t.clientY); zoom.s = 2; zoom.cx = px; zoom.cy = py; }
        anwenden();
        letzterTipp = null;
      } else {
        letzterTipp = { zeit: jetzt, x: t.clientX, y: t.clientY };
      }
    }
  });
  platz.addEventListener('touchcancel', () => { pinch = null; pan = null; gesteBeenden(); });
  // iOS: eigenes Zoomen der Seite verhindern, solange auf der Szene gezoomt wird
  platz.addEventListener('gesturestart', (e) => e.preventDefault());
  // Nach Zoomen oder Verschieben keinen Klick auslösen (sonst öffnet sich ein Blatt)
  platz.addEventListener('click', (e) => { if (klickSperre) { e.stopPropagation(); e.preventDefault(); } }, true);
}

// Animationen der Szene (SVG und CSS) nur laufen lassen, wenn die Szene zu sehen ist. Jede laufende Animation zwingt den
// Browser, Bild für Bild zu zeichnen; außer Sicht (weiter unten gescrollt, App im Hintergrund) spart das Akku und hält
// Scrollen und Tippen flüssig.
function animationenSteuern(platz) {
  const svgs = () => [...platz.querySelectorAll('svg')];
  let sichtbar = true;
  const setzen = () => {
    const laufen = sichtbar && document.visibilityState === 'visible';
    platz.classList.toggle('szene-pause', !laufen);
    for (const s of svgs()) {
      try { if (laufen) s.unpauseAnimations(); else s.pauseAnimations(); } catch (e) { /* ältere Browser */ }
    }
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((eintraege) => {
      sichtbar = eintraege.some(x => x.isIntersecting);
      setzen();
      if (!platz.isConnected) io.disconnect();
    });
    io.observe(platz);
  }
  const sicht = () => { if (!platz.isConnected) document.removeEventListener('visibilitychange', sicht); else setzen(); };
  document.addEventListener('visibilitychange', sicht);
}

// Objekt unter dem Zeiger: {art, id, el} oder null
function objektVon(e) {
  const g = e.target instanceof Element ? e.target.closest('[data-art][data-id]') : null;
  return g ? { art: g.dataset.art, id: g.dataset.id, el: g } : null;
}

function gruppeVon(svg, art, id) {
  return [...svg.querySelectorAll('[data-art][data-id]')].find(g => g.dataset.art === art && g.dataset.id === id) || null;
}

function objektDaten(gh, art, id) {
  const liste = art === 'moebel' ? gh.moebel : art === 'pflanze' ? gh.pflanzen : gh.deko;
  return liste.find(x => x.id === id) || null;
}

// Zeigerdruck auf der Szene: Langdruck auf ein Objekt (Modus aus) oder Ziehen und Tippen (Modus an)
function zeigerRunter(e, ctx, platz, aktion) {
  if (gleitet || zug || aktion) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const svg = platz.querySelector('svg');
  if (!svg) return;
  const obj = objektVon(e);
  if (!bewegen && !obj) return;
  const p = punktIm(svg, e.clientX, e.clientY);
  const z = {
    pid: e.pointerId, cx: e.clientX, cy: e.clientY, p0: [p.x, p.y], obj,
    modus: bewegen ? 'bewegen' : 'druck', bewegt: false, drag: false, timer: null, teile: null, platz, svg
  };
  z.move = (ev) => zeigerBewegt(ev, ctx, z);
  z.up = (ev) => zeigerHoch(ev, ctx, z);
  z.abbruch = (ev) => zeigerAbbruch(ev, ctx, z);
  // iOS: Sobald gezogen wird, darf Safari die Seite nicht scrollen (sonst kommt pointercancel).
  // Vor dem Langdruck bleibt Scrollen erlaubt.
  z.touch = (ev) => { if (zug === z && z.modus === 'bewegen') ev.preventDefault(); };
  window.addEventListener('touchmove', z.touch, { passive: false });
  zug = z;
  window.addEventListener('pointermove', z.move);
  window.addEventListener('pointerup', z.up);
  window.addEventListener('pointercancel', z.abbruch);
  if (!bewegen) {
    z.timer = setTimeout(() => langDruckFertig(ctx, z), LANG_DRUCK);
  } else if (obj) {
    z.drag = vorbereiten(ctx, z);
  }
}

function zugBeenden() {
  if (!zug) return null;
  const z = zug;
  zug = null;
  clearTimeout(z.timer);
  window.removeEventListener('pointermove', z.move);
  window.removeEventListener('pointerup', z.up);
  window.removeEventListener('pointercancel', z.abbruch);
  window.removeEventListener('touchmove', z.touch, { passive: false });
  return z;
}

// Nach 500 ms ohne Bewegung: Bewegungsmodus an, das Objekt ist sofort ziehbar
function langDruckFertig(ctx, z) {
  if (zug !== z || z.modus !== 'druck') return;
  z.timer = null;
  z.modus = 'bewegen';
  bewegen = true;
  gewaehlt = { art: z.obj.art, id: z.obj.id };
  const karte = z.platz.parentElement;
  bewegungsAufbau(ctx, karte.parentElement, karte, z.platz);
  // Die Leiste oben verschiebt die Szene: den Griffpunkt am neuen Stand neu bestimmen
  const p = punktIm(z.svg, z.cx, z.cy);
  z.p0 = [p.x, p.y];
  z.drag = vorbereiten(ctx, z);
}

function zeigerBewegt(ev, ctx, z) {
  if (ev.pointerId !== z.pid) return;
  const dist = Math.hypot(ev.clientX - z.cx, ev.clientY - z.cy);
  if (z.modus === 'druck') {
    // Bewegung vor Ablauf der Zeit: kein Langdruck (Scrollen bleibt möglich)
    if (dist > SCHWELLE) zugBeenden();
    return;
  }
  if (!z.drag) return;
  if (!z.bewegt) {
    if (dist <= SCHWELLE) return;
    z.bewegt = true;
    liften(z);
  }
  const p = punktIm(z.svg, ev.clientX, ev.clientY);
  z.d = [p.x - z.p0[0], p.y - z.p0[1]];
  versatzSetzen(z);
  zielBestimmen(ctx, z);
}

function zeigerHoch(ev, ctx, z) {
  if (ev.pointerId !== z.pid) return;
  const weit = Math.hypot(ev.clientX - z.cx, ev.clientY - z.cy) > SCHWELLE;
  zugBeenden();
  // Antippen ohne Modus: der Klick öffnet das Blatt
  if (z.modus === 'druck') return;
  // Tipp ins Leere beendet den Modus
  if (!z.obj) {
    if (!weit) beendeBewegen(ctx);
    return;
  }
  if (!z.drag) return;
  if (!z.bewegt) {
    gewaehlt = { art: z.obj.art, id: z.obj.id };
    neuZeichnen(ctx);
    return;
  }
  ablegen(ctx, z);
}

function zeigerAbbruch(ev, ctx, z) {
  if (ev.pointerId !== z.pid) return;
  zugBeenden();
  if (z.teile && z.bewegt) zurueckGleiten(ctx, z, null);
  else if (z.teile) wiederherstellen(z);
}

// Ziel-Daten für das gezogene Objekt: Ursprung, Kandidaten, Vorschau-Ebene. Gibt false bei fehlendem Objekt zurück.
function vorbereiten(ctx, z) {
  const gh = ctx.daten.spiel.gewaechshaus;
  const dat = objektDaten(gh, z.obj.art, z.obj.id);
  if (!dat) return false;
  z.dat = dat;
  z.teile = [];
  z.d = [0, 0];
  const teil = (elem, a0, lupe) => ({ el: elem, orig: elem.getAttribute('transform') || '', a0, lupe });
  if (z.obj.art === 'moebel') {
    const a0 = punktAusOrt({ gx: dat.gx, gy: dat.gy, drehung: dat.drehung, typ: dat.typ }, gh);
    z.teile.push(teil(z.obj.el, a0, true));
    // Pflanzen und Deko auf dem Möbel: liegen sie außerhalb der Gruppe (Lichter), werden sie mit verschoben
    for (const k of z.svg.querySelectorAll(`[data-auf="${dat.id}"]`)) {
      if (!k.closest('g[data-art="moebel"]')) z.teile.push(teil(k, null, false));
    }
    const f0 = feldAusPunkt(z.p0[0], z.p0[1], gh);
    z.versatzF = { gx: f0.gx - dat.gx, gy: f0.gy - dat.gy };
    z.letzt = { gx: dat.gx, gy: dat.gy };
    z.ziel = { gx: dat.gx, gy: dat.gy };
    z.fehler = null;
  } else {
    // Breite Deko (Bank): Mittelpunkt über beide Felder, wie in der Szene
    const breit = z.obj.art === 'deko' ? dekoBreite(dat.typ) : 1;
    const eigenerOrt = breit > 1 && Array.isArray(dat.ort.feld) ? { ...dat.ort, breite: breit } : dat.ort;
    const a0 = punktAusOrt(eigenerOrt, gh);
    if (!a0) return false;
    z.a0 = a0;
    z.teile.push(teil(z.obj.el, a0, true));
    // Kandidaten: freie Orte, der eigene Platz zählt als frei. Saatpflanzen nur Beetplätze, Topfpflanzen nie.
    const kat = z.obj.art === 'deko' ? 'deko' : dat.saat ? 'saat' : 'pflanze';
    const liste = freiePlaetze(ctx.daten, kat, dat.typ);
    liste.push(eigenerOrt);
    const gesehen = new Set();
    z.kand = [];
    for (const o of liste) {
      const schluessel = JSON.stringify(o);
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      const p = punktAusOrt(o, gh);
      if (p) z.kand.push({ ort: o, p });
    }
    // Beetplätze sind für Topfpflanzen gesperrt (nur Saatpflanzen dürfen dorthin)
    z.beet = z.obj.art === 'pflanze' && !dat.saat ? beetPunkte(gh) : [];
    // Umrisse der Möbel auf dem Bildschirm: Bodenfelder, deren Mitte darin liegt, stehen hinter einem Möbel
    z.verdeckt = moebelUmrisse(gh);
    z.ziel = dat.ort;
    z.fehler = null;
  }
  // Vorschau über dem Boden: eine Raute für Felder und Grundflächen, ein Kreis für Stellplätze und Haken
  z.vor = { raute: svgNeu('polygon', { 'pointer-events': 'none' }), kreis: svgNeu('circle', { 'pointer-events': 'none' }) };
  z.vor.raute.style.display = 'none';
  z.vor.kreis.style.display = 'none';
  z.svg.append(z.vor.raute, z.vor.kreis);
  return true;
}

// Bildschirm-Umriss jedes Möbels (konvexe Hülle aus Grundfläche und Oberkante). Die Oberkante ist der höchste Stellplatz plus etwas Luft.
function moebelUmrisse(gh) {
  const umrisse = [];
  for (const m of gh.moebel || []) {
    const def = hat(MOEBEL_ALLE, m.typ);
    if (!def) continue;
    const [w, h] = m.drehung === 90 ? [def.tiefe, def.breite] : [def.breite, def.tiefe];
    const oben = Math.max(20, ...def.plaetze.map(p => p.z || 0)) + 12;
    const ecken = [[m.gx, m.gy], [m.gx + w, m.gy], [m.gx + w, m.gy + h], [m.gx, m.gy + h]];
    const punkte = [...ecken.map(([x, y]) => iso(x, y, 0)), ...ecken.map(([x, y]) => iso(x, y, oben))];
    umrisse.push(huelle(punkte));
  }
  return umrisse;
}

// Konvexe Hülle (Andrew), Punkte gegen den Uhrzeigersinn im Bildschirm-Koordinatensystem
function huelle(punkte) {
  const p = [...punkte].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  const obenL = [];
  for (const q of [...p].reverse()) {
    while (obenL.length >= 2 && kreuz(obenL[obenL.length - 2], obenL[obenL.length - 1], q) <= 0) obenL.pop();
    obenL.push(q);
  }
  return unten.slice(0, -1).concat(obenL.slice(0, -1));
}

// Liegt der Punkt in einem konvexen Polygon (Ecken in einer Umlaufrichtung)?
function imPolygon(pt, poly) {
  let vorzeichen = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const k = (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]);
    if (k === 0) continue;
    const v = Math.sign(k);
    if (vorzeichen === 0) vorzeichen = v;
    else if (v !== vorzeichen) return false;
  }
  return true;
}

// Beetplätze aller Möbel als Bildschirmpunkte (Topfpflanzen dürfen dort nicht hin)
function beetPunkte(gh) {
  const punkte = [];
  for (const m of gh.moebel || []) {
    const def = hat(MOEBEL_ALLE, m.typ);
    if (!def) continue;
    def.plaetze.forEach((p, n) => {
      if (!p.beet) return;
      const q = punktAusOrt({ moebel: m.id, platz: n }, gh);
      if (q) punkte.push(q);
    });
  }
  return punkte;
}

// Gezogenes Objekt hebt sich: kein Wackeln, Schatten (per CSS-Klasse), Dreh-Knopf aus
function liften(z) {
  z.obj.el.classList.add('zi12-zieht');
  z.platz.parentElement.querySelectorAll('.zi12-dreh').forEach(b => { b.hidden = true; });
}

// Verschiebung auf alle Teile anwenden: Objekt (mit Anheben um die Mitte) und mitgeführte Teile in SVG-Einheiten
function versatzSetzen(z) {
  const [dx, dy] = z.d;
  const n = (v) => v.toFixed(2);
  for (const t of z.teile) {
    if (t.a0) {
      const [ax, ay] = t.a0;
      const s = t.lupe && z.bewegt ? LUPE : 1;
      t.el.setAttribute('transform', `translate(${n(ax + dx)},${n(ay + dy)}) scale(${s}) translate(${n(-ax)},${n(-ay)}) ${t.orig}`.trim());
    } else {
      t.el.setAttribute('transform', `translate(${n(dx)},${n(dy)}) ${t.orig}`.trim());
    }
  }
}

// Vorschau und Ziel nach der Verschiebung bestimmen
function zielBestimmen(ctx, z) {
  const gh = ctx.daten.spiel.gewaechshaus;
  const dat = z.dat;
  if (z.obj.art === 'moebel') {
    const fe = feldAusPunkt(z.p0[0] + z.d[0], z.p0[1] + z.d[1], gh);
    const gx = Math.round(fe.gx - z.versatzF.gx);
    const gy = Math.round(fe.gy - z.versatzF.gy);
    // Gültigkeit nur bei Feldwechsel neu prüfen
    if (gx !== z.letzt.gx || gy !== z.letzt.gy) {
      z.letzt = { gx, gy };
      const r = moebelSetzen(ctx.daten, dat.id, gx, gy, dat.drehung);
      z.ziel = r.fehler ? null : { gx, gy };
      z.fehler = r.fehler || null;
    }
    const def = hat(MOEBEL_ALLE, dat.typ);
    const breite = def ? def.breite : 1;
    const tiefe = def ? def.tiefe : 1;
    const [w, h] = dat.drehung === 90 ? [tiefe, breite] : [breite, tiefe];
    const ecken = [iso(gx, gy), iso(gx + w, gy), iso(gx + w, gy + h), iso(gx, gy + h)];
    vorschauSetzen(z, ecken, null, z.ziel !== null);
    return;
  }
  // Pflanze oder Deko: nächster Kandidat innerhalb von 0.9 Feldbreiten (inkl. Stellplatz-Höhe)
  const anker = [z.a0[0] + z.d[0], z.a0[1] + z.d[1]];
  let bestKand = null;
  let bestDist = Infinity;
  for (const k of z.kand) {
    let dd = Math.hypot(k.p[0] - anker[0], k.p[1] - anker[1]);
    // Stellplätze auf Möbeln haben Vorrang. Bodenfelder hinter einem Möbel liegen auf dem Bildschirm fast auf Höhe
    // der Tischplatte; ohne Gewichtung landete die Pflanze oft hinter dem Tisch auf dem Boden.
    if (k.ort.moebel !== undefined) dd *= 0.6;
    else if (Array.isArray(k.ort.feld) && (z.verdeckt || []).some(u => imPolygon(k.p, u))) dd *= 2.5;
    if (dd < bestDist) { bestDist = dd; bestKand = k; }
  }
  // Ein Beetplatz, der näher liegt als jeder freie Platz, sperrt den Zug (Topfpflanze auf dem Beet)
  const beetDist = (z.beet || []).reduce((m, p) => Math.min(m, Math.hypot(p[0] - anker[0], p[1] - anker[1])), Infinity);
  if (bestKand && bestDist <= 0.9 * FELD_PX && bestDist < beetDist) {
    z.ziel = bestKand.ort;
    z.fehler = null;
    const o = bestKand.ort;
    if (Array.isArray(o.feld)) {
      const [gx, gy] = o.feld;
      const w = o.breite > 1 ? o.breite : 1;
      vorschauSetzen(z, [iso(gx, gy), iso(gx + w, gy), iso(gx + w, gy + 1), iso(gx, gy + 1)], null, true);
    } else {
      vorschauSetzen(z, null, bestKand.p, true);
    }
  } else {
    z.ziel = null;
    const deko = dekoDef(dat.typ);
    const beetSperre = beetDist <= 0.9 * FELD_PX && beetDist <= bestDist;
    z.fehler = deko && deko.haengend
      ? 'Die Hängeampel passt nur an einen freien Haken.'
      : beetSperre ? 'Auf dem Beet wachsen nur Saatpflanzen.'
      : dat.saat ? 'Saatgut wächst nur auf einem freien Beetplatz.' : 'Hier ist kein freier Platz.';
    vorschauSetzen(z, null, anker, false);
  }
}

// Vorschau: Raute (Polygon) oder Kreis (Mittelpunkt), grün gültig, rot ungültig
function vorschauSetzen(z, ecken, mitte, gut) {
  const farbe = gut ? FARBE_GUT : FARBE_SCHLECHT;
  const r = z.vor.raute;
  const k = z.vor.kreis;
  for (const e of [r, k]) {
    e.setAttribute('fill', farbe);
    e.setAttribute('fill-opacity', '0.25');
    e.setAttribute('stroke', farbe);
    e.setAttribute('stroke-width', '1.6');
  }
  if (ecken) {
    r.setAttribute('points', ecken.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
    r.style.display = '';
  } else {
    r.style.display = 'none';
  }
  if (mitte) {
    k.setAttribute('cx', mitte[0].toFixed(1));
    k.setAttribute('cy', mitte[1].toFixed(1));
    k.setAttribute('r', '12');
    k.style.display = '';
  } else {
    k.style.display = 'none';
  }
}

// Loslassen: gültig speichern (Modus bleibt aktiv), ungültig zurückgleiten lassen und den Fehler melden
function ablegen(ctx, z) {
  const dat = z.dat;
  gewaehlt = { art: z.obj.art, id: z.obj.id };
  if (z.obj.art === 'moebel') {
    if (!z.ziel) return zurueckGleiten(ctx, z, z.fehler || 'Das Möbel passt hier nicht.');
    const { gx, gy } = z.ziel;
    if (gx === dat.gx && gy === dat.gy) return neuZeichnen(ctx);
    const r = moebelSetzen(ctx.daten, dat.id, gx, gy, dat.drehung);
    if (r.fehler) return zurueckGleiten(ctx, z, r.fehler);
    return ctx.speichern(r.daten);
  }
  if (!z.ziel) return zurueckGleiten(ctx, z, z.fehler);
  if (JSON.stringify(z.ziel) === JSON.stringify(dat.ort)) return neuZeichnen(ctx);
  const kat = z.obj.art === 'deko' ? 'deko' : 'pflanze';
  const r = platzieren(ctx.daten, kat, dat.id, z.ziel);
  if (r.fehler) return zurueckGleiten(ctx, z, r.fehler);
  return ctx.speichern(r.daten);
}

// Zurückgleiten in 200 ms auf den alten Platz, danach Toast mit dem Fehlertext
function zurueckGleiten(ctx, z, text) {
  if (text) ctx.toast(text);
  if (!z.teile) return neuZeichnen(ctx);
  gleitet = true;
  const [x0, y0] = z.d;
  const t0 = performance.now();
  const schritt = (jetzt) => {
    const f = Math.min(1, (jetzt - t0) / GLEITZEIT);
    z.d = [x0 * (1 - f), y0 * (1 - f)];
    versatzSetzen(z);
    if (f < 1) {
      requestAnimationFrame(schritt);
    } else {
      wiederherstellen(z);
      gleitet = false;
    }
  };
  requestAnimationFrame(schritt);
}

// Ursprüngliche Attribute und Klassen zurücksetzen, Vorschau entfernen
function wiederherstellen(z) {
  for (const t of z.teile) {
    if (t.orig) t.el.setAttribute('transform', t.orig);
    else t.el.removeAttribute('transform');
  }
  z.obj.el.classList.remove('zi12-zieht');
  z.platz.parentElement.querySelectorAll('.zi12-dreh').forEach(b => { b.hidden = false; });
  if (z.vor) {
    z.vor.raute.remove();
    z.vor.kreis.remove();
  }
  z.teile = null;
}

// ---------- Blätter (Bottom Sheets) ----------
// ---------- Blätter (Bottom Sheets) ----------

function oeffneBlatt(ctx, art, id) {
  const gh = ctx.daten.spiel.gewaechshaus;
  if (art === 'pflanze') {
    const p = gh.pflanzen.find(x => x.id === id);
    if (p) pflanzenBlatt(ctx, p);
  } else if (art === 'moebel') {
    const m = gh.moebel.find(x => x.id === id);
    if (m) moebelBlatt(ctx, m);
  } else if (art === 'deko') {
    const o = gh.deko.find(x => x.id === id);
    if (o) dekoBlatt(ctx, o);
  }
}

// Blatt öffnen und die Vorschau nach dem Einhängen einpassen
function blattOeffnen(ctx, inhalt) {
  const blatt = ctx.sheet(inhalt);
  einpassen(blatt.element);
  return blatt;
}

// Kosten für die nächste Stufe, über die echte Logik ermittelt (null, wenn nicht möglich, z. B. Stufe 4)
function levelKosten(daten, id) {
  const probe = pflanzeLeveln({ ...daten, spiel: { ...daten.spiel, samen: 1e9 } }, id);
  return probe.fehler ? null : 1e9 - probe.daten.spiel.samen;
}

// Verkaufsbereich: Knopf mit Erlös und Rückfrage, oder ein deaktivierter Knopf mit Grund
function verkaufBereich(ctx, kategorie, id, name, schliessen) {
  const probe = verkaufen(ctx.daten, kategorie, id);
  if (probe.fehler) {
    return [
      el('button', { type: 'button', class: 'knopf knopf-voll', text: 'Verkaufen', disabled: true }),
      el('p', { class: 'ga-grund', text: probe.fehler })
    ];
  }
  const erloes = probe.daten.spiel.samen - ctx.daten.spiel.samen;
  const knopf = el('button', {
    type: 'button',
    class: 'knopf knopf-voll',
    text: `Verkaufen für ${zahl(erloes)} Samen`,
    onclick: async () => {
      const wahl = await ctx.dialog({
        titel: 'Verkaufen?',
        text: `${name} für ${zahl(erloes)} Samen verkaufen?`,
        knoepfe: [
          { text: 'Verkaufen', art: 'gefahr', wert: true },
          { text: 'Behalten', art: 'leise' }
        ]
      });
      if (wahl !== true) return;
      const r = verkaufen(ctx.daten, kategorie, id);
      if (r.fehler) return ctx.toast(r.fehler);
      schliessen();
      ctx.speichern(r.daten);
    }
  });
  return [knopf];
}

// Einlagern: Teil kommt ohne Samen ins Lager und lässt sich später gratis wieder aufstellen.
// Bei einem Möbel kommt alles darauf mit (Anzahl im Toast).
function einlagernBereich(ctx, kategorie, id, schliessen, moebel = false) {
  const knopf = el('button', {
    type: 'button',
    class: 'knopf knopf-leise knopf-voll',
    text: 'Einlagern',
    onclick: () => {
      const r = einlagern(ctx.daten, kategorie, id);
      if (r.fehler) return ctx.toast(r.fehler);
      schliessen();
      ctx.speichern(r.daten);
      ctx.toast(r.anzahl > 1 ? `${r.anzahl} Teile eingelagert` : 'Eingelagert');
    }
  });
  return [
    knopf,
    el('p', { class: 'klein lg-einlagern-text', text: 'Kommt ins Lager, ohne Samen. Später gratis wieder aufstellen.' }),
    moebel ? el('p', { class: 'klein lg-einlagern-text', text: 'Alles, was darauf steht, kommt mit.' }) : null
  ];
}

// Zimmertanne: Abschnitt „Schmücken“ mit den fünf Teilen aus SCHMUCK. Antippen hängt das Teil an den Baum.
function schmuckAbschnitt(ctx, p, schliessen) {
  const gutscheine = ctx.daten.spiel.schmuckGutscheine || [];
  const winter = aktiveSaison(ctx.heute) === 'winter';
  return el('div', { class: 'adv-schmuck' },
    el('div', { class: 'adv-schmuck-titel', text: 'Schmücken' }),
    SCHMUCK.map((s) => {
      const dran = !!(p.schmuck && p.schmuck[s.teil]);
      const gutschein = gutscheine.includes(s.teil);
      let knopf;
      if (dran) {
        knopf = el('button', { type: 'button', class: 'knopf adv-schmuck-knopf', text: '✓ dran', disabled: true });
      } else if (gutschein || winter) {
        knopf = el('button', {
          type: 'button',
          class: 'knopf adv-schmuck-knopf' + (gutschein ? ' ios-knopf-gold' : ' knopf-primaer'),
          text: gutschein ? '🎁 Gutschein' : `${zahl(s.preis)} Samen`,
          onclick: () => {
            const r = schmuecken(ctx.daten, p.id, s.teil, ctx.heute);
            if (r.fehler) return ctx.toast(r.fehler);
            schliessen();
            ctx.speichern(r.daten);
            const neu = ctx.daten.spiel.gewaechshaus.pflanzen.find(x => x.id === p.id);
            if (neu) pflanzenBlatt(ctx, neu);
          }
        });
      } else {
        knopf = el('button', { type: 'button', class: 'knopf adv-schmuck-knopf', text: 'im Winter erhältlich', disabled: true });
      }
      return el('div', { class: 'adv-schmuck-zeile' }, el('span', { class: 'adv-schmuck-name', text: s.name }), knopf);
    })
  );
}

function pflanzenBlatt(ctx, p) {
  if (p.saat) return saatBlatt(ctx, p);
  const d = ctx.daten;
  const def = pflanzenDef(p);
  const name = def ? def.name : (PREISE_PFLANZEN[p.typ] ? PREISE_PFLANZEN[p.typ].name : p.typ);
  const kosten = p.stufe >= 4 ? null : levelKosten(d, p.id);
  const zuWenig = kosten !== null && d.spiel.samen < kosten;
  let blatt = null;
  const schliessen = () => { if (blatt) blatt.schliessen(); };

  const levelKnopf = el('button', {
    type: 'button',
    class: 'knopf knopf-primaer knopf-voll',
    text: kosten === null ? 'Schon auf Stufe 4' : `Leveln auf Stufe ${p.stufe + 1} für ${zahl(kosten)} Samen`,
    disabled: kosten === null || zuWenig,
    onclick: () => {
      const r = pflanzeLeveln(ctx.daten, p.id);
      if (r.fehler) return ctx.toast(r.fehler);
      schliessen();
      ctx.speichern(r.daten);
    }
  });

  const inhalt = el('div', {},
    el('h2', { class: 'ga-titel', text: name }),
    p.rar ? el('div', { class: 'ra-marke', text: 'Rarität' }) : null,
    el('div', { class: 'ga-sterne', 'aria-hidden': 'true', text: '★'.repeat(p.stufe) + '☆'.repeat(4 - p.stufe) }),
    el('div', { class: 'klein', text: `Stufe ${p.stufe} von 4` }),
    def ? vorschau(pflanzeImTopf(def, p, topfVon(p)), 'ga-vorschau') : null,
    el('div', { class: 'aktionen' },
      levelKnopf,
      topfWechselbar(p) ? el('button', {
        type: 'button',
        class: 'knopf knopf-voll',
        text: `Topf ändern (${(TOEPFE[topfVon(p)] || {}).name || 'Terrakotta'})`,
        onclick: () => { schliessen(); topfBlatt(ctx, p); }
      }) : null,
      p.stufe >= 4 ? el('p', { class: 'ga-grund', text: 'Die Pflanze ist schon auf Stufe 4.' }) : null,
      zuWenig ? el('p', { class: 'ga-grund', text: `Dafür fehlen ${zahl(kosten - d.spiel.samen)} Samen.` }) : null,
      el('button', {
        type: 'button',
        class: 'knopf knopf-voll',
        text: 'Verschieben',
        onclick: () => verschiebenStarten(ctx, 'pflanze', p.id, schliessen)
      }),
      // Raritäten lassen sich nicht verkaufen: kein Verkaufen-Knopf
      ...(p.rar ? [] : verkaufBereich(ctx, 'pflanze', p.id, name, schliessen)),
      ...einlagernBereich(ctx, 'pflanze', p.id, schliessen)
    ),
    p.typ === 'zimmertanne' ? schmuckAbschnitt(ctx, p, schliessen) : null
  );
  blatt = blattOeffnen(ctx, inhalt);
}

// Pflanze in einem bestimmten Topf zeichnen (Vorschau im Blatt)
function pflanzeImTopf(def, p, topfTyp) {
  const t = topfTyp && !p.rar ? TOEPFE[topfTyp] : null;
  return mitTopf(t ? t.zeichne : null, () => def.zeichne(p.stufe, false, 'boden', p.schmuck || null));
}

// Topf ändern: alle passenden Töpfe (Terrakotta, aus dem Lager, zum Kaufen mit Preis). Erst auswählen, dann bestätigen;
// ein neuer Topf wird erst beim Bestätigen bezahlt.
function topfBlatt(ctx, p) {
  const def = pflanzenDef(p);
  const liste = topfAuswahl(ctx.daten, p.id);
  let wahl = liste.find(t => t.aktuell) || liste[0];
  let blatt = null;
  const raster = el('div', { class: 'raster' });
  const knopfBox = el('div', { class: 'aktionen tp-knoepfe' });
  const samen = () => ctx.daten.spiel.samen;

  const unterzeile = (t) => {
    if (t.aktuell) return el('div', { class: 'sh-hinweis', text: 'Aktuell' });
    if (t.lagerId === 'standard') return el('div', { class: 'sh-preis sp12-gratis', text: 'Gratis' });
    if (t.lagerId) return el('div', { class: 'sh-preis sp12-gratis', text: 'Im Lager' });
    if (!t.freigeschaltet) return el('div', { class: 'sh-hinweis', text: `🔒 ab Level ${t.level}` });
    return el('div', { class: 'sh-preis' }, svgBox(muenzSvg(16), 'muenze-klein'), zahl(t.preis));
  };

  const zeichnen = () => {
    raster.replaceChildren(...liste.map(t => el('button', {
      type: 'button',
      class: 'karte sh-karte tp-wahl' + (t === wahl ? ' tp-aktuell' : '') + (!t.freigeschaltet ? ' sh-ausgegraut' : ''),
      'aria-pressed': t === wahl ? 'true' : 'false',
      onclick: () => { wahl = t; zeichnen(); }
    },
      el('div', { class: 'sh-bild' }, def ? vorschau(pflanzeImTopf(def, p, t.typ), 'sh-vorschau') : null),
      el('div', { class: 'sh-name', text: t.name }),
      unterzeile(t))));
    const kaufen = !wahl.lagerId;
    const zuWenig = kaufen && samen() < wahl.preis;
    knopfBox.replaceChildren(
      el('button', {
        type: 'button',
        class: 'knopf knopf-primaer knopf-voll',
        disabled: wahl.aktuell || !wahl.freigeschaltet || zuWenig ? true : null,
        text: wahl.aktuell ? 'Steht schon in diesem Topf'
          : !wahl.freigeschaltet ? `🔒 ab Level ${wahl.level}`
            : zuWenig ? `Noch ${zahl(wahl.preis - samen())} Samen`
              : kaufen ? `Für ${zahl(wahl.preis)} Samen kaufen und einsetzen` : 'Einsetzen',
        onclick: () => {
          const r = kaufen ? topfKaufenUndSetzen(ctx.daten, p.id, wahl.typ) : topfWechseln(ctx.daten, p.id, wahl.lagerId);
          if (r.fehler) return ctx.toast(r.fehler);
          blatt.schliessen();
          ctx.speichern(r.daten);
          ctx.toast(kaufen ? `${wahl.name} gekauft und eingesetzt` : `Neuer Topf: ${wahl.name}`);
        }
      }),
      el('button', { type: 'button', class: 'knopf knopf-leise knopf-voll', text: 'Abbrechen', onclick: () => blatt.schliessen() }));
    if (blatt) einpassen(blatt.element);
  };
  zeichnen();
  blatt = blattOeffnen(ctx, el('div', {},
    el('h2', { class: 'ga-titel', text: 'Topf ändern' }),
    el('p', { class: 'klein', text: 'Wähle einen Topf. Neue Töpfe werden erst beim Einsetzen bezahlt, der alte Topf kommt ins Lager (Terrakotta ist immer da).' }),
    raster, knopfBox));
}

// Blatt einer Saatpflanze auf dem Beet: Name, Seltenheit, Wachstum, Ernte, Entfernen. Leveln gibt es hier nicht.
function saatBlatt(ctx, p) {
  const def = pflanzenDef(p);
  const name = def ? def.name : p.typ;
  const seltenheit = saatSeltenheit(p.typ);
  const stufe = Math.min(4, p.stufe || 1);
  const fortschritt = p.fortschritt || 0;
  const ernteTage = p.ernteTage || 0;
  const reif = erntereif(p);
  let blatt = null;
  const schliessen = () => { if (blatt) blatt.schliessen(); };

  // Die Stufe steigt alle 2 Budget-Tage: bis zur nächsten fehlen 2 * Stufe - Fortschritt Tage
  let status;
  if (stufe < 4) {
    const bis = Math.max(1, 2 * stufe - fortschritt);
    status = `Wächst an Budget-Tagen: noch ${bis} ${bis === 1 ? 'Tag' : 'Tage'} bis Stufe ${stufe + 1}`;
  } else if (reif) {
    status = 'Erntereif! 🌾';
  } else {
    const noch = Math.max(1, ERNTE_WARTE_TAGE - ernteTage);
    status = `Nächste Ernte in ${noch} ${noch === 1 ? 'Budget-Tag' : 'Budget-Tagen'}`;
  }

  const beetId = p.ort && p.ort.moebel;
  const reifeImBeet = beetId ? reifImBeet(ctx.daten, beetId) : 0;
  const erntKnopf = reif
    ? el('button', { type: 'button', class: 'knopf knopf-primaer knopf-voll', text: 'Ernten', onclick: () => ernteStarten(ctx, p, schliessen) })
    : null;
  // Mehrere reif im selben Beet: alle auf einmal
  const alleKnopf = reifeImBeet > 1
    ? el('button', { type: 'button', class: 'knopf knopf-voll', text: `Alle im Beet ernten (${reifeImBeet}) 🌾`, onclick: () => beetErnteStarten(ctx, beetId, schliessen) })
    : null;
  const entfernKnopf = el('button', {
    type: 'button',
    class: 'knopf knopf-voll',
    text: 'Entfernen',
    onclick: async () => {
      const wahl = await ctx.dialog({
        titel: 'Entfernen?',
        text: `${name} vom Beet entfernen? Die Saat bringt dabei keine Samen.`,
        knoepfe: [
          { text: 'Entfernen', art: 'gefahr', wert: true },
          { text: 'Behalten', art: 'leise' }
        ]
      });
      if (wahl !== true) return;
      const r = verkaufen(ctx.daten, 'pflanze', p.id);
      if (r.fehler) return ctx.toast(r.fehler);
      schliessen();
      ctx.speichern(r.daten);
    }
  });

  const inhalt = el('div', {},
    el('h2', { class: 'ga-titel', text: name }),
    seltenheit ? el('div', { class: 'g20-selten g20-selten-' + seltenheit, text: SELTEN_TEXT[seltenheit] || seltenheit }) : null,
    el('div', { class: 'ga-sterne', 'aria-hidden': 'true', text: '★'.repeat(stufe) + '☆'.repeat(4 - stufe) }),
    el('div', { class: 'klein', text: `Stufe ${stufe} von 4` }),
    def ? vorschau(def.zeichne(stufe, false), 'ga-vorschau') : null,
    el('div', { class: 'aktionen' },
      el('p', { class: reif ? 'g20-status g20-reif' : 'g20-status', text: status }),
      erntKnopf,
      alleKnopf,
      // Einlagern behält Stufe und Wachstum; später gratis wieder auf ein freies Beet setzen
      ...einlagernBereich(ctx, 'pflanze', p.id, schliessen),
      entfernKnopf
    )
  );
  blatt = blattOeffnen(ctx, inhalt);
}

// Ernte: Samen gutschreiben (Münzflug über belohnen), bei Gratis-Tüte ein zweiter Hinweis
// Alle reifen Pflanzen eines Beets ernten: speichern, dann über jeder Pflanze Samen aufsteigen lassen
function beetErnteStarten(ctx, moebelId, schliessen) {
  const r = beetErnten(ctx.daten, moebelId, ctx.heute);
  if (r.fehler) return ctx.toast(r.fehler);
  schliessen();
  ctx.speichern(r.daten);
  requestAnimationFrame(() => samenAufsteigen(r.ernte));
  ctx.belohnen([{ art: 'ernte', samen: r.samen }]);
  if (r.gratis) ctx.toast(r.gratis === 1 ? '+ eine Samentüte gratis! 🎁' : `+ ${r.gratis} Samentüten gratis! 🎁`);
}

// Über jeder geernteten Pflanze steigt „+N“ mit Münze auf (nacheinander, leicht versetzt)
function samenAufsteigen(ernte) {
  ernte.forEach((e, i) => {
    const g = document.querySelector(`.ga-szene [data-art="pflanze"][data-id="${CSS.escape(e.id)}"]`);
    if (!g) return;
    const b = g.getBoundingClientRect();
    const plus = el('div', { class: 'ga-ernte-plus', 'aria-hidden': 'true' }, svgBox(muenzSvg(16), 'muenze-klein'), `+${zahl(e.samen)}`);
    plus.style.left = `${b.left + b.width / 2}px`;
    plus.style.top = `${b.top + b.height * 0.25}px`;
    plus.style.animationDelay = `${i * 140}ms`;
    document.body.append(plus);
    setTimeout(() => plus.remove(), 1700 + i * 140);
  });
}

function ernteStarten(ctx, p, schliessen) {
  const r = ernten(ctx.daten, p.id, ctx.heute);
  if (r.fehler) return ctx.toast(r.fehler);
  schliessen();
  ctx.speichern(r.daten);
  requestAnimationFrame(() => samenAufsteigen([{ id: p.id, samen: r.samen }]));
  ctx.belohnen([{ art: 'ernte', samen: r.samen }]);
  if (r.gratis) ctx.toast('+ eine Samentüte gratis! 🎁');
}

function moebelBlatt(ctx, m) {
  const def = hat(MOEBEL_ALLE, m.typ);
  const name = def ? def.name : (PREISE_MOEBEL[m.typ] ? PREISE_MOEBEL[m.typ].name : m.typ);
  const breite = def ? def.breite : 1;
  const tiefe = def ? def.tiefe : 1;
  const [w, h] = m.drehung === 90 ? [tiefe, breite] : [breite, tiefe];
  const plaetze = def ? def.plaetze.length : 0;
  const beet = !!def && def.plaetze.some(p => p.beet);
  const neueDrehung = m.drehung === 90 ? 0 : 90;
  let blatt = null;
  const schliessen = () => { if (blatt) blatt.schliessen(); };

  const inhalt = el('div', {},
    el('h2', { class: 'ga-titel', text: name }),
    def ? vorschau(def.zeichne(2, 2, m.drehung), 'ga-vorschau') : null,
    el('p', { class: 'klein', text: `Belegt ${w} × ${h} Felder · ${plaetze} ${beet ? 'Beetplätze für Saatpflanzen' : 'Stellplätze für Pflanzen'}` }),
    el('div', { class: 'aktionen' },
      beet && reifImBeet(ctx.daten, m.id) ? el('button', {
        type: 'button',
        class: 'knopf knopf-primaer knopf-voll',
        text: `Alle ernten (${reifImBeet(ctx.daten, m.id)} reif) 🌾`,
        onclick: () => beetErnteStarten(ctx, m.id, schliessen)
      }) : null,
      el('button', {
        type: 'button',
        class: 'knopf knopf-voll',
        text: 'Verschieben',
        onclick: () => verschiebenStarten(ctx, 'moebel', m.id, schliessen)
      }),
      el('button', {
        type: 'button',
        class: 'knopf knopf-voll',
        text: neueDrehung === 90 ? 'Auf 90° drehen' : 'Zurück auf 0° drehen',
        onclick: () => {
          const r = moebelSetzen(ctx.daten, m.id, m.gx, m.gy, neueDrehung);
          if (r.fehler) return ctx.toast(r.fehler);
          schliessen();
          ctx.speichern(r.daten);
        }
      }),
      ...verkaufBereich(ctx, 'moebel', m.id, name, schliessen),
      ...einlagernBereich(ctx, 'moebel', m.id, schliessen, true)
    )
  );
  blatt = blattOeffnen(ctx, inhalt);
}

function dekoBlatt(ctx, o) {
  const def = dekoDef(o.typ);
  const name = def ? def.name : (PREISE_DEKO[o.typ] ? PREISE_DEKO[o.typ].name : o.typ);
  let blatt = null;
  const schliessen = () => { if (blatt) blatt.schliessen(); };

  const inhalt = el('div', {},
    el('h2', { class: 'ga-titel', text: name }),
    def ? vorschau(def.zeichne(), 'ga-vorschau') : null,
    el('div', { class: 'aktionen' },
      el('button', {
        type: 'button',
        class: 'knopf knopf-voll',
        text: 'Verschieben',
        onclick: () => verschiebenStarten(ctx, 'deko', o.id, schliessen)
      }),
      ...verkaufBereich(ctx, 'deko', o.id, name, schliessen),
      ...einlagernBereich(ctx, 'deko', o.id, schliessen)
    )
  );
  blatt = blattOeffnen(ctx, inhalt);
}

// ---------- Konfetti ----------

// 20 kleine grüne Blätter fallen über die Szene, danach werden sie entfernt. gold: goldene Blätter (Rarität).
function konfettiStarten(wurzel, gold = false) {
  const schicht = el('div', { class: 'ga-konfetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 20; i++) {
    const links = (8 + Math.random() * 84).toFixed(1);
    const dx = Math.round(Math.random() * 120 - 60);
    const rot = Math.round(Math.random() * 540 - 270);
    const verzoegerung = (Math.random() * 0.35).toFixed(2);
    schicht.append(el('span', {
      class: gold ? 'ga-blatt ra-blatt' : 'ga-blatt',
      style: `left:${links}%;--ga-dx:${dx}px;--ga-rot:${rot}deg;animation-delay:${verzoegerung}s`
    }));
  }
  wurzel.append(schicht);
  setTimeout(() => schicht.remove(), 2200);
}
