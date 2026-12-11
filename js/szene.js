// Isometrische Gewaechshaus-Szene als SVG. Der Raum (Boden, Waende, Efeu, Licht, Zaun, Blumenkasten,
// Deckenhaken) liegt hier; Moebel, Pflanzen und Deko (inkl. Haengeampel) kommen aus js/grafik/. Reines JavaScript, keine externen Bilder.

import { iso, KON, BLATT_FARBEN, f, p2, tr, poly, linie, kreis, oval, pfad, gruppe, kiste, gerundet, qb, zufall, defs, bodenschatten, TW, TH, OX, OY } from './grafik/hilfen.js';
import { MOEBEL, feldPunkt } from './grafik/moebel.js';
import { MOEBEL2 } from './grafik/moebel2.js';
import { PFLANZEN } from './grafik/pflanzen.js';
import { PFLANZEN2 } from './grafik/pflanzen2.js';
import * as R from './grafik/raritaeten.js';
import { DEKO } from './grafik/deko.js';
import { DEKO2 } from './grafik/deko2.js';
import { DEKO_AUF_MOEBEL } from './grafik/deko-klein.js';
import { SAAT } from './grafik/saat.js';
import { SAISON } from './grafik/saison.js';
import { TOEPFE } from './grafik/toepfe.js';
import { mitTopf } from './grafik/topfwahl.js';

// Groessenfaktor fuer Raritaeten (ueber R.RAR_SKALA, falls das Grafik-Modul ihn exportiert; sonst 1.15)
const RAR_SKALA = R.RAR_SKALA ?? 1.15;

// Grafiken aus allen Quellen (SPEC-2): Grundbestand plus Beete, Spaetspiel und Saison
const MOEBEL_ALLE = { ...MOEBEL, ...MOEBEL2 };
const PFLANZEN_ALLE = { ...PFLANZEN, ...PFLANZEN2 };
const DEKO_ALLE = { ...DEKO, ...DEKO2 };
// Eintrag nur, wenn der Typ wirklich in der Tabelle steht (keine Treffer wie constructor)
const hat = (tabelle, typ) => (Object.prototype.hasOwnProperty.call(tabelle, typ) ? tabelle[typ] : null);
// Saisonartikel mit der gewuenschten art (pflanze, deko, saat), sonst null
const saisonArt = (typ, art) => {
  const e = hat(SAISON, typ);
  return e && e.art === art ? e : null;
};
// Grafik eines Objekts: Raritaet, Saatpflanze (ohne Topf) oder Topf- bzw. Deko-Grafik. Unbekannt: null.
function grafikVon(o) {
  if (o.art === 'deko') return hat(DEKO_ALLE, o.typ) || saisonArt(o.typ, 'deko');
  if (o.rar) return hat(R.RARITAETEN, o.typ);
  if (o.saat) return hat(SAAT, o.typ) || saisonArt(o.typ, 'saat');
  return hat(PFLANZEN_ALLE, o.typ) || saisonArt(o.typ, 'pflanze');
}
// Stellplatz n eines Moebels (MOEBEL oder MOEBEL2) in Feldkoordinaten plus Hoehe z, dazu beet (Beetplatz)
function platzVon(m, n) {
  const def = hat(MOEBEL_ALLE, m.typ);
  const p = def && def.plaetze[n];
  if (!p) return null;
  const [gx, gy] = feldPunkt(m.gx, m.gy, m.drehung, p.dx, p.dy);
  return { gx, gy, z: p.z, beet: !!p.beet, hoehe: p.hoehe > 0 ? p.hoehe : 0 };
}
// Grobe Hoehen einer Pflanze (Einheiten vor Skalierung) je Groessenklasse und Stufe 1..4, fuer Plaetze mit hoehe
const PFLANZEN_HOEHE = { klein: [18, 26, 34, 42], gross: [30, 44, 58, 72] };
// Gemessene Hoehe (Bounding Box, ohne Skalierung) der Topfpflanzen je Stufe 1 bis 4, fuer Plaetze mit lichter Hoehe
const GEMESSENE_HOEHE = {
  monstera: [48, 57, 77, 85],
  kaktus: [29, 33, 37, 45],
  sonnenblume: [35, 71, 99, 121],
  tomate: [58, 82, 105, 122],
  efeutute: [35, 37, 40, 42],
  bogenhanf: [34, 42, 51, 58],
  aloe: [29, 32, 36, 58],
  gruenlilie: [30, 34, 37, 42],
  gluecksfeder: [56, 70, 76, 78],
  echeverie: [22, 24, 24, 52],
  geigenfeige: [55, 72, 87, 102],
  orchidee: [23, 42, 48, 52],
  calathea: [36, 42, 46, 51],
  bostonfarn: [31, 34, 36, 37],
  lavendel: [28, 36, 50, 59],
  basilikum: [32, 35, 39, 41],
  erdbeere: [34, 36, 38, 38],
  zitrone: [50, 57, 63, 67],
  bonsai: [30, 36, 40, 44],
  kletterrose: [92, 92, 92, 92],
  strelitzie: [52, 65, 74, 89],
  alocasia: [53, 68, 77, 91],
  olivenbaum: [50, 60, 70, 82],
  kentia: [62, 72, 87, 100],
  feigenbaum: [68, 82, 90, 101],
  kannenpflanze: [34, 40, 43, 46],
  bananenstaude: [58, 72, 81, 90],
  hoya: [28, 28, 28, 28]
};
// Geschaetzte Hoehe: Feld hoehe der Grafik (Hoehe bei Stufe 4, Zwischenstufen anteilig), sonst die Tabelle
function geschaetzteHoehe(o, def) {
  const stufe = Math.min(4, Math.max(1, Math.round(o.stufe) || 1));
  if (!o.saat && !o.rar && Object.prototype.hasOwnProperty.call(GEMESSENE_HOEHE, o.typ)) return GEMESSENE_HOEHE[o.typ][stufe - 1];
  const tab = PFLANZEN_HOEHE[def.groesse || (o.saat ? 'klein' : 'gross')] || PFLANZEN_HOEHE.gross;
  if (Number.isFinite(def.hoehe)) return def.hoehe * tab[stufe - 1] / tab[3];
  return tab[stufe - 1];
}
// Wartezeit einer Saatpflanze bis zur Ernte in Budget-Tagen (wie in spiel.js)
export const ERNTE_WARTE_TAGE = 3;
// Erntereif: ausgewachsene Saatpflanze (Stufe 4) mit abgelaufener Wartezeit
export function erntereif(p) {
  return !!p && !!p.saat && p.stufe >= 4 && (p.ernteTage || 0) >= ERNTE_WARTE_TAGE;
}
// Erntemarke ueber einer reifen Beetpflanze: goldener Kreis mit Sichel, pulsiert (CSS-Klasse g20-ernte)
const ERNTE_Y = -62;
function erntemarke() {
  return `<g class="g20-ernte" pointer-events="none">` +
    kreis(0, ERNTE_Y, 8, 'fill="#e8b83a" stroke="#6b4a3a" stroke-width="1.1"') +
    pfad(`M-4.5,${f(ERNTE_Y + 2)} Q0,${f(ERNTE_Y - 9)} 4.5,${f(ERNTE_Y - 3)} Q0,${f(ERNTE_Y - 4)} -4.5,${f(ERNTE_Y + 2)}Z`,
      'fill="#fff6d5" stroke="#6b4a3a" stroke-width="0.6" stroke-linejoin="round"') +
    '</g>';
}

const FUGE = 'stroke="#c9a27a" stroke-width="0.8" stroke-linejoin="round"';
// Standardgroesse des Bodens in Feldern. Alle Masse unten sind auf 6 gerechnet und mit faktor skaliert.
const BASIS = 6;
// Erlaubte Groessen des Gewaechshauses in Feldern
const GROESSEN = [6, 7, 8, 9, 10];
const groesseAus = (g) => (GROESSEN.includes(g) ? g : BASIS);
// Abstand zweier benachbarter Feldmitten im SVG (Maß für den Fangradius beim Verschieben)
export const FELD_PX = Math.hypot(TW / 2, TH / 2);
// Markierungen (freie Plaetze, Haken, Felder, Moebel-Grundflaechen): kraeftige Koralle, weisse Aussenkontur, pulsierend
const MARKE_FARBE = '#e88a7a';
const MARKE_R = 14;
const MARKE_PULS = 1.4;
// Versatz des Pulses je Markierung (s), damit nicht alle gleichzeitig schlagen
const markeVersatz = (k) => `${((-k * 0.37) % MARKE_PULS).toFixed(2)}s`;

// Gewaechshaus-Designs (zustand.design). Fehlend oder unbekannt: dielen, teak. design.dach wird nicht gezeichnet.
const BODEN_DESIGNS = ['dielen', 'terrazzo', 'fischgraet', 'fliesen', 'marmor'];
const RAHMEN_DESIGNS = ['teak', 'petrol', 'messing', 'senf'];
function designAus(z) {
  const d = (z && z.design) || {};
  return {
    boden: BODEN_DESIGNS.includes(d.boden) ? d.boden : 'dielen',
    rahmen: RAHMEN_DESIGNS.includes(d.rahmen) ? d.rahmen : 'teak',
  };
}
// Farben der Rahmenteile: grund, licht (Lichtkante), schatten (Schattenkante), maser (feine Linie), verbinder (Messing-Verbinder)
const RAHMEN_FARBEN = {
  teak: { grund: '#b8743d', licht: '#d99a5b', schatten: '#8a5228', maser: '#9c5f2e', verbinder: '#c9a14a' },
  petrol: { grund: '#2f6f73', licht: '#5f9ca0', schatten: '#1f4f52', maser: '#285d61', verbinder: '#c9a14a' },
  messing: { grund: '#c9a14a', licht: '#e6c978', schatten: '#9a7530', maser: '#b38f3c', verbinder: '#a88436', glanz: '#fff6d0' },
  senf: { grund: '#d9a441', licht: '#f0cc78', schatten: '#a87a25', maser: '#bf8e35', verbinder: '#c9a14a' },
};

let zaehler = 0;

// Attributwert sicher machen (fuer data-id und data-ort)
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// ---------- Tageszeit ----------

const ZEITEN = ['morgen', 'tag', 'abend', 'nacht'];
// Tageszeit aus der lokalen Uhrzeit: 5 bis 8 morgen, 8 bis 18 tag, 18 bis 21 abend, sonst nacht
export function tageszeitAus(date) {
  const h = date.getHours();
  if (h >= 5 && h < 8) return 'morgen';
  if (h >= 8 && h < 18) return 'tag';
  if (h >= 18 && h < 21) return 'abend';
  return 'nacht';
}

// Sechs Lichtphasen (SPEC-5): morgen 5 bis 8, vormittag 8 bis 11, mittag 11 bis 15, nachmittag 15 bis 18, abend 18 bis 21, nacht 21 bis 5
const PHASEN = ['morgen', 'vormittag', 'mittag', 'nachmittag', 'abend', 'nacht'];
export function phaseAus(date) {
  const h = date.getHours();
  if (h >= 5 && h < 8) return 'morgen';
  if (h >= 8 && h < 11) return 'vormittag';
  if (h >= 11 && h < 15) return 'mittag';
  if (h >= 15 && h < 18) return 'nachmittag';
  if (h >= 18 && h < 21) return 'abend';
  return 'nacht';
}
// Alte Tageszeit zu einer Phase (vormittag, mittag, nachmittag zählen als tag)
const TAGESZEIT_VON_PHASE = { morgen: 'morgen', vormittag: 'tag', mittag: 'tag', nachmittag: 'tag', abend: 'abend', nacht: 'nacht' };
// Phase zu einer vorgegebenen Tageszeit (ohne Phase): tag nimmt die Uhrzeit, wenn sie im Tag liegt, sonst mittag
function phaseFuerZeit(zeit, date) {
  if (zeit === 'tag') {
    const p = phaseAus(date);
    return TAGESZEIT_VON_PHASE[p] === 'tag' ? p : 'mittag';
  }
  return { morgen: 'morgen', abend: 'abend', nacht: 'nacht' }[zeit];
}

// Himmel-Verlauf je Phase (oben nach unten, Stoppstellen gleichmäßig verteilt)
const HIMMEL = {
  morgen: ['#f5b1a0', '#ffe3d1'],
  vormittag: ['#7fbfe8', '#d9effb'],
  mittag: ['#3f8fd6', '#9fd3f2'],
  nachmittag: ['#8fb3dd', '#ffd38a', '#ffb466'],
  abend: ['#7d5aa8', '#e9a06e'],
  nacht: ['#17204a', '#33457a'],
};
const himmelId = (uid, phase) => `${uid}-himmel-${phase}`;
function himmelDefs(uid, phase) {
  const c = HIMMEL[phase];
  if (!c) return '';
  const n = c.length - 1;
  const stops = c.map((farbe, i) => `<stop offset="${f(i / n)}" stop-color="${farbe}"/>`).join('');
  return '<defs>' + `<linearGradient id="${himmelId(uid, phase)}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>` + '</defs>';
}

