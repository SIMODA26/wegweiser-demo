/**
 * Geografie des Wegweisers: Bundesländer, Regionen („im Norden“) und Postleitzahlen.
 * Greift nur, wenn die Frage keinen Standort und keine bekannte Stadt nennt (Schritt 5 der Engine).
 * Keine Fakten über Kliniken: Die Tabellen nennen nur Standort-Kennungen, zur Laufzeit zählen davon
 * nur Kliniken, die in der Wissensbasis stehen. Koordinaten kommen aus der Wissensbasis (meta.staedte, Standorte).
 */
"use strict";

// Region -> Kliniken. name: gefaltet, ganze Wörter. anzeige: mit Präposition für Antworttexte. land: Bundesland.
// Bundesländer ohne Klinik stehen mit leerer Liste da, damit „sachsen anhalt“ nicht als „sachsen“ zählt.
const REGIONEN = [
  { name: "schleswig holstein", anzeige: "in Schleswig-Holstein", land: true, ids: ["henstedt-ulzburg"] },
  { name: "hamburg", anzeige: "in Hamburg", land: true, ids: ["henstedt-ulzburg"] },
  { name: "niedersachsen", anzeige: "in Niedersachsen", land: true, ids: ["langenhagen", "bremen"] },
  { name: "nordrhein westfalen", anzeige: "in Nordrhein-Westfalen", land: true, ids: ["golzheim"] },
  { name: "nrw", anzeige: "in NRW", ids: ["golzheim"] },
  { name: "ruhrgebiet", anzeige: "im Ruhrgebiet", ids: ["golzheim"] },
  { name: "rheinland", anzeige: "im Rheinland", ids: ["golzheim"] },
  { name: "hessen", anzeige: "in Hessen", land: true, ids: ["kassel"] },
  { name: "nordhessen", anzeige: "in Nordhessen", ids: ["kassel"] },
  { name: "sachsen", anzeige: "in Sachsen", land: true, ids: ["schoeneck"] },
  { name: "vogtland", anzeige: "im Vogtland", ids: ["schoeneck"] },
  { name: "erzgebirge", anzeige: "im Erzgebirge", ids: ["schoeneck"] },
  { name: "thueringen", anzeige: "in Thüringen", land: true, ids: ["schoeneck", "kassel"] },
  { name: "bayern", anzeige: "in Bayern", land: true, ids: ["muenchen"] },
  { name: "oberbayern", anzeige: "in Oberbayern", ids: ["muenchen"] },
  { name: "norden", anzeige: "im Norden", ids: ["bremen", "henstedt-ulzburg", "langenhagen"] },
  { name: "norddeutschland", anzeige: "in Norddeutschland", ids: ["bremen", "henstedt-ulzburg", "langenhagen"] },
  { name: "sueden", anzeige: "im Süden", ids: ["muenchen"] },
  { name: "sueddeutschland", anzeige: "in Süddeutschland", ids: ["muenchen"] },
  { name: "osten", anzeige: "im Osten", ids: ["schoeneck"] },
  { name: "ostdeutschland", anzeige: "in Ostdeutschland", ids: ["schoeneck"] },
  { name: "westen", anzeige: "im Westen", ids: ["golzheim"] },
  { name: "westdeutschland", anzeige: "in Westdeutschland", ids: ["golzheim"] },
  { name: "sachsen anhalt", anzeige: "in Sachsen-Anhalt", land: true, ids: [] },
  { name: "mecklenburg vorpommern", anzeige: "in Mecklenburg-Vorpommern", land: true, ids: [] },
  { name: "brandenburg", anzeige: "in Brandenburg", land: true, ids: [] },
  { name: "berlin", anzeige: "in Berlin", land: true, ids: [] },
  { name: "baden wuerttemberg", anzeige: "in Baden-Württemberg", land: true, ids: [] },
  { name: "rheinland pfalz", anzeige: "in Rheinland-Pfalz", land: true, ids: [] },
  { name: "saarland", anzeige: "im Saarland", land: true, ids: [] },
];

