/**
 * Themen-Erkennung des Wegweisers: ordnet einen Satz einem Thema der Website zu.
 * Quelle der Themen: data/themen.js (erzeugt von scripts/themen-bauen.js).
 * Keine Fakten, keine Texte: nur Zuordnung. Kein Wortteil-Treffer, nur ganze Wörter
 * und Zusammensetzungen aus Themenwort plus bekannter Endung.
 */
"use strict";

// Endungen, mit denen ein starkes Wort zusammengesetzt sein darf („Knie|schmerzen“, „Knie|spezialist“)
const THEMEN_ENDUNGEN = new Set("schmerz schmerzen weh beschwerden problem probleme op operation verletzung entzuendung bruch arzt aerztin spezialist spezialisten untersuchung prothese gelenk ersatz chirurgie sprechstunde zentrum klinik praxis".split(" "));

class ParacelsusThemen {
  /** @param daten { erzeugt, themen }   @param hilfen { falte, stamm, stopp } aus der Engine */
  constructor(daten, { falte, stamm, stopp }) {
    this.falte = falte;
    this.stamm = stamm;
    this.stopp = stopp;
    this.liste = (daten && daten.themen) || [];
    // Beschwerde-Merkmale („weh“, „geschwollen“ …): erst mit ihnen zählt ein Körperwort wie ein starkes Wort
    this.beschwerde = ((daten && daten.beschwerde) || []).map((m) => " " + this.falte(m) + " ").filter((m) => m.trim());
    this._index = this.liste.map((t) => ({
      thema: t,
      stark: this._woerter(t.stark),
      schwach: this._woerter(t.schwach),
      koerper: this._woerter(t.koerper).einzel,
      ausser: (t.ausser || []).map((a) => " " + this.falte(a) + " ").filter((a) => a.trim()),
      // Name als Menge von Stämmen, ohne „und“ und Stoppwörter (Knopftext-Vergleich)
      name: this._stamm(this.falte(t.name).split(" ").filter((w) => w && w !== "und" && !this.stopp.has(w))),
      unter: (t.unterthemen || []).map((u) => ({ u, woerter: this._stamm(this.falte(u.t).split(" ").filter((w) => w && !this.stopp.has(w))) })),
    }));
    // Ein Unterthema-Titel, der genau der Name eines anderen Themas ist, bekommt keinen Bonus
    for (const x of this._index) {
      for (const y of x.unter) {
        y.istAnderesThema = this._index.some((z) => z !== x && z.name.length === y.woerter.length && z.name.every((n) => y.woerter.includes(n)));
      }
    }
  }

  _stamm(woerter) {
    return [...new Set(woerter.map((w) => this.stamm(w)))];
  }

  /** Einzelwörter und Wendungen (mit Leerzeichen) eines Wörterbuch-Eintrags trennen */
  _woerter(liste) {
    const einzel = [];
    const wendungen = [];
    for (const roh of liste || []) {
      const w = this.falte(roh);
      if (!w) continue;
      if (w.includes(" ")) wendungen.push(" " + w + " ");
      else einzel.push({ roh: w, stamm: this.stamm(w) });
    }
    return { einzel, wendungen };
  }

  /**
   * Gleicht das Kernwort dem Themenwort: gleicher Stamm, oder Zusammensetzung aus
   * Themenwort (roh oder Stamm, je ab 4 Buchstaben) + optionalem Fugenelement + bekannter Endung.
   */
  _gleich(kernwort, kernStamm, wort) {
    if (kernStamm === wort.stamm) return true;
    for (const basis of [wort.roh, wort.stamm]) {
      if (basis.length < 4 || !kernwort.startsWith(basis)) continue;
      const rest = kernwort.slice(basis.length);
      for (const fuge of ["", "e", "en", "n", "s", "es"]) {
        if (rest.startsWith(fuge) && THEMEN_ENDUNGEN.has(rest.slice(fuge.length))) return true;
      }
    }
    return false;
  }