// Wolkenfarbe und Deckkraft je Phase
const WOLKE = { nachmittag: ['#ffe3b0', 0.85], abend: ['#f7b8c8', 0.9], nacht: ['#7d8db3', 0.45] };

// Sterne in der Nacht (deterministisch, eigener Zufallsgenerator), 15 bis 25 Stueck, verteilt auf beide Waende
function sternPunkte(G) {
  const r = zufall(5051);
  const n = 15 + Math.floor(r() * 11);
  const liste = [];
  for (let k = 0; k < n; k++) {
    liste.push({ w: k % 2 ? 'B' : 'A', s: 0.2 + r() * (G - 0.4), t: 40 + r() * 165, r: 0.6 + r() * 0.7 });
  }
  return liste;
}

// Gesamttoenung des Raums je Phase (Raumhuelle: Boden plus beide Waende). mittag bleibt neutral (null).
const TOENUNG = {
  morgen: ['#ffb3c1', 0.12],
  vormittag: ['#fff4e0', 0.04],
  mittag: null,
  nachmittag: ['#ffc247', 0.14],
  abend: ['#7a3418', 0.26],
  nacht: ['#1f2a55', 0.32],
};
function raumtoenung(G, phase) {
  const t = TOENUNG[phase];
  if (!t) return '';
  const [farbe, deckkraft] = t;
  const huelle = [iso(0, G, 0), iso(G, G, 0), iso(G, 0, 0), iso(G, 0, 220), iso(0, 0, 220), iso(0, G, 220)];
  return poly(huelle, `fill="${farbe}" opacity="${deckkraft}"`);
}

// ---------- Boden und Wande ----------

const WM = { A: 'matrix(48,24,0,-1,400,315)', B: 'matrix(-48,24,0,-1,400,315)' };
// Punkt auf Wand A (entlang gy=0, Parameter s = gx) oder B (entlang gx=0, s = gy); t = Hoehe z
const wp = (w, s, t) => (w === 'A' ? iso(s, 0, t) : iso(0, s, t));

// Rahmenstab in Wand w (s entlang der Wand, t = Hoehe). Grundton, Lichtkante oben (quer) oder links (senkrecht),
// Schattenkante unten oder rechts. quer: laengs waagerecht (Riegel, Sockel).
function stab(w, s0, s1, t0, t1, c, quer = false) {
  const P = (s, t) => wp(w, s, t);
  const ecken = [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)];
  let s = poly(ecken, `fill="${c.grund}"`);
  if (quer) {
    const h = t1 - t0, d = s1 - s0;
    s += poly([P(s0, t1 - 0.3 * h), P(s1, t1 - 0.3 * h), P(s1, t1 - 0.05 * h), P(s0, t1 - 0.05 * h)], `fill="${c.licht}" opacity="0.8"`);
    s += poly([P(s0, t0), P(s1, t0), P(s1, t0 + 0.2 * h), P(s0, t0 + 0.2 * h)], `fill="${c.schatten}" opacity="0.8"`);
    if (d > 1) {
      s += linie(P(s0 + 0.1 * d, (t0 + t1) / 2), P(s1 - 0.1 * d, (t0 + t1) / 2), `stroke="${c.maser}" stroke-width="0.6" opacity="0.7"`);
    }
    if (c.glanz) {
      s += linie(P(s0 + 0.1 * d, t1 - 0.15 * h), P(s1 - 0.1 * d, t1 - 0.15 * h), `stroke="${c.glanz}" stroke-width="0.7" opacity="0.8"`);
    }
  } else {
    const d = s1 - s0, hh = t1 - t0;
    s += poly([P(s0 + 0.15 * d, t0), P(s0 + 0.4 * d, t0), P(s0 + 0.4 * d, t1), P(s0 + 0.15 * d, t1)], `fill="${c.licht}" opacity="0.8"`);
    s += poly([P(s1 - 0.2 * d, t0), P(s1, t0), P(s1, t1), P(s1 - 0.2 * d, t1)], `fill="${c.schatten}" opacity="0.8"`);
    if (c.glanz) {
      s += linie(P(s0 + 0.25 * d, t0 + 0.1 * hh), P(s0 + 0.25 * d, t1 - 0.1 * hh), `stroke="${c.glanz}" stroke-width="0.7" opacity="0.8"`);
    }
  }
  s += poly(ecken, `fill="none" ${KON}`);
  return s;
}

// Messing-Verbinder an einer Kreuzung (kleiner Knopf mit Glanzpunkt)
function verbinder(p, c) {
  return kreis(p[0], p[1], 1.9, `fill="${c.verbinder}" stroke="#6b4a3a" stroke-width="0.8"`) +
    kreis(p[0] - 0.5, p[1] - 0.5, 0.6, 'fill="#fff6d0" opacity="0.8"');
}

function wand(w, uid, G, faktor, phase, sterne, c) {
  let s = '';
  // Clip-Pfad = Glasflaeche der Wand: Wolken werden nur innerhalb des Glases gezeichnet
  const clipId = `${uid}-glas${w}`;
  s += `<clipPath id="${clipId}">` + poly([wp(w, 0, 30), wp(w, G, 30), wp(w, G, 220), wp(w, 0, 220)], '') + '</clipPath>';
  s += poly([wp(w, 0, 30), wp(w, G, 30), wp(w, G, 220), wp(w, 0, 220)], `fill="url(#${himmelId(uid, phase)})" ${KON}`);
  // Himmel-Deko im Glas: Sterne (nacht), Mondsichel (nacht, Wand A), blasse Sonne tief (morgen, Wand A)
  let himmel = '';
  for (const st of sterne) {
    if (st.w !== w) continue;
    const p = wp(w, st.s, st.t);
    himmel += kreis(p[0], p[1], st.r, 'fill="#fff6d5" opacity="0.85"');
  }
  if (phase === 'nacht' && w === 'A') {
    // Mondsichel: Vollkreis mit Maske, die einen versetzten Kreis ausspart
    const m = wp('A', 2.25 * faktor, 125);
    s += `<mask id="${uid}-mond" maskUnits="userSpaceOnUse" x="-500" y="-500" width="1400" height="1400">` +
      `<rect x="-500" y="-500" width="1400" height="1400" fill="#ffffff"/>` +
      kreis(m[0] + 3.2, m[1] - 2.2, 7, 'fill="#000000"') + '</mask>';
    himmel += kreis(m[0], m[1], 8, `fill="#f4f1d6" mask="url(#${uid}-mond)"`);
  }
  if (phase === 'morgen' && w === 'A') {
    const q = wp('A', 2.25 * faktor, 75);
    himmel += kreis(q[0], q[1], 11, 'fill="#fff3d6" opacity="0.35"') + kreis(q[0], q[1], 6.5, 'fill="#fff8e6" opacity="0.95"');
  }
  // Wolken, in Wandkoordinaten (s, t) ueber Transformationsmatrix
  const wolken = [[1.4, 185, 1.1], [3.7, 118, 0.9], [5.0, 200, 1.0]];
  const [wolkenFarbe, wolkenDeckkraft] = WOLKE[phase] || ['#ffffff', 0.9];
  s += `<g clip-path="url(#${clipId})">` + himmel + `<g transform="${WM[w]}" fill="${wolkenFarbe}" opacity="${wolkenDeckkraft}">` + wolken.map(([cx0, cy, sc]) => {
    const cx = cx0 * faktor;
    return `<ellipse cx="${cx - 0.18 * sc}" cy="${cy}" rx="${0.2 * sc}" ry="${9 * sc}"/>` +
    `<ellipse cx="${cx + 0.12 * sc}" cy="${cy + 4 * sc}" rx="${0.22 * sc}" ry="${11 * sc}"/>` +
    `<ellipse cx="${cx + 0.4 * sc}" cy="${cy - 1}" rx="${0.18 * sc}" ry="${8 * sc}"/>`;
  }).join('') + '</g></g>';
  // Rahmen: Sprossen (senkrecht), Querriegel, Eckpfosten, Sockel; Messing-Verbinder an allen Kreuzungen
  const sprossen = [1.5, 3, 4.5].map((sv0) => sv0 * faktor);
  for (const sv of sprossen) {
    s += stab(w, sv - 0.05, sv + 0.05, 30, 220, c);
  }
  for (const th of [95, 160]) {
    s += stab(w, 0, G, th - 2, th + 2, c, true);
  }
  // Eckpfosten
  s += stab(w, 0, 0.15, 30, 220, c) + stab(w, G - 0.15, G, 30, 220, c);
  // Holzsockel
  s += stab(w, 0, G, 0, 30, c, true);
  for (const th of [95, 160]) {
    for (const sv of [0.075, ...sprossen, G - 0.075]) {
      s += verbinder(wp(w, sv, th), c);
    }
  }
  return s;
}

// Boden (Dielen): Schachbrett aus zwei Holztoenen mit Fugen
function dielen(G) {
  let s = '';
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      s += poly([iso(i, j), iso(i + 1, j), iso(i + 1, j + 1), iso(i, j + 1)],
        `fill="${(i + j) % 2 ? '#e2bd94' : '#e9c9a3'}" ${FUGE}`);
    }
  }
  return s;
}

// Terrazzo: Creme mit bunten Splittern, deterministisch (eigener Zufallsgenerator)
function terrazzo(G) {
  const r = zufall(8803);
  const farben = ['#d9693b', '#2f6f73', '#d9a441', '#9fb79a', '#8a5228', '#b8743d'];
  let s = '';
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      s += poly([iso(i, j), iso(i + 1, j), iso(i + 1, j + 1), iso(i, j + 1)],
        'fill="#f3e6cf" stroke="#d9c7a8" stroke-width="0.6" stroke-linejoin="round"');
      for (let k = 0; k < 7; k++) {
        const x = i + 0.12 + r() * 0.7, y = j + 0.12 + r() * 0.7, g = 0.05 + r() * 0.07;
        const farbe = farben[Math.floor(r() * farben.length)];
        const ecken = [[x, y], [x + g * (1 + r()), y + g * 0.3 * r()], [x + g * r(), y + g * (0.8 + r())]];
        s += poly(ecken.map((p) => iso(p[0], p[1])), `fill="${farbe}" opacity="0.9"`);
      }
    }
  }
  return s;
}

// Fischgraet: Teakdielen in Viertelfeld-Streifen, je Feld die Laufrichtung gewechselt (isometrische Andeutung)
function fischgraet(G) {
  const farben = ['#b8743d', '#c98f5a', '#a86b43', '#d99a5b'];
  let s = '';
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      const laengs = (i + j) % 2 === 0;
      for (let k = 0; k < 4; k++) {
        const a = k * 0.25, b = a + 0.25;
        const c = farben[(i * 3 + j * 5 + k) % 4];
        const ecken = laengs
          ? [[i, j + a], [i + 1, j + a], [i + 1, j + b], [i, j + b]]
          : [[i + a, j], [i + b, j], [i + b, j + 1], [i + a, j + 1]];
        s += poly(ecken.map((p) => iso(p[0], p[1])), `fill="${c}" stroke="#8a5228" stroke-width="0.6" stroke-linejoin="round"`);
      }
    }
  }
  return s;
}

// Zementfliesen: Schachbrett Creme und Petrol, in jeder Fliese eine Raute in der Gegenfarbe
function fliesen(G) {
  let s = '';
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      const hell = (i + j) % 2 === 0;
      const grund = hell ? '#f3e6cf' : '#2f6f73';
      const ziel = hell ? '#2f6f73' : '#f3e6cf';
      s += poly([iso(i, j), iso(i + 1, j), iso(i + 1, j + 1), iso(i, j + 1)],
        `fill="${grund}" stroke="#b7aa98" stroke-width="0.7" stroke-linejoin="round"`);
      const raute = [[i + 0.5, j + 0.18], [i + 0.82, j + 0.5], [i + 0.5, j + 0.82], [i + 0.18, j + 0.5]];
      s += poly(raute.map((p) => iso(p[0], p[1])), `fill="${ziel}" opacity="0.85" stroke="${grund}" stroke-width="0.6" stroke-linejoin="round"`);
      const m = iso(i + 0.5, j + 0.5);
      s += kreis(m[0], m[1], 1.6, `fill="${grund}"`);
    }
  }
  return s;
}