// Postleitregion (erste zwei Ziffern) -> Bezugspunkt: Stadt aus meta.staedte oder Klinik-Kennung.
// Nicht vergeben: 00, 05, 43, 62. Leitregionen ohne eigene Stadt in meta.staedte zeigen auf die nächste vorhandene.
const PLZ2 = {
  "01": "dresden", "02": "dresden", "03": "cottbus", "04": "leipzig", "06": "halle", "07": "gera", "08": "zwickau", "09": "chemnitz",
  "10": "berlin", "11": "berlin", "12": "berlin", "13": "berlin", "14": "potsdam", "15": "berlin", "16": "berlin", "17": "stralsund", "18": "rostock", "19": "schwerin",
  "20": "hamburg", "21": "lüneburg", "22": "hamburg", "23": "lübeck", "24": "kiel", "25": "norderstedt", "26": "oldenburg", "27": "bremerhaven", "28": "bremen", "29": "celle",
  "30": "hannover", "31": "hildesheim", "32": "bielefeld", "33": "bielefeld", "34": "kassel", "35": "gießen", "36": "fulda", "37": "göttingen", "38": "braunschweig", "39": "magdeburg",
  "40": "golzheim", "41": "mönchengladbach", "42": "wuppertal", "44": "dortmund", "45": "essen", "46": "oberhausen", "47": "duisburg", "48": "münster", "49": "osnabrück",
  "50": "köln", "51": "köln", "52": "aachen", "53": "bonn", "54": "trier", "55": "mainz", "56": "koblenz", "57": "siegen", "58": "hagen", "59": "dortmund",
  "60": "frankfurt", "61": "frankfurt", "63": "frankfurt", "64": "darmstadt", "65": "wiesbaden", "66": "saarbrücken", "67": "ludwigshafen", "68": "mannheim", "69": "heidelberg",
  "70": "stuttgart", "71": "stuttgart", "72": "stuttgart", "73": "stuttgart", "74": "stuttgart", "75": "karlsruhe", "76": "karlsruhe", "77": "freiburg", "78": "freiburg", "79": "freiburg",
  "80": "muenchen", "81": "muenchen", "82": "muenchen", "83": "rosenheim", "84": "landshut", "85": "ingolstadt", "86": "augsburg", "87": "kempten", "88": "kempten", "89": "ulm",
  "90": "nürnberg", "91": "nürnberg", "92": "regensburg", "93": "regensburg", "94": "passau", "95": "hof", "96": "bayreuth", "97": "würzburg", "98": "erfurt", "99": "erfurt",
};

// Postleitzahl nur bei positivem Hinweis (R38): Zahl allein, erstes oder letztes Wort, oder ein Ortswort davor
const PLZ_ORTSWORT = new Set(["plz", "postleitzahl", "in", "aus", "bei", "raum", "naehe", "nahe", "um", "wohne", "wohnort", "wohnhaft", "komme"]);
// Sperrwörter irgendwo in der Frage: Nummern („Telefonnummer“, „Patientennr“, „Durchwahl“, „ruf mich an“), Preis, Körpermaße
// Nur ganze Wörter oder Zusammensetzungen auf „-nummer“, „-nr“, „-telefon“, „-durchwahl“: „Hotel“ oder „Schmerzmittel“ sperren nichts
const PLZ_SPERRE_ENDE = /(?:nummer|nr|telefon|durchwahl)$|^(?:tel|fax|handy|mobil)$/;
const PLZ_SPERRE_WORT = /^(?:(?:an)?ruf(?:e|en|t)?|rueckruf|euro|eur|kosten|kostet|bmi|gewicht)$/;
const plzSperrwort = (w) => !!w && (PLZ_SPERRE_ENDE.test(w) || PLZ_SPERRE_WORT.test(w));
// Zeit- und Mengenangaben direkt vor oder hinter der Zahl („im Jahre 20000“, „seit 20000 Schritten“, „85000 Gramm“);
// „seit“ sperrt nur vor der Zahl („seit 20000“), nie danach („28195 seit 3 Tagen“).
const PLZ_SPERRE_VOR = /^(?:seit|jahr[a-z]*|schritt|schritte|schritten|mal|meter|m|km|kilometer|stueck|stunden|minuten|tage|tagen|mg|ml|gramm|g|kg)$/;
const PLZ_SPERRE_NACH = /^(?:jahr[a-z]*|schritt|schritte|schritten|mal|meter|m|km|kilometer|stueck|stunden|minuten|tage|tagen|mg|ml|gramm|g|kg)$/;
const plzVor = (w) => !!w && PLZ_SPERRE_VOR.test(w);
const plzNach = (w) => !!w && PLZ_SPERRE_NACH.test(w);