  /** @returns { sicher, kandidaten, punkte (je Kandidat), gesperrt (Ids der Themen mit passender „ausser“-Wendung), unterthema } */
  erkenne(frageGefaltet, kern) {
    const frage = " " + frageGefaltet + " ";
    const kernStaemme = kern.map((w) => this.stamm(w));
    const kernMenge = new Set(kernStaemme);

    // Knopftext: die Kernwörter sind genau die Wörter eines Themennamens (außer Sperrwendung trifft)
    for (const x of this._index) {
      if (x.ausser.some((a) => frage.includes(a))) continue;
      if (x.name.length && x.name.length === kernMenge.size && x.name.every((n) => kernMenge.has(n))) {
        return { sicher: x.thema, kandidaten: [x.thema], punkte: [99], gesperrt: [], unterthema: null };
      }
    }

    const mitBeschwerde = this.beschwerde.some((m) => frage.includes(m))
      || / (spezialist\w*|facharzt|fachaerzt\w*|sprechstunde) /.test(frage);
    const bewertet = [];
    const gesperrt = [];
    for (const x of this._index) {
      if (x.ausser.some((a) => frage.includes(a))) { gesperrt.push(x.thema.id); continue; }
      let basis = 0;
      kern.forEach((w, i) => {
        if (x.stark.einzel.some((s) => this._gleich(w, kernStaemme[i], s))) basis += 2;
        if (x.schwach.einzel.some((s) => this._gleich(w, kernStaemme[i], s))) basis += 1;
        // Körperwort (auch Alltagswort): stark nur mit Beschwerde-Merkmal oder als Zusammensetzung („Daumenschmerzen“)
        const k = x.koerper.find((s) => this._gleich(w, kernStaemme[i], s));
        if (k) basis += mitBeschwerde || kernStaemme[i] !== k.stamm ? 2 : 1;
      });
      for (const wendung of x.stark.wendungen.concat(x.schwach.wendungen)) if (frage.includes(wendung)) basis += 3;
      let unterthema = null;
      for (const y of x.unter) {
        if (y.woerter.length && !y.istAnderesThema && y.woerter.every((w) => kernMenge.has(w)) && (!unterthema || y.woerter.length > unterthema.n)) unterthema = { n: y.woerter.length, u: y.u };
      }
      const gesamt = basis + (unterthema ? 3 : 0);
      if (gesamt > 0) bewertet.push({ thema: x.thema, basis, punkte: gesamt, unterthema: unterthema && unterthema.u });
    }
    bewertet.sort((a, b) => b.punkte - a.punkte);

    const [best, zweit] = bewertet;
    // Der Unterthema-Bonus darf kein zweites genanntes Thema übertönen: auch ohne Bonus muss das beste deutlich vorn liegen
    const sicher = best && best.punkte >= 2 && (!zweit || (best.punkte >= 2 * zweit.punkte && (zweit.basis < 2 || best.basis >= 2 * zweit.basis))) ? best : null;
    return {
      sicher: sicher ? sicher.thema : null,
      kandidaten: bewertet.slice(0, 3).map((b) => b.thema),
      punkte: bewertet.slice(0, 3).map((b) => b.punkte),
      gesperrt,
      unterthema: sicher && sicher.unterthema ? sicher.unterthema : null,
    };
  }

  /** Themen, zu denen eine Seite der Wissensbasis gehört */
  vonSeite(seite) {
    return this.liste.filter((t) => t.seitenId === seite.id
      || t.standorte.some((s) => s.bereiche.some((b) => !b.nurLink && b.url === seite.url))
      || ParacelsusThemen.gehoertNamentlich(t.id, seite.id));
  }

  /** Regel „Seitenkennung beginnt mit oder enthält das erste Wort der Themenkennung“, gemeinsam für vonSeite und den Themen-Bau */
  static gehoertNamentlich(themaId, seitenId) {
    const wort = String(themaId).split("-")[0];
    const slug = String(seitenId);
    return slug.startsWith(wort) || slug.includes("-" + wort + "-") || slug.endsWith("-" + wort);
  }
}

if (typeof window !== "undefined") window.ParacelsusThemen = ParacelsusThemen;
if (typeof module !== "undefined" && module.exports) module.exports = { ParacelsusThemen };