// Marmor: helle Creme-Platten mit feinen grauen Adern, deterministisch (eigener Zufallsgenerator), leichte Fugen, dezenter Glanz
function marmor(G) {
  const r = zufall(6107);
  let s = '';
  for (let i = 0; i < G; i++) {
    for (let j = 0; j < G; j++) {
      s += poly([iso(i, j), iso(i + 1, j), iso(i + 1, j + 1), iso(i, j + 1)],
        'fill="#f1ede6" stroke="#d8d2c8" stroke-width="0.7" stroke-linejoin="round"');
      for (let k = 0; k < 2; k++) {
        let x = i + 0.1 + r() * 0.8, y = j + 0.1 + r() * 0.8;
        let d = `M${p2(iso(x, y))}`;
        for (let n = 0; n < 4; n++) {
          x = Math.min(i + 0.95, Math.max(i + 0.05, x + (r() - 0.4) * 0.35));
          y = Math.min(j + 0.95, Math.max(j + 0.05, y + (r() - 0.3) * 0.35));
          d += `L${p2(iso(x, y))}`;
        }
        s += pfad(d, 'fill="none" stroke="#9a9590" stroke-width="0.6" stroke-linecap="round" opacity="0.55"');
      }
      s += poly([iso(i + 0.1, j + 0.1), iso(i + 0.45, j + 0.1), iso(i + 0.1, j + 0.45)], 'fill="#ffffff" opacity="0.25"');
    }
  }
  return s;
}
function bodenplatte(uid, G, boden) {
  const P0 = iso(0, 0), P1 = iso(G, 0), P2 = iso(G, G), P3 = iso(0, G);
  // Silhouette mit 14 px dicker Kante nach unten
  const kontur = [P0, P1, [P1[0], P1[1] + 14], [P2[0], P2[1] + 14], [P3[0], P3[1] + 14], P3];
  let s = pfad(gerundet(kontur.map((p) => [p[0], p[1] + 10]), 12), 'fill="#7fb87a" opacity="0.55"');
  s += pfad(gerundet(kontur, 12), `fill="#e8e4df" ${KON}`);
  if (boden === 'terrazzo') s += terrazzo(G);
  else if (boden === 'fischgraet') s += fischgraet(G);
  else if (boden === 'fliesen') s += fliesen(G);
  else if (boden === 'marmor') s += marmor(G);
  else s += dielen(G);
  s += poly([P0, P1, P2, P3], `fill="none" ${KON}`);
  return s;
}

// Schneeband (Haube) entlang einer Kante von a nach b (Bildschirmpunkte der unteren Kante). Oben aneinandergereihte
// flache Boegen unterschiedlicher Hoehe (dmin bis dmax px), untere Kante leicht wellig, hellblaue Schattenlinie darunter.
// opt.schatten, opt.zapfen (ab und zu ein Eiszapfen oder Tropfen). Fuellung #ffffff. Deterministisch ueber rnd.
function schneeBand(a, b, rnd, dmin, dmax, abstand, opt = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const N = Math.max(2, Math.round(Math.hypot(dx, dy) / abstand));
  const unten = [], oben = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const wob = k === 0 || k === N ? 0 : (rnd() - 0.5) * 1.4;
    const x = a[0] + dx * t, y = a[1] + dy * t + wob;
    unten.push([x, y]);
    oben.push([x, y - (dmin + rnd() * (dmax - dmin))]);
  }
  let d = `M${p2(unten[0])}L${p2(oben[0])}`;
  for (let k = 0; k < N; k++) {
    const m = [(oben[k][0] + oben[k + 1][0]) / 2, (oben[k][1] + oben[k + 1][1]) / 2 - 1 - rnd() * 1.8];
    d += `Q${p2(m)} ${p2(oben[k + 1])}`;
  }
  d += `L${p2(unten[N])}`;
  for (let k = N; k > 0; k--) {
    const m = [(unten[k][0] + unten[k - 1][0]) / 2, (unten[k][1] + unten[k - 1][1]) / 2 + 0.7];
    d += `Q${p2(m)} ${p2(unten[k - 1])}`;
  }
  let s = pfad(d + 'Z', 'fill="#ffffff" stroke="none"');
  if (opt.schatten !== false) {
    let sch = `M${p2([unten[0][0], unten[0][1] + 0.9])}`;
    for (let k = 1; k <= N; k++) sch += `L${p2([unten[k][0], unten[k][1] + 0.9])}`;
    s += pfad(sch, 'fill="none" stroke="#c4d6e0" stroke-width="1.2" stroke-linecap="round"');
  }
  if (opt.zapfen !== false) {
    for (let k = 1; k < N; k++) {
      const u = rnd();
      const [x, y] = unten[k];
      if (u < 0.12) s += eiszapfen(x, y, 5 + rnd() * 4);
      else if (u < 0.18) s += tropfen(x, y);
    }
  }
  return s;
}
// Kleiner Eiszapfen, der von (x, y) nach unten haengt (weiche Spitze, hellblaue Kontur)
function eiszapfen(x, y, len) {
  return pfad(`M${f(x - 1.5)},${f(y)}Q${f(x - 0.3)},${f(y + len * 0.55)} ${f(x)},${f(y + len)}` +
    `Q${f(x + 0.3)},${f(y + len * 0.55)} ${f(x + 1.5)},${f(y)}Z`,
    'fill="#dff1fb" stroke="#8fb3c6" stroke-width="0.6" stroke-linejoin="round"');
}
// Tropfen, der unter (x, y) haengt
function tropfen(x, y) {
  return pfad(`M${f(x)},${f(y)}L${f(x)},${f(y + 1.2)}`, 'fill="none" stroke="#8fb3c6" stroke-width="0.6"') +
    kreis(x, y + 2.8, 1.5, 'fill="#dff1fb" stroke="#8fb3c6" stroke-width="0.6"');
}
// Schneedecke auf der Oberkante einer Wand: liegt auf dem Balken und dem Efeu (z 226), hat eine Oberseite (Tiefe in den Raum),
// eine dem Betrachter zugewandte Vorderseite mit weich überhängenden Wülsten, eine feine blaugraue Kontur und ein paar Eiszapfen.
// Wand A läuft entlang x (Raum bei y > 0), Wand B entlang y (Raum bei x > 0).
function schneeDecke(w, G, rnd) {
  const P = (s, q, z) => (w === 'A' ? iso(s, q, z) : iso(q, s, z));
  const Z = 226, TIEFE = 0.16, HINTEN = -0.05;
  const phasen = [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3];
  // Dicke oben (6 bis 11) und Überhang unten (2 bis 9): weiche, unregelmäßige Wellen
  const dicke = (s) => 8.5 + 1.6 * Math.sin(s * 2.1 + phasen[0]) + 1.1 * Math.sin(s * 5.3 + phasen[1]);
  const haenge = (s) => 5 + 2.6 * Math.abs(Math.sin(s * 3.4 + phasen[2])) + 1.2 * Math.sin(s * 7.9 + phasen[0]);
  const N = Math.max(12, Math.round(G / 0.07));
  const ss = Array.from({ length: N + 1 }, (_, k) => (k / N) * G);
  const obenHinten = ss.map((t) => P(t, HINTEN, Z + dicke(t)));
  const obenVorn = ss.map((t) => P(t, TIEFE, Z + dicke(t)));
  const untenVorn = ss.map((t) => P(t, TIEFE, Z - haenge(t)));
  const zug = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p2(p)).join('');
  const zugR = (pts) => pts.slice().reverse().map((p) => 'L' + p2(p)).join('');
  const vorderTon = w === 'A' ? '#eef5fa' : '#e2edf4';
  // Vorderseite (Überhang), dann Oberseite, dann Kontur um die ganze Decke
  let out = pfad(zug(obenVorn) + zugR(untenVorn) + 'Z', `fill="${vorderTon}"`);
  out += pfad(zug(obenHinten) + zugR(obenVorn) + 'Z', 'fill="#ffffff"');
  // Hellblaue Schattenlinie knapp über der Unterkante, wie bei weichem Schnee
  out += pfad(zug(untenVorn.map(([x, y]) => [x, y - 1.6])), 'fill="none" stroke="#c9dbe6" stroke-width="1.6" stroke-linecap="round" opacity="0.8"');
  const umriss = zug(obenHinten) + 'L' + p2(untenVorn[N]) + zugR(untenVorn) + 'L' + p2(obenHinten[0]) + 'Z';
  out += pfad(umriss, 'fill="none" stroke="#9fb9c8" stroke-width="0.9" stroke-linejoin="round"');
  // Ein paar Eiszapfen und Tropfen an der Unterkante
  for (let k = 2; k < N - 1; k++) {
    const u = rnd();
    if (u < 0.09) out += eiszapfen(untenVorn[k][0], untenVorn[k][1] - 0.4, 6 + rnd() * 6);
    else if (u < 0.13) out += tropfen(untenVorn[k][0], untenVorn[k][1]);
  }
  return out;
}

// Winter: Schneehauben auf den Wandoberkanten (z 220), kleine Haeubchen auf den Pfostenkoepfen (Ecken und Sprossen)
function schneeKante(G) {
  const rnd = zufall(9173);
  // Schneedecke mit Tiefe auf der Oberkante (über dem Efeu), hintere Wand B zuerst, dann A
  let s = schneeDecke('B', G, rnd) + schneeDecke('A', G, rnd);
  // Die Pfostenköpfe liegen unter der Schneedecke, eigene Häubchen würden durch sie hindurchscheinen
  return s;
}
// Winter: Raureif als zarte weisse Eisblumen (verastete duenne Linien) in den unteren Ecken der Glasflaechen
function raureif(G) {
  const rnd = zufall(3307);
  let s = '';
  for (const [w, sp] of [['A', 0.35], ['A', G - 0.35], ['B', 0.35], ['B', G - 0.35]]) {
    const wurzel = wp(w, sp, 36 + rnd() * 8);
    let d = '';
    for (let i = 0; i < 6; i++) {
      const th = 0.1 + i * 0.42 + (rnd() - 0.5) * 0.2;
      const L = 6 + rnd() * 6;
      const p1 = [wurzel[0] + Math.cos(th) * L * 0.55, wurzel[1] - Math.sin(th) * L * 0.55];
      const ende = [p1[0] + Math.cos(th - 0.25) * L * 0.45, p1[1] - Math.sin(th - 0.25) * L * 0.45];
      const seite = i % 2 ? 0.9 : -0.9;
      const ast = [p1[0] + Math.cos(th + seite) * L * 0.4, p1[1] - Math.sin(th + seite) * L * 0.4];
      d += `M${p2(wurzel)}L${p2(p1)}L${p2(ende)}M${p2(p1)}L${p2(ast)}`;
    }
    s += pfad(d, `fill="none" stroke="#ffffff" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round" opacity="${(0.5 + rnd() * 0.2).toFixed(2)}"`);
  }
  return s;
}

// Haengende Ranke von a nach b (Bildschirmkoordinaten), Blaetter wechselseitig am Stiel
function ranke(a, b, rnd, blattR) {
  const c = [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 14, (a[1] + b[1]) / 2];
  let s = pfad(`M${p2(a)} Q${p2(c)} ${p2(b)}`, 'fill="none" stroke="#5e9a52" stroke-width="1.5" stroke-linecap="round"');
  const N = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
  for (let i = 1; i <= N; i++) {
    const q = qb(a, c, b, i / (N + 1));
    const seite = i % 2 ? 1 : -1;
    const r = blattR[0] + rnd() * (blattR[1] - blattR[0]);
    const x = q[0] + seite * r * 0.8, y = q[1];
    const winkel = seite * (30 + rnd() * 30);
    s += oval(x, y, r, r * 0.7, `transform="rotate(${f(winkel)} ${f(x)} ${f(y)})" fill="${BLATT_FARBEN[i % 2]}" ${KON}`);
    if (rnd() < 0.3) s += kreis(x + seite * 2, y + 3, 2.4, `fill="#e07a5f" ${KON}`);
  }
  return s;
}

function efeu(rnd, G, faktor) {
  let s = '';
  const kanten = [[iso(0, 0, 226), iso(G, 0, 226)], [iso(0, 0, 226), iso(0, G, 226)]];
  for (const [a, b] of kanten) {
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 14];
    s += pfad(`M${p2(a)} Q${p2(c)} ${p2(b)}`, 'fill="none" stroke="#5e9a52" stroke-width="1.2"');
    const N = Math.round(108 * faktor);
    for (let i = 0; i < N; i++) {
      const q = qb(a, c, b, (i + rnd()) / N);
      const x = q[0] + (rnd() - 0.5) * 10;
      const y = q[1] + (rnd() - 0.5) * 8 - 2;
      const r = 5 + rnd() * 3;
      const winkel = rnd() * 360;
      const farbe = rnd() < 0.5 ? BLATT_FARBEN[0] : BLATT_FARBEN[1];
      s += oval(x, y, r, r * 0.7, `transform="rotate(${f(winkel)} ${f(x)} ${f(y)})" fill="${farbe}" ${KON}`);
      if (rnd() < 0.3) s += kreis(x + 3, y - 3, 2.6, `fill="#e07a5f" ${KON}`);
    }
  }
  // Haengende Ranken: drei an Wand A, drei an Wand B (bei s = 5.7 an den vorderen Eckpfosten)
  const ranken = [['A', 0.9, 80], ['A', 3.0, 50], ['A', 5.7, 110], ['B', 1.2, 90], ['B', 3.6, 60], ['B', 5.7, 40]];
  for (const [w, sp, len] of ranken) {
    s += ranke(wp(w, sp * faktor, 226), wp(w, sp * faktor, 226 - len), rnd, [5, 7]);
  }
  return s;
}