class ParacelsusGeografie {
  /** @param standorte aus der Wissensbasis   @param staedte meta.staedte   @param hilfen { falte, km } aus der Engine */
  constructor(standorte, staedte, { falte, km }) {
    this.falte = falte;
    this.km = km;
    this.staedte = staedte || {};
    this.kliniken = (standorte || []).filter((s) => s.art === "klinik");
    const vorhanden = new Set(this.kliniken.map((s) => s.id));
    // Längster Name zuerst: „sachsen anhalt“ vor „sachsen“
    this.regionen = REGIONEN
      .map((r) => Object.assign({}, r, { ids: r.ids.filter((id) => vorhanden.has(id)) }))
      .sort((a, b) => b.name.length - a.name.length);
  }

  /** frageGefaltet: Ausgabe von wsFalte. Liefert null, eine Region oder die nächste Klinik zu einer Postleitzahl. */
  erkenne(frageGefaltet) {
    const f = " " + String(frageGefaltet || "") + " ";
    return this._plz(f) || this._region(f);
  }

  _region(f) {
    let bereinigt = f;
    for (const x of this.regionen) {
      if (!bereinigt.includes(" " + x.name + " ")) continue;
      if (x.ids.length === 0) {
        // Leere Bundesländer („sachsen anhalt“) ausblenden, damit sie nicht als Teilwort („sachsen“) matchen, aber andere Regionen im Satz noch gefunden werden
        bereinigt = bereinigt.split(" " + x.name + " ").join(" ");
        continue;
      }
      const ergebnis = { art: "region", name: x.name, anzeige: x.anzeige, ids: x.ids.slice(), woerter: [x.name] };
      if (x.ids.length === 1) ergebnis.id = x.ids[0];
      return ergebnis;
    }
    return null;
  }

  _plz(f) {
    const woerter = f.trim().split(" ");
    for (let i = 0; i < woerter.length; i++) {
      const w = woerter[i];
      if (!/^\d{5}$/.test(w) || +w < 1001 || +w > 99998) continue;
      const davor = woerter.slice(Math.max(0, i - 2), i);
      const danach = woerter[i + 1] || "";
      // Teil einer längeren Ziffernfolge („0421 46831“)
      if (/^\d+$/.test(woerter[i - 1] || "") || /^\d+$/.test(danach)) continue;
      // Nummer, Preis, Körpermaß irgendwo in der Frage („46831 ist meine Telefonnummer“, „OP kostet 12000“), Zeit/Menge direkt daneben („im Jahre 20000“, „85000 Gramm“)
      if (woerter.some(plzSperrwort) || davor.some(plzVor) || plzNach(danach)) continue;
      // Positiver Hinweis: allein, am Anfang oder Ende der Frage, oder ein Ortswort in den zwei Wörtern davor
      if (!(i === 0 || i === woerter.length - 1 || davor.some((x) => PLZ_ORTSWORT.has(x)))) continue;
      const ziel = PLZ2[w.slice(0, 2)];
      if (!ziel) continue;
      let pos = null;
      let stadt = ziel;
      if (Object.prototype.hasOwnProperty.call(this.staedte, ziel)) pos = this.staedte[ziel];
      else {
        const k = this.kliniken.find((s) => s.id === ziel);
        if (k && typeof k.lat === "number") { pos = [k.lat, k.lon]; stadt = k.ort; }
      }
      if (!pos) continue;
      const naechste = this.kliniken
        .filter((s) => typeof s.lat === "number")
        .map((s) => ({ s, km: this.km(pos, [s.lat, s.lon]) }))
        .sort((a, b) => a.km - b.km);
      if (!naechste.length) return null;
      return { art: "naehe", id: naechste[0].s.id, stadt, km: Math.round(naechste[0].km), reihenfolge: naechste.map((x) => x.s.id), woerter: [w], plz: true };
    }
    return null;
  }
}

if (typeof window !== "undefined") window.ParacelsusGeografie = ParacelsusGeografie;
if (typeof module !== "undefined" && module.exports) module.exports = { ParacelsusGeografie, REGIONEN, PLZ2 };