function lichterkette(uid, G, faktor, phase) {
  let s = '';
  const straenge = [[iso(0, G, 200), iso(0, 0, 206)], [iso(0, 0, 206), iso(G, 0, 200)]];
  const n = Math.round(9 * faktor);
  // Abend und Nacht leuchten deutlich (kleiner warmer Schein pro Birne), morgen und tag nur schwach
  const nachts = phase === 'abend' || phase === 'nacht';
  const schein = nachts ? 0.7 : 0.3;
  for (const [a, b] of straenge) {
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 40];
    s += pfad(`M${p2(a)} Q${p2(c)} ${p2(b)}`, 'fill="none" stroke="#6b4a3a" stroke-width="1"');
    for (let i = 1; i <= n; i++) {
      const q = qb(a, c, b, i / (n + 1));
      s += kreis(q[0], q[1], nachts ? 12 : 7, `fill="url(#${uid}-${nachts ? 'schein' : 'glow'})" opacity="${schein}"`);
      s += kreis(q[0], q[1], 2.8, `fill="#ffe08a" ${KON}`);
    }
  }
  return s;
}

// Zaun vorn: Teak-Riegel und schlichte senkrechte Latten mit abgerundeten Koepfen (winter: Schnee auf den Koepfen)
function zaun(G, c, winter) {
  // w = 0: Kante gy=G, w = 1: Kante gx=G; beide mit Luecke an der vorderen Ecke iso(G,G)
  const E = (w, u, z) => (w === 0 ? iso(u, G, z) : iso(G, u, z));
  const kopfRnd = zufall(2719);
  let s = '';
  for (let w = 0; w < 2; w++) {
    for (const z of [9, 20]) {
      s += poly([E(w, 0, z - 3), E(w, G - 1.1, z - 3), E(w, G - 1.1, z + 3), E(w, 0, z + 3)], `fill="${c.grund}" ${KON}`);
    }
    for (let k = 0; ; k++) {
      const u = 0.25 + k * 0.5;
      if (u > G - 1.1) break;
      // Kopf als Halbkreis: von rechts oben ueber die Mitte nach links oben
      const kopf = [];
      for (let a = 0; a <= 8; a++) {
        const th = Math.PI * a / 8;
        kopf.push(E(w, u + 0.06 * Math.cos(th), 24 + 3 * Math.sin(th)));
      }
      s += poly([E(w, u - 0.06, 0), E(w, u + 0.06, 0), ...kopf], `fill="${c.grund}" ${KON}`);
      s += poly([E(w, u - 0.06, 0), E(w, u - 0.03, 0), E(w, u - 0.03, 24), E(w, u - 0.06, 24)], `fill="${c.licht}" opacity="0.7"`);
      s += poly([E(w, u + 0.03, 0), E(w, u + 0.06, 0), E(w, u + 0.06, 24), E(w, u + 0.03, 24)], `fill="${c.schatten}" opacity="0.6"`);
      if (winter) {
        // kleines Haeubchen auf dem Zaunkopf (Kopf liegt bei z 24 bis 27)
        s += schneeBand(E(w, u - 0.08, 26), E(w, u + 0.08, 26), kopfRnd, 2.2, 3.2, 3, { zapfen: false });
      }
    }
  }
  return s;
}

// Blatt als schlanke Form von a nach b (Breite w, Spitze bei b)
function blatt(a, b, w, farbe) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * w, ny = (dx / l) * w;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return pfad(`M${p2(a)}Q${p2([m[0] + nx, m[1] + ny])} ${p2(b)}Q${p2([m[0] - nx, m[1] - ny])} ${p2(a)}Z`,
    `fill="${farbe}" stroke="#5e9a52" stroke-width="0.6" stroke-linejoin="round"`);
}
// Fruehling: Tulpen (rot, rosa, gelb) und Narzissen aus der Erde, dazu schmale Blaetter
function bkFruehling(G) {
  let s = '';
  const laub = ['#6fae6a', '#5e9a52', '#7fbf6f'];
  // Blattwerk wie im Sommer: füllt die Erde und quillt über die beiden vorderen Kanten
  for (let k = 0; k < 10; k++) {
    const u = G - 0.95 + k * 0.09;
    for (const [gx, gy] of [[u, G - 0.05], [G - 0.05, u]]) {
      const b = iso(gx, gy, 22);
      s += oval(b[0], b[1] + 6, 7, 4.5, `transform="rotate(${k % 2 ? 25 : -25} ${f(b[0])} ${f(b[1] + 6)})" fill="${laub[k % laub.length]}" ${KON}`);
    }
  }
  for (let k = 0; k < 4; k++) {
    for (let m = 0; m < 4; m++) {
      const b = iso(G - 0.88 + k * 0.25, G - 0.88 + m * 0.25, 24);
      s += oval(b[0], b[1] - 1, 6.5, 3.6, `transform="rotate(${(k + m) % 2 ? 20 : -20} ${f(b[0])} ${f(b[1] - 1)})" fill="${laub[(k + m) % laub.length]}" ${KON}`);
    }
  }
  // Tulpen (rot, rosa, gelb) und Narzissen in drei Reihen
  const tulpe = (p, farbe) => pfad(`M${f(p[0] - 3.6)},${f(p[1])}Q${f(p[0] - 3.8)},${f(p[1] - 7)} ${f(p[0] - 1.6)},${f(p[1] - 8)}L${f(p[0])},${f(p[1] - 5.5)}L${f(p[0] + 1.6)},${f(p[1] - 8)}Q${f(p[0] + 3.8)},${f(p[1] - 7)} ${f(p[0] + 3.6)},${f(p[1])}Q${f(p[0])},${f(p[1] + 2.4)} ${f(p[0] - 3.6)},${f(p[1])}Z`, `fill="${farbe}" ${KON}`);
  const narzisse = (p) => {
    let n = '';
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      n += oval(p[0] + Math.cos(a) * 2.8, p[1] + Math.sin(a) * 2.2, 2.4, 1.6, `transform="rotate(${f((a * 180) / Math.PI)} ${f(p[0] + Math.cos(a) * 2.8)} ${f(p[1] + Math.sin(a) * 2.2)})" fill="#fff6c8" stroke="#c9b45a" stroke-width="0.5"`);
    }
    return n + kreis(p[0], p[1], 1.9, 'fill="#f2a93b" stroke="#b8741f" stroke-width="0.5"');
  };
  const farben = ['#e4572e', '#f29bb5', '#f2c14e', '#e4572e', '#f29bb5'];
  for (let k = 0; k < 12; k++) {
    const bx = iso(G - 0.9 + (k % 4) * 0.25, G - 0.9 + Math.floor(k / 4) * 0.3, 24);
    const p = [bx[0], bx[1] - 13 - (k % 3) * 5];
    s += linie(bx, p, 'stroke="#5e9a52" stroke-width="2" stroke-linecap="round"');
    s += oval(bx[0] + (k % 2 ? 3 : -3), bx[1] - 6, 1.6, 6, `transform="rotate(${k % 2 ? 15 : -15} ${f(bx[0] + (k % 2 ? 3 : -3))} ${f(bx[1] - 6)})" fill="#7fbf6f" ${KON}`);
    s += k % 4 === 3 ? narzisse(p) : tulpe(p, farben[k % farben.length]);
  }
  return s;
}
// Herbst: Heidekraut (lila Rispen), Astern (violett, gelbe Mitte) und ein paar orange Blaetter auf der Erde
function bkHerbst(G) {
  let s = '';
  const laub = ['#8a9a4a', '#a8a24a', '#6f8a45'];
  // Blattwerk wie im Sommer: füllt die Erde und quillt über die beiden vorderen Kanten
  for (let k = 0; k < 10; k++) {
    const u = G - 0.95 + k * 0.09;
    for (const [gx, gy] of [[u, G - 0.05], [G - 0.05, u]]) {
      const b = iso(gx, gy, 22);
      s += oval(b[0], b[1] + 6, 7, 4.5, `transform="rotate(${k % 2 ? 25 : -25} ${f(b[0])} ${f(b[1] + 6)})" fill="${laub[k % laub.length]}" ${KON}`);
    }
  }
  for (let k = 0; k < 4; k++) {
    for (let m = 0; m < 4; m++) {
      const b = iso(G - 0.88 + k * 0.25, G - 0.88 + m * 0.25, 24);
      s += oval(b[0], b[1] - 1, 6.5, 3.6, `transform="rotate(${(k + m) % 2 ? 20 : -20} ${f(b[0])} ${f(b[1] - 1)})" fill="${laub[(k + m) % laub.length]}" ${KON}`);
    }
  }
  // Heidekraut (lila Rispen) und Astern (violett, gelbe Mitte), dazu bunte Blätter obenauf
  for (let k = 0; k < 12; k++) {
    const bx = iso(G - 0.9 + (k % 4) * 0.25, G - 0.9 + Math.floor(k / 4) * 0.3, 24);
    if (k % 2) {
      // Heidekraut: senkrechte Rispe aus kleinen Punkten
      for (let j = 0; j < 7; j++) s += kreis(bx[0] + (j % 2 ? 1.4 : -1.4), bx[1] - 4 - j * 2.2, 1.6 - j * 0.1, `fill="${j % 3 ? '#b07cc6' : '#c99ad8'}" stroke="#7d4e94" stroke-width="0.4"`);
    } else {
      const p = [bx[0], bx[1] - 12 - (k % 3) * 4];
      s += linie(bx, p, 'stroke="#5e8a45" stroke-width="1.8" stroke-linecap="round"');
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        s += linie(p, [p[0] + Math.cos(a) * 4.2, p[1] + Math.sin(a) * 3.4], 'stroke="#8a5fbf" stroke-width="1.6" stroke-linecap="round"');
      }
      s += kreis(p[0], p[1], 1.7, 'fill="#f2c14e" stroke="#b8862a" stroke-width="0.4"');
    }
  }
  const rnd = zufall(4421);
  const blattF = ['#e08a3c', '#c9503a', '#d9a441'];
  for (let n = 0; n < 7; n++) {
    const c = iso(G - 0.9 + rnd() * 0.8, G - 0.9 + rnd() * 0.8, 27);
    s += oval(c[0], c[1], 3.2, 1.7, `transform="rotate(${f(rnd() * 180)} ${f(c[0])} ${f(c[1])})" fill="${blattF[n % 3]}" stroke="#7a3a1e" stroke-width="0.4"`);
  }
  return s;
}
// Winter: Tannenzweige aus weichen Nadelbuescheln, zwei Christrosen, rote Beeren, Schneehaube auf dem Kasten
function bkWinter(G) {
  const rnd = zufall(8117);
  const gruen = ['#2f5c3a', '#3a6b3a', '#477d43', '#5a8f52'];
  let s = '';
  // Nadelbüschel: viele kurze, weiche Nadelstriche um einen Mittelpunkt (keine spitzen Dreiecke)
  const bueschel = (x, y, r, farbe) => {
    let b = '';
    for (let n = 0; n < 11; n++) {
      const a = -Math.PI + (n / 10) * Math.PI + (rnd() - 0.5) * 0.25;
      const l = r * (0.7 + rnd() * 0.35);
      b += linie([x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8], `stroke="${farbe}" stroke-width="1.5" stroke-linecap="round"`);
    }
    return b;
  };
  // 1. Tannengrün füllt die Erde und quillt über die beiden vorderen Kanten (wie das Blattwerk im Sommer)
  for (let k = 0; k < 4; k++) {
    for (let m = 0; m < 4; m++) {
      const b = iso(G - 0.88 + k * 0.25, G - 0.88 + m * 0.25, 24);
      s += bueschel(b[0], b[1] - 2, 9, gruen[(k + m) % 4]);
    }
  }
  for (let k = 0; k < 10; k++) {
    const u = G - 0.95 + k * 0.09;
    for (const [gx, gy] of [[u, G - 0.05], [G - 0.05, u]]) {
      const b = iso(gx, gy, 22);
      s += bueschel(b[0], b[1] + 5, 8, gruen[k % 4]);
    }
  }
  // 2. Zwei Kiefernzapfen
  for (const [gx, gy] of [[G - 0.3, G - 0.62], [G - 0.7, G - 0.28]]) {
    const c = iso(gx, gy, 27);
    s += oval(c[0], c[1], 3.4, 4.6, 'fill="#8a5a34" stroke="#5a3a22" stroke-width="0.6"');
    for (const dy of [-2.2, 0, 2.2]) s += linie([c[0] - 2.6, c[1] + dy], [c[0] + 2.6, c[1] + dy], 'stroke="#5a3a22" stroke-width="0.5"');
  }
  // 3. Beerenbüschel (Ilex): je drei rote Beeren mit Glanz und zwei glänzenden Blättern
  for (const [gx, gy] of [[G - 0.55, G - 0.85], [G - 0.85, G - 0.5], [G - 0.2, G - 0.3]]) {
    const c = iso(gx, gy, 30);
    for (const [dx, dy] of [[-4, 0], [4, -1]]) {
      s += oval(c[0] + dx, c[1] + dy + 2, 3.8, 1.8, `transform="rotate(${dx < 0 ? -20 : 20} ${f(c[0] + dx)} ${f(c[1] + dy + 2)})" fill="#2f6b3a" stroke="#1f4a28" stroke-width="0.5"`);
    }
    for (const [dx, dy] of [[-1.6, -1], [1.6, -1.2], [0, 1]]) {
      s += kreis(c[0] + dx, c[1] + dy, 1.9, 'fill="#d9503a" stroke="#8f2d22" stroke-width="0.5"') +
        kreis(c[0] + dx - 0.6, c[1] + dy - 0.6, 0.6, 'fill="#ffffff" opacity="0.85"');
    }
  }
  // 4. Drei Christrosen auf kurzen Stielen, größer als vorher
  for (const [gx, gy, dx, dy] of [[G - 0.72, G - 0.42, -6, -20], [G - 0.42, G - 0.72, 7, -18], [G - 0.5, G - 0.5, 0, -26]]) {
    const b = iso(gx, gy, 26);
    const c = [b[0] + dx, b[1] + dy];
    s += pfad(`M${p2(b)}Q${p2([b[0] + dx * 0.2, b[1] + dy * 0.6])} ${p2(c)}`, 'fill="none" stroke="#4f7a45" stroke-width="1.4" stroke-linecap="round"');
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5 - Math.PI / 2;
      s += oval(c[0] + Math.cos(a) * 3.4, c[1] + Math.sin(a) * 3.1, 3, 2.5,
        `transform="rotate(${f((a * 180) / Math.PI)} ${f(c[0] + Math.cos(a) * 3.4)} ${f(c[1] + Math.sin(a) * 3.1)})" fill="#ffffff" stroke="#c7b6c2" stroke-width="0.5"`);
    }
    s += kreis(c[0], c[1], 1.8, 'fill="#f4e27a" stroke="#b8a24a" stroke-width="0.5"');
  }
  // 5. Schnee: Tupfer auf dem Grün und Hauben auf den vorderen Kastenkanten
  for (let n = 0; n < 9; n++) {
    const c = iso(G - 0.9 + rnd() * 0.8, G - 0.9 + rnd() * 0.8, 30 + rnd() * 4);
    s += oval(c[0], c[1], 3 + rnd() * 2.5, 1.6 + rnd(), 'fill="#ffffff" stroke="#c9dbe6" stroke-width="0.5"');
  }
  s += schneeBand(iso(G - 1, G - 0.05, 24), iso(G - 0.05, G - 0.05, 24), rnd, 3, 5, 8, { zapfen: false }) +
    schneeBand(iso(G - 0.05, G - 0.05, 24), iso(G - 0.05, G - 1, 24), rnd, 3, 5, 8, { zapfen: false });
  return s;
}
// Blumenkasten vorn, je Saison eigene Bepflanzung (saison: herbst, winter, fruehling, sommer oder null)
function blumenkasten(G, saison) {
  const kasten = kiste(G - 1, G - 0.05, G - 1, G - 0.05, 0, 24, { oben: '#8a6a4a', links: '#d9a574', rechts: '#c98f5a' });
  if (saison === 'fruehling') return kasten + bkFruehling(G);
  if (saison === 'herbst') return kasten + bkHerbst(G);
  if (saison === 'winter') return kasten + bkWinter(G);
  // Sommer und ohne Saison: wie bisher
  let s = kasten;
  const blueten = ['#ff8c42', '#e07a5f', '#ffb347', '#e4572e'];
  // Blattwerk quillt ueber die beiden vorderen Kanten
  for (let k = 0; k < 10; k++) {
    const u = G - 0.95 + k * 0.09;
    for (const [gx, gy] of [[u, G - 0.05], [G - 0.05, u]]) {
      const b = iso(gx, gy, 22);
      s += oval(b[0], b[1] + 6, 7, 4.5, `transform="rotate(${k % 2 ? 25 : -25} ${f(b[0])} ${f(b[1] + 6)})" fill="${BLATT_FARBEN[k % 2]}" ${KON}`);
    }
  }
  // Bluetenstiele mit roten und orangen Bluetenkoepfen
  for (let k = 0; k < 12; k++) {
    const bx = iso(G - 0.9 + (k % 4) * 0.25, G - 0.9 + Math.floor(k / 4) * 0.3, 24);
    const p = [bx[0], bx[1] - 12 - (k % 3) * 5];
    s += linie(bx, p, 'stroke="#5e9a52" stroke-width="2" stroke-linecap="round"');
    s += kreis(p[0], p[1], 5, `fill="${blueten[k % 4]}" ${KON}`);
  }
  return s;
}

// ---------- Saison-Teilchen vor dem Glas (Gruppe .saison-teilchen, pointer-events none, nur SMIL-Bewegung) ----------

const SAISONEN = ['herbst', 'winter', 'fruehling', 'sommer'];
// Bei reduzierter Bewegung: Teilchen ohne Animation (siehe reduziert) und per CSS etwas blasser
const TEILCHEN_STIL = '<style>@media (prefers-reduced-motion: reduce) { .saison-teilchen * { animation: none } .saison-teilchen { opacity: 0.6 } }</style>';
function reduziert() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
}
// Gruppe mit allen Teilchen einer Saison
function teilchenGruppe(inhalt) {
  return `<g class="saison-teilchen" pointer-events="none">${inhalt}</g>`;
}
// Stern mit sechs Strahlen: blaue Kontur, darueber weisse Strahlen
function stern(r) {
  const a = r * 1.8;
  const d = [0, 60, 120].map((g) => {
    const c = (Math.cos((g * Math.PI) / 180) * a), s = (Math.sin((g * Math.PI) / 180) * a);
    return `M${f(-c)},${f(-s)}L${f(c)},${f(s)}`;
  }).join('');
  return pfad(d, 'fill="none" stroke="#b9d4e6" stroke-width="2" stroke-linecap="round"') +
    pfad(d, 'fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round"');
}
// Bewegtes Teilchen um (x, y) mit ineinander geschachtelten Gruppen: aussen Fallweg und Ausblenden (o.dx, o.dy, o.op),
// dann Pendeln (o.sway, o.swayDauer), innen Drehung (o.drehung je Umdrehung). o.beginn: negativer Startversatz in s.
// ruhig: ohne Animation, nur Position.
function bewegt(x, y, o, inhalt, ruhig) {
  const an = (xml) => (ruhig ? '' : xml);
  const ende = `begin="${o.beginn}s" repeatCount="indefinite"`;
  let s = inhalt;
  if (o.drehung) {
    s = `<g>${an(`<animateTransform attributeName="transform" type="rotate" values="0;360" dur="${f(o.drehung)}s" ${ende}/>`)}${s}</g>`;
  }
  if (o.sway) {
    s = `<g>${an(`<animateTransform attributeName="transform" type="translate" values="${f(-o.sway)} 0;${f(o.sway)} 0;${f(-o.sway)} 0" dur="${f(o.swayDauer)}s" ${ende}/>`)}${s}</g>`;
  }
  if (o.dx || o.dy) {
    const op = o.op ?? 0.9;
    s = `<g>${an(`<animateTransform attributeName="transform" type="translate" values="0 0;${f(o.dx || 0)} ${f(o.dy)}" dur="${f(o.dauer)}s" ${ende}/>`)}` +
      `${an(`<animate attributeName="opacity" values="0;${op};${op};0" keyTimes="0;0.12;0.8;1" dur="${f(o.dauer)}s" ${ende}/>`)}${s}</g>`;
  }
  return gruppe(tr([x, y]), s);
}
// Winter: 36 Schneeflocken vor dem Glas, drei Groessen, weiss mit hellblauer Kontur, jede fünfte als Stern
function schneeflocken(G, ruhig) {
  const r = zufall(7331);
  let s = '';
  for (let k = 0; k < 36; k++) {
    const w = k % 2 ? 'A' : 'B';
    const p = wp(w, 0.4 + r() * (G - 0.8), 60 + r() * 150);
    const groesse = [1.5, 2.5, 3.5][k % 3];
    const dauer = 8 + r() * 5;
    const form = k % 5 === 0
      ? stern(groesse)
      : kreis(0, 0, groesse, 'fill="#ffffff" stroke="#b9d4e6" stroke-width="0.8"');
    s += bewegt(p[0], p[1], {
      dy: 60 + r() * 10, dauer, beginn: -(r() * dauer).toFixed(1),
      sway: 2.5 + r() * 2.5, swayDauer: 3 + r() * 2, op: 0.95,
    }, form, ruhig);
  }
  return s;
}
// Herbst: 14 fallende, sich drehende Blaetter (orange, rot, senf)
function herbstBlaetter(G, ruhig) {
  const r = zufall(5513);
  let s = '';
  for (let k = 0; k < 14; k++) {
    const w = k % 2 ? 'A' : 'B';
    const p = wp(w, 0.4 + r() * (G - 0.8), 70 + r() * 150);
    const farbe = ['#e08a3c', '#c9503a', '#d9a441'][k % 3];
    const form = pfad('M-4,0Q0,-4.5 4,0Q0,4.5 -4,0Z', `fill="${farbe}" stroke="#6b4a3a" stroke-width="0.5" stroke-linejoin="round"`) +
      linie([-3.2, 0], [3.2, 0], 'stroke="#6b4a3a" stroke-width="0.4" opacity="0.6"');
    s += bewegt(p[0], p[1], {
      dx: (r() - 0.5) * 16, dy: 80 + r() * 30, dauer: 7 + r() * 4, beginn: -(r() * 9).toFixed(1),
      sway: 8 + r() * 6, swayDauer: 2.5 + r() * 1.5, drehung: 3 + r() * 3, op: 0.95,
    }, form, ruhig);
  }
  return s;
}
// Fruehling: 16 rosa Kirschblutenblaetter, die langsam schweben
function fruehlingBlueten(G, ruhig) {
  const r = zufall(4421);
  let s = '';
  for (let k = 0; k < 16; k++) {
    const w = k % 2 ? 'A' : 'B';
    const p = wp(w, 0.4 + r() * (G - 0.8), 40 + r() * 170);
    const farbe = k % 3 ? '#f6c3cf' : '#f29bb5';
    const form = pfad('M-2.8,0Q0,-2.6 2.8,0Q0,2.2 -2.8,0Z', `fill="${farbe}" stroke="#d9809a" stroke-width="0.4" stroke-linejoin="round"`);
    s += bewegt(p[0], p[1], {
      dx: (r() - 0.5) * 24, dy: 40 + r() * 30, dauer: 10 + r() * 4, beginn: -(r() * 12).toFixed(1),
      sway: 6 + r() * 6, swayDauer: 4 + r() * 3, drehung: 9 + r() * 4, op: 0.9,
    }, form, ruhig);
  }
  return s;
}
// Sommer: 8 goldene Pollenpunkte, die langsam aufsteigen
function sommerPollen(G, ruhig) {
  const r = zufall(6229);
  let s = '';
  for (let k = 0; k < 8; k++) {
    const w = k % 2 ? 'A' : 'B';
    const p = wp(w, 0.4 + r() * (G - 0.8), 30 + r() * 80);
    const form = kreis(0, 0, 1.4 + r() * 0.8, 'fill="#ffd34d" stroke="#c98f2a" stroke-width="0.6"');
    s += bewegt(p[0], p[1], {
      dy: -(50 + r() * 20), dauer: 9 + r() * 4, beginn: -(r() * 12).toFixed(1),
      sway: 2 + r() * 2, swayDauer: 3 + r() * 2, op: 0.9,
    }, form, ruhig);
  }
  return s;
}
// Sommer: ein Schmetterling mit zwei Fluegelpaaren, die flattern, auf einer langsamen Bahn vor dem Glas
function schmetterling(G, ruhig) {
  const an = (xml) => (ruhig ? '' : xml);
  const p = wp('A', G * 0.55, 130);
  const fluegel = (x, y, rx, ry, farbe, dauer) =>
    `<g>${an(`<animateTransform attributeName="transform" type="scale" values="1 1;0.3 1;1 1" dur="${dauer}s" repeatCount="indefinite"/>`)}` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${farbe}" stroke="#6b4a3a" stroke-width="0.5"/></g>`;
  const innen = fluegel(-3, -2, 3, 2.6, '#f5a623', 0.5) + fluegel(3, -2, 3, 2.6, '#f5a623', 0.5) +
    fluegel(-2.2, 2, 2, 1.6, '#ffd27a', 0.4) + fluegel(2.2, 2, 2, 1.6, '#ffd27a', 0.4) +
    '<ellipse cx="0" cy="0" rx="0.8" ry="3.2" fill="#6b4a3a"/>' +
    pfad('M0,-2.6Q1,-5 2.6,-5.6M0,-2.6Q-1,-5 -2.6,-5.6', 'fill="none" stroke="#6b4a3a" stroke-width="0.4"');
  const bahn = `<g>${an('<animateTransform attributeName="transform" type="translate" values="0 0;26 -10;8 -24;-18 -14;0 0" dur="18s" repeatCount="indefinite"/>')}${innen}</g>`;
  return `<g transform="translate(${f(p[0])},${f(p[1])}) scale(1.3)">${bahn}</g>`;
}
// Teilchen der Saison (leer ohne Saison): Winter Flocken, Herbst Blaetter, Fruehling Bluetenblaetter, Sommer Pollen und Schmetterling
function saisonTeilchen(saison, G, ruhig) {
  if (saison === 'winter') return teilchenGruppe(schneeflocken(G, ruhig));
  if (saison === 'herbst') return teilchenGruppe(herbstBlaetter(G, ruhig));
  if (saison === 'fruehling') return teilchenGruppe(fruehlingBlueten(G, ruhig));
  if (saison === 'sommer') return teilchenGruppe(sommerPollen(G, ruhig) + schmetterling(G, ruhig));
  return '';
}

// ---------- Licht: Sonne, Mond, Bodenlicht, Lampenschein (SPEC-5, Abschnitt 5) ----------

// Lichtbahnen je Phase: Wand (A rechts, B links), k = Abstand am Boden je px Hoehe (Feldeinheiten), Farbe, Farbe der Bodenflecke.
// Mond (nacht): blasser blauer Strahl durch Wand A, ohne Flecke und Staub.
const LICHTBAHN = {
  morgen: { wand: 'B', k: 0.018, farbe: '#ffcf8f', fleck: '#ffd27a' }, // kräftiger goldorange, sonst verschwindet der Strahl im rosa Morgenlicht
  vormittag: { wand: 'B', k: 0.011, farbe: '#fff3d2', fleck: '#fff0b0' },
  mittag: { wand: 'B', k: 0.0055, farbe: '#fff8e0', fleck: '#fff6c8' },
  nachmittag: { wand: 'A', k: 0.017, farbe: '#ffe0a0', fleck: '#ffd36b' },
  nacht: { wand: 'A', k: 0.012, farbe: '#c8dcff', mond: true },
};
// Lampen mit Lichtschein (Radius in px) abends und nachts, Boden und Moebel
const LAMPEN = { laterne: 80, schneelaterne: 74, bogenlampe: 110, lichterkette: 70, lichterlaube: 92, adventskranz: 86 };
const SPROSSEN = [1.5, 3, 4.5];

// Punkt im Raum: Abstand d von der Wand (Feldeinheiten), Lage s entlang der Wand, Hoehe z. Wand B bei gx = 0, Wand A bei gy = 0.
const raumPunkt = (w, d, s, z) => (w === 'B' ? iso(d, s, z) : iso(s, d, z));
// Glasfelder: Spalten zwischen den Sprossen (mit kleinem Abstand zum Rahmen), Zeilen zwischen den Riegeln
function fensterSpalten(G) {
  const faktor = G / BASIS;
  const grenzen = [0.12, ...SPROSSEN.map((v) => v * faktor), G - 0.12];
  const spalten = [];
  for (let i = 0; i < grenzen.length - 1; i++) spalten.push([grenzen[i] + 0.06, grenzen[i + 1] - 0.06]);
  return spalten;
}
const FENSTER_ZEILEN = [[30, 93], [97, 158], [162, 218]];

// Konvexe Huelle einer Punktliste (Kette), damit eine Lichtbahn als eine Form gezeichnet wird
function huelle(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten = [], oben = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop();
    oben.push(q);
  }
  oben.pop();
  unten.pop();
  return unten.concat(oben);
}

// Lichtbahn durch das Glas: Huelle aus der Fensteroeffnung und ihrem Schatten am Boden, weicher Verlauf von warm nach transparent.
// Staubteilchen schweben im Strahl (langsame SMIL-Bewegung, bei reduzierter Bewegung ohne Bewegung).
function lichtbahn(uid, G, phase, ruhig, staubZiel = null) {
  const b = LICHTBAHN[phase];
  if (!b) return '';
  const { wand: w, k } = b;
  const s0 = 0.12, s1 = G - 0.12, mitte = G / 2;
  const pts = [];
  for (const s of [s0, s1]) {
    for (const z of [30, 220]) pts.push(raumPunkt(w, 0, s, z), raumPunkt(w, z * k, s, 0));
  }
  // Verlauf vom oberen Ende (z 220 an der Wand) zum Boden: oben weich eingeblendet, unten ausgeblendet
  const a = raumPunkt(w, 0, mitte, 220), e = raumPunkt(w, 220 * k, mitte, 0);
  const deck = b.mond ? 0.4 : 0.7;
  const grad = `<linearGradient id="${uid}-strahl" gradientUnits="userSpaceOnUse" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(e[0])}" y2="${f(e[1])}">` +
    `<stop offset="0" stop-color="${b.farbe}" stop-opacity="0"/>` +
    `<stop offset="0.22" stop-color="${b.farbe}" stop-opacity="${deck}"/>` +
    `<stop offset="0.6" stop-color="${b.farbe}" stop-opacity="${f(deck * 0.4)}"/>` +
    `<stop offset="1" stop-color="${b.farbe}" stop-opacity="0"/></linearGradient>`;
  // Weiche Raender: Unschaerfe auf der ganzen Lichtbahn
  const weich = `<filter id="${uid}-strahlweich" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="9"/></filter>`;
  let s = `<defs>${grad}${weich}</defs>` + poly(huelle(pts), `fill="url(#${uid}-strahl)" filter="url(#${uid}-strahlweich)"`);
  if (b.mond) return `<g pointer-events="none">${s}</g>`;
  const r = zufall(7741);
  let staub = '';
  for (let n = 0; n < 12; n++) {
    const d = r() * 0.9 * 220 * k;
    const zMin = d / k;
    const z = Math.min(210, zMin + r() * (210 - zMin));
    const sp = s0 + r() * (s1 - s0);
    const p = raumPunkt(w, d, sp, z);
    const form = kreis(0, 0, 1 + r() * 0.7, 'fill="#fffbea" stroke="#fff3c4" stroke-width="0.4"');
    staub += bewegt(p[0], p[1], {
      dx: (r() - 0.5) * 6, dy: -(3 + r() * 5), dauer: 9 + r() * 5, beginn: -(r() * 12).toFixed(1),
      sway: 2 + r() * 2, swayDauer: 5 + r() * 3, op: 0.85,
    }, form, ruhig);
  }
  if (staubZiel) staubZiel.push(staub); else s += staub;
  return `<g pointer-events="none">${s}</g>`;
}

// Lichtflecke auf dem Boden: das Fensterraster, auf den Boden projiziert (hellere goldene Rauten mit weichem Rand)
function sonnenflecke(uid, G, phase) {
  const b = LICHTBAHN[phase];
  if (!b || b.mond) return '';
  const { wand: w, k } = b;
  let s = '';
  for (const [sa, sb] of fensterSpalten(G)) {
    for (const [z0, z1] of FENSTER_ZEILEN) {
      const ecken = [raumPunkt(w, z0 * k, sa, 0), raumPunkt(w, z1 * k, sa, 0), raumPunkt(w, z1 * k, sb, 0), raumPunkt(w, z0 * k, sb, 0)];
      s += poly(ecken, `fill="${b.fleck}" opacity="0.75" filter="url(#${uid}-weich)" pointer-events="none"`);
    }
  }
  return s;
}

// Bodenlicht: Mitte heller, hintere und vordere Ecken dunkler, Umgebungsverdeckung an den beiden Wand-Boden-Kanten, Lichtflecke
function bodenLicht(uid, G, phase) {
  let s = poly([iso(0, 0), iso(G, 0), iso(G, G), iso(0, G)], `fill="url(#${uid}-boden)" pointer-events="none"`);
  s += poly([iso(0, 0), iso(G, 0), iso(G, 0.42), iso(0, 0.42)], `fill="url(#${uid}-ao-a)" pointer-events="none"`);
  s += poly([iso(0, 0), iso(0, G), iso(0.42, G), iso(0.42, 0)], `fill="url(#${uid}-ao-b)" pointer-events="none"`);
  return s + sonnenflecke(uid, G, phase);
}

// Verlaeufe fuer Boden, Umgebungsverdeckung und Lampenschein (Boden-Verlaeufe in Bildschirmkoordinaten)
function lichtDefs(uid, G) {
  const c = iso(G / 2, G / 2, 0);
  const r = 48 * G * 0.95;
  const linear = (id, a, b, farbe) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}">` +
    `<stop offset="0" stop-color="${farbe}" stop-opacity="0.3"/><stop offset="1" stop-color="${farbe}" stop-opacity="0"/></linearGradient>`;
  return '<defs>' +
    `<radialGradient id="${uid}-boden" gradientUnits="userSpaceOnUse" cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" ` +
    `gradientTransform="translate(${f(c[0])} ${f(c[1])}) scale(1 0.5) translate(${f(-c[0])} ${f(-c[1])})">` +
    '<stop offset="0" stop-color="#fff6e0" stop-opacity="0.28"/><stop offset="0.55" stop-color="#fff6e0" stop-opacity="0"/>' +
    '<stop offset="1" stop-color="#3a2414" stop-opacity="0.22"/></radialGradient>' +
    linear(`${uid}-ao-a`, iso(G / 2, 0), iso(G / 2, 0.42), '#3a2414') +
    linear(`${uid}-ao-b`, iso(0, G / 2), iso(0.42, G / 2), '#3a2414') +
    `<radialGradient id="${uid}-schein"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.8"/>` +
    '<stop offset="0.45" stop-color="#ffd98a" stop-opacity="0.3"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>' +
    '</defs>';
}

// Lampenschein: großer warmer Kreis um die Lichtquelle (oberhalb des Fußpunkts) und ein elliptischer Fleck auf dem Boden darunter
function lampenSchein(uid, typ, fuss) {
  const r = LAMPEN[typ] || 80;
  const [x, y] = fuss;
  return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 0.45)}" ry="${f(r * 0.22)}" fill="url(#${uid}-schein)" pointer-events="none"/>` +
    kreis(x, y - 46, r, `fill="url(#${uid}-schein)" pointer-events="none"`);
}

// Deckenhaken an der Dachkante (z 226). Eine Haengeampel (Deko mit ort {haken: 'h1'}) haengt an einem freien Haken.
// HAKEN gilt fuer groesse 6 (wird von spiel.js fuer die Spiellogik genutzt). Groessere Gewaechshaeuser: hakenFuer(G).
export const HAKEN = { h1: { gx: 4.6, gy: 0.6 }, h2: { gx: 0.6, gy: 4.4 } };
const HAKEN_Z = 226;

// Haken je Groesse: gleiche Lage relativ zur Rueckwand (h1 an Wand A, h2 an Wand B), bei 6 genau HAKEN
export function hakenFuer(G) {
  const k = groesseAus(G) - BASIS;
  const g = BASIS + k;
  // Je Rückwand drei Haken (h1/h2 bleiben an ihrer bisherigen Stelle, h3 bis h6 sind seit 2.2 dazugekommen)
  return {
    h1: { gx: HAKEN.h1.gx + k, gy: HAKEN.h1.gy },
    h2: { gx: HAKEN.h2.gx, gy: HAKEN.h2.gy + k },
    h3: { gx: 0.25 * g, gy: HAKEN.h1.gy },
    h4: { gx: 0.51 * g, gy: HAKEN.h1.gy },
    h5: { gx: HAKEN.h2.gx, gy: 0.27 * g },
    h6: { gx: HAKEN.h2.gx, gy: 0.5 * g }
  };
}

// Metallring an jedem Haken. Ohne Ampel ist nur dieser kleine Haken sichtbar.
function haken(hk) {
  return Object.values(hk).map((h) => {
    const p = iso(h.gx, h.gy, HAKEN_Z);
    return kreis(p[0], p[1], 2.4, 'fill="none" stroke="#6b4a3a" stroke-width="1.1"') +
      kreis(p[0], p[1], 2.4, 'fill="none" stroke="#cfd8dc" stroke-width="0.6"');
  }).join('');
}

// Pflanze oder Deko: Ursprung am Bodenkontakt, Skalierung 1.6 (Raritaeten 1.6 * RAR_SKALA), Kontaktschatten darunter.
// attr (optional): zusaetzliche Attribute der Gruppe, z. B. data-id und data-art
function platziert(fuss, inhalt, attr = '', skala = 1.6) {
  return gruppe(`${attr} ${tr(fuss, skala)}`.trim(), inhalt);
}

// Plus in der Mitte eines Platz-Kreises: dunkel unterlegt, weiss darueber
function plus(x, y) {
  const d = `M${f(x - 4.5)},${f(y)}H${f(x + 4.5)}M${f(x)},${f(y - 4.5)}V${f(y + 4.5)}`;
  return `<path d="${d}" fill="none" stroke="#6b4a3a" stroke-width="4" stroke-linecap="round" pointer-events="none"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" pointer-events="none"/>`;
}
// Platz-Kreis (freier Platz auf einem Moebel oder Haken): weisse Aussenkontur, dunkle Innenkontur, pulsiert, Plus in der Mitte
function platzMarke(x, y, attr, k, stil = 'normal') {
  const r = MARKE_R, v = markeVersatz(k), dauer = `${MARKE_PULS}s`;
  if (stil === 'gewaehlt') {
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#fff" fill-opacity="0.01" stroke="#f2c14e" stroke-width="3" ${attr}/>`;
  }
  if (stil === 'dezent') {
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${r - 3}" fill="${MARKE_FARBE}" fill-opacity="0.18" stroke="#fff" stroke-width="1.5" stroke-opacity="0.8" ${attr}/>`;
  }
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${MARKE_FARBE}" fill-opacity="0.3" stroke="#fff" stroke-width="2.5" ${attr}>` +
    `<animate attributeName="r" values="${r};${r + 2};${r}" dur="${dauer}" begin="${v}" repeatCount="indefinite"/></circle>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${r - 2.5}" fill="none" stroke="#6b4a3a" stroke-width="1.2" pointer-events="none">` +
    `<animate attributeName="r" values="${r - 2.5};${r - 0.5};${r - 2.5}" dur="${dauer}" begin="${v}" repeatCount="indefinite"/></circle>` +
    plus(x, y);
}
// Raute (Bodenfeld oder Moebel-Grundflaeche): kraeftige Fuellung, weisse Kontur, gestrichelte Innenkontur mit wanderndem Strich
function feldMarke(pts, attr, k, stil = 'normal') {
  const liste = pts.map(p2).join(' ');
  if (stil === 'gewaehlt') {
    return `<polygon points="${liste}" fill="#fff" fill-opacity="0.01" stroke="#f2c14e" stroke-width="3" stroke-linejoin="round" ${attr}/>`;
  }
  if (stil === 'dezent') {
    return `<polygon points="${liste}" fill="${MARKE_FARBE}" fill-opacity="0.06" stroke="#fff" stroke-width="1.2" stroke-opacity="0.7" stroke-dasharray="4 4" stroke-linejoin="round" ${attr}/>`;
  }
  return `<polygon points="${liste}" fill="${MARKE_FARBE}" fill-opacity="0.2" stroke="#fff" stroke-width="2" stroke-linejoin="round" ${attr}/>` +
    `<polygon points="${liste}" fill="none" stroke="#6b4a3a" stroke-width="1.6" stroke-dasharray="6 4" stroke-linejoin="round" pointer-events="none">` +
    `<animate attributeName="stroke-dashoffset" from="0" to="-10" dur="0.8s" begin="${markeVersatz(k)}" repeatCount="indefinite"/></polygon>`;
}

// Alles oberhalb der beiden vorderen Bodenkanten: Kontaktschatten ragen nicht über den Zaun hinaus
function vorderkanteClip(uid, G) {
  const L = iso(0, G), B = iso(G, G), R = iso(G, 0);
  const pts = [[L[0] - 2000, L[1]], L, B, R, [R[0] + 2000, R[1]], [R[0] + 2000, -4000], [L[0] - 2000, -4000]];
  return `<defs><clipPath id="${uid}-vorn"><polygon points="${pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ')}"/></clipPath></defs>`;
}

// Zeichenreihenfolge nach Grundflaechen (r = [x0, x1, y0, y1] in Feldern): A liegt vor B, wenn A ganz auf der
// +x-Seite oder ganz auf der +y-Seite von B steht (und nicht zugleich dahinter auf der anderen Achse).
// Topologisch sortiert; bei Gleichstand bzw. ohne Beziehung entscheidet die Mitte (Summe der Schwerpunkte).
export function tiefenOrdnung(liste) {
  const n = liste.length;
  const mitte = (o) => (o.r[0] + o.r[1] + o.r[2] + o.r[3]) / 2;
  const E = 1e-6;
  const vor = (a, b) => {
    const x = a.r[0] >= b.r[1] - E, y = a.r[2] >= b.r[3] - E;
    const xh = a.r[1] <= b.r[0] + E, yh = a.r[3] <= b.r[2] + E;
    return (x || y) && !(xh || yh);
  };
  const nach = Array.from({ length: n }, () => []);
  const grad = new Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i !== j && vor(liste[j], liste[i])) { nach[i].push(j); grad[j]++; }
  }
  const fertig = new Array(n).fill(false);
  const aus = [];
  const wert = (i) => mitte(liste[i]) + liste[i].key * 1e-3;
  for (let k = 0; k < n; k++) {
    let best = -1;
    for (let i = 0; i < n; i++) if (!fertig[i] && grad[i] === 0 && (best < 0 || wert(i) < wert(best))) best = i;
    // Kreis (sollte bei getrennten Flaechen nicht vorkommen): das hinterste Objekt nehmen
    if (best < 0) for (let i = 0; i < n; i++) if (!fertig[i] && (best < 0 || wert(i) < wert(best))) best = i;
    fertig[best] = true;
    aus.push(liste[best]);
    for (const j of nach[best]) grad[j]--;
  }
  return aus;
}

// Markierungen: Rauten fuer Bodenfelder und Moebel-Grundflaechen, Kreise fuer Stellplaetze und Haken.
// Jede antippbare Form traegt ihren Ort als data-ort (JSON), damit ein Klick zugeordnet werden kann.
function markierungenSvg(liste, moebel, hk) {
  if (!Array.isArray(liste)) return '';
  let s = '';
  let k = 0;
  for (const mk of liste) {
    if (!mk || mk.ok === false || !mk.ort || typeof mk.ort !== 'object') continue;
    const ort = mk.ort;
    const attr = `data-ort="${escAttr(JSON.stringify(ort))}" style="cursor:pointer"`;
    if (Array.isArray(ort.feld)) {
      const [gx, gy] = ort.feld;
      const w = ort.breite > 1 ? ort.breite : 1;
      s += feldMarke([iso(gx, gy), iso(gx + w, gy), iso(gx + w, gy + 1), iso(gx, gy + 1)], attr, k++, mk.stil);
    } else if (Number.isFinite(ort.gx) && Number.isFinite(ort.gy)) {
      // Moebel-Position: Grundflaeche des Moebels in der Drehung des Ortes
      const def = hat(MOEBEL_ALLE, mk.typ);
      const breite = def ? def.breite : 1;
      const tiefe = def ? def.tiefe : 1;
      const [w, h] = ort.drehung === 90 ? [tiefe, breite] : [breite, tiefe];
      const { gx, gy } = ort;
      s += feldMarke([iso(gx, gy), iso(gx + w, gy), iso(gx + w, gy + h), iso(gx, gy + h)], attr, k++, mk.stil);
    } else if (ort.moebel !== undefined) {
      const m = (moebel || []).find(x => x.id === ort.moebel);
      const pos = m && platzVon(m, ort.platz);
      if (pos) {
        const p = iso(pos.gx, pos.gy, pos.z);
        s += platzMarke(p[0], p[1], attr, k++, mk.stil);
      }
    } else if (ort.haken !== undefined && Object.prototype.hasOwnProperty.call(hk, ort.haken)) {
      const h = hk[ort.haken];
      const p = iso(h.gx, h.gy, HAKEN_Z);
      s += platzMarke(p[0], p[1], attr, k++, mk.stil);
    }
  }
  return s;
}

// Vorschau eines Objekts (SVG-Inhalt aus zeichne()) fuer Karten und Blaetter. Der Ausschnitt wird erst nach
// dem Einhaengen in das Dokument mit einpassen() um das Objekt gelegt (getBBox braucht ein sichtbares Element).
export function vorschau(inhalt, klasse = '') {
  const box = document.createElement('span');
  box.className = klasse;
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" data-einpassen="" viewBox="-60 -120 120 120" preserveAspectRatio="xMidYMid meet"><g>${inhalt}</g></svg>`;
  return box;
}

// Gemerkte Vorschau (Shop-Karten): beim ersten Mal wie vorschau() als SVG, danach als fertiges Bild (ein <img> statt
// hunderter SVG-Elemente). schluessel muss den Inhalt eindeutig beschreiben, erzeuge() liefert den SVG-Inhalt.
const VORSCHAU_BILDER = new Map();
export function vorschauGemerkt(schluessel, erzeuge, klasse = '') {
  const url = VORSCHAU_BILDER.get(schluessel);
  if (url) {
    const box = document.createElement('span');
    box.className = klasse;
    box.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.decoding = 'async';
    img.className = 'vorschau-bild';
    box.append(img);
    return box;
  }
  const box = vorschau(erzeuge(), klasse);
  box.dataset.merken = schluessel;
  return box;
}
// Eingepasste Vorschau als Bild merken (nach einpassen, wenn Zeit ist)
function vorschauMerken(svg, schluessel) {
  if (!schluessel || VORSCHAU_BILDER.has(schluessel)) return;
  const los = () => {
    if (VORSCHAU_BILDER.has(schluessel)) return;
    const kopie = svg.cloneNode(true);
    kopie.removeAttribute('data-einpassen');
    kopie.setAttribute('width', '240');
    kopie.setAttribute('height', '240');
    const xml = new XMLSerializer().serializeToString(kopie);
    VORSCHAU_BILDER.set(schluessel, URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' })));
  };
  if (window.requestIdleCallback) requestIdleCallback(los, { timeout: 3000 }); else setTimeout(los, 200);
}

// Setzt den Ausschnitt aller Vorschauen unter wurzel: quadratisch, um das Objekt zentriert, mit Rand
export function einpassen(wurzel) {
  for (const svg of wurzel.querySelectorAll('svg[data-einpassen]')) {
    let b;
    try {
      b = svg.querySelector('g').getBBox();
    } catch (e) {
      continue;
    }
    if (!b || (b.width === 0 && b.height === 0)) continue;
    const seite = Math.max(b.width, b.height) * 1.12 + 6;
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    svg.setAttribute('viewBox', `${f(cx - seite / 2)} ${f(cy - seite / 2)} ${f(seite)} ${f(seite)}`);
    if (svg.parentElement && svg.parentElement.dataset.merken) vorschauMerken(svg, svg.parentElement.dataset.merken);
  }
}

// ---------- Verschieben: Zuordnung Bildschirm zu Ort ----------

// Feldkoordinaten (gx, gy) zu einem SVG-Punkt (inverse Isometrie). z: Hoehe des Punkts (Standard 0 = Boden).
// feld: [floor(gx), floor(gy)], innen: liegt der Punkt im Gewaechshaus (groesse aus zustand)?
export function feldAusPunkt(x, y, zustand, z = 0) {
  const G = groesseAus(zustand && zustand.groesse);
  const u = (x - OX) * 2 / TW;        // gx - gy
  const v = (y + z - OY) * 2 / TH;    // gx + gy
  const gx = (u + v) / 2;
  const gy = (v - u) / 2;
  const fx = Math.floor(gx), fy = Math.floor(gy);
  return { gx, gy, feld: [fx, fy], innen: fx >= 0 && fy >= 0 && fx < G && fy < G };
}

// SVG-Punkt eines Ortes: Feldmitte (Boden), Stellplatz auf einem Moebel (mit Hoehe z), Haken, oder Mitte einer Moebel-Position
export function punktAusOrt(ort, zustand) {
  if (!ort || typeof ort !== 'object') return null;
  // ort.breite: breite Deko (Bank), Mittelpunkt über alle belegten Felder
  if (Array.isArray(ort.feld)) return iso(ort.feld[0] + (ort.breite > 1 ? ort.breite : 1) / 2, ort.feld[1] + 0.5, 0);
  if (ort.moebel !== undefined) {
    const m = ((zustand && zustand.moebel) || []).find(x => x.id === ort.moebel);
    const pos = m && platzVon(m, ort.platz);
    return pos ? iso(pos.gx, pos.gy, pos.z) : null;
  }
  if (ort.haken !== undefined) {
    const hk = hakenFuer(zustand && zustand.groesse);
    if (Object.prototype.hasOwnProperty.call(hk, ort.haken)) {
      const h = hk[ort.haken];
      return iso(h.gx, h.gy, HAKEN_Z);
    }
  }
  if (Number.isFinite(ort.gx) && Number.isFinite(ort.gy)) {
    const def = hat(MOEBEL_ALLE, ort.typ);
    const breite = def ? def.breite : 1;
    const tiefe = def ? def.tiefe : 1;
    const [w, h] = ort.drehung === 90 ? [tiefe, breite] : [breite, tiefe];
    return iso(ort.gx + w / 2, ort.gy + h / 2, 0);
  }
  return null;
}

// Inhalt eines Moebels. Mit schichten(gx, gy, drehung): je Schicht deren svg, danach die Objekte, deren Platz-z in
// [schicht.z, naechste schicht.z) liegt (tiefer liegende Plaetze zur untersten Schicht). Ohne schichten: zeichne() und alle Aufsaetze.
function moebelInhalt(e) {
  const { m, def } = e;
  // Auf demselben Brett bzw. Beet: hintere Objekte zuerst (Höhe, dann Tiefe), unabhängig von der Pflanzreihenfolge
  const aufsatz = [...e.aufsatz].sort((a, b) => a.z - b.z || (a.tiefe || 0) - (b.tiefe || 0));
  const sch = typeof def.schichten === 'function' ? [...(def.schichten(m.gx, m.gy, m.drehung) || [])].sort((a, b) => a.z - b.z) : [];
  if (!sch.length) return def.zeichne(m.gx, m.gy, m.drehung) + aufsatz.map((a) => a.svg).join('');
  const lagen = sch.map(() => '');
  for (const a of aufsatz) {
    let k = 0;
    for (let i = 1; i < sch.length; i++) if (a.z >= sch[i].z) k = i;
    lagen[k] += a.svg;
  }
  return sch.map((s, i) => s.svg + lagen[i]).join('');
}

// ---------- Hauptfunktion ----------

// zustand = { groesse: 6|7|8|9|10, moebel: [{id, typ, gx, gy, drehung}], pflanzen: [{id, typ, stufe, ort}], deko: [{id, typ, ort}],
//   welk, markierungen: [{ort, ok: true, typ?}], ausschnitt: true, design: {boden, rahmen} (dach wird ignoriert), saison: 'herbst'|'winter'|'fruehling'|'sommer'|null }
// ort = {feld: [gx, gy]} (Feld-Mitte gx+0.5, gy+0.5) oder {moebel: id, platz: n}; haengende Deko: {haken: 'h1'}
// Markierung: ort wie oben, bei Moebel-Positionen {gx, gy, drehung} plus typ des Moebels.
export function zeichneSzene(container, zustand) {
  const z = zustand || {};
  const welk = !!z.welk;
  const uid = 'szene' + (++zaehler);
  const rnd = zufall(4217);
  const G = groesseAus(z.groesse);
  const faktor = G / BASIS;
  const hk = hakenFuer(G);
  const design = designAus(z);
  const rc = RAHMEN_FARBEN[design.rahmen];
  // Saison: herbst, winter, fruehling, sommer oder null (wie bisher)
  const saison = SAISONEN.includes(z.saison) ? z.saison : null;
  const winter = saison === 'winter';
  const ruhig = reduziert();
  // Lichtphase (sechs Stufen): zustand.phase vorgegeben, sonst aus der Uhrzeit. Tageszeit (fuer Raritaeten): wie bisher,
  // ohne Angabe aus der Phase abgeleitet (vormittag, mittag, nachmittag zaehlen als tag).
  const jetzt = new Date();
  const phaseGesetzt = PHASEN.includes(z.phase) ? z.phase : null;
  const zeitGesetzt = ZEITEN.includes(z.tageszeit) ? z.tageszeit : null;
  const phase = phaseGesetzt || (zeitGesetzt ? phaseFuerZeit(zeitGesetzt, jetzt) : phaseAus(jetzt));
  const zeit = zeitGesetzt || TAGESZEIT_VON_PHASE[phase];
  // abend und nacht: Lampen und Lichterkette leuchten (Lampenschein), die Raum-Stimmung liegt darunter
  const getoent = phase === 'abend' || phase === 'nacht';
  const sterne = phase === 'nacht' ? sternPunkte(G) : [];

  // Hintere Teile: Bodenplatte mit Bodenlicht, Himmel und Verlaeufe, Waende, Efeu, Lichter (siehe unten)
  let hinten = bodenplatte(uid, G, design.boden) + bodenLicht(uid, G, phase);
  hinten += himmelDefs(uid, phase) + lichtDefs(uid, G);
  hinten += wand('A', uid, G, faktor, phase, sterne, rc) + wand('B', uid, G, faktor, phase, sterne, rc);
  // Winter: Raureif auf dem Glas, vor dem Efeu (der davor haengt)
  if (winter) hinten += raureif(G);
  hinten += efeu(rnd, G, faktor);
  // Schnee nach dem Efeu, damit die Wandoberkante auch bei dichtem Bewuchs sichtbar bleibt
  if (winter) hinten += schneeKante(G);
  hinten += haken(hk);
  if (!getoent) hinten += lichterkette(uid, G, faktor, phase);

  // Moebel: Sortierschluessel gx+gy des Ursprungs. Darauf stehende Objekte folgen direkt danach.
  const moebelEintraege = [];
  const moebelById = new Map();
  for (const m of z.moebel || []) {
    const def = hat(MOEBEL_ALLE, m.typ);
    if (!def || moebelById.has(m.id)) continue;
    const [w, h] = m.drehung === 90 ? [def.tiefe || 1, def.breite || 1] : [def.breite || 1, def.tiefe || 1];
    const e = { key: m.gx + m.gy, r: [m.gx, m.gx + w, m.gy, m.gy + h], m, def, aufsatz: [] };
    moebelById.set(m.id, e);
    moebelEintraege.push(e);
  }

  // Pflanzen und Deko: auf Moebel-Stellplatz oder frei auf dem Boden
  const bodenEintraege = [];
  // Laternen bei abend und nacht: nach der Raum-Stimmung gezeichnet, damit sie hell bleiben
  const lichtEintraege = [];
  // Bodenbeläge (Teppich): flach auf dem Boden, vor allen Möbeln, Pflanzen und Deko
  const belagEintraege = [];
  const objekte = [
    ...(z.pflanzen || []).map((p) => ({ ...p, art: 'pflanze' })),
    ...(z.deko || []).map((d) => ({ ...d, art: 'deko' })),
  ];
  for (const o of objekte) {
    // Raritaeten (rar: true) mit Tageszeit und eigener Skalierung; Saatpflanzen (saat: true) ohne Topf.
    // Unbekannter Typ oder fehlender Ort: nichts zeichnen.
    const rar = o.art === 'pflanze' && !!o.rar;
    const def = grafikVon(o);
    if (!def || typeof def.zeichne !== 'function' || !o.ort || typeof o.ort !== 'object') continue;
    const aufMoebel = 'moebel' in o.ort;
    const ebene = aufMoebel ? 'brett' : 'boden';
    let inhalt;
    if (rar) inhalt = def.zeichne(o.stufe, welk, ebene, { tageszeit: zeit });
    else if (o.art === 'pflanze') {
      // Gewählter Topf (SPEC-5): die Topf-Funktion der Pflanzendatei zeichnet dann diesen Topf. schmuck nutzt nur die Zimmertanne.
      const topf = o.topf && !o.saat && Object.prototype.hasOwnProperty.call(TOEPFE, o.topf) ? TOEPFE[o.topf].zeichne : null;
      inhalt = mitTopf(topf, () => def.zeichne(o.stufe, welk, ebene, o.schmuck || null));
    }
    else inhalt = def.zeichne();
    // Reife Beetpflanze: Erntemarke darueber (nicht bei welk)
    if (o.art === 'pflanze' && o.saat && !welk && erntereif(o)) inhalt += erntemarke();
    const skala = rar ? 1.6 * RAR_SKALA : 1.6;
    // Auf einem Moebel stehende Objekte tragen data-auf, damit der Bewegungsmodus sie mit dem Moebel verschieben kann
    const attr = `data-art="${o.art}" data-id="${escAttr(o.id)}"` + (aufMoebel ? ` data-auf="${escAttr(o.ort.moebel)}"` : '');
    // Lampen (abends und nachts): Lampenschein und Lichtfleck auf dem Boden, liegen ueber der Raum-Stimmung
    const istLicht = getoent && o.art === 'deko' && hat(LAMPEN, o.typ) !== null;
    if (def.haengend) {
      // Haengende Deko sitzt am Haken und wird nach allen Objekten mit gleicher oder kleinerer Tiefe gezeichnet
      const h = Object.prototype.hasOwnProperty.call(hk, o.ort.haken) ? hk[o.ort.haken] : null;
      if (h) bodenEintraege.push({ key: h.gx + h.gy + 1e-6, r: [h.gx - 0.05, h.gx + 0.05, h.gy - 0.05, h.gy + 0.05], svg: platziert(iso(h.gx, h.gy, HAKEN_Z), inhalt, attr) });
      continue;
    }
    if (aufMoebel) {
      const e = moebelById.get(o.ort.moebel);
      const pos = e && platzVon(e.m, o.ort.platz);
      if (pos) {
        // Platz mit hoehe: Pflanze wird so weit verkleinert, dass sie bis zum naechsten Brett passt
        // Kleine Deko auf einem Regalboden wird wie eine Pflanze an die lichte Höhe angepasst
        const hoeheObj = o.art === 'pflanze' ? geschaetzteHoehe(o, def) : DEKO_AUF_MOEBEL[o.typ];
        const sk = pos.hoehe && hoeheObj ? Math.min(skala, pos.hoehe / hoeheObj) : skala;
        const fuss = iso(pos.gx, pos.gy, pos.z);
        // Beetpflanzen: größere unsichtbare Tippfläche, damit man die Pflanze trifft und nicht das Beet
        const treffer = pos.beet && o.art === 'pflanze'
          ? '<ellipse cx="0" cy="-17" rx="10" ry="20" fill="#fff" fill-opacity="0.001"/>' : '';
        const svg = platziert(fuss, treffer + inhalt, attr, sk);
        if (istLicht) lichtEintraege.push({ key: e.key + 0.5, svg: lampenSchein(uid, o.typ, fuss) + svg });
        else e.aufsatz.push({ z: pos.z, tiefe: pos.gx + pos.gy, svg });
      }
    } else if (o.ort.feld) {
      const [gx, gy] = o.ort.feld;
      // Breite Deko (Bank, breite 2) steht mittig auf ihren Feldern und wird nach dem vordersten Feld sortiert
      const breit = o.art === 'deko' && Number.isInteger(def.breite) && def.breite > 1 ? def.breite : 1;
      const fuss = iso(gx + breit / 2, gy + 0.5, 0);
      const svg = platziert(fuss, inhalt, attr, skala);
      if (def.bodenbelag) belagEintraege.push({ key: gx + gy, svg });
      else if (istLicht) lichtEintraege.push({ key: gx + gy + 1, svg: lampenSchein(uid, o.typ, fuss) + svg });
      else bodenEintraege.push({ key: gx + gy + breit, r: [gx, gx + breit, gy, gy + 1], svg });
    }
  }

  // Moebel-Gruppe umschliesst Moebel und die darauf stehenden Pflanzen (eigene Gruppen mit data-art)
  const alle = moebelEintraege
    .map((e) => ({
      key: e.key,
      r: e.r,
      svg: `<g data-art="moebel" data-id="${escAttr(e.m.id)}">` + moebelInhalt(e) + '</g>'
    }))
    .concat(bodenEintraege);
  const inhalt = belagEintraege.sort((a, b) => a.key - b.key).map((o) => o.svg).join('') + tiefenOrdnung(alle).map((o) => o.svg).join('');

  // Markierungen liegen ganz oben (ueber Pflanzen, Moebeln, Zaun), antippbar
  const marken = markierungenSvg(z.markierungen, z.moebel, hk);

  // Lichtstrahl; Raum-Stimmung (abend, nacht); Lichter danach; vorn: Zaun, Blumenkasten, Schnee vor dem Glas
  // Lichtbahn (Sonne je Phase, Mond nachts), Gesamttoenung je Phase, dann Lampen mit Schein
  // Bewegte Teilchen (Staub im Sonnenstrahl, Saison-Teilchen) kommen in eine eigene SVG-Ebene über der Szene.
  // So muss der Browser pro Bild nur diese kleine Ebene neu zeichnen, nicht die ganze Szene mit tausenden Elementen.
  const teilchen = [];
  const strahl = lichtbahn(uid, G, phase, ruhig, teilchen);
  const stimmung = raumtoenung(G, phase);
  const lichter = (getoent ? lichterkette(uid, G, faktor, phase) : '') +
    lichtEintraege.sort((a, b) => a.key - b.key).map((o) => o.svg).join('');
  const vorn = zaun(G, rc, winter) + blumenkasten(G, saison);
  teilchen.push(saisonTeilchen(saison, G, ruhig));

  // Ausschnitt: eng um das Gewaechshaus. Sonst: wie bisher, bei 6 x 6 unveraendert 0 0 800 644, groesser wachsend.
  let x0, y0, breite, hoehe;
  if (z.ausschnitt) {
    x0 = 400 - 48 * G - 12;
    y0 = 69;
    breite = 96 * G + 24;
    hoehe = 284 + 48 * G;
  } else {
    x0 = 400 - (48 * G + 112);
    y0 = 0;
    breite = 96 * G + 224;
    hoehe = 96 * G + 68;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${breite} ${hoehe}" width="100%">` +
    defs(uid) + `<rect x="${x0}" y="${y0}" width="${breite}" height="${hoehe}" fill="#a9d3a5"/>` +
    hinten + '<g pointer-events="none">' + strahl + '</g>' + vorderkanteClip(uid, G) + `<g clip-path="url(#${uid}-vorn)">` + inhalt + '</g>' + '<g pointer-events="none">' + stimmung + lichter + '</g>' + '<g pointer-events="none">' + vorn + '</g>' + marken + '</svg>';

  const bewegtes = teilchen.join('');
  const ueber = bewegtes
    ? `<svg xmlns="http://www.w3.org/2000/svg" class="szene-ueber" viewBox="${x0} ${y0} ${breite} ${hoehe}" aria-hidden="true">` +
      (saison ? TEILCHEN_STIL : '') + bewegtes + '</svg>'
    : '';

  container.innerHTML = '';
  container.insertAdjacentHTML('beforeend', svg + ueber);
}
