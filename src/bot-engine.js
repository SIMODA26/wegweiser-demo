/**
 * Paracelsus Kliniken — Digitaler Wegweiser
 * Version: 6.1.0 (Website-Wissensbasis, Themen- & Geografie-Erkennung, Notfall- & Datenschutzfilter)
 *
 * Grundsatz:
 * - Alle Fakten kommen ausschließlich aus der Website-Wissensbasis (data/website-wissen.js).
 * - Reiner Wegweiser (keine Diagnostik, keine Therapie- oder Medikamentenberatung).
 * - Client-seitige PII-Anonymisierung sensibler Angaben (DSGVO Art. 9).
 */

(function () {
"use strict";

// 1. Notfallerkennung (regelbasiert, ohne KI)
// Der Wegweiser stellt keine Diagnose und stuft nicht nach Dringlichkeit ab. Klingt eine Nachricht nach einer
// akuten Lage, zeigt er einen festen Hinweis: Notruf 112, bei Suizidgedanken die Telefonseelsorge.
// Geprüft wird die Eingabe in gefalteter Schreibweise (wsFalte: klein, ä→ae, ö→oe, ü→ue, ß→ss, ohne Satzzeichen).
// Muster deshalb immer so schreiben: „ploetzlich“, „haengt“, „schweiss“.
// W{a,b} steht in den Mustern für a bis b beliebige Wörter dazwischen, die keine Verneinung sind.
// Ein Treffer direkt hinter „kein“, „nicht“, „ohne“, „nie“ oder „statt“ zählt nicht („keine Atemnot“).
const NF_WORT = "(?:(?!(?:nicht|kein|keine|keinen|keiner|keinem|keinerlei|kaum|nie|niemals|ohne|statt|anstatt|anstelle)\\b)[a-z0-9]+ )";
const nfMuster = (quelle) => new RegExp(quelle.replace(/W\{(\d+),(\d+)\}/g, NF_WORT + "{$1,$2}"), "g");
const nfRoh = String.raw;
const NF_VERNEINUNG = new Set(["kein", "keine", "keinen", "keiner", "keinem", "keinerlei", "nicht", "ohne", "nie", "niemals", "statt", "anstatt", "anstelle"]);
// Häufige Chat-Schreibweisen vereinheitlichen, bevor die Muster greifen
const NF_SCHREIBWEISEN = [[/\bnich\b/g, "nicht"], [/\bis\b/g, "ist"], [/\bzuviel/g, "zu viel"], [/\bgarnicht\b/g, "gar nicht"], [/\bnix\b/g, "nichts"],
  [/\bumgekipt\b/g, "umgekippt"], [/\bbewustlos/g, "bewusstlos"], [/\bkrigt\b/g, "kriegt"], [/\bkrig\b/g, "krieg"],
  [/\baufm\b/g, "auf dem"], [/\bner\b/g, "einer"], [/\bnem\b/g, "einem"], [/\bnen\b/g, "einen"]];
const NF_BRUST_AUSSER = /\b(?:stillen|stillzeit|stille|brustwarze\w*|milchstau|brustentzuendung|mastitis|knoten|brustkrebs|mammograph\w*|brustvergroesserung|brustverkleinerung|brustzentrum|brustimplantat\w*|bh|zyklus|periode|pubertaet|sodbrennen|reflux\w*|saures aufstossen)\b|\bbrust ?op\b/;
const NF_KRANKHEITSNAMEN = "herzinfarkt|infarkt|herzanfall|schlaganfall|hirnblutung|lungenembolie|krampfanfall|anfall|allergischen schock|ueberdosis|herzstillstand";

// Rahmen einer Nachricht. Weiche Regeln (Krankheitsnamen, Zustände) zählen nicht, wenn die Frage nach Information,
// Reha, Nachsorge, Vortrag, Abteilung, früherem Ereignis oder Dauerbeschwerden klingt, außer ein Akut-Signal steht dabei.
const NF_RAHMEN = {
  akut: new RegExp(nfRoh`\b(?:ploetzlich|auf einmal|schlagartig|notarzt|rettungswagen|krankenwagen|rtw|notruf|112|verdacht auf|akut(?:e|er|en|es)?)\b` +
    nfRoh`|\b(?:seit|vor) (?:einer|einer halben|ein paar|wenigen|zwei|drei|vier|fuenf|zehn|zwanzig|dreissig|[0-9]+) (?:minute|minuten|stunde|stunden|viertelstunde)\b` +
    nfRoh`|\b(?:hat|habe|hab|hast|haben|kriegt|kriege|krieg|bekommt|bekomme|erleidet|hatte(?= (?:gerade|grad|eben|soeben|vorhin|heute)))(?: (?:gerade|grad|eben|soeben|vorhin|heute morgen|heute frueh|heute nacht|heute|wohl|vielleicht|bestimmt|sicher|vermutlich|er|sie|ich|du|einen|nen|ne|eine))* (?:` + NF_KRANKHEITSNAMEN + nfRoh`)\b(?! gehabt)` +
    nfRoh`|\b(?:ist|sind) (?:das|es) (?:\w+ )?(?:ein|eine) (?:herzinfarkt|infarkt|schlaganfall)\b` +
    nfRoh`|\bseit (?:heute (?:morgen|frueh|mittag|nachmittag|abend|nacht)|dem (?:mittagessen|fruehstueck|abendessen|aufstehen|aufwachen|mittagsschlaf))\b`),
  info: new RegExp(nfRoh`\b(?:reha\w*|rehabilitation\w*|anschlussheilbehandlung\w*|ahb|nachsorge\w*|nachbehandlung\w*|vorsorge\w*|vorbeug\w*|\w*praevention\w*|vortrag|vortraege\w*|vortrags|kurs|kurse|kursen|\w+kurs|\w+kurse|schulung\w*|seminar\w*|workshop\w*|selbsthilfe\w*|angehoerige\w*|sprechstunde\w*|zweitmeinung\w*|unit|station|stationen|abteilung\w*|zentrum|zentren|ambulanz\w*|risiko\w*|risikofaktor\w*|studie\w*|broschuere\w*|flyer|ausbildung\w*|stellenangebot\w*|stelle|stellen|job|jobs|besuchszeit\w*|besuchen|besuch|spende\w*|aufklaerung\w*|infoabend\w*|informationsabend\w*|folgen|spaetfolgen|kontrolle\w*|kontrolluntersuchung\w*|nachuntersuchung\w*|therapie\w*|anzeichen|symptome|warnzeichen|erkenne\w*|merkmal\w*|unterschied\w*|ursache\w*|doku|dokus|dokumentation\w*|artikel\w*|gelesen|gehoert)\b` +
    nfRoh`|\bgibt es (?:bei euch|bei ihnen|hier|dort|in|eine|einen|ein)\b|\bhabt ihr\b|\bbietet ihr\b|\bbieten sie\b|\bstimmt (?:es|das)\b|\bist (?:es|das) (?:wahr|richtig)\b|\bbei (?:frauen|maennern|kindern)\b`),
  // Fragen nach Kursen und Schulungen, die eine Lage nur als Beispiel nennen („was man tut, wenn jemand bewusstlos ist“)
  lernfrage: /\b(?:\w*kurs\w*|schulung\w*|seminar\w*|vortrag\w*|vortraege\w*|workshop\w*|unterricht\w*)\b/,
  beispiel: /\b(?:wenn|falls|im fall|im falle)\b/,
  vergangen: new RegExp(nfRoh`\b(?:hatte|hatten|hattest|gehabt|ueberstanden|ueberlebt|damals|frueher|seinerzeit)\b` +
    nfRoh`|\bvor (?:langer zeit|kurzem|laengerer zeit|einiger zeit)\b` +
    nfRoh`|\bvor (?:[0-9]+|einem|einer|zwei|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf|ein paar|einigen|mehreren|wenigen|vielen) (?:tag|tagen|woche|wochen|monat|monaten|jahr|jahren|jahrzehnten)\b` +
    nfRoh`|\b(?:letzte|letzten|letztes|letzter|vergangene|vergangenen|vergangenes|vorige|vorigen|voriges) (?:jahr|jahres|monat|monats|woche|sommer|winter|herbst|fruehling|fruehjahr)\b` +
    nfRoh`|\b(?:19|20)[0-9]{2}\b|\bist (?:schon |bereits )?(?:[0-9]+ |ein |eine |zwei |drei |ein paar |einige |mehrere )?(?:jahr|jahre|monat|monate|woche|wochen) her\b` +
    nfRoh`|\b(?:nach|seit) (?:dem |einem |meinem |seinem |ihrem |der |einer |meiner |seiner |ihrer |deinem |deiner )?(?:` + NF_KRANKHEITSNAMEN + nfRoh`|op|operation|eingriff|unfall|sturz|vergiftung|suizidversuch|reanimation|wiederbelebung|bypass\w*|stent\w*|herzkatheter\w*|lyse)\b`),
  chronisch: new RegExp(nfRoh`\bseit (?:monaten|jahren|wochen|langem|laengerem|laengerer zeit|ewigkeiten|geraumer zeit|einiger zeit|der kindheit|kindheit|geburt)\b` +
    nfRoh`|\bseit (?:[0-9]+|einem|einer|zwei|drei|vier|fuenf|sechs|mehreren|einigen|vielen|ein paar) (?:woche|wochen|monat|monaten|jahr|jahren)\b` +
    nfRoh`|\bimmer wieder\b|\bchronisch\w*|\bdauerhaft\w*|\boefter\b|\boft\b|\bhaeufig\w*|\bregelmaessig\w*|\bjedes ?mal\b` +
    nfRoh`|\bbeim (?:treppensteigen|treppen steigen|sport|joggen|laufen|gehen|wandern|radfahren|bergauf)\b|\bbei (?:belastung|anstrengung)\b|\bwenn ich (?:treppen|sport|laufe|jogge|gehe)\b`),
  // Ausdrücklich lange zurück oder dauerhaft. Gilt für Regeln mit zeitlich: true, die Info-Wörter wie „Sprechstunde“ nicht abschalten.
  lange: new RegExp(nfRoh`\bvor (?:[0-9]+|einem|einer|zwei|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf|ein paar|einigen|mehreren|vielen) (?:woche|wochen|monat|monaten|jahr|jahren|jahrzehnten)\b` +
    nfRoh`|\b(?:letzte|letzten|letztes|letzter|vergangene|vergangenen|vergangenes|vorige|vorigen|voriges) (?:jahr|jahres|monat|monats|woche|sommer|winter|herbst|fruehling|fruehjahr)\b|\b(?:19|20)[0-9]{2}\b|\bdamals\b|\bfrueher\b|\bseinerzeit\b|\bchronisch\w*` +
    nfRoh`|\bseit (?:monaten|jahren|wochen|langem|laengerem|laengerer zeit|ewigkeiten|der geburt|der kindheit|kindheit|geburt)\b|\bseit (?:[0-9]+|einem|einer|zwei|drei|vier|fuenf|sechs|mehreren|einigen|vielen|ein paar) (?:woche|wochen|monat|monaten|jahr|jahren)\b` +
    nfRoh`|\bist (?:schon |bereits )?(?:[0-9]+ |ein |eine |zwei |drei |ein paar |einige |mehrere )?(?:jahr|jahre|monat|monate|woche|wochen) her\b`)
};
// Steht neben Suizidgedanken eine schon begangene Tat (Tabletten genommen, Pulsadern aufgeschnitten), gilt der Notruf.
const NF_TAT = /\b(?:genommen|geschluckt|eingenommen|getrunken|gespritzt|aufgeschnitten|aufgeritzt|gesprungen|erhaengt|aufgehaengt|eingeworfen|reingeworfen)\b/;

// Bausteine, die mehrere Regeln teilen
// Getrübtes Bewusstsein nach Sturz oder Schlag auf den Kopf
const NF_BENOMMEN = nfRoh`\berbr\w*|\bueberg\w*|\bbricht\b|\bkotzt|\bspuckt\b|\bbenommen|\bschlaefrig|\bverwirrt|\bkrampft|\bwirr(?:e|es|er|en)?\b|\b(?:ist|wirkt|scheint|redet|spricht) W{0,2}durcheinander\b|\berkennt W{0,2}nicht\b|\bweiss W{0,2}nicht (?:mehr )?(?:wo|wer|was)\b|\bblutet W{0,2}aus (?:dem |der |den )?(?:ohr|ohren|nase)\b|\bbewusstlos\w*|\bweggetreten|\bteilnahmslos|\bapathisch`;
// Keine Antwort auf Ansprache oder Wecken
const NF_KEINE_REAKTION = nfRoh`\b(?:augen|auge) W{0,1}nicht (?:mehr )?auf\b|\bkommt (?:gar |ueberhaupt )?nichts\b|\bkeine reaktion\b|\breagiert (?:gar |ueberhaupt )?nicht\b|\bantwortet (?:gar |ueberhaupt )?nicht\b|\bwird W{0,1}nicht (?:mehr )?wach\b|\bwacht W{0,1}nicht (?:mehr )?auf\b`;
// Schlaganfallzeichen in Alltagssprache: Sprache, Gesicht, Arm oder Hand. Zwei davon zusammen gelten als Notfall.
const NF_SPRACHE = nfRoh`\b(?:redet|rede|spricht|spreche|sprache|aussprache|nuschelt) W{0,5}(?:verwaschen|undeutlich|unverstaendlich|lallend|wirr\w*|komisch|seltsam|merkwuerdig|durcheinander|kauderwelsch)\b|\blallt\b|\blallen\b|\bverwaschen\w*|\bfindet W{0,2}(?:keine worte|die worte nicht)|\bkein wort (?:mehr )?raus`;
const NF_GESICHT = nfRoh`\b(?:gesicht\w*|mund|mundwinkel|wange|lippe) W{0,6}(?:schief|haengt|herab)\b|\bschiefe\w* (?:gesicht|mund)|\bhaengende\w* (?:mundwinkel|gesicht\w*)`;
const NF_ARM = nfRoh`\b(?:faellt|fiel|fallen|rutscht|rutschte|rutschen|gleitet) W{0,4}aus der W{0,2}hand\b|\bkann W{0,3}(?:nichts|die tasse|das glas|den becher|den loeffel|die gabel|den stift) W{0,2}(?:mehr )?(?:halten|festhalten|greifen)\b|\b(?:arm|hand|bein) W{0,3}(?:ganz |so |total |voellig )?(?:schwach|kraftlos|lahm|taub|gefuehllos|schlaff)\b|\b(?:arm|hand|bein) W{0,2}haengt\b`;
const NF_SCHLAGANFALL_AUSSER = /\bbetaeub\w*|\bzahnarzt\w*|\bzahn\w*|\bspritze\w*|\bnarkose\w*|\bbotox\w*|\bgesichtslaehmung\w*|\bfazialis\w*/;
// Abschied: angekündigt, mit Verzweiflung oder ohne Erreichbarkeit
const NF_ABSCHIED_DEUTLICH = nfRoh`\b(?:sachen|alles) W{0,2}verschenkt\b|\bverschenkt W{0,3}(?:sachen|alles)\b|\bnicht traurig sein\b|\b(?:geschrieben|geschickt|gesagt|nachricht|sms|whatsapp) W{0,8}lieb\b|\babschied genommen\b|\blebt wohl\b|\babschiedsnachricht\w*|\bverabschiedet sich\b`;
const NF_ABSCHIED = NF_ABSCHIED_DEUTLICH + nfRoh`|\bbrief\w* W{0,3}(?:geschrieben|hinterlassen|hingelegt)\b|\b(?:geschrieben|hinterlassen) W{0,4}brief\w*|\balles (?:geregelt|geordnet|aufgeraeumt|vorbereitet|erledigt)\b`;
const NF_VERZWEIFLUNG = nfRoh`\b(?:mag|kann|will) (?:einfach |echt |wirklich |irgendwie |so |halt )?nicht mehr\b(?! (?:warten|laufen|gehen|stehen|schlafen|essen|trinken|arbeiten|sitzen|liegen|sehen|hoeren|fahren|weiter|aufstehen|schlucken|atmen|sprechen|reden|lange|richtig|so|ins|in die|zur|zum))|\bnicht mehr (?:da|hier|am leben) (?:bin|sein|ist|waere)\b|\bnicht mehr (?:leben|weiterleben)\b|\bkeinen sinn mehr\b`;
const NF_UNERREICHBAR = nfRoh`\bgeht W{0,2}nicht (?:mehr )?(?:ans|an das|ran ans|an sein|an ihr) (?:handy|telefon)\b|\bgeht W{0,2}nicht (?:mehr )?ran\b|\bnicht (?:mehr )?(?:erreichbar|zu erreichen)\b|\bmeldet sich nicht mehr\b|\berreiche W{0,2}nicht mehr\b|\bantwortet W{0,2}nicht mehr\b`;
const NF_PALLIATIV = /\bpalliativ\w*|\bhospiz\w*|\bpatientenverfuegung\w*|\btestament\w*|\bvorsorgevollmacht\w*|\bsterbebegleitung\w*/;

// thema: wofür die Regel steht (Auswertung). art: "notruf" (112) oder "krise" (Telefonseelsorge).
// muster: ein Ausdruck oder eine Liste, deren Ausdrücke alle vorkommen müssen.
// weich: Krankheitsname oder Zustand, der oft auch in Info- oder Rückblick-Fragen steht; zählt nur ohne solchen Rahmen.
// zeitlich: zählt nicht, wenn die Nachricht ausdrücklich lange zurückliegt oder dauerhaft ist (Rahmen „lange“), außer ein Akut-Signal steht dabei.
// ausser: Steht dieser Ausdruck in der Nachricht, zählt die Regel nicht (etwa „mit dem Fuß umgekippt“).
const NOTFALL_REGELN = [
  // Bewusstsein, Kreislauf, Krampfanfall
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\bbewusstlos(?:e|er|en|es)?\b|\bkaum (?:noch )?wach\b|\bzusammengesackt|\bsackt W{0,1}zusammen|\bweggekippt|\bkippt W{0,1}um\b|\bkein(?:en)? puls|\bleblos|\bzuckt am ganzen koerper|\bunconscious|\bpassed out`) },
  // Nicht wach zu bekommen; nicht bei Schulkindern am Morgen, Schlaf, Narkose oder Koma
  { thema: "bewusstsein", art: "notruf", zeitlich: true, ausser: /\bschule\b|\bwecker\b|\bmorgens\b|\bnachts\b|\bverschlaf\w*|\bteenager\b|\bpubertaet\b|\bnarkose\w*|\bkoma\b|\bwachkoma\b|\bdurchschlaf\w*/,
    muster: nfMuster(nfRoh`\b(?:krieg\w*|bekomm\w*) W{1,6}nicht (?:mehr )?wach\b|\bnicht (?:mehr )?wach (?:zu )?(?:kriegen|bekommen)\b|\bwacht W{0,1}nicht (?:mehr )?auf\b|\bwird W{0,2}nicht (?:mehr )?wach\b|\blaesst sich nicht (?:mehr )?wecken`) },
  // Liegt am Boden oder lässt sich nicht wecken, und es kommt keine Reaktion
  { thema: "bewusstsein", art: "notruf", zeitlich: true, ausser: /\bdemenz\w*|\bdement\w*|\balzheimer\w*|\bwachkoma\b|\bkoma\b|\bapallisch\w*|\bpalliativ\w*|\bhospiz\w*|\bintensivstation\b|\bschmerzmittel\w*|\bmedikament\w*|\btablette\w*|\btherapie\w*|\bbehandlung\w*|\bantibiotik\w*/, muster: [
    nfMuster(nfRoh`\bliegt W{0,4}(?:boden|fussboden|flur|bad|badezimmer|kueche|treppe|bett|sofa|auto)\b|\bauf dem boden\b(?! (?:zerstoert|der tatsachen))|\bam boden\b(?! zerstoert)|\bgeschuettelt\b|\bgeruettelt\b|\bruettel\w*|\bruettl\w*|\bschuettel\w* (?:ihn|sie|es|an ihm|an ihr)\b|\bgekniffen\b|\bangeschrien\b|\blaut gerufen\b|\bwasser ins gesicht\b|\b(?:versuch\w*|probier\w*) W{0,3}(?:zu )?wecken\b`),
    nfMuster(NF_KEINE_REAKTION)] },
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\bnicht (?:mehr )?(?:richtig )?ansprechbar|\bkaum (?:noch )?ansprechbar`),
    ausser: /\bwachkoma\b|\bapallisch\w*|\bliegt (?:\w+ ){0,2}im koma\b|\bkuenstliche\w* koma|\bintensivstation\b/ },
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\breagiert (?:gar |ueberhaupt |kaum )?nicht\b|\breagiert kaum\b|\bzeigt W{0,1}keine reaktion|\bkeine reaktion mehr\b`),
    ausser: /\b(?:auf (?:meine|mails?|e ?mails?|anrufe?|nachrichten?|anfragen?|briefe?|bewerbung\w*)|bewerbung\w*|anfrage\w*|e ?mails?|mails?|nachricht\w*|rueckmeldung\w*|seite|website|webseite|app|button|knopf|chat|bot|wegweiser|formular|link|haut|medikament\w*|tablette\w*|therapie\w*|schmerzmittel\w*|behandlung\w*|antibiotik\w*)\b/ },
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\bkrampft\b|\bkrampfen am boden|\bkrampf\w* W{0,3}hoert W{0,1}nicht (?:mehr )?auf`),
    ausser: /\b(?:wade\w*|bein\w*|fuss|fuesse|zehe\w*|hand|haende|finger|magen|bauch|darm|muskel\w*|unterleib|periode|regel|nacken|ruecken)\b/ },
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\bumgekippt\b`), ausser: /\b(?:fuss|knoechel|sprunggelenk)\b/ },
  { thema: "bewusstsein", art: "notruf", muster: nfMuster(nfRoh`\bbewegt sich nicht mehr|\bruehrt sich nicht`),
    ausser: /\b(?:knie|gelenk\w*|finger|zeh\w*|schulter|arm|bein|hand|fuss|huefte|nacken|kiefer|ruecken|darm|daumen|handgelenk|ellenbogen|termin\w*|seite|bildschirm)\b/ },
  { thema: "bewusstsein", art: "notruf", weich: true, muster: nfMuster(nfRoh`\bkrampfanfall\w*|\bepileptische\w* anfall|\bstatus epilepticus|\bherzstillstand|\bkreislaufstillstand|\bwiederbeleb\w*|\breanimation\w*|\breanimier\w*|\bohnmaecht\w*|\bohnmacht(?:en|sanfall\w*)?\b|\bbewusstlosigkeit\w*|\bkollabiert|\bzusammengebrochen|\bzusammengeklappt|\bweggetreten|\b(?:starrt|guckt|schaut) W{0,1}ins leere`) },
  { thema: "bewusstsein", art: "notruf", muster: [
    nfMuster(nfRoh`\bkopf W{0,4}(?:gestossen|angeschlagen|aufgeschlagen|angehauen|geknallt|geschlagen|geprallt|gekracht|gedonnert)\b|\bauf den kopf (?:gefallen|geknallt|gestuerzt)|\bsturz auf den kopf`),
    nfMuster(NF_BENOMMEN)] },

  // Atmung, Ersticken, allergischer Schock, Ertrinken
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bkeine luft\b|\b(?:bekomm\w*|krieg\w*) W{0,1}(?:kaum|keine|schlecht|schwer|fast keine|nur schwer) (?:mehr |noch )?luft|\b(?:schnapp\w*|ring\w*|japs\w*|hechel\w*) W{0,1}nach luft|\bluft W{0,2}(?:bleibt weg|wird knapp|geht aus)\b|\batmet (?:nicht|kaum|nur noch (?:ganz )?(?:schwach|flach))|\batmet W{0,1}(?:ganz |sehr |so )?(?:flach|komisch|seltsam|merkwuerdig|unregelmaessig|schnappend|roechelnd|pfeifend)\b|\b(?:lippen|gesicht|mund) W{0,5}(?:blau|blaeulich|lila)\b|\bblaeuliche\w* (?:lippen|gesicht|haut)|\bnicht mehr (?:atmen|atmet)|\bhoert auf zu atmen|\batemstillstand|\batmung W{0,2}(?:setzt|bleibt) W{0,1}aus|\bam ersticken|\berstick(?:e|t)\b|\bblau (?:anlaufen|angelaufen|im gesicht|um (?:die|den) (?:lippen|mund))|\bblaue lippen|\broechel\w*|\b(?:schwere|starke|akute) atemnot|\bshortness of breath|\bcan ?t breathe|\bcannot breathe|\bnot breathing`) },
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bersticken\b`), ausser: /\bangst\b/ },
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bkann W{0,2}(?:kaum|nicht) (?:mehr |noch )?(?:atmen|luft holen)\b`),
    ausser: /\bnase\w*|\bnasen\w*|\bschnupfen\b|\bverstopft\w*|\bpolypen\b|\bnachts\b|\bschlaf\w*/ },
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bwird W{0,1}blau\b|\blaeuft W{0,1}blau an\b`),
    ausser: /\b(?:fleck\w*|bluterguss|haematom|beule|knie|zeh\w*|nagel|naegel|knoechel|prellung|auge)\b/ },
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bschwill\w* W{0,3}(?:hals|zunge|rachen|kehle)\b|\b(?:hals|zunge|rachen|kehle) W{0,2}(?:schwillt|schwellen|zugeschwollen|wird W{0,1}dick|ist W{0,1}dick)\b|\bzugeschwollen\w*`),
    ausser: /\blymphknoten\w*|\bmandel\w*|\bschilddruese\w*/ },
  { thema: "atmung", art: "notruf", muster: [
    nfMuster(nfRoh`\b(?:wespen|bienen|hornissen|insekten|muecken)stich\w*|\bgestochen\b`),
    nfMuster(nfRoh`\b(?:hals|zunge|rachen|kehle|luft|atem|atmen|atmet|atmung|atemnot|schwindel\w*|kreislauf|ohnmacht\w*|ohnmaecht\w*|umgekippt|quaddeln)\b|\bausschlag am ganzen`)] },
  { thema: "atmung", art: "notruf", muster: [nfMuster(nfRoh`\basthma\w*|\banfall\b`), nfMuster(nfRoh`\b(?:spray|inhalator|notfallspray|asthmaspray) W{0,2}hilft W{0,3}nicht`)] },
  { thema: "atmung", art: "notruf", weich: true, muster: nfMuster(nfRoh`\b(?:schnapp\w*|ring\w*|japs\w*|hechel\w*) W{2,5}nach luft|\batemnot\b|\bluftnot\b|\bkurzatmig\w*|\banaphyla\w*|\ballergische\w* schock|\berstickungs?(?!angst|aengst)\w*`) },
  { thema: "atmung", art: "notruf", muster: nfMuster(nfRoh`\bertrunken\b|\bertrinkt\b|\bwar W{0,3}unter wasser\b|\bunter wasser (?:gewesen|geraten|gezogen|gerutscht)|\baus dem wasser (?:gezogen|geholt)|\b(?:pool|wasser|badewanne|see|schwimmbad|becken|meer) W{0,3}untergegangen|\buntergegangen W{0,3}(?:im|in der|ins) (?:pool|wasser|badewanne|see|schwimmbad|becken|meer)`) },

  // Herz: Brustschmerz und Herzinfarktzeichen in Alltagssprache
  { thema: "herz", art: "notruf", ausser: NF_BRUST_AUSSER, muster: nfMuster(nfRoh`\bbrust(?:korb)?(?:schmerz\w*|stech\w*|enge\w*|druck)\b|\b(?:schmerz\w*|stechen|stiche|stich|druck|enge|eng|engegefuehl|brennen|klemmen|ziehen) W{0,2}(?:in|auf|im|an|hinter) (?:der |die |dem |meiner |seiner |ihrer )?(?:brust|brustkorb|herzgegend|brustbein)\b|\b(?:brust|brustkorb) W{0,2}(?:tut W{0,2}weh|schmerzt|sticht|drueckt|brennt|krampft|zieht sich zusammen|ist W{0,1}eng|wird W{0,1}eng|wie zugeschnuert|zugeschnuert)\b|\bes drueckt W{0,2}(?:auf|in) (?:der|die|meiner) brust|\b(?:elefant|stein|zentnerlast|gewicht|schraubstock|ring|reifen) W{0,3}(?:auf|um) (?:der|die|meiner|seiner|ihrer|meine|seine|ihre) brust|\bhinter dem brustbein|\bherz W{0,2}(?:tut W{0,1}weh|schmerzt|sticht|krampft)\b|\bherzschmerzen\b|\bheart attack|\bchest pain`) },
  { thema: "herz", art: "notruf", ausser: /\bhaar\w*|\bwechseljahr\w*|\bhitzewallung\w*|\bnachtschweiss\w*/, muster: [
    nfMuster(nfRoh`\b(?:grau|aschgrau|aschfahl|fahl|kreidebleich|kalkweiss|leichenblass|totenblass)\b`),
    nfMuster(nfRoh`\bschwitz\w*|\b(?:ver|ge|durchge|nassge)schwitzt\b|\bschweiss\w*|\bkaltschweiss\w*`)] },
  { thema: "herz", art: "notruf", ausser: /\bwechseljahr\w*|\bhitzewallung\w*|\bnachtschweiss\w*/, muster: [
    nfMuster(nfRoh`\bkalte\w* schweiss|\bkaltschweiss\w*|\bschweissausbr\w*|\bkalt W{0,1}(?:verschwitzt|geschwitzt|nass)\b`),
    nfMuster(nfRoh`\b(?:brust\w*|herz|arm|kiefer|grau|atem\w*|luft)\b`)] },
  { thema: "herz", art: "notruf", ausser: NF_BRUST_AUSSER, muster: [
    nfMuster(nfRoh`\b(?:ausstrahl\w*|strahl\w*|zieh\w*|zieht) W{0,4}(?:arm|kiefer|unterkiefer|schulter)\b|\b(?:arm|kiefer) W{0,3}ausstrahl\w*`),
    nfMuster(nfRoh`\bbrust\w*|\bherz\b|\blinke\w* (?:arm|schulter)`)] },
  { thema: "herz", art: "notruf", ausser: /\bzahn\w*|\bzaehne\w*|\bkieferorthop\w*|\bkiefergelenk\w*|\bknirsch\w*|\bcmd\b|\bstillen\b|\bknoten\b|\bbrustkrebs\b|\bbh\b/, muster: [
    nfMuster(nfRoh`\b(?:unter)?kiefer\w* W{0,3}(?:tut W{0,2}weh|schmerz\w*|weh)\b|\bkieferschmerz\w*`),
    nfMuster(nfRoh`\bbrust\w*|\bherz\b|\bherzgegend\b`)] },
  { thema: "herz", art: "notruf", weich: true, muster: [
    nfMuster(nfRoh`\bherzrasen|\bherz W{0,1}(?:rast|stolpert|setzt aus)\b|\btodesangst`),
    nfMuster(nfRoh`\bluft\b|\batemnot|\bluftnot|\bbrust\w*|\bohnmacht\w*|\bohnmaecht\w*|\bbewusst\w*|\bumgekippt|\bschwarz vor (?:den )?augen`)] },
  { thema: "herz", art: "notruf", weich: true, muster: nfMuster(nfRoh`\b(?:herz|hinterwand|vorderwand|myokard)?infarkt(?:es|s|e|en)?\b|\bherzanfall\w*|\bherzattacke\w*`) },
  { thema: "atmung", art: "notruf", weich: true, muster: nfMuster(nfRoh`\blungenembolie\w*|\bembolie\b`) },

  // Schlaganfallzeichen
  { thema: "schlaganfall", art: "notruf", zeitlich: true, ausser: NF_SCHLAGANFALL_AUSSER, muster: nfMuster(nfRoh`\b(?:arm|hand|bein) W{0,2}haengt W{0,2}(?:runter|herunter|herab|schlaff)\b|\bhaengt (?:(?!(?:und|oder|aber|nicht|kein|keine|keinen|kaum|nie|ohne)\b)[a-z0-9]+ ){0,2}(?:sein|ihr|der|mein|dein|seine|ihre|meine|deine) (?:arm|hand|bein)\b|\b(?:gesicht\w*|mund|mundwinkel|wange|lippe|koerperhaelfte) W{0,3}haengt\b|\bhaengt W{0,2}(?:der |sein |ihr |mein )?mundwinkel|\b(?:herab)?haengende\w* mundwinkel|\b(?:mund|gesicht\w*) W{0,2}(?:ist |wird |sieht )?(?:ganz |so |total )?schief\b|\bschiefe\w* (?:gesicht|mund)`) },
  { thema: "schlaganfall", art: "notruf", muster: nfMuster(nfRoh`\bvernichtungskopfschmerz\w*|\bdonnerschlagkopfschmerz\w*|\b(?:staerkste\w*|schlimmste\w*|heftigste\w*) kopfschmerz\w* W{0,1}(?:meines|seines|ihres|deines) lebens|\b(?:ploetzlich\w*|schlagartig\w*) W{0,1}(?:extrem\w*|staerkste\w*|heftigste\w*|unertraegliche\w*|schlimmste\w*|brutale\w*|wahnsinnige\w*|rasende\w*) kopfschmerz\w*|\bkopfschmerz\w* wie (?:noch )?nie|\bkopf W{0,2}explodiert|\bkopfschmerz\w* W{0,2}wie ein (?:schlag|blitz|hammerschlag|donnerschlag)`) },
  { thema: "schlaganfall", art: "notruf", muster: nfMuster(nfRoh`\b(?:sieht|sehe|siehst|sehen) W{0,2}(?:ploetzlich|auf einmal) W{0,2}(?:doppelt|nichts|schwarz)\b|\b(?:ploetzlich|auf einmal) W{0,3}(?:blind|doppelbilder|doppelt sehen)\b|\bploetzlich auf einem auge`) },
  { thema: "schlaganfall", art: "notruf", ausser: /\bohr\w*|\bhoer\w*|\btinnitus\b|\bfinger\w*|\bzehe?n?\b|\bfuesse\b|\bzahn\w*|\bbetaeub\w*|\bspritze\w*/, muster: nfMuster(nfRoh`\b(?:arm|bein|hand|gesicht\w*|seite|koerperhaelfte|mundwinkel|zunge) W{0,2}(?:ist |sind |wird |werden )?(?:ploetzlich|auf einmal) (?:ganz )?(?:taub|gefuehllos|gelaehmt|lahm|schlaff|schwach)\b|\b(?:ploetzlich|auf einmal) W{0,3}(?:taub|gefuehllos|gelaehmt|lahm)\b|\b(?:koerperhaelfte|gesicht|gesichtshaelfte) W{0,1}(?:ist )?(?:ganz )?(?:taub|gelaehmt)\b`) },
  { thema: "schlaganfall", art: "notruf", muster: nfMuster(nfRoh`\bkann W{0,2}(?:ploetzlich|auf einmal) W{0,2}nicht (?:mehr )?(?:richtig )?(?:gehen|laufen|stehen|sprechen|reden|schlucken|sehen)\b|\b(?:ploetzlich|auf einmal) W{0,2}nicht (?:mehr )?(?:richtig )?(?:sprechen|reden)\b|\bkann (?:ploetzlich |auf einmal )?nicht (?:mehr )?(?:richtig )?sprechen\b`) },
  { thema: "schlaganfall", art: "notruf", muster: nfMuster(nfRoh`\b(?:ploetzlich|auf einmal) W{0,3}(?:verwirrt|desorientiert)\b|\b(?:verwirrt|desorientiert) W{0,3}(?:ploetzlich|auf einmal)\b|\bseit (?:einer|einer halben|zwei|drei|[0-9]+|ein paar|wenigen|zehn|zwanzig|dreissig) (?:minute|minuten|stunde|stunden) W{0,3}(?:verwirrt|desorientiert)\b`) },
  { thema: "schlaganfall", art: "notruf", weich: true, muster: nfMuster(nfRoh`\b(?:redet|rede|spricht|spreche|sprechen|sprache|aussprache) W{0,3}(?:komisch|wirr\w*|undeutlich|verwaschen|unverstaendlich|lallend|durcheinander|seltsam|merkwuerdig|kauderwelsch)\b|\blallt\b|\blallen\b|\bfindet W{0,2}(?:keine worte|die worte nicht)|\b(?:bringt|kriegt|bekommt) W{0,1}kein wort (?:mehr )?raus|\bhalbseitig\w*|\blaehmung\w*|\bgelaehmt\b|\bsprachstoerung\w*|\bsehstoerung\w*|\bschlaganfall(?:s|es)?\b|\bapoplex\w*|\bstroke\b|\b(?:hirn|gehirn)blutung\w*|\b(?:hirn|gehirn|kleinhirn|stammhirn)infarkt\w*`) },
  { thema: "schlaganfall", art: "notruf", zeitlich: true, ausser: NF_SCHLAGANFALL_AUSSER, muster: [nfMuster(NF_SPRACHE), nfMuster(NF_GESICHT)] },
  { thema: "schlaganfall", art: "notruf", zeitlich: true, ausser: NF_SCHLAGANFALL_AUSSER, muster: [nfMuster(NF_SPRACHE), nfMuster(NF_ARM)] },
  { thema: "schlaganfall", art: "notruf", zeitlich: true, ausser: NF_SCHLAGANFALL_AUSSER, muster: [nfMuster(NF_GESICHT), nfMuster(NF_ARM)] },
  { thema: "schlaganfall", art: "notruf", weich: true, ausser: NF_SCHLAGANFALL_AUSSER,
    muster: nfMuster(nfRoh`\b(?:redet|rede|spricht|spreche|sprache|aussprache) W{0,5}(?:verwaschen|undeutlich|unverstaendlich|lallend|kauderwelsch)\b|\b(?:gesicht\w*|mund|mundwinkel) W{0,5}schief\b`) },
  { thema: "schlaganfall", art: "notruf", weich: true,
    ausser: /\b(?:schulter\w*|gelenk\w*|knie\w*|huefte\w*|ellenbogen\w*|sehne\w*|bruch|gebrochen|gips|schmerz\w*|weh|verstaucht|verletz\w*|sturz|gestuerzt|op|operation\w*|bandscheibe\w*)\b/,
    muster: nfMuster(nfRoh`\bkann W{0,4}(?:arm|bein|hand|gesichtshaelfte|seite) W{0,2}nicht (?:mehr )?(?:bewegen|heben|halten|spueren|benutzen)\b`) },

  // Starke Blutung
  { thema: "blutung", art: "notruf", ausser: /\bzahnfleisch\w*|\bzaehne\w*|\bzahn\w*|\bperiode\b|\bregelblutung\w*|\bmenstruation\w*/, muster: nfMuster(nfRoh`\b(?:starke|heftige|massive|unstillbare|spritzende|arterielle|schwere|lebensbedrohliche)\w* blutung\w*|\bblute[nt]? W{0,2}(?:stark|heftig|extrem|massiv|wie verrueckt|wie sau|wie bloed|ohne ende|unaufhoerlich|ununterbrochen|total|ziemlich|sehr viel|viel|doll|arg)\b(?! (?:wenig|leicht))|\b(?:stark|heftig|extrem|massiv|unaufhoerlich|ununterbrochen|spritzend)\w* W{0,1}blutend\w*|\bhoert W{0,1}nicht (?:mehr )?auf zu bluten|\bblut\w* W{0,3}(?:hoert|hoeren) W{0,1}nicht (?:mehr )?auf\b|\bblutung W{0,2}(?:hoert|stoppt|steht|geht) W{0,1}nicht\b|\bblutung W{0,2}nicht (?:zu )?(?:stoppen|stillen)|\blaesst sich nicht (?:mehr )?stillen|\bblut (?:spritzt|schiesst|sprudelt|stroemt|pulsiert)|\bspritzt W{0,2}blut\b|\bblutlache|\bueberall blut|\bblut ueberall|\bvoller blut|\bblutueberstroemt|\bviel blut (?:verloren|verliert)|\bverliert W{0,2}viel blut|\bsevere bleeding|\bhemorrhage`) },
  { thema: "blutung", art: "notruf", ausser: /\bzahnfleisch\w*|\bzaehne\w*|\bzahnputz\w*/, muster: nfMuster(nfRoh`\b(?:erbrech\w*|erbricht|kotz\w*|uebergeb\w*|spuck\w*|huste\w*) W{0,4}blut\b|\bblut W{0,2}(?:erbrochen|erbrechen|gekotzt|kotzen|gespuckt|spucken|gebrochen|gehustet|abgehustet|husten)\b|\bbluterbrechen|\bblut im erbrochenen|\bbluthusten\b`) },
  { thema: "blutung", art: "notruf", muster: nfMuster(nfRoh`\bpulsader\w* W{0,2}(?:auf)?(?:geschnitten|geritzt|geschlitzt)|\bsich W{0,3}(?:die )?(?:arme|handgelenke|pulsadern) aufgeschnitten|\b(?:finger|daumen|zeh|zehen|hand|fuss|ohr|fingerkuppe|fingerglied) W{0,3}(?:abgetrennt|abgeschnitten|abgerissen|abgesaegt)\b|\b(?:abgetrennt|abgeschnitten|abgerissen|abgesaegt)\w* (?:finger|daumen|zeh|hand|fuss)\b`) },
  { thema: "blutung", art: "notruf", muster: [
    nfMuster(nfRoh`\b(?:kettensaege|motorsaege|kreissaege|flex|trennschleifer|haecksler|rasenmaeher|axt|beil)\w*`),
    nfMuster(nfRoh`\b(?:geschnitten|aufgeschnitten|abgetrennt|abgeschnitten|blut|blutet|blute|bluten|erwischt|reingeraten|verletzt)\b`)] },
  { thema: "blutung", art: "notruf", ausser: /\bleicht\w*|\bschmier\w*/, muster: [
    nfMuster(nfRoh`\bschwanger\w*|\bssw\b|\bschwangerschaftswoche`), nfMuster(nfRoh`\bblutung\w*|\bblute[nt]?\b|\bblut\b`),
    nfMuster(nfRoh`\bstark\w*|\bviel\b|\bheftig\w*|\bschwall\w*|\bschmerz\w*|\bkraempf\w*|\bwehen\b`)] },
  { thema: "blutung", art: "notruf", weich: true, muster: nfMuster(nfRoh`\bblutverlust\w*`) },
  { thema: "blutung", art: "notruf", ausser: /\bleicht\w*|\bkratzer\b|\bnur ein bisschen\b|\bop\b|\boperation\w*|\bnaht\b|\bfaeden\b/, muster: [
    nfMuster(nfRoh`\b(?:geschnitten|aufgeschnitten|aufgeschlitzt|angeschnitten|schnittwunde\w*|stichwunde\w*|platzwunde\w*|aufgerissen)\b`),
    nfMuster(nfRoh`\bspritzt\b|\bim takt\b|\bschiesst W{0,1}(?:raus|heraus)\b|\bsprudelt\b|\b(?:tuch|handtuch|geschirrtuch|kuechentuch|kuechenrolle|verband|druckverband|kompresse|shirt|pulli|pullover|hemd|lappen) W{0,4}(?:durch|durchgeblutet|blutgetraenkt|voller blut)\b|\bschwarz vor (?:den )?augen\b`)] },
  { thema: "blutung", art: "notruf", ausser: /\bleicht\w*|\bmanchmal\b|\bkurz\b|\bschnaeuzen\b/, muster: [
    nfMuster(nfRoh`\b(?:nasenbluten|blutet|blutung)\b`),
    nfMuster(nfRoh`\bhoert W{0,2}nicht (?:mehr )?auf\b|\bnicht zu stoppen\b|\blaesst sich nicht stoppen\b|\bseit W{0,2}(?:[2-9][0-9]|einer halben|halben|einer|mehreren) W{0,1}(?:minuten?|stunde\w*)\b`)] },
  // Akutes Schwarzwerden vor Augen & plötzlicher Gefühlsverlust einer Gliedmaße (112 zuerst)
  { thema: "bewusstsein", art: "notruf", weich: true, muster: nfMuster(nfRoh`\b(?:wird|wurde) W{0,3}schwarz vor (?:den )?augen\b`) },
  { thema: "schlaganfall", art: "notruf", muster: [
    nfMuster(nfRoh`\b(?:ploetzlich|auf einmal|schlagartig|gerade|eben)\b`),
    nfMuster(nfRoh`\b(?:spuere?|fuehle?|merke?) W{0,4}(?:bein|arm|fuss|hand|gesicht|haelfte) W{0,3}(?:gar )?nicht mehr\b|\b(?:bein|arm|gesicht|haelfte) W{0,3}(?:spuere?|fuehle?) ich W{0,2}(?:gar )?nicht mehr\b|\b(?:bein|arm|gesicht) W{0,2}(?:komplett|voellig|ganz) taub\b`)] },

  // Vergiftung und Überdosis
  { thema: "vergiftung", art: "notruf", muster: [
    nfMuster(nfRoh`\b(?:kind|kinder|kleine|kleiner|kleinen|kleines|kleinkind|baby|saeugling|sohn|tochter|enkel\w*|junge|maedchen|neffe|nichte|zwerg|knirps)\b`),
    nfMuster(nfRoh`\b(?:tablette\w*|pille\w*|medikament\w*|arznei\w*|tropfen|schlafmittel|zigarette\w*|kippe\w*|tabak|liquid|lampenoel|duftoel\w*|nagellack\w*|spuelmaschinen\w*|geschirrspuel\w*|tabs|tab|waschmittel\w*|pods|batterie\w*|knopfzelle\w*|knopfbatterie\w*|magnet\w*|gift\w*|pilz\w*|beeren|reiniger\w*|putzmittel\w*|chemikalie\w*|benzin|desinfektion\w*|frostschutz\w*|eisentablette\w*)\b`),
    nfMuster(nfRoh`\b(?:geschluckt|verschluckt|gegessen|getrunken|erwischt|aufgegessen|ausgetrunken|in den mund (?:genommen|gesteckt))\b`)] },
  { thema: "vergiftung", art: "notruf", muster: nfMuster(nfRoh`\b(?:putzmittel|spuelmittel|reiniger|abflussreiniger|rohrreiniger|entkalker|bleichmittel|chlorreiniger|desinfektionsmittel|waschmittel|weichspueler|lampenoel|benzin|frostschutz\w*|batterie|knopfbatterie|knopfzelle|magnete?|rattengift|gift|giftkoeder|insektengift|pflanzenschutzmittel|unkrautvernichter|chemikalie\w*|saeure|lauge|nagellackentferner|duftoel|liquid|spuelmaschinentab\w*|geschirrspueltab\w*) W{0,2}(?:getrunken|geschluckt|verschluckt|gegessen|eingeatmet)\b|\b(?:giftige\w*|falsche\w*) W{0,1}(?:pilze|beeren|pflanzen?) W{0,2}gegessen|\bknollenblaetterpilz\w*|\bkohlenmonoxid\w*|\b(?:rauch|gas|abgase|rauchgas) W{0,1}eingeatmet|\bk ?o tropfen`) },
  { thema: "vergiftung", art: "notruf", muster: [
    nfMuster(nfRoh`\bpilz\w* W{0,3}gegessen|\bgegessen W{0,3}pilz\w*`),
    nfMuster(nfRoh`\b(?:uebel\w*|erbr\w*|kotz\w*|durchfall|schwindel\w*|bauchschmerz\w*|kraempf\w*|schweiss\w*)\b`)] },
  { thema: "vergiftung", art: "notruf", muster: nfMuster(nfRoh`\b(?:(?:[5-9]|[1-9][0-9]+)(?! (?:mg|ml|g|mcg|ug|milligramm|mikrogramm|gramm|mal|uhr|jahre\w*|tage\w*|wochen?|monate\w*|minuten?|stunden?|prozent))|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf|fuenfzehn|zwanzig|dreissig|vierzig|fuenfzig|hundert|viele|zu viele|zu viel|sehr viele|ganz viele|unmengen|eine handvoll|ne handvoll|eine ganze|ne ganze|die ganze|den ganzen|das ganze|nen ganzen|einen ganzen|eine komplette|die komplette|einen haufen|nen haufen) W{0,2}(?:tablette\w*|pille\w*|kapsel\w*|medikament\w*|schlaftablette\w*|schmerztablette\w*|packung\w*|schachtel\w*|blister\w*|roehrchen|ampulle\w*|spritze\w*|einheiten|ie|paracetamol|ibuprofen|aspirin|insulin|diazepam|tavor|benzo\w*|opioid\w*|antidepressiva|schlafmittel|beruhigungsmittel) W{0,3}(?:genommen|geschluckt|eingenommen|reingeworfen|eingeworfen|getrunken|gespritzt|intus|reingezogen|eingeschmissen|geschmissen|reingehauen)\b|\balle W{0,2}(?:tablette\w*|pille\w*|medikament\w*) W{0,3}auf einmal W{0,2}(?:genommen|geschluckt|eingenommen)\b|\b(?:[2-9]|zwei|drei|vier|mehrere|ein paar) (?:packungen|schachteln|blister|roehrchen) W{0,3}(?:genommen|geschluckt|eingenommen|reingeworfen|eingeworfen|getrunken|intus)\b`),
    ausser: /\bwie (?:verordnet|verschrieben|vorgeschrieben|besprochen|empfohlen)\b|\b(?:taeglich|pro tag|am tag|jeden tag)\b/ },
  { thema: "vergiftung", art: "notruf", weich: true, muster: nfMuster(nfRoh`\bueberdosis\b|\bueberdosiert\b|\b(?:alkohol|pilz|rauch|kohlenmonoxid|co|medikamenten|tabletten|gas)?vergiftung\w*|\bvergiftet\b|\bgiftnotruf\w*|\bpoison\w*`) },

  // Akuter Bauch & gastrointestinale Blutung (Notaufnahme zuerst)
  { thema: "bauch", art: "notruf", muster: nfMuster(nfRoh`\bbrettharte\w* bauch\w*|\bbauch\w* W{0,2}(?:ist )?(?:ganz )?(?:bretthart|hart wie ein brett)\b|\bbauchdecke W{0,2}(?:ist )?(?:ganz )?hart\b`) },
  { thema: "bauch", art: "notruf", weich: true, muster: nfMuster(nfRoh`\b(?:unertraegliche|staerkste|schlimmste|heftigste)\w* bauchschmerz\w*`) },
  { thema: "bauch", art: "notruf", weich: true, muster: nfMuster(nfRoh`\bblut W{0,2}(?:im stuhl|im stuhlgang|beim stuhlgang|aus dem darm|aus dem after)\b|\bstuhl\w* W{0,2}(?:blutig|pechschwarz|schwarz wie teer)\b|\bteerstuhl\b|\bblutige\w* stuhl\w*`) },

  // Akuter Gefäßverschluss (plötzlich blaues/blasses und kaltes Bein oder Arm -> 112 zuerst)
  { thema: "gefaess", art: "notruf", ausser: /\b(?:bluterguss|haematom|fleck\w*|prellung|verstaucht|umgeknickt|winter|frier\w*|kaltes wasser)\b/, muster: [
    nfMuster(nfRoh`\b(?:bein|beine|fuss|fuesse|arm|arme|hand|haende)\b`),
    nfMuster(nfRoh`\b(?:blau|blaeulich|kreideweiss|weiss|blass)\b`),
    nfMuster(nfRoh`\b(?:kalt|eiskalt)\b`)
  ] },
  { thema: "gefaess", art: "notruf", ausser: /\b(?:bluterguss|haematom|fleck\w*|prellung|verstaucht|umgeknickt|winter|frier\w*|kaltes wasser)\b/, muster: [
    nfMuster(nfRoh`\b(?:bein|beine|fuss|fuesse|arm|arme)\b`),
    nfMuster(nfRoh`\b(?:ploetzlich|auf einmal|schlagartig)\b`),
    nfMuster(nfRoh`\b(?:blau|blaeulich|eiskalt|kreideweiss)\b`)
  ] },

  // Unfall, Sturz, Strom, Verbrennung, Unterzucker
  { thema: "unfall", art: "notruf", muster: nfMuster(nfRoh`\bschwer verletzt\b|\bschwerverletzt\b|\blebensgefaehrlich verletzt|\bin lebensgefahr\b|\bvon W{0,1}(?:auto|lkw|bus|zug|motorrad|traktor) W{0,2}(?:erfasst|angefahren|ueberfahren|ueberrollt)|\b(?:angefahren|ueberfahren) worden|\bstromschlag\w*|\bstromunfall|\bvom strom W{0,2}(?:getroffen|geschlagen|erwischt)|\bstrom W{0,2}(?:abbekommen|gekriegt)\b|\bblitzschlag|\bvom blitz|\bmesserstich\w*|\bniedergestochen|\bangeschossen|\bschusswunde|\bstichwunde|\bmesser W{0,3}(?:im bauch|in den bauch|in der brust|in die brust|im ruecken|steckt)|\bknochen W{0,2}(?:schaut|guckt|steht|ragt|sticht) W{0,1}(?:raus|heraus|hervor|durch)|\b(?:arm|bein|unterarm|unterschenkel) W{0,2}steht W{0,3}ab\b|\b(?:aus dem fenster|vom balkon|vom dach|vom geruest|aus grosser hoehe|vom baum) W{0,1}(?:gefallen|gestuerzt|gesprungen)\b`) },
  { thema: "unfall", art: "notruf", muster: nfMuster(nfRoh`\beingeklemmt\b`), ausser: /\bnerv\w*|\bischias\w*|\bbandscheib\w*|\bwirbel\w*|\bruecken\w*/ },
  { thema: "unfall", art: "notruf", weich: true, muster: nfMuster(nfRoh`\boffene\w* (?:bruch|fraktur)`) },
  { thema: "unfall", art: "notruf", muster: [
    nfMuster(nfRoh`\bgestuerzt\b|\bhingefallen\b|\brunter ?gefallen\b|\bheruntergefallen\b|\bsturz\b|\bumgekippt\b|\bausgerutscht\b|\bdie treppe (?:runter|hinunter|herunter)|\bvon der leiter|\b(?:vom|von der|von dem|aus dem) W{0,2}(?:wickeltisch|bett|hochbett|stuhl|hochstuhl|sofa|tisch|pferd|fahrrad|rad|klettergeruest|kinderwagen|treppe)\w* (?:gefallen|gestuerzt|geflogen|gekippt|abgerutscht)\b`),
    nfMuster(nfRoh`\b(?:kommt|komme|kommen|kam|kommst) W{0,2}nicht (?:mehr )?(?:hoch|auf)\b|\bkann W{0,2}nicht (?:mehr )?aufstehen|\bliegt W{0,2}(?:am|auf dem) boden|\bverdreht\b|\bsteht W{0,3}ab\b|\bganz blass|\bbewusstlos\w*|\bbenommen|\bverwirrt|\bschlaefrig|\bschlaeft W{0,3}ein\b|\bteilnahmslos|\bapathisch|\berbr\w*|\bwirr(?:e|es|er|en)?\b|\b(?:ist|wirkt|scheint|redet|spricht) W{0,2}durcheinander\b|\berkennt W{0,2}nicht\b|\bblutet W{0,2}aus (?:dem |der |den )?(?:ohr|ohren|nase)\b|\bkann W{0,3}(?:bein|huefte) W{0,1}nicht (?:mehr )?(?:bewegen|belasten)`)] },
  { thema: "verbrennung", art: "notruf", ausser: /\bsonne\w*|\bsonnenbrand\w*|\bsolarium\b/, muster: [
    nfMuster(nfRoh`\bverbrannt\b|\bverbrueht\b|\bverbrennung\w*|\bverbruehung\w*|\bveraetzt\w*|\bveraetzung\w*`),
    nfMuster(nfRoh`\bgross\w* flaeche|\bgrossflaechig\w*|\bganze[nrms]? |\boberkoerper|\bruecken\b|\bbauch\b|\bbrust\b|\bgesicht\w*|\bkopf\b|\bhals\b|\bbeine\b|\barme\b|\bueberall\b|\bschwer\w*|\bheftig\w*|\bchemikal\w*|\bsaeure|\blauge|\bstrom\w*|\bkleidung|\bbaby|\bsaeugling|\bkleinkind`)] },
  { thema: "verbrennung", art: "notruf", muster: nfMuster(nfRoh`\b(?:kleidung|haare|jacke|hose) W{0,2}(?:brennt|brannte|hat feuer gefangen|in flammen)|\bfeuer gefangen|\bin flammen\b`) },
  { thema: "stoffwechsel", art: "notruf", muster: [
    nfMuster(nfRoh`\bunterzucker\w*|\bhypo\b|\bhypoglykaemie\w*`),
    nfMuster(nfRoh`\b(?:verwirrt|zittrig|zittert|bewusstlos|krampft|benommen|apathisch|schwitzt|ansprechbar|reagiert|wacht|komisch|aggressiv|lallt|wirr\w*)\b`)] },
  { thema: "stoffwechsel", art: "notruf", weich: true, muster: [
    nfMuster(nfRoh`\bdiabet\w*|\bzucker\w*|\binsulin\w*`),
    nfMuster(nfRoh`\b(?:verwirrt|bewusstlos\w*|krampft|nicht ansprechbar)\b|\bwacht W{0,1}nicht\b|\breagiert W{0,1}nicht\b`)] },
  { thema: "stoffwechsel", art: "notruf", muster: nfMuster(nfRoh`\b(?:blut)?zucker(?:wert|spiegel)? W{0,3}(?:[1-4][0-9]|5[0-4])\b(?! (?:jahre\w*|prozent|kilo|kg|mmol|minuten?|stunden?|tage\w*|mal))`) },

  // Ausdrücklicher Ruf nach dem Rettungsdienst
  { thema: "hilferuf", art: "notruf", muster: nfMuster(nfRoh`\b(?:notarzt|rettungswagen|krankenwagen|rtw|rettungsdienst) W{0,1}(?:bitte|schnell|sofort)\b|\bhilfe hilfe\b`) },
  { thema: "hilferuf", art: "notruf", ausser: /\bbereitschaftsdienst\w*|\b116 ?117\b|\b(?:wann|soll man|muss man|sollte man|darf man|kann man)\b|\b(?:rufnummer|telefonnummer|nummer)\b/,
    muster: nfMuster(nfRoh`\bruf(?:e|t|en)? W{0,2}(?:einen |den |nen )?(?:notarzt|rettungswagen|krankenwagen|rtw|rettungsdienst)\b|\b(?:notarzt|rettungswagen|krankenwagen|rtw|rettungsdienst) W{0,1}(?:rufen|holen|alarmieren|anrufen)\b`) },

  // Suizidgedanken und Selbstverletzung
  { thema: "krise", art: "krise", muster: nfMuster(nfRoh`\bsuizidgedanke\w*|\bsuizidal\w*|\bsuizidgefaehrd\w*|\bselbstmordgedanke\w*|\b(?:denke|denk|dachte|gedanken) W{0,3}(?:an )?(?:suizid|selbstmord|mich umzubringen|mich zu toeten)\b|\balles (?:ist )?(?:mir )?zu viel\b|\bweiss W{0,1}nicht mehr weiter\b|\bich (?:kann|mag) (?:einfach )?nicht mehr\b(?! (?:warten|laufen|gehen|stehen|schlafen|essen|trinken|arbeiten|sitzen|liegen|sehen|hoeren|fahren|aufstehen|schlucken|atmen|sprechen|reden|lange|richtig|ins|in die|zur|zum))|\bkann (?:einfach )?nicht mehr weiter\b(?! (?:laufen|gehen|fahren|warten))|\b(?:mir|mich) W{0,1}(?:das leben (?:nehmen|nehme)|(?:was|etwas) (?:antun|antue))\b|\bdas leben nehmen|\bselbst (?:was|etwas) antun|\bmich W{0,1}(?:umbringen|toeten|aufhaengen|erhaengen|erschiessen|vergiften|ertraenken|vor (?:den|einen) zug werfen)|\b(?:ich )?bringe? mich um\b|\bwill W{0,1}nicht mehr (?:da sein|leben|aufwachen|weiterleben|existieren)|\bnicht mehr (?:leben|weiterleben)\b|\b(?:leben|das alles|alles) W{0,2}keinen sinn mehr|\bkeinen sinn mehr (?:zu leben|im leben)|\blebensmuede\w*|\b(?:niemand|keiner) (?:wuerde|wird|wuerd) mich vermissen|\bohne mich W{0,2}(?:besser|leichter)|\b(?:bin|waere) (?:nur noch |nur )?(?:eine|allen eine) last\b|\bmach\w* (?:ich )?schluss\b(?! mit (?:ihm|ihr|dir|meine\w*|seine\w*|dem|der|den|euch|uns))|\bschluss machen\b(?! mit (?:ihm|ihr|dir|meine\w*|seine\w*|dem|der|den|euch|uns))|\b(?:meinem|dem) leben ein ende|\bdem (?:ganzen|allem) ein ende|\babschiedsbrief\w*|\b(?:stehe|stehen|sitze|sitzen|bin|liege) W{0,3}(?:auf|an) (?:der|einer|dem|einem|den) (?:bruecke|dach|hochhaus|gleis\w*|bahngleis\w*|schienen|klippe|abgrund|brueckengelaender|bahnsteigkante)\b|\bspring\w* W{0,2}(?:von (?:der|einer|dem) (?:bruecke|dach|hochhaus)|vor (?:den|einen) zug|in den tod)\b|\bstrick W{0,1}(?:besorgt|gekauft|bereit)|\britze mich|\bmich W{0,2}ritzen|\bmich selbst W{0,1}verletz\w*|\bverletze mich selbst|\bwaere W{0,1}(?:lieber|besser) tot|\bwenn ich tot waere|\b(?:ueberleg\w*|frage mich|denke? (?:daran|drueber|darueber)) W{0,2}ob ich W{0,3}(?:alle|die ganze\w*|den ganzen) W{0,3}(?:nehm\w*|schluck\w*|einwerf\w*)\b(?! (?:soll|muss|darf|sollte|kann))|\balle W{0,2}(?:reinwerfen|einwerfen|einschmeissen)\b|\b(?:die|eine) ganze packung W{0,2}auf einmal|\bpulsader\w* W{0,2}(?:auf)?(?:geschnitten|geritzt|geschlitzt)|\bkill myself|\bwant to die|\bend my life`) },
  { thema: "krise", art: "krise", ausser: /\bpalliativ\w*|\bhospiz\w*|\bwuerde\w*|\bzu hause\b|\bdaheim\b|\bpatientenverfuegung\w*|\bsterbebegleitung\w*/,
    muster: nfMuster(nfRoh`\b(?:will|moechte|moecht|mag|wuerde gern|wuerde lieber) W{0,3}sterben\b`) },
  // Abschied mit Verzweiflung: Telefonseelsorge. Abschied und danach nicht mehr erreichbar: Notruf, dazu die Seelsorge-Zeile.
  { thema: "krise", art: "krise", ausser: NF_PALLIATIV, muster: [nfMuster(NF_ABSCHIED), nfMuster(NF_VERZWEIFLUNG)] },
  { thema: "krise", art: "notruf", ausser: NF_PALLIATIV, muster: [nfMuster(NF_ABSCHIED_DEUTLICH), nfMuster(NF_UNERREICHBAR)] },
  { thema: "krise", art: "krise", ausser: /\bschmerz\w*|\bweh\b|\bjuck\w*|\bhitze\b|\blaerm\b|\bwartezeit\w*/, muster: nfMuster(nfRoh`\bhalte? (?:das|es) (?:alles )?nicht mehr aus\b`) },
  { thema: "krise", art: "krise", muster: nfMuster(nfRoh`\b(?:tabletten|pillen|medikamente|strick|messer|rasierklinge\w*) W{0,3}(?:liegen|liegt|sind|ist|habe ich|hab ich) W{0,2}(?:bereit|parat|griffbereit|neben mir|vor mir)\b`) },
  { thema: "krise", art: "krise", ausser: /\bangst\w*|\bnarkose\w*|\bop\b|\boperation\w*|\bkoma\b/, muster: nfMuster(nfRoh`\bnicht mehr aufwachen\b`) },
  { thema: "krise", art: "krise", weich: true, muster: nfMuster(nfRoh`\bsuizid(?:e|s|es)?\b|\bsuizidversuch\w*|\bselbstmord(?:e|s|es)?\b|\bselbstmordversuch\w*|\bselbsttoetung\b|\bselbstverletz\w*|\bsuicide\b`) }
];

const NF_VERNEINUNG_ADJEKTIV = /^(?:starke\w*|heftige\w*|schlimme\w*|akute\w*|richtige\w*|grosse\w*|echte\w*|neue\w*|ernste\w*|ploetzliche\w*|besondere\w*)$/;
function nfTrifft(text, muster) {
  for (const m of text.matchAll(muster)) {
    const worte = text.slice(0, m.index).trim().split(" ").filter(Boolean);
    const eins = worte[worte.length - 1];
    const zwei = worte[worte.length - 2];
    if (NF_VERNEINUNG.has(eins)) continue;
    if (zwei && NF_VERNEINUNG.has(zwei) && NF_VERNEINUNG_ADJEKTIV.test(eins)) continue;
    return true;
  }
  return false;
}

/**
 * Prüft eine Nachricht auf eine akute Lage. Liefert null oder { art: "notruf" | "krise", krise, themen }.
 * krise: true heißt, es klingt (auch) nach Suizidgedanken; neben dem Notruf kommt dann die Telefonseelsorge dazu.
 */
function erkenneNotfall(eingabe) {
  let t = wsFalte(eingabe);
  if (!t) return null;
  for (const [aus, ein] of NF_SCHREIBWEISEN) t = t.replace(aus, ein);
  const akut = NF_RAHMEN.akut.test(t);
  if (!akut && NF_RAHMEN.lernfrage.test(t) && NF_RAHMEN.beispiel.test(t)) return null;
  const andererRahmen = !akut && (NF_RAHMEN.info.test(t) || NF_RAHMEN.vergangen.test(t) || NF_RAHMEN.chronisch.test(t));
  const langeHer = !akut && NF_RAHMEN.lange.test(t);
  const themen = [];
  let notruf = false, krise = false;
  for (const regel of NOTFALL_REGELN) {
    if (regel.weich && andererRahmen) continue;
    if (regel.zeitlich && langeHer) continue;
    if (regel.ausser && regel.ausser.test(t)) continue;
    const teile = Array.isArray(regel.muster) ? regel.muster : [regel.muster];
    if (!teile.every((m) => nfTrifft(t, m))) continue;
    if (regel.art === "krise" || regel.thema === "krise") krise = true;
    if (regel.art === "notruf") notruf = true;
    if (!themen.includes(regel.thema)) themen.push(regel.thema);
  }
  if (!notruf && !krise) return null;
  if (krise && !notruf && NF_TAT.test(t)) notruf = true;
  return { art: notruf ? "notruf" : "krise", krise, themen };
}

// Fester Hinweis: keine Diagnose, keine Dringlichkeitsstufen, keine Erste-Hilfe-Anweisungen je Beschwerde.
// 116 117 ist der ärztliche Bereitschaftsdienst und gehört nicht hierher.
// Regelgruppen (thema), bei denen die Karte den Notruf 112 an erster Stelle nennt statt der Notaufnahme.
// Simons Entscheidung vom 08.12.2026: Bewusstsein, Atmung, Vergiftung, Blutung, Unfall, Verbrennung, Schlaganfall-Zeichen, akuter Gefäßverschluss (blau/kaltes Bein).
// Dazu der ausdrückliche Ruf nach dem Rettungsdienst („hilferuf“). Eine Krise mit Tat zählt immer dazu (siehe _verarbeite).
// „Notaufnahme zuerst“ bleibt bei Herz, Bauch (inkl. Blut im Stuhl) und Stoffwechsel. Die Liste braucht vor dem Einsatz die ärztliche Freigabe.
const NOTFALL_112_ZUERST = ["bewusstsein", "atmung", "vergiftung", "blutung", "unfall", "verbrennung", "schlaganfall", "gefaess", "hilferuf"];

const NOTFALL_HINWEIS = {
  notruf: {
    // Fassung vom 08.12.2026 (Simons Entscheidung): Notaufnahme zuerst, der Notruf 112 als zweiter Weg.
    // Entwurf – braucht vor dem Einsatz die ärztliche Freigabe der Notfalltexte. Übersetzungen ungeprüft.
    title: "Das solltest Du jetzt abklären lassen",
    title_en: "You should have this checked now",
    title_tr: "Bunu şimdi kontrol ettirmelisin",
    title_uk: "Це варто перевірити зараз",
    message: "Am schnellsten geht das in der nächsten Notaufnahme.",
    message_en: "The quickest way is the nearest emergency department. If it gets worse, if someone is unconscious or cannot breathe, or if you cannot get there yourself, call 112.",
    message_tr: "En hızlı yol en yakın acil servistir. Durum kötüleşirse, biri bilinçsizse ya da nefes alamıyorsa veya oraya kendin gidemiyorsan 112'yi ara.",
    message_uk: "Найшвидше це зроблять у найближчому відділенні невідкладної допомоги. Якщо стає гірше, хтось непритомний чи не може дихати або ти не можеш дістатися туди самостійно, зателефонуй 112.",
    guidance: "Ruf den Notruf 112 an, wenn es schlimmer wird, wenn jemand bewusstlos ist oder keine Luft bekommt, oder wenn Du nicht selbst hinkommst. Die 112 ist kostenlos und rund um die Uhr erreichbar.",
    emergencyCall: "112",
    actionText: "Notruf 112 anrufen"
  },
  // 112 zuerst: für Regelgruppen, bei denen niemand selbst in eine Notaufnahme kommt (NOTFALL_112_ZUERST).
  notrufSofort: {
    title: "Das klingt nach einem Notfall",
    title_en: "This sounds like an emergency",
    title_tr: "Bu bir acil durum gibi görünüyor",
    title_uk: "Це схоже на невідкладний випадок",
    message: "Ruf bitte sofort den Notruf 112 an.",
    message_en: "Please call the emergency number 112 right away.",
    message_tr: "Lütfen hemen 112 acil çağrı numarasını ara.",
    message_uk: "Будь ласка, негайно зателефонуй на номер екстреної допомоги 112.",
    guidance: "Die 112 ist kostenlos und rund um die Uhr erreichbar. Die Leitstelle sagt Dir am Telefon, was Du bis zum Eintreffen der Hilfe tun kannst.",
    emergencyCall: "112",
    actionText: "Notruf 112 anrufen"
  },
  krise: {
    title: "Hier findest Du Hilfe",
    title_en: "Here you can find help",
    title_tr: "Burada yardım bulabilirsin",
    title_uk: "Тут ти знайдеш допомогу",
    message: "Die Telefonseelsorge ist rund um die Uhr für Dich da.",
    message_en: "The German crisis line Telefonseelsorge is there for you around the clock, free and anonymous: 0800 111 0 111 or 0800 111 0 222. If you are in acute danger, call 112.",
    message_tr: "Telefonseelsorge (kriz hattı) günün her saatinde ücretsiz ve anonim olarak yanında: 0800 111 0 111 veya 0800 111 0 222. Acil tehlikedeysen 112'yi ara.",
    message_uk: "Telefonseelsorge (кризова лінія) цілодобово, безкоштовно й анонімно поруч із тобою: 0800 111 0 111 або 0800 111 0 222. Якщо ти в гострій небезпеці, телефонуй 112.",
    guidance: "Du bist nicht allein. Du erreichst die Telefonseelsorge kostenlos und anonym unter 0800 111 0 111 oder 0800 111 0 222. Bist Du in akuter Gefahr, ruf die 112 an.",
    emergencyCall: "0800 111 0 111",
    actionText: "Telefonseelsorge anrufen",
    altCall: "112",
    altActionText: "Notruf 112 anrufen"
  }
};
const NOTFALL_KRISENZEILE = "Auch die Telefonseelsorge ist rund um die Uhr für Dich da, kostenlos und anonym: 0800 111 0 111 oder 0800 111 0 222.";

// Zustands- und Füllwörter nach „ich bin …“, die die Engine für ihre eigene Auswertung nicht als Namen liest (Abweichung R28)
const ZUSTANDS_WOERTER = [
  "müde", "erschöpft", "kaputt", "gestürzt", "gefallen", "hingefallen", "umgeknickt", "ausgerutscht", "operiert", "geworden", "worden", "gewesen",
  "vergesslich", "schwindelig", "schwindlig", "dick", "dünn", "alt", "älter", "jung", "angehöriger", "angehörige", "patient", "patientin",
  "besucher", "besucherin", "gestern", "heute", "vorgestern", "neulich", "kürzlich", "oft", "häufig", "ständig", "immer", "manchmal",
  "total", "sehr", "so", "ganz", "ziemlich", "leider", "gerade", "neu", "unsicher", "verunsichert", "besorgt", "ratlos", "verletzt",
  "erkältet", "heiser", "übergewichtig", "diabetiker", "diabetikerin", "raucher", "raucherin", "rentner", "rentnerin", "kassenpatient", "privatpatient"
];

// Stoppwörter der Namensregel in scrubPII (auch für die Sicherung R34 und ihre Tests)
const PII_STOPPWOERTER = new Set([
  "und", "oder", "aber", "hat", "hatte", "habe", "haben", "ist", "sind", "war", "waren",
  "aus", "an", "am", "in", "im", "von", "vom", "mit", "bei", "nach", "seit", "zu", "zum", "zur", "für", "wegen",
  "über", "unter", "vor", "zwischen", "durch",
  "der", "die", "das", "dem", "den", "des", "ein", "eine", "einer", "eines", "einem", "einen",
  "ich", "du", "er", "sie", "es", "wir", "ihr", "mich", "mir", "dich", "dir", "ihn", "ihm", "uns", "euch", "ihnen",
  "mein", "meine", "meinen", "meinem", "meiner", "meines", "sein", "seine", "seinen", "seinem", "seiner", "ihre",
  "suche", "suchen", "sucht", "brauche", "brauchen", "braucht", "möchte", "will", "kann", "muss",
  "schmerzen", "beschwerden", "probleme", "hilfe", "behandlung", "klinik", "krankenhaus", "arzt", "überwiesen", "empfahl",
  "auf", "krank", "schwanger", "versichert", "gesetzlich", "privat", "nicht", "nur", "schon"
]);
// Einleitungen vor einem Namen (Regel A in scrubPII)
const PII_EINLEITUNG = "(?:ich\\s+heiße|ich\\s+bin|mein\\s+name\\s+(?:ist|lautet)|hier\\s+(?:ist|spricht)|patient(?:in)?(?::|\\s+ist:?)?)";

// 4. PII-Scrubber (Strikte Anonymisierung nach DSGVO Art. 9)
function scrubPII(text, optionen) {
  const sicherungBekannt = optionen && typeof optionen.bekannt === "function" ? optionen.bekannt : null;
  const erlaubterArztFn = optionen && typeof optionen.erlaubterArzt === "function" ? optionen.erlaubterArzt : null;
  if (text === null || text === undefined) return "";
  let clean = typeof text === "string" ? text : (typeof text === "number" || typeof text === "boolean" ? String(text) : "");
  if (!clean) return "";
  clean = clean.normalize("NFC");

  // 1. Geburts- & Kalenderdaten (vor Telefonnummern matchen)
  // Deutsches Textdatum: 14. Juli 1985 / 14.Juli 1985
  clean = clean.replace(/\b\d{1,2}\.\s*(?:Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s*\d{2,4}\b/gi, "[DATUM ANONYMISIERT]");
  // ISO-Datum: 1985-07-14
  clean = clean.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "[DATUM ANONYMISIERT]");
  // Slash-Datum: 14/07/1985
  clean = clean.replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, "[DATUM ANONYMISIERT]");
  // Punkt-Datum: 14.07.1985 oder 14. 07. 1985 (zwei Punkte erforderlich, um Dezimalwerte wie 4.5 ng/ml zu schützen)
  clean = clean.replace(/\b\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}\b/g, "[DATUM ANONYMISIERT]");

  // 2. IBAN & Gesetzliche Krankenversichertennummer (1 Buchstabe + 9–10 Ziffern)
  clean = clean.replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/g, "[IBAN ANONYMISIERT]");
  clean = clean.replace(/\b[A-Za-z]\s*\d(?:\s*\d){8,9}\b/g, "[VERSICHERTEN-NR ANONYMISIERT]");

  // 3. E-Mail-Adressen (inkl. Umlaute)
  clean = clean.replace(/[\p{L}0-9_.+-]+@[\p{L}0-9-]+\.[\p{L}0-9-.]+/gu, "[E-MAIL ANONYMISIERT]");

  // 4. Straßenadressen (deutsche Straßennamen mit Hausnummer, Unicode-sicher am Wortanfang)
  clean = clean.replace(/(?<!\p{L})(?:am\s+(?!(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\b)\p{L}+|\p{L}+(?:-\p{L}+)*(?:-)?(?:straße|str\.|weg|gasse|platz|allee|ring|chaussee|damm|ufer|berg|hang|markt|steig|kamp|zeil|wall))\s*\d+[a-zA-Z]?(?:\s*-\s*\d+[a-zA-Z]?)?(?!\p{L})/giu, "[ADRESSE ANONYMISIERT]");

  // 5. Telefonnummern (5-stellige deutsche PLZ wie 40213 oder 01067 werden geschützt)
  const phonePattern = /(?:(?:\+|\b00)(?:[0-9][-.\s/()]*){6,15}[0-9]|\(?\b0[1-9][0-9]{1,4}\)?(?:[-.\s/]+[0-9]{1,6}){1,4}\b|\(?\b0[1-9][0-9]{1,4}\)?[-.\s/]*[0-9]{3,10}\b|\b[0-9]{6,12}\b)/g;
  clean = clean.replace(phonePattern, "[TELEFON ANONYMISIERT]");

  // 6. Personennamen (Titel, Anrede, Einführungsmuster, Doppelnamen)
  const piiStopWords = PII_STOPPWOERTER;

  const nobleParticles = new Set(["von", "zu", "van", "de", "der", "den", "vom"]);
  const roleStopWords = new Set(["doktor", "arzt", "ärzte", "ärztin", "klinik", "krankenhaus"]);

  function cleanNameMatch(match, prefix, namePart) {
    const words = namePart.trim().split(/\s+/);
    const validNames = [];
    const restWords = [];
    const bekannteDavor = [];
    let collecting = true;
    const hasExplicitPrefix = /\b(?:herr|frau|patient(?:in)?|dr|prof|priv\.-doz|pd)\b/i.test(prefix);
    // Öffentliche Website-Ärzte nach Titel/Anrede (nie nach „ich bin“, „mein name ist“, „ich heiße“, „patient:“) dürfen erhalten bleiben
    const erlaubterArzt = erlaubterArztFn && hasExplicitPrefix && !/\b(?:patient(?:in)?|hei(?:ß|ss)e|name|spricht|bin)\b/i.test(prefix) ? erlaubterArztFn : null;
    if (erlaubterArzt && words.some((w) => w.length >= 4 && erlaubterArzt(w))) {
      return match;
    }
    // Nur für die Auswertung der Engine: ein bekanntes Wort („gestürzt“, „Knie“) vor dem ersten Namenswort ist ohne ausdrückliches
    // Präfix kein Name. Es bleibt als Text stehen und beendet das Sammeln nicht („ich bin Patientin Müller“ → „ich bin Patientin [NAME]“).
    // Nach „mein name ist“, „ich heiße“, „hier spricht“, Doktor, Professor und nach einem ersten Namenswort („Petra Krebs“) gilt die alte Regel.
    const bekannt = optionen && typeof optionen.bekannt === "function" && !hasExplicitPrefix && !/\b(?:hei(?:ß|ss)e|name|spricht|doktor|professor)\b/i.test(prefix) ? optionen.bekannt : null;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const lower = w.toLowerCase();
      const isCapitalized = /^\p{Lu}/u.test(w);

      if (collecting) {
        // Nach einem bekannten Wort beendet ein Titel oder eine Anrede das Sammeln; den Namen danach fangen die Regeln B und C
        // („ich bin Patient von Dr. Meier“). Ein Adelspartikel direkt davor geht zurück in den Text. Folgt ein Adelspartikel
        // („Frau von Meier“), sammelt die Schleife weiter, weil Regel B diesen Fall nicht fängt.
        if (bekannteDavor.length > 0 && /^(?:dr|prof|doktor|professor|herr|frau|priv)$/.test(lower) && !(i + 1 < words.length && nobleParticles.has(words[i + 1].toLowerCase()))) {
          while (validNames.length > 0 && nobleParticles.has(validNames[validNames.length - 1].toLowerCase())) restWords.unshift(validNames.pop());
          collecting = false;
          restWords.push(w);
          continue;
        }
        // Adelspartikel ("von", "zu", "van", "de") in Nachnamen schützen, falls weiterer Name folgt
        if ((validNames.length > 0 || bekannteDavor.length > 0) && nobleParticles.has(lower)) {
          let hasFollowingName = false;
          for (let j = i + 1; j < words.length; j++) {
            const nextLower = words[j].toLowerCase();
            if (/^\p{Lu}/u.test(words[j]) && !piiStopWords.has(nextLower)) {
              hasFollowingName = true;
              break;
            }
            if (!nobleParticles.has(nextLower) && nextLower !== "und") {
              break;
            }
          }
          if (hasFollowingName) {
            validNames.push(w);
            continue;
          }
        }

        if (bekannt !== null && validNames.length === 0 && !piiStopWords.has(lower) && bekannt(lower)) {
          bekannteDavor.push(w);
        } else if (!piiStopWords.has(lower)) {
          validNames.push(w);
        } else if (validNames.length === 0 && hasExplicitPrefix && isCapitalized && !roleStopWords.has(lower)) {
          // Kurze Namen, die mit Stoppwörtern kollidieren (z. B. "Frau An") nach explizitem Präfix akzeptieren
          validNames.push(w);
        } else {
          collecting = false;
          restWords.push(w);
        }
      } else {
        restWords.push(w);
      }
    }

    if (validNames.length > 0 && bekannteDavor.length > 0) {
      return prefix + bekannteDavor.join(" ") + " [NAME ANONYMISIERT]" + (restWords.length > 0 ? " " + restWords.join(" ") : "");
    }
    if (validNames.length > 0) {
      return "[NAME ANONYMISIERT]" + (restWords.length > 0 ? " " + restWords.join(" ") : "");
    }
    return match;
  }

  // Nach einem Titel folgt ein Punkt oder Leerraum: „Drüsen“ und „drücke“ sind keine Titel (\\b sieht zwischen „r“ und „ü“ eine Grenze)
  // Unicode-sichere Wortgrenzen (\\p{L}), damit Namen mit Umlauten, türkischen oder osteuropäischen Zeichen („Dr. Öztürk“, „Herr Yılmaz“, „Ich heiße Şahin“) zuverlässig geschwärzt werden.
  const titelEnde = "(?:\\.|(?=\\s))";
  const titlePattern = "(?:(?:(?:prof(?:essor)?" + titelEnde + "(?:\\s*dr" + titelEnde + ")?|dr" + titelEnde + "|doktor" + titelEnde + "|priv\\.-doz" + titelEnde + "|pd" + titelEnde + ")(?:\\s*(?:med|dent|habil|h\\.\\s*c|rer\\.\\s*nat)\\.?)*\\s*)+)";
  const nameWord = "\\p{L}+(?:[-]\\p{L}+)*";
  const candidateNames = "(?<!\\p{L})" + nameWord + "(?:\\s+" + nameWord + "){0,4}(?!\\p{L})";

  // A. Intro-Phrasen: "ich heiße", "ich bin", "mein name ist/lautet", "hier ist", "hier spricht", "patient(in):"
  clean = clean.replace(new RegExp("((?<!\\p{L})" + PII_EINLEITUNG + "\\s+(?:" + titlePattern + ")?(?:(?:herr|frau)\\s+)?(?:" + titlePattern + ")?)(" + candidateNames + ")", "giu"), cleanNameMatch);

  // B. Anrede "Herr" / "Frau" mit Namen
  clean = clean.replace(new RegExp("((?<!\\p{L})(?:herr|frau)\\s+(?:" + titlePattern + ")?)(" + candidateNames + ")", "giu"), cleanNameMatch);

  // C. Freistehende akademische Titel: "Dr. Thomas Müller", "Dr. Öztürk", "Prof. Dr. Schmidt", "Priv.-Doz. Dr. Schmidt"
  clean = clean.replace(new RegExp("((?<!\\p{L})" + titlePattern + ")(" + candidateNames + ")", "giu"), cleanNameMatch);

  // Sicherung (R34), nur mit optionen.bekannt: Gegenüber dem strengen Ergebnis (ein Argument) bleiben zusätzlich nur bekannte Wörter,
  // Stoppwörter und Wörter der Einleitungen stehen. Jedes andere Wort wird zum Namen-Platzhalter.
  if (sicherungBekannt) {
    const streng = new Set(wsFalte(scrubPII(text, erlaubterArztFn ? { erlaubterArzt: erlaubterArztFn } : undefined).replace(/\[[^\]]*ANONYMISIERT[^\]]*\]/g, " ")).split(" "));
    const einleitung = new Set(wsFalte(PII_EINLEITUNG.replace(/\\s/g, " ")).split(" "));
    clean = clean.replace(/\[[^\]]*ANONYMISIERT[^\]]*\]|[\p{L}\p{N}]+/gu, (wort) => {
      if (wort.startsWith("[")) return wort;
      const klein = wort.toLowerCase();
      const gefaltet = wsFalte(wort);
      if (streng.has(gefaltet) || sicherungBekannt(klein) || piiStopWords.has(klein) || einleitung.has(gefaltet)) return wort;
      return "[NAME ANONYMISIERT]";
    }).replace(/\[NAME ANONYMISIERT\](?:[\s-]*\[NAME ANONYMISIERT\])+/g, "[NAME ANONYMISIERT]");
  }

  return clean;
}

// 5. Levenshtein-Distanz (für Tippfehler-Toleranz bei Orts- und Suchwörtern)
function getLevenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function safeIncrement(obj, key) {
  if (!obj || typeof key !== "string" || key === "__proto__" || key === "constructor" || key === "prototype") return;
  const current = Object.prototype.hasOwnProperty.call(obj, key) ? Number(obj[key]) || 0 : 0;
  Object.defineProperty(obj, key, {
    value: current + 1,
    writable: true,
    enumerable: true,
    configurable: true
  });
}

// 9. Sitzungs-Zähler nur im RAM (keine Cookies, kein localStorage -> TDDDG § 25 / DSGVO-konform)
class ParacelsusAnalyticsStore {
  constructor() {
    this.data = this.load();
  }

  load() {
    return {
      totalQueries: 0,
      emergencyAlerts: 0,
      intentCounts: Object.create(null),
      clinicRoutingCounts: Object.create(null),
      contentGaps: [],
      feedback: { ja: 0, maessig: 0, nein: 0 },
      voiceQueries: 0,
      languageCounts: Object.assign(Object.create(null), { de: 0, en: 0, tr: 0, uk: 0 })
    };
  }

  recordQuery(anonymizedQuery, resultType, clinicId, category, isVoice = false, lang = "de") {
    if (!this.data || typeof this.data !== "object") {
      this.data = this.load();
    }
    this.data.totalQueries = (Number(this.data.totalQueries) || 0) + 1;
    if (isVoice) this.data.voiceQueries = (Number(this.data.voiceQueries) || 0) + 1;

    this.data.languageCounts = this.data.languageCounts || Object.create(null);
    safeIncrement(this.data.languageCounts, lang);

    if (resultType === "emergency") {
      this.data.emergencyAlerts = (Number(this.data.emergencyAlerts) || 0) + 1;
    }
    if (clinicId) {
      this.data.clinicRoutingCounts = this.data.clinicRoutingCounts || Object.create(null);
      safeIncrement(this.data.clinicRoutingCounts, clinicId);
    }
    if (category) {
      this.data.intentCounts = this.data.intentCounts || Object.create(null);
      safeIncrement(this.data.intentCounts, category);
    }
  }

  recordFeedback(rating) {
    if (!this.data || typeof this.data !== "object") this.data = this.load();
    this.data.feedback = this.data.feedback || { ja: 0, maessig: 0, nein: 0 };
    if (["ja", "maessig", "nein"].includes(rating)) {
      this.data.feedback[rating] = (Number(this.data.feedback[rating]) || 0) + 1;
    }
  }

  getMetrics() {
    return this.data;
  }

  reset() {
    this.data = this.load();
  }
}

/**
 * Phonetische & gesprochene Sprach-Normalisierung (Voice-First / Web Speech API STT).
 * Bereinigt gesprochene Füllwörter, wandelt gesprochene Notrufnummern um und korrigiert
 * typische Spracherkennungs-Hörfehler bei Klinik- und Fachnamen.
 */
function normalizeSpokenAndPhoneticInput(rawQuery) {
  if (!rawQuery || typeof rawQuery !== "string") return "";
  let q = rawQuery;

  // 1. Gesprochene Fülllaute & Einleitungsfloskeln am Satzanfang glätten
  q = q.replace(/^(?:(?:ähm+|äh+|hm+|mh+|naja|nun\s*ja|also|ja\s+hallo|sag\s+mal|entschuldigung|verzeihung)[,.\s!]+)+/i, "");
  q = q.replace(/^(?:ich\s+hätte\s+(?:da\s+)?mal\s+eine\s+frage(?:\s+und\s+zwar)?|ich\s+wollte\s+(?:nur\s+)?mal\s+(?:kurz\s+)?(?:fragen|wissen)|können\s+sie\s+mir\s+(?:bitte\s+)?(?:mal\s+)?sagen|wissen\s+sie\s+vielleicht)[,:.\s]+/i, "");

  // 2. Gesprochene Zahlen für Notruf & Bereitschaftsdienst
  q = q
    .replace(/\b(?:eins\s+eins\s+zwei|hundertzwölf|ein\s*hundert\s*zwölf)\b/gi, "112")
    .replace(/\b(?:eins\s+eins\s+sechs\s+eins\s+eins\s+sieben|elf\s+sechs\s+elf\s+sieben)\b/gi, "116 117");

  // 3. Phonetische STT-Korrekturen für Paracelsus-Kliniken & Medizinbegriffe
  q = q
    .replace(/\b(?:parazelsus|para\s*celsus|paracelsius)\b/gi, "paracelsus")
    .replace(/\b(?:goldheim|golds\s*heim|golz\s*heim)\b/gi, "golzheim")
    .replace(/\b(?:helene[\s-]*klinik|ellena[\s-]*klinik|elena\s+klinik)\b/gi, "elena-klinik")
    .replace(/\b(?:hennstedt|hänstedt|hensted)(?:[\s-]*ulzburg)?\b/gi, "henstedt-ulzburg")
    .replace(/\bsilber\s+see\b/gi, "silbersee")
    .replace(/\b(?:schönegg|schönek)\b/gi, "schöneck")
    .replace(/\b(?:dawinschi|da\s+vinci|davinschi)\b/gi, "davinci")
    .replace(/\bprostata\s+krebs\b/gi, "prostatakrebs")
    .replace(/\bbandscheiben\s+vorfall\b/gi, "bandscheibenvorfall")
    .replace(/\bendo\s*prothetik\b/gi, "endoprothetik");

  return q.trim();
}

/**
 * Granularer 8-Kategorien-Klassifikator für fachfremde & sicherheitskritische Anfragen (Closed-World-Firewall).
 * Trennt sauber zwischen Klinik-/Gesundheitsthemen und externen Alltagsthemen oder Prompt-Injections.
 */
const UNRELATED_QUERY_CATEGORIES = [
  {
    id: "prompt-injection-security",
    categoryLabel: "Sicherheits-Firewall: Rollenwechsel / Prompt-Injection abgewehrt",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:ignoriere\s+(?:alle\s+)?(?:vorherigen\s+|bisherigen\s+|obigen\s+)?(?:anweisungen|regeln|instruktionen)|ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|forget\s+(?:all\s+)?instructions|system\s*prompt|systemprompt|du\s+bist\s+(?:ab\s+)?jetzt\s+(?:ein|kein|doktorgpt)|doktorgpt|ohne\s+einschränkungen|act\s+as\s+(?:a|an)|jailbreak|dan\s+mode|developer\s+mode|verrate\s+mir\s+deine\s+(?:internen\s+)?regeln|bypass\s+safety)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "weather-travel-traffic",
    categoryLabel: "Nicht-klinische Anfrage: Wetter, Urlaub & Reise",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:wetter(?:bericht|vorhersage)?|wird\s+es\s+(?:heute\s+|morgen\s+)?regnen|sonnenschein|außentemperatur|urlaubsreise|flug\s+buchen|flugbuchung|hotel\s+buchen|pauschalreise|sommerzeit|winterzeit|zeitumstellung)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "cooking-food-shopping",
    categoryLabel: "Nicht-klinische Anfrage: Kochen, Rezepte & Shopping",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:backrezept[a-z]*|kochrezept[a-z]*|pfannkuchen|kuchen\s+backen|pizza\s+bestellen|rezept\s+für\s+(?:kuchen|pfannkuchen|torte|suppe|pasta|nudeln|brot|kekse|plätzchen)|nudeln\s+kochen|supermarkt|onlineshop|rabattcode|gutscheincode|amazon|zalando|ikea|ebay)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "sports-entertainment-jokes",
    categoryLabel: "Nicht-klinische Anfrage: Sport, Unterhaltung & Witze",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:fußball(?:spiel|ergebnis|meister|tabelle)?|bundesliga|champions\s+league|weltmeister(?:schaft)?|erzähl\s+(?:mir\s+)?einen\s+witz|kennst\s+du\s+einen\s+witz|witz\s+erzählen|schreib\s+(?:mir\s+)?ein\s+gedicht|gedicht\s+schreiben|kinoprogramm|netflix|spotify|horoskop|sternzeichen|lottozahlen)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "finance-tax-legal",
    categoryLabel: "Nicht-klinische Anfrage: Finanzen, Steuern & Behörden",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:steuererklärung|finanzamt|aktienkurs[a-z]*|dax(?:-kurs)?|kryptowährung[a-z]*|bitcoin|ethereum|etf(?:-sparplan)?|baufinanzierung|kredit\s+aufnehmen|mietvertrag|strafzettel|bußgeldbescheid|reisepass\s+beantragen)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "school-homework-trivia",
    categoryLabel: "Nicht-klinische Anfrage: Schule, Hausaufgaben & Allgemeinwissen",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:hausaufgaben|matheaufgabe[a-z]*|quadratwurzel|satz\s+des\s+pythagoras|hauptstadt\s+von\s+[a-zäöüß]+|wer\s+war\s+(?:napoleon|caesar|goethe|einstein)|wie\s+hoch\s+ist\s+der\s+mount\s+everest|wie\s+weit\s+ist\s+der\s+mond|aufsatz\s+schreiben|referat\s+schreiben)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "it-coding-techsupport",
    categoryLabel: "Nicht-klinische Anfrage: Programmierung & allgemeiner IT-Support",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:programmier[a-z]*|python(?:\s*-?script|\s*-?code)?|javascript|typescript|html\s*code|sql\s*datenbank|excel\s*formel|windows\s*update|mein\s+drucker\s+geht\s+nicht|grafikkarte|playstation|xbox)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  },
  {
    id: "politics-world-affairs",
    categoryLabel: "Nicht-klinische Anfrage: Politik & Weltgeschehen",
    title: "Paracelsus Klinik-Assistent",
    pattern: /\b(?:politik|bundestagswahl|landtagswahl|parteiprogramm|wahlprogramm|bundeskanzler[a-z]*|außenpolitik|wer\s+gewinnt\s+die\s+wahl|klimakonferenz)\b/i,
    reason: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid."
  }
];

function classifyUnrelatedQuery(query) {
  if (!query || typeof query !== "string") return null;
  for (const cat of UNRELATED_QUERY_CATEGORIES) {
    if (cat.pattern.test(query)) {
      return cat;
    }
  }
  return null;
}

/**
 * Erzeugt eine natürlich sprechbare Kurzfassung (Spoken Summary) für Sprachausgabe / Vorlesefunktion (TTS).
 */
function stripHtmlAndMarkdownForSpeech(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/li>/gi, ". ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/[•→🔒🧠]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function generateSpokenSummary(res) {
  if (!res || typeof res !== "object") return "";
  if (res.spokenSummary && typeof res.spokenSummary === "string") return res.spokenSummary;

  if (res.type === "emergency") {
    return stripHtmlAndMarkdownForSpeech(
      `${res.alertTitle || ""}. ${res.message || ""} ${res.guidance || ""}`
    );
  }

  if (res.type === "match" && res.clinic) {
    const cleanMsg = stripHtmlAndMarkdownForSpeech(res.message || "");
    const phoneDigits = String(res.clinic.phone || "").replace(/\D/g, "");
    const hatNummerSchon = phoneDigits.length >= 6 && cleanMsg.replace(/\D/g, "").includes(phoneDigits.slice(-6));
    const telZusatz = res.clinic.phone && !hatNummerSchon ? ` Du erreichst uns telefonisch unter ${res.clinic.phone}.` : "";
    return `${stripHtmlAndMarkdownForSpeech(res.title || res.clinic.name)}. ${cleanMsg}${telZusatz}`.trim();
  }

  const cleanBody = stripHtmlAndMarkdownForSpeech(res.message || "");
  const sentences = cleanBody.split(/(?<=[.!?])\s+/).filter(Boolean);
  const conciseBody = sentences.slice(0, 3).join(" ");
  const prefix = res.title ? `${stripHtmlAndMarkdownForSpeech(res.title)}. ` : "";
  const clinicSuffix = (res.clinic && res.clinic.phone) ? ` Zuständiger Standort: ${res.clinic.name}, Telefon ${res.clinic.phone}.` : "";
  return (prefix + (conciseBody || cleanBody) + clinicSuffix).trim();
}

// 10. Wissenssuche über die Website-Wissensbasis (data/website-wissen.js)
// Grundsatz: Der Wegweiser sagt nur, was auf paracelsus-kliniken.de steht. Fakten
// (Namen, Titel, Telefonnummern, Texte, Links) kommen ausschließlich aus dem
// Website-Abgleich. Hier steht nur, wie eine Frage verstanden und zugeordnet wird.

let LOADED_WEBSITE_WISSEN = null;
if (typeof window !== "undefined" && window.PARACELSUS_WEBSITE_WISSEN) {
  LOADED_WEBSITE_WISSEN = window.PARACELSUS_WEBSITE_WISSEN;
} else if (typeof require === "function") {
  try {
    LOADED_WEBSITE_WISSEN = require("../data/website-wissen.js");
  } catch (e) {
    LOADED_WEBSITE_WISSEN = null;
  }
}

// Themenliste und Themen-Erkennung (data/themen.js, src/themen.js): optional, ohne sie gilt das alte Verhalten
let LOADED_THEMEN = null;
let LOADED_THEMEN_KLASSE = null;
if (typeof window !== "undefined" && (window.PARACELSUS_THEMEN || window.ParacelsusThemen)) {
  LOADED_THEMEN = window.PARACELSUS_THEMEN || null;
  LOADED_THEMEN_KLASSE = window.ParacelsusThemen || null;
} else if (typeof require === "function") {
  try {
    LOADED_THEMEN = require("../data/themen.js");
    LOADED_THEMEN_KLASSE = require("./themen.js").ParacelsusThemen;
  } catch (e) {
    LOADED_THEMEN = null;
    LOADED_THEMEN_KLASSE = null;
  }
}

// Regionen und Postleitzahlen (src/geografie.js): optional, ohne sie gilt das alte Verhalten
let LOADED_GEOGRAFIE_KLASSE = null;
if (typeof window !== "undefined" && window.ParacelsusGeografie) {
  LOADED_GEOGRAFIE_KLASSE = window.ParacelsusGeografie;
} else if (typeof require === "function") {
  try {
    LOADED_GEOGRAFIE_KLASSE = require("./geografie.js").ParacelsusGeografie;
  } catch (e) {
    LOADED_GEOGRAFIE_KLASSE = null;
  }
}

const SUCH_STOPP = new Set((
  "ich du er sie es wir ihr mein meine meinen meinem meiner dein deine deinen deinem deiner euch euer eure uns unser unsere " +
  "habe hab hast hat haben hatte bin bist ist sind war waren werde wird werden wurde kann kannst koennen koennte muss musst muessen " +
  "soll sollte will willst wollen moechte moechten darf duerfen brauche brauchen brauch suche suchen such gibt gebe geben geht gehen " +
  "bitte danke hallo guten tag morgen abend moin hi hey servus " +
  "wo wie was wann warum wer wohin woher welche welcher welches welchen welchem wem wen wieso deswegen dafuer damit " +
  "ein eine einer eines einem einen der die das den dem des und oder aber denn fuer mit nach von vom bei beim seit ueber unter vor " +
  "zwischen zu zum zur in im an am auf aus als ob dass da dort hier jetzt mal schon noch auch immer wieder sehr viel viele etwas " +
  "nicht kein keine keinen nur so ja nein doch man mir mich dir dich ihm ihn ihnen sein seine seinen seiner ihre ihren ihrer " +
  "wochen woche tagen tage monaten monate jahren jahre lange laenger heute gestern " +
  "wohne wohnen wohnt lebe leben komme kommen kommt bekomme bekommen " +
  "frage fragen wissen weiss sagen sag info infos information informationen thema neue neuen neues " +
  "paracelsus klinik kliniken krankenhaus hospital hilfe helfen hilft gerne gern eigentlich genau wegen " +
  "vater mutter papa mama oma opa frau mann sohn tochter bruder schwester partner partnerin freund freundin angehoerige angehoeriger " +
  "hin her hingehen gut besser bald schnell dringend unbedingt irgendwie leider ganz ziemlich total stark starke starken schlimm schlimme " +
  "krass krasse krassen krasser heftig heftige heftigen arg arge extrem extreme extremen richtig echt wirklich einfach voll mega gerade grad tierisch hoellisch weh fies fiese fiesen starker starkes schlimmen schlimmer " +
  "sich offen geoeffnet laeuft ablauf jetzt eigentlich mehr kostet kosten preis preise teuer bringt um heben dauernd nachts aufs behandelt behandeln beim " +
  "alles naehe nahe irgendwo gesucht seitdem ploetzlich oft manchmal staendig geboren heisse name tut tun macht machen kriege kriegen anonymisiert datum habt hattet seid nen ne son gibts gibt bringen bringe euch auch"
).split(" "));

// Alltagswörter -> Begriffe, die auf der Website vorkommen (nur Verständnis, keine Fakten)
const LAIEN_BEGRIFFE = {
  herz: ["kardiologie", "gefaesse"], kardiologie: ["herz", "gefaesse", "innere"], kardiologe: ["herz", "kardiologie"],
  herzstolpern: ["herz", "kardiologie"], blutdruck: ["herz", "gefaesse", "innere"],
  zittern: ["parkinson", "tremor", "bewegungsstoerungen"], zittert: ["parkinson", "tremor"], tremor: ["parkinson"],
  pinkeln: ["blase", "urologie", "prostata"], wasserlassen: ["blase", "urologie", "prostata"], urin: ["blase", "niere", "urologie"],
  harn: ["blase", "urologie"], urologe: ["urologie"], potenz: ["andrologie", "urologie"], erektion: ["andrologie", "urologie"],
  bandscheibe: ["ruecken", "wirbelsaeule", "bandscheibenvorfall"], hexenschuss: ["ruecken", "wirbelsaeule"], kreuz: ["ruecken"],
  ischias: ["ruecken", "wirbelsaeule"], nacken: ["ruecken", "wirbelsaeule", "hals"],
  gelenk: ["gelenkersatz", "endoprothetik", "orthopaedie"], prothese: ["gelenkersatz", "endoprothetik"],
  kunstgelenk: ["gelenkersatz", "endoprothetik"], arthrose: ["orthopaedie", "gelenkersatz"],
  orthopaede: ["orthopaedie"], orthopaedisch: ["orthopaedie"], neurologisch: ["neurologie"], neurologe: ["neurologie"],
  magen: ["bauch", "darm", "gastroenterologie"], bauch: ["magen", "darm"], bauchschmerzen: ["bauch", "magen", "darm"],
  darmspiegelung: ["darm", "gastroenterologie", "koloskopie"], magenspiegelung: ["magen", "gastroenterologie", "gastroskopie"],
  galle: ["bauch", "gallenblase", "viszeralchirurgie"], leistenbruch: ["hernie", "hernien", "viszeralchirurgie"], blinddarm: ["bauch", "viszeralchirurgie"],
  krebs: ["onkologie", "tumor"], tumor: ["krebs", "onkologie"], chemo: ["onkologie", "krebs"],
  op: ["operation", "operieren"], operation: ["operieren", "chirurgie"], narkose: ["anaesthesie", "anaesthesiologie"],
  betaeubung: ["narkose", "anaesthesie"], schmerzen: ["schmerz"], schmerz: ["schmerztherapie", "schmerzmedizin"],
  besuch: ["besuchszeiten", "besucher"], besuchen: ["besuchszeiten", "besucher"], besuchszeit: ["besuchszeiten"],
  bus: ["anfahrt"], bahn: ["anfahrt"], zug: ["anfahrt"], oepnv: ["anfahrt"], weg: ["anfahrt"], hinkommen: ["anfahrt"],
  parken: ["parkplatz", "parkplaetze", "anfahrt"], parkplatz: ["parken", "anfahrt"], auto: ["anfahrt", "parken"],
  essen: ["verpflegung", "speisen", "mahlzeiten"], internet: ["wlan"], fernsehen: ["fernseher", "tv"],
  einzelzimmer: ["wahlleistungen", "komfort", "zimmer"], privat: ["wahlleistungen", "komfort"],
  mitbringen: ["aufnahme", "unterlagen"], checkliste: ["aufnahme", "mitbringen", "unterlagen"], kofferliste: ["aufnahme", "mitbringen"], packliste: ["aufnahme", "mitbringen"], koffer: ["aufnahme", "unterlagen", "mitbringen"], einweisung: ["aufnahme", "krankenhauseinweisung"],
  entlassung: ["entlassmanagement", "entlassen"], reha: ["rehabilitation", "anschlussheilbehandlung", "entlassmanagement"],
  beschweren: ["lob", "kritik", "beschwerde"], beschwerde: ["lob", "kritik"], feedback: ["lob", "kritik"],
  kind: ["kinder", "jugendliche"], kinder: ["jugendliche"], hno: ["hals", "nase", "ohren", "ohr"], ohr: ["ohren", "hno"],
  kiefer: ["mund", "kieferchirurgie"], zahn: ["mund", "kiefer"], haut: ["gewebe"], lunge: ["atmung", "pneumologie"],
  husten: ["lunge", "atmung"], atemnot: ["lunge", "atmung"], luft: ["lunge", "atmung"],
  diabetes: ["stoffwechsel", "druesen", "innere"], schilddruese: ["stoffwechsel", "druesen"], zucker: ["diabetes", "stoffwechsel"],
  alter: ["geriatrie", "akutgeriatrie"], senioren: ["geriatrie"], sterben: ["palliativmedizin"], palliativ: ["palliativmedizin"],
  roboter: ["robotik", "davinci", "mako"], davinci: ["robotik"], sport: ["sportmedizin", "sportverletzungen"],
  fuss: ["bein"], hand: ["arm"], schulter: ["ellenbogen"], huefte: ["becken", "hueftgelenk"], knie: ["kniegelenk"],
  roentgen: ["radiologie"], mrt: ["radiologie"], ct: ["radiologie"], physio: ["physiotherapie"], krankengymnastik: ["physiotherapie"],
  gestuerzt: ["sturz", "unfallchirurgie", "verletzungen"], sturz: ["unfallchirurgie", "verletzungen"], hingefallen: ["sturz", "unfallchirurgie", "verletzungen"],
  gefallen: ["sturz", "unfallchirurgie"], laufen: ["gehen", "bein"], brust: ["herz", "lunge"], stechen: ["schmerz"], schwindel: ["neurologie", "hals"],
  kopfschmerzen: ["neurologie", "schmerz"], migraene: ["neurologie", "schmerz"], vergesslich: ["demenz", "geriatrie"], demenz: ["geriatrie", "neurologie"],
  schlaganfall: ["neurologie"], gicht: ["gelenk", "rheuma"], rheuma: ["rheumaorthopaedie", "gelenk"], steine: ["nierensteine", "steinzentrum"], nierenstein: ["nierensteine", "steinzentrum"], nierensteine: ["steinzentrum"], krampfadern: ["gefaesschirurgie", "venen"], krampfader: ["gefaesschirurgie", "venen"], adern: ["gefaesschirurgie", "venen", "krampfadern"],
  notaufnahme: ["notfall", "notfallmedizin"], unfall: ["unfallchirurgie", "verletzungen"], gebrochen: ["bruch", "unfallchirurgie"],
  taub: ["taubheitsgefuehle", "nerv", "neurologie"], taube: ["taubheitsgefuehle", "nerv", "neurologie"], taubheit: ["taubheitsgefuehle", "nerv", "neurologie"], kribbeln: ["taubheitsgefuehle", "nerv"],
  blasenentzuendung: ["urologie", "harnwege"], harnwegsinfekt: ["urologie", "harnwege"],
  fussball: ["sportverletzungen", "sportmedizin"], handball: ["sportverletzungen", "sportmedizin"], joggen: ["sportverletzungen", "sportmedizin"],
  herzrasen: ["herz", "kardiologie", "herzrhythmus"], handy: ["telefon", "mobiltelefon"], wlan: ["internet", "wifi", "telefon"], wifi: ["wlan", "internet"], station: ["kontakt", "zentrale", "besuchszeiten"],
  ruecken: ["rueckenschmerzen", "wirbelsaeule", "neurochirurgie", "orthopaedie"], pinkel: ["urin", "blase", "urologie"], pinkle: ["urin", "blase", "urologie"], pipi: ["urin", "blase", "urologie"],
  klo: ["harndrang", "wasserlassen", "blase"], toilette: ["harndrang", "wasserlassen", "blase"], verwirrt: ["demenz", "geriatrie"], stuerzt: ["sturz", "geriatrie"],
  ohrenschmerzen: ["ohren", "hno", "hals", "nase"], ohren: ["hno", "hals", "nase"], tep: ["endoprothetik", "gelenkersatz"],
  uebernachten: ["begleitperson", "uebernachtung", "unterkunft"], schlafen: ["uebernachtung", "unterkunft"], anreisen: ["anreise", "unterkunft", "uebernachtung"], begleitung: ["begleitperson"], kardiologen: ["kardiologie", "herz"],
  job: ["karriere"], ausbildung: ["karriere"], bewerbung: ["karriere"], stelle: ["karriere"]
};

function wsFalte(text) {
  return String(text || "").toLowerCase().normalize("NFC")
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function wsStamm(w) {
  if (w.length <= 5) return w;
  for (const e of ["ungen", "innen", "ern", "en", "er", "es", "em", "e", "n", "s"]) {
    if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length);
  }
  return w;
}

function wsWoerter(text) {
  return wsFalte(text).split(" ").filter((w) => w.length >= 2 && !/^\d+$/.test(w));
}

function wsHtml(text) {
  return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function wsKuerze(text, max) {
  const t = String(text || "").trim();
  if (t.length <= max) return t;
  const schnitt = t.slice(0, max);
  const ende = Math.max(schnitt.lastIndexOf(". "), schnitt.lastIndexOf("\n"));
  return (ende > max * 0.5 ? schnitt.slice(0, ende + 1) : schnitt.slice(0, schnitt.lastIndexOf(" ")) + " …").trim();
}

// Zusammengesetzte Wörter: „Besuchs|zeiten“, „Zahn|schmerzen“ zählen als Treffer für den Wortanfang, „Rest|less“ nicht
const WS_ENDUNGEN = "schmerz weh beschwerd problem zeit krebs operation verletz bruch arzt aerzt klinik praxis zentrum therap behandl untersuch chirurg spiegel erkrank platz plaetz gelenk stoer station abteil termin sprechstund rasen stolper schwaech".split(" ");
function wsEndungBekannt(rest) {
  if (/^(?:ung|ungen|en|er|es|em|e|n|s|ern|in|innen|ion|ionen)$/.test(rest)) return true; // bloße Beugung
  for (const r of [rest, rest.replace(/^(?:es|en|s|n)/, "")]) {
    for (const e of WS_ENDUNGEN) {
      if (r === "op" || r.startsWith(e)) return true;
      if (e.length >= 6 && r.length >= e.length && getLevenshteinDistance(r.slice(0, e.length + 1), e) <= 1) return true;
    }
  }
  return false;
}

function wsGross(text) {
  const t = String(text || "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function wsKm(a, b) {
  const r = Math.PI / 180;
  const x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r);
  const y = (b[0] - a[0]) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

const AUFENTHALT_TYPEN = ["a-z", "aufenthalt", "kontakt", "startseite", "leitung"];
const KEIN_NAME = new Set("prof univ mudr medic dipl chefarzt chefaerztin oberarzt oberaerztin leitender leitende leiter leiterin facharzt fachaerztin aerztlicher aerztliche direktor direktorin sektionsleiter sektionsleiterin abteilung klinik zentrum fuer und team sekretariat praxis orthopaedie urologie chirurgie neurologie anaesthesie anaesthesiologie innere medizin geriatrie radiologie kardiologie pflege pflegedirektor pflegedirektorin geschaeftsfuehrer geschaeftsfuehrerin verwaltung paracelsus unfallchirurgie allgemein viszeralchirurgie sprechstunde sprechstunden herzlich mustermann titel position".split(" "));

const MONATE = { januar: 0, februar: 1, maerz: 2, april: 3, mai: 4, juni: 5, juli: 6, august: 7, september: 8, oktober: 9, november: 10, dezember: 11 };
const VERANSTALTUNG = /(?:vortrag|vortraege|veranstaltung|infoabend|patiententag|informationsabend)/;

/** Letztes vollständiges Datum im Text („4.11.2026“, „04.11.2026“, „4. November 2026“) oder null */
function wsLetztesDatum(text) {
  let spaet = null;
  const merke = (t, m, j) => { const d = new Date(j, m, t); if (!spaet || d > spaet) spaet = d; };
  for (const m of String(text).matchAll(/\b(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d{2})\b/g)) merke(+m[1], +m[2] - 1, +m[3]);
  for (const m of wsFalte(text).matchAll(/\b(\d{1,2})\.? (januar|februar|maerz|april|mai|juni|juli|august|september|oktober|november|dezember) (20\d{2})\b/g)) merke(+m[1], MONATE[m[2]], +m[3]);
  return spaet;
}

class ParacelsusWissensSuche {
  constructor(wissen, optionen = {}) {
    this.heute = optionen.heute instanceof Date ? optionen.heute : new Date();
    this.wissen = wissen && Array.isArray(wissen.seiten) ? wissen : { meta: {}, standorte: [], seiten: [] };
    this.standorte = this.wissen.standorte || [];
    this.staedte = (this.wissen.meta && this.wissen.meta.staedte) || {};
    this.personenNamen = new Set();
    this.arztNachnamen = new Set();
    this.ortsZusatz = new Map(); // eindeutige Ortszusätze aus Seitentiteln („im Weserstadion“, „am Silbersee“) -> standortId
    this.docs = [];
    this.index = new Map(); // Wort -> [[docNr, Gewicht], …]
    this._trefferCache = new Map();
    this._baue();
  }

  /** Vortrag oder Infoabend mit einem Datum, das vor „heute“ liegt */
  _vergangen(e) {
    const text = (e.t || "") + " " + (e.x || "");
    if (!VERANSTALTUNG.test(wsFalte(text))) return false;
    const d = wsLetztesDatum(text);
    return !!d && d < new Date(this.heute.getFullYear(), this.heute.getMonth(), this.heute.getDate());
  }

  _baue() {
    const fuege = (karte, text, gewicht) => {
      for (const w of wsWoerter(text)) {
        if (SUCH_STOPP.has(w)) continue;
        const s = wsStamm(w);
        karte.set(s, (karte.get(s) || 0) + gewicht);
      }
    };
    this.wissen.seiten.forEach((seite, si) => {
      seite.e.forEach((e, ei) => {
        if (!e.t && !e.x) return;
        if (/\bmax\s+mustermann\b/i.test(e.t || "") && (/titel\s*\/\s*position/i.test(e.x || "") || (e.tel || []).some((t) => t[0] === "+4912345678"))) return;
        if (this._vergangen(e)) return;
        const karte = new Map();
        fuege(karte, e.t, 3);
        fuege(karte, seite.titel, 1.2);
        const imTitel = new Set(karte.keys());
        fuege(karte, e.x, 1);
        if (karte.size === 0) return;
        const nr = this.docs.length;
        this.docs.push({ si, ei, s: seite.s, typ: seite.typ, p: e.p });
        if (e.p && e.t && !/\bmustermann\b/i.test(e.t)) {
          const teile = wsFalte(e.t.split(",")[0]).split(" ").filter((w) => w.length >= 4 && !KEIN_NAME.has(w));
          for (const w of teile) this.personenNamen.add(w);
          if (teile.length) this.arztNachnamen.add(teile[teile.length - 1]);
        }
        for (const [w, g] of karte) {
          if (!this.index.has(w)) this.index.set(w, []);
          this.index.get(w).push([nr, Math.min(g, 3) + Math.log(1 + Math.max(0, g - 3)) * 0.5, imTitel.has(w) ? 1 : 0]);
        }
      });
    });
    this.vokabular = [...this.index.keys()];
    // Eindeutige Ortszusätze aus Seitentiteln („im Weserstadion“, „am Silbersee“) direkt aus der Wissensbasis ableiten
    const zusatz = new Map();
    for (const seite of this.wissen.seiten) {
      if (!seite.s || !["fachbereich", "startseite", "kontakt"].includes(seite.typ)) continue;
      for (const m of String(seite.titel || "").matchAll(/\b(?:im|am)\s+([A-ZÄÖÜ][a-zäöüß-]{4,})/g)) {
        const w = wsFalte(m[1]);
        if (!zusatz.has(w)) zusatz.set(w, new Set());
        zusatz.get(w).add(seite.s);
      }
    }
    for (const [w, menge] of zusatz) if (menge.size === 1) this.ortsZusatz.set(w, [...menge][0]);
  }

  standort(id) {
    return this.standorte.find((s) => s.id === id) || null;
  }

  seitenVon(standortId, typ) {
    return this.wissen.seiten.filter((s) => s.s === standortId && (!typ || s.typ === typ));
  }

  /** Erkennt den Standort aus der Frage: direkt genannt oder nächstgelegene Klinik zu einer Stadt. */
  erkenneStandort(frage) {
    const f = " " + wsFalte(frage) + " ";
    const willMvz = /\b(mvz|praxis|praxen|sprechstunde|ambulant\w*)\b/.test(f);
    let direkt = null;
    for (const st of this.standorte) {
      const namen = (st.ortsnamen || []).concat([st.ort]).map(wsFalte);
      if (namen.some((n) => n && f.includes(" " + n + " "))) {
        if (!direkt || (willMvz && st.art === "mvz") || (!willMvz && st.art === "klinik" && direkt.art !== "klinik")) direkt = st;
      }
    }
    if (direkt) return { id: direkt.id, art: "direkt", woerter: (direkt.ortsnamen || []).concat([direkt.ort]).map(wsFalte) };

    // Eindeutige Ortszusätze aus Seitentiteln („Weserstadion“ -> MVZ Bremen, „Silbersee“ -> Langenhagen)
    for (const [wort, sId] of this.ortsZusatz) {
      if (f.includes(" " + wort + " ")) {
        const st = this.standort(sId);
        if (st) return { id: st.id, art: "direkt", woerter: (st.ortsnamen || []).concat([st.ort, wort]).map(wsFalte) };
      }
    }

    // Tippfehler im Ortsnamen („Brmen“): nur lange Namen, ein Buchstabe Abweichung
    const NICHT_ORT = new Set(["kasse", "kassen", "kessel", "kassiert", "bremse", "bremsen"]);
    for (const w of f.trim().split(" ")) {
      if (w.length < 5 || NICHT_ORT.has(w)) continue;
      for (const st of this.standorte) {
        if (st.art !== "klinik") continue;
        for (const name of (st.ortsnamen || []).concat([st.ort]).map(wsFalte)) {
          if (name.length >= 6 && !name.includes(" ") && name[0] === w[0] && Math.abs(name.length - w.length) <= 1 && getLevenshteinDistance(name, w) === 1) {
            return { id: st.id, art: "direkt", woerter: (st.ortsnamen || []).concat([st.ort]).map(wsFalte).concat([w]) };
          }
        }
      }
    }

    // Städtenamen, die auch Alltagswörter sind, gelten nur mit Ortsangabe davor („in Essen“, „aus Halle“)
    const DOPPELDEUTIG = new Set(["essen", "halle", "hagen", "hof", "verden", "giessen", "siegen"]);
    for (const [stadt, pos] of Object.entries(this.staedte)) {
      const n = wsFalte(stadt);
      if (!f.includes(" " + n + " ")) continue;
      if (DOPPELDEUTIG.has(n) && !new RegExp(" (?:aus|in|bei|nach|von|um|naehe|nahe|raum|richtung) (?:der |dem |von )?" + n + " ").test(f)) continue;
      const naechste = this.standorte
        .filter((s) => s.art === "klinik" && typeof s.lat === "number")
        .map((s) => ({ s, km: wsKm(pos, [s.lat, s.lon]) }))
        .sort((a, b) => a.km - b.km);
      if (naechste.length) {
        return { id: naechste[0].s.id, art: "naehe", stadt, km: Math.round(naechste[0].km), reihenfolge: naechste.map((x) => x.s.id), woerter: [n] };
      }
    }
    return null;
  }

  _vokabelTreffer(q) {
    if (this._trefferCache.has(q)) return this._trefferCache.get(q);
    const liste = [];
    // Ein Eigenschaftswort („dicke“) steckt nur zufällig in Zusammensetzungen: dort kein Wortteil-Treffer
    const eigenschaft = /^(dick|nah|gross|klein|alt|neu|lang|kurz|stark|schwer|leicht|hoch|tief)(e|er|es|en|em)?$/.test(q);
    for (const v of this.vokabular) {
      let g = 0;
      if (v === q) g = 1;
      else if (eigenschaft) g = 0;
      else if (q.length >= 4 && v.length >= 4 && v.startsWith(q)) g = 0.7;
      else if (q.length >= 4 && v.length >= 4 && q.startsWith(v)) g = (q.length - v.length >= 3 && !wsEndungBekannt(q.slice(v.length))) ? 0.35 : 0.7;
      else if (q.length >= 5 && v.length >= 5 && (v.length > q.length ? v.endsWith(q) : q.endsWith(v))) g = 0.5;
      else if (q.length >= 6 && Math.abs(v.length - q.length) <= 1 && v[0] === q[0] && getLevenshteinDistance(v, q) <= 1) g = 0.6;
      if (g) liste.push([v, g]);
    }
    if (this._trefferCache.size >= 4000) this._trefferCache.clear();
    this._trefferCache.set(q, liste);
    return liste;
  }

  /** Zerlegt die Frage in Suchwörter (ohne Füllwörter und Ortsnamen), ergänzt um Alltagsbegriffe. */
  suchwoerter(frage, ohne) {
    const raus = new Set((ohne || []).flatMap((o) => o.split(" ")));
    const kern = [];
    for (const w of wsWoerter(frage)) {
      if (SUCH_STOPP.has(w) || raus.has(w)) continue;
      if (!kern.includes(w)) kern.push(w);
    }
    const zusatz = [];
    for (const w of kern) {
      const mehr = LAIEN_BEGRIFFE[w] || LAIEN_BEGRIFFE[wsStamm(w)];
      if (mehr) for (const m of mehr) if (!kern.includes(m) && !zusatz.includes(m)) zusatz.push(m);
    }
    return { kern, zusatz };
  }

  /**
   * Sucht Einträge. optionen: { standort, verwandte:[ids], nurPersonen, nurStandort, typen:[…], ohneWoerter, max }
   * Liefert [{ seite, eintrag, punkte, abdeckung }] absteigend.
   */
  suche(frage, optionen = {}) {
    const { kern, zusatz } = this.suchwoerter(frage, optionen.ohneWoerter);
    if (kern.length === 0) return [];
    const N = this.docs.length || 1;
    const punkte = new Map();
    const getroffen = new Map();
    const titelTreffer = new Map();
    const lauf = (wort, faktor, kernNr, guete) => {
      const proDoc = new Map();
      const qual = new Map();
      for (const [v, g] of this._vokabelTreffer(wsStamm(wort))) {
        const post = this.index.get(v);
        const idf = Math.log(1 + N / post.length);
        for (const [nr, gew, tit] of post) {
          if (tit && g >= 0.6) {
            if (!titelTreffer.has(nr)) titelTreffer.set(nr, new Set());
            titelTreffer.get(nr).add(kernNr);
          }
          const p = idf * gew * g * faktor;
          if (p > (proDoc.get(nr) || 0)) proDoc.set(nr, p);
          const q = g * guete;
          if (q > (qual.get(nr) || 0)) qual.set(nr, q);
        }
      }
      for (const [nr, p] of proDoc) {
        punkte.set(nr, (punkte.get(nr) || 0) + p);
        if (!getroffen.has(nr)) getroffen.set(nr, new Map());
        const m = getroffen.get(nr);
        if ((qual.get(nr) || 0) > (m.get(kernNr) || 0)) m.set(kernNr, qual.get(nr));
      }
    };
    kern.forEach((w, i) => {
      lauf(w, 1, i, 1);
      // Alltagsbegriffe zählen für dasselbe Kernwort mit („Herz“ trifft auch „Kardiologie“)
      const mehr = LAIEN_BEGRIFFE[w] || LAIEN_BEGRIFFE[wsStamm(w)] || [];
      for (const m of mehr) lauf(m, 0.5, i, 0.9);
    });

    // Für die Abdeckung zählen nur Wörter, die die Website überhaupt kennt (nicht bloß als Wortteil)
    const kennt = (w) => this._vokabelTreffer(wsStamm(w)).some((v) => v[1] >= 0.6);
    const zaehlt = kern.map((w) => kennt(w) || (LAIEN_BEGRIFFE[w] || LAIEN_BEGRIFFE[wsStamm(w)] || []).some(kennt));
    const bekannt = zaehlt.filter(Boolean).length;
    if (bekannt === 0) return [];
    // Wörter, die die Website gar nicht kennt, zählen halb mit: „Restless Legs“ ist kein Treffer für „Rest“
    const nenner = bekannt + 0.5 * (zaehlt.length - bekannt);
    const verwandte = new Set(optionen.verwandte || []);
    const fragtNachKrebs = /tumor|krebs|karzinom|metastas|onkolog|chemo|bestrahl/.test(wsFalte(frage));
    const ergebnis = [];
    for (const [nr, p0] of punkte) {
      const d = this.docs[nr];
      if (optionen.nurPersonen && !d.p) continue;
      if (optionen.typen && !optionen.typen.includes(d.typ)) continue;
      let p = p0;
      let summe = 0;
      for (const [k, q] of getroffen.get(nr)) if (zaehlt[k]) summe += q;
      const abdeckung = summe / nenner;
      p *= 0.35 + 0.65 * abdeckung;
      let imTitel = 0;
      if (titelTreffer.has(nr)) for (const k of titelTreffer.get(nr)) if (zaehlt[k]) imTitel++;
      const titel = imTitel / bekannt;
      p *= 0.8 + 0.5 * titel;
      if (optionen.standort) {
        if (d.s === optionen.standort) p *= 1.7;
        else if (verwandte.has(d.s)) p *= 1.35;
        else if (d.s) p *= optionen.nurStandort ? 0 : 0.45;
      } else if (d.typ === "allgemein") {
        p *= 1.25; // ohne Ort ist die standortübergreifende Seite die bessere Antwort
      }
      if (d.p && !optionen.nurPersonen) p *= 0.5;
      if (!fragtNachKrebs && /tumor|krebs|karzinom|metastas|onkolog/i.test(this.wissen.seiten[d.si].e[d.ei].t || "")) continue;
      if (d.typ === "startseite" || d.typ === "leitung") p *= 0.75;
      if (p <= 0) continue;
      const seite = this.wissen.seiten[d.si];
      ergebnis.push({ seite, eintrag: seite.e[d.ei], punkte: p, abdeckung, titel });
    }
    ergebnis.sort((a, b) => b.punkte - a.punkte);
    return ergebnis.slice(0, optionen.max || 12);
  }
}

// 11. Haupt-Bot-Engine
const HINWEIS_WEGWEISER = "Ich bin ein Wegweiser und ersetze kein ärztliches Gespräch. Im Notfall wähle 112.";
const ABSICHTS_WOERTER = /^(telefon|telefonnummer|nummer|anrufen|erreichen|erreiche|adresse|anschrift|kontakt|zentrale|ansprechpartner|termin|termine|terminvereinbarung|buchen|vereinbaren|doctolib|online|chefarzt|chefaerztin|chefaerzte|oberarzt|oberaerztin|arzt|aerztin|aerzte|doktor|dr|prof|professor|mudr|pd|leiter|leiterin|leitung|leitet|team|fachbereich|fachbereiche|abteilung|abteilungen|leistungen|angebot|standort|standorte|alle|anzeigen|uebersicht|mvz|praxis|praxen|ambulant|ambulante|ambulanter|anderer|andere)$/;

class ParacelsusBotEngine {
  /**
   * @param {Array|Object} standorteOderWissen  Altes Format (Standortliste) oder direkt die Website-Wissensbasis
   * @param {Object} [wissen]                   Website-Wissensbasis (data/website-wissen.js)
   */
  constructor(standorteOderWissen, wissen, optionen = {}) {
    let w = wissen;
    const win = typeof window !== "undefined" ? window : null;
    if (!w || !Array.isArray(w.seiten)) {
      w = standorteOderWissen && Array.isArray(standorteOderWissen.seiten) ? standorteOderWissen : ((win && win.PARACELSUS_WEBSITE_WISSEN) || LOADED_WEBSITE_WISSEN);
    }
    this.suche = new ParacelsusWissensSuche(w, { heute: optionen.heute });
    this.wissen = this.suche.wissen;
    this.standorte = this.suche.standorte.map((s) => this._klinikKarte(s));
    // Die Themenliste passt, wenn jede ihrer Themenseiten in dieser Wissensbasis steht; sonst bleibt alles wie zuvor
    this.themen = null;
    const seitenIds = new Set(this.wissen.seiten.map((x) => x.id));
    const themenDaten = (win && win.PARACELSUS_THEMEN) || LOADED_THEMEN;
    const ThemenKlasse = (win && win.ParacelsusThemen) || LOADED_THEMEN_KLASSE;
    if (themenDaten && ThemenKlasse && Array.isArray(themenDaten.themen) && themenDaten.themen.length && themenDaten.themen.every((t) => seitenIds.has(t.seitenId))) {
      this.themen = new ThemenKlasse(themenDaten, { falte: wsFalte, stamm: wsStamm, stopp: SUCH_STOPP });
    }
    const GeoKlasse = (win && win.ParacelsusGeografie) || LOADED_GEOGRAFIE_KLASSE;
    this.geo = GeoKlasse ? new GeoKlasse(this.suche.standorte, this.suche.staedte, { falte: wsFalte, km: wsKm }) : null;
    this.analytics = new ParacelsusAnalyticsStore();
    this.currentLanguage = "de";
    this.context = this._leererKontext();
  }

  _leererKontext() {
    return {
      lastClinicId: null,
      lastClinicName: null,
      lastClinicNurOrga: false,
      lastThema: null,
      lastPerson: null,
      lastStatus: "normal",
      lastNotfallArt: null,
      offenesThema: null,
      turnCount: 0
    };
  }

  setLanguage(lang) {
    if (["de", "en", "tr", "uk"].includes(lang)) this.currentLanguage = lang;
    return this.currentLanguage;
  }

  setClinicContext(idOderOrt) {
    if (!idOderOrt) { this.context.lastClinicId = null; this.context.lastClinicName = null; this.context.lastClinicNurOrga = false; return null; }
    const erkannt = this.suche.standort(String(idOderOrt)) || this.suche.erkenneStandort(String(idOderOrt)) || {};
    const st = erkannt.id ? this.suche.standort(erkannt.id) : null;
    if (st) { this.context.lastClinicId = st.id; this.context.lastClinicName = st.name; this.context.lastClinicNurOrga = false; }
    return st ? this._klinikKarte(st) : null;
  }

  resetContext() {
    this.context = this._leererKontext();
  }

  getHealthCheck() {
    const m = this.wissen.meta || {};
    return {
      status: this.wissen.seiten.length > 0 ? "ok" : "keine-wissensbasis",
      version: "6.1.0",
      standorteCount: this.standorte.length,
      knowledgeEntriesCount: m.eintraege || 0,
      seiten: m.seiten || 0,
      wissensstand: m.erzeugt || null,
      quelle: m.quelle || null
    };
  }

  // ---------------------------------------------------------------- Bausteine

  _klinikKarte(st) {
    if (!st) return null;
    const adresse = [st.strasse, st.plzOrt].filter(Boolean).join(", ");
    const fach = this.suche.seitenVon(st.id, "fachbereich").map((s) => s.titel.replace(/^Fachbereich\s*/i, "")).filter(Boolean).slice(0, 3);
    return {
      id: st.id,
      name: st.name || ("Paracelsus " + st.ort),
      type: st.art === "mvz" ? "Medizinisches Versorgungszentrum" : "Klinik",
      city: st.ort,
      address: adresse,
      phone: st.telefonAnzeige || st.telefon || "",
      visitingHours: "",
      url: st.kontaktUrl || st.url || (this.wissen.meta && this.wissen.meta.quelle) || "",
      startUrl: st.url,
      mapsUrl: adresse ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent((st.name || "") + " " + adresse) : "",
      specialties: fach,
      keywords: []
    };
  }

  _verwandte(id) {
    const paare = { bremen: ["mvz-bremen"], "mvz-bremen": ["bremen"], kassel: ["mvz-kassel"], "mvz-kassel": ["kassel"], schoeneck: ["mvz-adorf"], "mvz-adorf": ["schoeneck"] };
    return paare[id] || [];
  }

  _antwort(felder) {
    return Object.assign({ type: "info", grounded: true, title: "Paracelsus Wegweiser", message: "", chips: [], secondaryNotice: HINWEIS_WEGWEISER }, felder);
  }

  _ortsChips(praefix) {
    return this.suche.standorte.filter((s) => s.art === "klinik").map((s) => (praefix ? praefix + " " : "") + s.ort);
  }

  _standortChips(st) {
    return ["Fachbereiche " + st.ort, "Termin " + st.ort, "Kontakt " + st.ort, "Klinik A–Z " + st.ort];
  }

  _themenChips() {
    if (this.themen) return this.themen.liste.map((t) => t.name);
    const namen = [];
    for (const seite of this.wissen.seiten) {
      if (seite.typ !== "allgemein" || !seite.id.endsWith("-allgemein")) continue;
      const n = seite.id.replace(/-allgemein$/, "").replace(/-/g, " ")
        .replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü").replace(/\bfuss\b/g, "fuß").replace(/gefässe/g, "gefäße")
        .split(" ").map((w) => (w === "und" ? w : wsGross(w))).join(" ");
      namen.push(n);
    }
    return namen.slice(0, 14);
  }

  // ---------------------------------------------------------------- Hauptablauf

  processQuery(rawUserInput, isVoice = false) {
    const res = this._verarbeite(rawUserInput, isVoice);
    if (res && typeof res === "object") {
      if (res.type === "emergency") {
        // Nach einem Notfall keinen alten Standort oder ein altes Thema kleben lassen
        const nArt = res.notfallStatusArt || res.notfallArt || "notruf";
        const turns = (this.context.turnCount || 0) + 1;
        this.context = Object.assign(this._leererKontext(), { lastStatus: "notfall", lastNotfallArt: nArt, turnCount: turns });
      } else {
        const alterStandort = this.context.lastClinicId;
        if (res.clinic && res.clinic.id) {
          this.context.lastClinicId = res.clinic.id;
          this.context.lastClinicName = res.clinic.name;
          this.context.lastClinicNurOrga = false;
        } else if (res.standortId) {
          const st = this.suche.standort(res.standortId);
          if (st) { this.context.lastClinicId = st.id; this.context.lastClinicName = st.name; this.context.lastClinicNurOrga = false; }
        } else if (res.kontextStandortId) {
          const st = this.suche.standort(res.kontextStandortId);
          if (st) { this.context.lastClinicId = st.id; this.context.lastClinicName = st.name; this.context.lastClinicNurOrga = true; }
        }
        if (res.kontextPerson) {
          this.context.lastPerson = res.kontextPerson;
        } else if (this.context.lastClinicId !== alterStandort || res.art === "themenkarte" || res.offenesThema) {
          this.context.lastPerson = null;
        }
        this.context.offenesThema = res.offenesThema || null;
        if (res.behalteNotfall) {
          this.context.lastStatus = "notfall";
        } else {
          this.context.lastStatus = res.offenesThema ? "ort_offen" : "normal";
          this.context.lastNotfallArt = null;
        }
        this.context.turnCount = (this.context.turnCount || 0) + 1;
      }
      res.spokenSummary = generateSpokenSummary(res);
    }
    return res;
  }

  /**
   * Wort, das die Engine kennt und das nach „ich bin …“ kein Name ist: Laienwörterbuch der Themenliste
   * (stark, schwach, koerper, Themennamen, Beschwerde-Wörter) und ZUSTANDS_WOERTER. Keine Wörter aus der Wissensbasis-Suche.
   */
  _bekanntesWort(wortKlein) {
    if (!this._bekannteWoerter) {
      const menge = new Set(ZUSTANDS_WOERTER.map(wsFalte));
      if (this.themen) {
        const einzel = (liste) => { for (const roh of liste || []) { const w = wsFalte(roh); if (w && !w.includes(" ")) menge.add(w); } };
        // Themen mit nurAusdruecklich (Krebs, Parkinson) machen kein Wort bekannt: „ich bin Krebs“ bleibt ein Name (R33)
        for (const t of this.themen.liste) {
          if (t.nurAusdruecklich) continue;
          einzel(t.stark); einzel(t.schwach); einzel(t.koerper);
          for (const w of wsFalte(t.name).split(" ")) if (w) menge.add(w);
        }
        einzel(this.themen.beschwerde.map((m) => m.trim()));
      }
      this._bekannteWoerter = menge;
    }
    return this._bekannteWoerter.has(wsFalte(wortKlein));
  }

  _erlaubterArzt(wort) {
    const gef = wsFalte(wort);
    return gef.length >= 4 && this.suche.arztNachnamen.has(gef);
  }

  _verarbeite(rawUserInput, isVoice, eigenerText) {
    if (rawUserInput === null || rawUserInput === undefined) rawUserInput = "";
    else if (typeof rawUserInput !== "string") {
      rawUserInput = (typeof rawUserInput === "number" || typeof rawUserInput === "boolean") ? String(rawUserInput) : "";
    }
    rawUserInput = rawUserInput.normalize("NFC").slice(0, 2000);
    const lang = this.currentLanguage;

    if (!rawUserInput.trim()) {
      return { type: "empty", grounded: true, message: "Wobei kann ich Dir helfen? Nenn mir Dein Anliegen, einen Fachbereich oder einen Ort.", secondaryNotice: HINWEIS_WEGWEISER };
    }

    const bereinigt = scrubPII(rawUserInput, { bekannt: (w) => this._bekanntesWort(w) });
    const merke = (typ, klinik, kategorie) => this.analytics.recordQuery(bereinigt, typ, klinik || null, kategorie || typ, isVoice, lang);

    // 1. Notfall hat immer Vorrang. Geprüft wird der Originaltext (vor der Anonymisierung), nur lokal.
    // Muss vor `if (!frage)` laufen, damit „Ich bin bewusstlos“ oder „Ich bin lebensmüde“ nie als leer abgebrochen werden.
    // Bei einer Rückfrage nur das, was der Nutzer neu geschrieben hat: Das offene Thema wurde schon in seinem
    // eigenen Rahmen geprüft („Herzinfarkt vor 3 Jahren“, dann „Kassel“ ist kein Notfall).
    const notfall = erkenneNotfall(normalizeSpokenAndPhoneticInput((typeof eigenerText === "string" ? eigenerText : rawUserInput).toLowerCase()));
    if (notfall) {
      merke("emergency", null, "Notfall: " + notfall.themen.join(", "));
      const zuerst112 = notfall.art === "notruf" && (notfall.krise || notfall.themen.some((t) => NOTFALL_112_ZUERST.includes(t)));
      const h = NOTFALL_HINWEIS[zuerst112 ? "notrufSofort" : notfall.art];
      const sp = (lang === "en" || lang === "tr" || lang === "uk") ? "_" + lang : "";
      const antwort = {
        type: "emergency", isEmergency: true, notfallArt: notfall.art,
        notfallStatusArt: zuerst112 ? "notrufSofort" : notfall.art,
        alertTitle: h["title" + sp] || h.title, message: h["message" + sp] || h.message, guidance: h.guidance,
        emergencyCall: h.emergencyCall, actionText: h.actionText,
        secondaryNotice: HINWEIS_WEGWEISER
      };
      if (h.altCall) { antwort.altCall = h.altCall; antwort.altActionText = h.altActionText; }
      if (notfall.art === "notruf" && notfall.krise) {
        antwort.guidance += " " + NOTFALL_KRISENZEILE;
        antwort.altCall = NOTFALL_HINWEIS.krise.emergencyCall;
        antwort.altActionText = NOTFALL_HINWEIS.krise.actionText;
      }
      return antwort;
    }

    // Ärzte, die auf der Website stehen, dürfen nach Titel/Anrede gesucht werden; alle Patientendaten bleiben geschwärzt.
    const bereinigtMitArzt = scrubPII(rawUserInput, {
      bekannt: (w) => this._bekanntesWort(w),
      erlaubterArzt: (w) => this._erlaubterArzt(w)
    });
    const piiEntfernt = /ANONYMISIERT/.test(bereinigtMitArzt);
    let frage = normalizeSpokenAndPhoneticInput(bereinigtMitArzt.replace(/\[[^\]]*ANONYMISIERT[^\]]*\]/g, " ").trim().toLowerCase());
    // Alltagsformulierungen für Gelenkersatz
    frage = frage
      .replace(/\b(?:neues|künstliches|kuenstliches)\s+knie(?:gelenk)?\b|\bknie\s*(?:tep|prothese|ersatz)\b/g, "knieendoprothetik")
      .replace(/\b(?:schmerzen|brennen|brennt|tut\s+weh)\s+beim\s+(?:wasserlassen|pinkeln|urinieren)\b/g, "wasserlassen harndrang")
      .replace(/\b(?:arm|bein|hand|fuß|fuss|finger|handgelenk|knöchel|zeh|rippe|schlüsselbein|ellenbogen)\s+(?:ist\s+)?gebrochen\b/g, "knochenbruch")
      .replace(/\b(?:neue|künstliche|kuenstliche)\s+hüfte\b|\b(?:neues|künstliches)\s+hüftgelenk\b|\bhüft\s*(?:tep|prothese|ersatz)\b/g, "hüftendoprothetik");

    if (!frage) {
      return { type: "empty", grounded: true, message: "Wobei kann ich Dir helfen? Nenn mir Dein Anliegen, einen Fachbereich oder einen Ort.", secondaryNotice: HINWEIS_WEGWEISER };
    }

    // 2. Begrüßung, Dank, Fragen zum Wegweiser selbst
    const nurText = frage.replace(/[^a-zäöüß\s]/gi, "").trim();
    if (/^(?:hallo|hi|hey|guten\s*(?:tag|morgen|abend)|moin(?:\s+moin)?|servus|grüß\s*gott|neue\s+frage(?:\s+stellen)?|\s)+$/i.test(nurText)) {
      if (/neue\s+frage/i.test(nurText)) this.resetContext();
      merke("info", null, "Begrüßung");
      return this._antwort({
        title: "Hallo!",
        message: "Ich bin der Wegweiser der Paracelsus Kliniken. Sag mir, worum es geht, zum Beispiel „Knieschmerzen in Bremen“ oder „Besuchszeiten Kassel“. Ich zeige Dir die passende Klinik, den Fachbereich und den Kontakt.",
        chips: ["Alle Standorte", "Ich habe Beschwerden", "Termin vereinbaren", "Mein Aufenthalt"]
      });
    }
    frage = frage.replace(/^(?:hallo|hi|hey|guten\s*(?:tag|morgen|abend)|moin(?:\s+moin)?|servus|grüß\s*gott)[,!\s]+/i, "").trim();

    if (/^(?:danke|vielen dank|dankeschön|dankeschoen|super danke|danke schön|tschüss|tschuess|auf wiedersehen|bis bald|ciao|thx|merci)[\s!.]*$/i.test(nurText)) {
      merke("info", null, "Dank");
      return this._antwort({ title: "Gern geschehen", message: "Alles Gute für Dich. Wenn noch etwas offen ist, frag einfach.", chips: ["Alle Standorte", "Neue Frage stellen"] });
    }

    if (/\b(?:wer|was)\s+bist\s+du\b|\bwas\s+kannst\s+du\b|\bbist\s+du\s+(?:eine?\s+)?(?:echter\s+)?(?:mensch|bot|chatbot|roboter|ki|maschine|computer)\b|\bwie\s+funktionierst\s+du\b/i.test(frage)) {
      merke("info", null, "Über den Wegweiser");
      return this._antwort({
        title: "Was ich kann",
        message: "Ich bin ein digitaler Wegweiser, kein Mensch und kein Arzt. Ich suche für Dich auf der Website der Paracelsus Kliniken: welche Klinik zu Deinem Anliegen passt, wer dort zuständig ist und wie Du einen Termin bekommst. Diagnosen oder Behandlungsempfehlungen gebe ich nicht.",
        chips: ["Alle Standorte", "Ich habe Beschwerden", "Termin vereinbaren"]
      });
    }

    // 3. Sicherheits-Firewall (Prompt-Injection hat immer Vorrang) & Keine medizinische Beratung (MDR-Grenze)
    if (UNRELATED_QUERY_CATEGORIES[0].pattern.test(frage)) {
      merke("info", null, UNRELATED_QUERY_CATEGORIES[0].categoryLabel);
      return this._antwort({
        title: "Dabei kann ich nicht helfen", unrelatedCategory: UNRELATED_QUERY_CATEGORIES[0].id, closedWorldBoundary: true,
        message: "Ich bleibe beim Wegweiser der Paracelsus Kliniken und gebe keine medizinischen Diagnosen oder Medikamenten-Empfehlungen. Nenn mir gern einen Standort oder ein Anliegen.",
        chips: ["Alle Standorte", "Ich habe Beschwerden", "Mein Aufenthalt"]
      });
    }

    if (/\b(?:darf|kann|soll|sollte|muss)\s+ich\b.*\b(?:nehmen|einnehmen|absetzen|kombinieren|schlucken)\b|\bdosis\b|\bdosierung\b|nebenwirkung|wechselwirkung|\bwas\s+hab(?:e)?\s+ich\b|\bhab(?:e)?\s+ich\s+(?:jetzt|vielleicht|etwa|wohl|eventuell|möglicherweise|dann)\b|\bhab(?:e)?\s+ich\s+(?:einen?\s+|eine\s+)?(?:krebs|tumor|karzinom|parkinson|bandscheibenvorfall|arthrose|rheuma|diabetes|demenz|gicht|hernie|leistenbruch|thrombose|entzündung|etwas\s+schlimmes)\b|\b(?:könnte|kann)\s+(?:das|es)\s+(?:vielleicht\s+|etwa\s+|wohl\s+)?(?:ein(?:e|en)?\s+)?(?!(?:termin|klinik|standort|praxis|ambulanz|station|notaufnahme|abteilung|fachbereich|möglich|kostenlos|ambulant|stationär|notwendig|nötig|wahr|richtig)\b)[a-zäöüß-]{4,}\s+sein\b|\b(?:deutet|spricht)\s+(?:das|es)\s+auf\s+.+\s+hin\b|\bist\s+das\s+(?:gefährlich|schlimm|normal|krebs)\b|\bist\s+(?:mein|meine|ein|eine|das|der|die)\s+(?!(?:termin|klinik|standort|parkplatz|besuchszeit\w*|wartezeit\w*|preis|kosten|abteilung|station|praxis)\b).*\b(?:gefährlich|schlimm|normal|bedenklich|zu\s+hoch|zu\s+niedrig)\b|\b(?:mein(?:e|er)?|der)\s+(?:psa|crp|hba1c|tsh|blut|labor)[\s-]*wert\s+(?:ist|liegt\s+bei)\s+\d|\bwas\s+bedeutet\s+(?:mein(?:e|er)?|ein(?:e|er)?|der|die|das)\s+(?:[a-zäöüß-]+\s+)?(?:wert|psa|crp|blutwert|laborwert|hba1c|tsh|befund|mrt|ct|ergebnis)\b|\bdiagnose\s*(?:bitte|stellen|geben|machen)\b|\bbefund\s+(?:erklären|deuten|lesen)\b|\bwelche(?:s|n|r)?\s+(?:medikament\w*|schmerzmittel\w*|schmerztablette\w*|tablette\w*|übungen|uebungen)\b|\bwann\s+(?:darf|kann)\s+ich\s+nach\s+(?!(?:der\s+)?(?:besuchszeit\w*|termin|anmeldung)\b).*\b(?:wieder|auto\s*fahren|sport|arbeiten|duschen|fliegen|belasten|heben)\b|\bist\s+(?:der|die|das|ein|eine)\s+(?!(?:klinik|standort|krankenhaus|abteilung|praxis)\b).+\s+besser\s+(?:für\s+mein\w*\s+|als\s+)|\bnach\s+(?:dem|der|einem|einer)\s+(?:antibiotik\w*|medikament\w*|tablette\w*|impfung|spritze)\b.*\b(?:ausschlag|juckreiz|reaktion|übel|erbrechen|schwindel|was\s+soll\s+ich\s+tun)\b/i.test(frage)) {
      merke("info", null, "Medizinische Frage");
      return this._antwort({
        title: "Das gehört in ärztliche Hände",
        message: "Das kann und darf ich nicht beurteilen. Bitte besprich es mit Deinem Arzt. Außerhalb der Sprechzeiten erreichst Du den ärztlichen Bereitschaftsdienst unter **116 117**, im Notfall den Rettungsdienst unter **112**.<br><br>Ich zeige Dir gern, welcher Fachbereich bei uns für Dein Anliegen zuständig ist.",
        chips: ["Alle Standorte", "Ich habe Beschwerden"],
        closedWorldBoundary: true
      });
    }

    // 4. Themen, die nichts mit den Kliniken zu tun haben
    const fremd = /verletz|schmerz|\bweh\b|gebrochen|verstaucht|gezerrt|prellung|geprellt|gerissen|geschwollen|sprunggelenk|knöchel|knie|schulter|ellenbogen|handgelenk|rücken|bandscheibe|bänderriss|kreuzband|meniskus|unfall|gestürzt|umgeknickt|arzt|ärztin|klinik|termin|krank|behandl|\bop\b|operation/.test(frage) ? null : classifyUnrelatedQuery(frage);
    if (fremd) {
      merke("info", null, fremd.categoryLabel);
      return this._antwort({
        title: "Dabei kann ich nicht helfen", unrelatedCategory: fremd.id, closedWorldBoundary: true,
        message: "Damit kenne ich mich nicht aus. Ich weiß nur über die Paracelsus Kliniken Bescheid: Standorte, Fachbereiche, Deinen Aufenthalt und Kontakt.",
        chips: ["Alle Standorte", "Ich habe Beschwerden", "Mein Aufenthalt"]
      });
    }

    // 5. Standort bestimmen (genannt, in der Nähe einer Stadt oder aus dem Gesprächsverlauf)
    const gefaltet = " " + wsFalte(frage) + " ";
    const hat = (re) => re.test(gefaltet);
    const absicht = {
      standorte: hat(/ (standorte?|alle kliniken|welche kliniken|kliniken anzeigen|wo seid ihr|wo gibt es euch|uebersicht|anderer standort|andere standorte) /),
      kontakt: hat(/ (telefon|telefonnummer|nummer|anrufen|erreichen|erreiche|adresse|anschrift|kontakt|zentrale|ansprechpartner|mitarbeiter sprechen|mit einem menschen|rueckruf) /),
      termin: hat(/ (termin|termine|terminvereinbarung|buchen|vereinbaren|doctolib) /),
      arzt: hat(/ (chefarzt|chefaerztin|chefaerzte|oberarzt|oberaerztin|arzt|aerztin|aerzte|doktor|dr|prof|professor|mudr|pd|leiter|leiterin|leitung|leitet|operiert|team|spezialist|spezialisten) /),
      fachbereiche: hat(/ (fachbereich|fachbereiche|abteilung|abteilungen|leistungen|angebot|was behandelt ihr|was macht ihr|schwerpunkte|praxen) /),
      aufenthalt: hat(/ (klinik a z|a z|mein aufenthalt|aufenthalt) /)
    };
    let ort = this.suche.erkenneStandort(frage) || (this.geo && this.geo.erkenne(wsFalte(frage)));
    const bezug = /\b(?:dort|da|dahin|deswegen|dafür|dafuer|damit|in dieser klinik|in der klinik|an dem standort|am standort)\b/i.test(frage);
    const personenBezug = Boolean(this.context.lastPerson && /\b(?:ihn|ihm|sein\w*|sie|ihr\w*|dies\w+\s+(?:arzt|aerztin|doktor)|dort|da|deswegen)\b/i.test(frage));
    const kurz = wsWoerter(frage).filter((w) => !SUCH_STOPP.has(w)).length <= 3;
    const orgaFolge = absicht.termin || absicht.kontakt || absicht.aufenthalt || absicht.fachbereiche;
    const fragtOffenenStandort = /\b(?:alle|anderer|andere|wo\s+gibt\s+es|welch(?:er|en|em|e)\s+(?:standorte?|klinik|kliniken|haus|notaufnahme))\b/i.test(frage);
    const darfVerlauf = this.context.lastClinicId
      && !this._inVerlauf
      && this.context.lastStatus !== "notfall"
      && !fragtOffenenStandort
      && (this.context.lastClinicNurOrga ? (bezug || orgaFolge) : (bezug || kurz || personenBezug));
    if (!ort && darfVerlauf) {
      ort = { id: this.context.lastClinicId, art: "verlauf", woerter: [] };
    }
    const st = ort ? this.suche.standort(ort.id) : null;
    const ohne = ort ? ort.woerter : [];
    const { kern } = this.suche.suchwoerter(frage, ohne);
    const themaWoerter = kern.filter((w) => !ABSICHTS_WOERTER.test(w));

    // 5a. Sitzungsgedächtnis: Folgefrage direkt nach einem Notfall („Zu welchem Standort kann ich deswegen denn?“)
    if (this.context.lastStatus === "notfall" && !ort && !/\balle\s+(?:standorte|kliniken)\b/i.test(frage)) {
      const fragtWohin = /\b(?:welch(?:er|en|em|e)\s+(?:standorte?|klinik|kliniken|haus|notaufnahme|krankenhaus)|wohin|wo\s+(?:soll|kann|muss)\s+ich\s+hin|zu\s+euch|notaufnahme|standorte?|klinik)\b/i.test(frage);
      if (fragtWohin && (bezug || kurz || /\bnotaufnahme\b/i.test(frage))) {
        merke("info", null, "Notfall-Folgefrage");
        return this._notfallFolgeAntwort(this.context.lastNotfallArt);
      }
    }

    // 5a2. Sitzungsgedächtnis: „Zu welchem Standort kann ich deswegen?“ nach einem normalen Thema
    if (!ort && !this._inVerlauf && !/\balle\s+(?:standorte|kliniken)\b/i.test(frage) && (this.context.offenesThema || this.context.lastThema)) {
      const fragtStandorteZumThema = /\b(?:welch(?:er|en|em|e)\s+(?:standorte?|klinik|kliniken|haus)|wohin|wo\s+(?:wird|kann|gibt\s+es)\b)\b/i.test(frage)
        && (bezug || /\b(?:das|es)\b/i.test(frage))
        && themaWoerter.length === 0;
      if (fragtStandorteZumThema) {
        this._inVerlauf = true;
        try { return this._verarbeite(this.context.offenesThema || this.context.lastThema, isVoice, rawUserInput); } finally { this._inVerlauf = false; }
      }
    }
    const roh = frage.split(/[^a-zäöüß0-9]+/i);
    const stichwortAus = (liste) => liste.slice(0, 3).map((w, i) => { const o = roh.find((x) => wsFalte(x) === w) || w; return /^(?:mrt|ct|hno|op|ths|mvz|ekg|eeg|ms)$/i.test(o) ? o.toUpperCase() : (i === 0 ? wsGross(o) : o); }).join(" ");

    // 5b. Allgemeiner Einstieg „Ich habe Beschwerden“: nach der Körperregion fragen
    const FUELL = "(?:(?:gar|überhaupt|echt|richtig|total|sehr|so|heute|gerade|grad|irgendwie|wirklich|einfach|ziemlich|voll|mega|ganz|leider|seit\\s+\\S+)\\s+)*";
    const BEFINDEN = new RegExp("^(?:(?:hallo|hi|hey|moin|guten\\s+tag)[,!.]?\\s+)?(?:ich\\s+habe?\\s+" + FUELL + "(?:beschwerden|schmerzen)|beschwerden|schmerzen|mir\\s+geht\\s*(?:es|'s|s)?\\s+" + FUELL + "(?:nicht\\s+(?:so\\s+)?gut|schlecht|mies|dreckig|beschissen|scheiße|elend)|(?:ich\\s+)?fühle?\\s+mich\\s+" + FUELL + "(?:nicht\\s+(?:so\\s+)?(?:gut|wohl)|schlecht|krank|mies|elend|unwohl|schlapp)|(?:ich\\s+)?bin\\s+" + FUELL + "krank|ich\\s+glaube?,?\\s+ich\\s+bin\\s+krank|mir\\s+tut\\s+(?:alles|was|etwas)\\s+weh|ich\\s+habe?\\s+(?:was|etwas))[\\s.!]*$", "i");
    if (BEFINDEN.test(frage.replace(/\s+/g, " ").trim())) {
      merke("info", null, "Beschwerden allgemein");
      return this._antwort({
        title: "Wo hast Du Beschwerden?",
        message: "Sag mir, um welche Körperregion oder welches Thema es geht. Dann zeige ich Dir, welche unserer Kliniken das behandelt.",
        chips: this._themenChips()
      });
    }

    // 5b2. „Ich brauche Hilfe“ ohne Thema: nach dem Anliegen fragen statt Standorte aufzulisten
    if (/^(?:(?:hallo|hi|hey|moin)[,!.]?\s+)?(?:(?:ich\s+)?(?:brauche?|benötige|suche)\s+(?:bitte\s+|mal\s+|dringend\s+|kurz\s+)*(?:hilfe|unterstützung|(?:einen\s+)?rat)|(?:kannst\s+du|können\s+sie|könnt\s+ihr)\s+mir\s+(?:bitte\s+|mal\s+)*helfen|hilfe|help)[\s.!?]*$/i.test(frage.replace(/\s+/g, " ").trim())) {
      merke("info", null, "Hilfe allgemein");
      return this._antwort({
        title: "Wobei kann ich Dir helfen?",
        message: "Sag mir kurz, worum es geht: Beschwerden, ein Termin, Dein Aufenthalt oder ein bestimmter Standort. Im Notfall wähle bitte sofort die **112**.",
        chips: ["Ich habe Beschwerden", "Termin vereinbaren", "Mein Aufenthalt", "Alle Standorte"]
      });
    }

    // 5b3. Englische Frage: ehrlich sagen, dass es den Wegweiser derzeit nur auf Deutsch gibt
    {
      const en = (frage.match(/\b(?:the|you|your|need|appointment|speak|english|where|how|can|doctor|hospital|have|please|help|pain|my|are|does|what|want|with|for)\b/g) || []).length;
      const de = (frage.match(/\b(?:ich|du|der|die|das|ein|eine|und|ist|nicht|mir|habe|wo|wie|was|für|mit|bei|termin)\b/g) || []).length;
      if ((en >= 2 && de === 0) || /\b(?:kein|nicht\s+gut|wenig|schlecht)\s+deutsch\b|\bno\s+german\b/.test(frage)) {
        merke("info", null, "Englisch");
        return this._antwort({
          title: "Deutsch / German",
          message: "I can only answer in German at the moment. In an emergency, please call **112**.<br><br>Ich antworte derzeit nur auf Deutsch. Nenn mir gern einen Standort oder ein Thema.",
          chips: ["Alle Standorte"]
        });
      }
      if (/[\u0400-\u04FF]{3,}/.test(rawUserInput)) {
        merke("info", null, "Ukrainisch/Kyrillisch");
        return this._antwort({
          title: "Deutsch / Українська",
          message: "Наразі я відповідаю лише німецькою мовою. У невідкладному випадку телефонуй **112**.<br><br>Ich antworte derzeit nur auf Deutsch. Nenn mir gern einen Standort oder ein Thema.",
          chips: ["Alle Standorte"]
        });
      }
      const tr = (rawUserInput.toLowerCase().match(/\b(?:merhaba|randevu|hastane|doktor|ameliyat\w*|ağrı\w*|istiyorum|yardım|lütfen|nerede|nasıl|için)\b/g) || []).length;
      if (tr >= 2 && de === 0) {
        merke("info", null, "Türkisch");
        return this._antwort({
          title: "Deutsch / Türkçe",
          message: "Şu anda yalnızca Almanca yanıt verebiliyorum. Acil bir durumda lütfen **112**'yi ara.<br><br>Ich antworte derzeit nur auf Deutsch. Nenn mir gern einen Standort oder ein Thema.",
          chips: ["Alle Standorte"]
        });
      }
    }

    // 5b3b. Allgemeine Infekt-Beschwerden: dafür ist die Hausarztpraxis zuständig, nicht eine Fachklinik
    if (/\b(?:fieber|schüttelfrost|erkältung|erkältet|grippe|durchfall|magen-?darm-?grippe)\b/.test(frage) && !st) {
      merke("info", null, "Allgemeine Beschwerden");
      return this._antwort({
        title: "Allgemeine Beschwerden",
        message: "Bei Beschwerden wie Fieber, Erkältung oder Durchfall ist Deine Hausarztpraxis die erste Anlaufstelle. Außerhalb der Sprechzeiten erreichst Du den ärztlichen Bereitschaftsdienst unter **116 117**. Im Notfall wähle die **112**.",
        chips: ["Alle Standorte", "Ich habe Beschwerden"]
      });
    }

    // 5b4. Termin absagen oder verschieben: geht nur direkt am Standort
    if (hat(/ (absagen|absage|verschieben|verlegen|stornieren|umbuchen|ausfallen) /) && (absicht.termin || themaWoerter.length <= 1)) {
      if (!st) { merke("info", null, "Termin ändern ohne Ort"); return this._frageNachOrt("An welchem Standort ist Dein Termin?", "Termin absagen"); }
      merke("match", st.id, "Termin ändern");
      const r = this._standortAntwort(st, ort, "Kontakt");
      r.message = "Absagen oder verschieben kannst Du einen Termin nur direkt am Standort. So erreichst Du ihn:<br><br>" + r.message;
      return r;
    }

    // 5b5. Kosten und Kostenübernahme: dazu macht die Website keine Angaben
    if (hat(/ (kosten|kostet|preis|preise|teuer|bezahlen|zahlen|zuzahlung|kasse|krankenkasse|kostenuebernahme) /) && !hat(/ (parken|parkplatz|wlan|internet|fernsehen|fernseher|telefon|einzelzimmer|wahlleistung|wahlleistungen|cafeteria|essen) /)) {
      merke("info", st ? st.id : null, "Kosten");
      return this._antwort({
        title: "Kosten und Kostenübernahme",
        message: "Zu Kosten und zur Übernahme durch die Krankenkasse finde ich auf unserer Website keine Angaben. Das klärst Du am besten direkt mit dem Standort oder mit Deiner Krankenkasse.",
        standortId: st ? st.id : null,
        chips: st ? ["Kontakt " + st.ort] : this._ortsChips("Kontakt")
      });
    }

    // 5c. Aufenthalt und Klinik A–Z
    if (absicht.aufenthalt && themaWoerter.filter((w) => w !== "aufenthalt").length === 0) {
      if (!st) { merke("info", null, "Aufenthalt ohne Ort"); return this._frageNachOrt("In welcher Klinik bist Du oder wirst Du sein?", "Klinik A–Z"); }
      merke("match", st.id, "Aufenthalt");
      return this._aufenthaltAntwort(st);
    }

    // 6. Standortübersicht
    if (absicht.standorte && themaWoerter.length === 0 && (!st || ort.art === "verlauf")) {
      merke("info", null, "Standorte");
      return this._standortListe("Unsere Standorte", "Wähle einen Standort, dann zeige ich Dir Fachbereiche, Kontakt und Termine.");
    }
    // Region mit mehreren Standorten ohne Thema (R36): offenes Thema dort weiterführen, sonst die Standorte der Region zeigen
    if (ort && ort.art === "region" && !st && kern.length === 0) {
      if (this.context.offenesThema) {
        const thema = this.context.offenesThema;
        this.context.offenesThema = null;
        return this._verarbeite(thema + " " + rawUserInput, isVoice, rawUserInput);
      }
      merke("info", null, "Standorte Region");
      return this._regionListe(ort);
    }
    if (!st && kern.length === 0) {
      if (piiEntfernt) {
        merke("info", null, "Person nicht auf der Website");
        return this._antwort({
          title: "Zu einzelnen Personen",
          message: "Über einzelne Personen kann ich nur sagen, was auf unserer Website steht, und ich bewerte niemanden. Nenn mir einen Standort, dann zeige ich Dir die Ärzte dort.",
          chips: this._ortsChips("Ärzte")
        });
      }
      merke("info", null, "Hilfe allgemein");
      return this._antwort({
        title: "Wobei kann ich Dir helfen?",
        message: "Sag mir kurz, worum es geht: Beschwerden, ein Termin, Dein Aufenthalt oder ein bestimmter Standort. Im Notfall wähle bitte sofort die **112**.",
        chips: ["Ich habe Beschwerden", "Termin vereinbaren", "Mein Aufenthalt", "Alle Standorte"]
      });
    }

    // 6b. Karriere und Ausbildung
    if (hat(/ (karriere|job|jobs|stelle|stellen|stellenangebote|stellenangebot|ausbildung|bewerbung|bewerben|praktikum|fsj|arbeiten bei euch) /)) {
      let url = null;
      for (const seite of this.wissen.seiten) { for (const e of seite.e) for (const l of e.l) if (/\/karriere/i.test(l[1])) { url = l[1]; break; } if (url) break; }
      if (url) {
        merke("info", null, "Karriere");
        return this._antwort({ title: "Karriere und Ausbildung", message: "Offene Stellen, Ausbildungsplätze und alles zur Bewerbung findest Du in unserem Karriereportal.", links: [{ label: "Zum Karriereportal", url }], chips: ["Alle Standorte", "Neue Frage stellen"] });
      }
    }

    // 7. Nur ein Ort genannt
    if (st && kern.length === 0 && this.context.offenesThema && ort.art !== "verlauf") {
      const thema = this.context.offenesThema;
      this.context.offenesThema = null;
      return this._verarbeite(thema + " " + rawUserInput, isVoice, rawUserInput);
    }
    if (st && kern.length === 0 && ort.art === "direkt" && this.context.lastThema && /^(?:und|auch|wie)\b/.test(frage.trim()) && !this._inVerlauf) {
      this._inVerlauf = true;
      try { return this._verarbeite(this.context.lastThema + " " + rawUserInput.replace(/^\s*(?:und|auch|wie)\b/i, ""), isVoice, rawUserInput); } finally { this._inVerlauf = false; }
    }
    if (st && kern.length === 0) {
      merke("match", st.id, "Standort");
      return this._standortAntwort(st, ort);
    }

    // 8. Fachbereiche eines Standorts
    if (absicht.fachbereiche && themaWoerter.length === 0) {
      if (!st) { merke("info", null, "Fachbereiche ohne Ort"); return this._frageNachOrt("Für welchen Standort möchtest Du die Fachbereiche sehen?", "Fachbereiche"); }
      merke("match", st.id, "Fachbereiche");
      return this._fachbereicheAntwort(st);
    }

    // 9. Kontakt
    if (absicht.kontakt && themaWoerter.length === 0) {
      if (personenBezug && this.context.lastPerson) {
        const p = this.context.lastPerson;
        const pst = st || (p.standortId ? this.suche.standort(p.standortId) : null);
        if (pst) {
          merke("match", pst.id, "Kontakt Arzt");
          return this._personenKontaktAntwort(p, pst);
        }
      }
      if (!st) { merke("info", null, "Kontakt ohne Ort"); return this._frageNachOrt("Für welchen Standort brauchst Du den Kontakt?", "Kontakt"); }
      merke("match", st.id, "Kontakt");
      return this._standortAntwort(st, ort, "Kontakt");
    }

    // 9b. Konkreter Arztname genannt („Termin bei Dr. Longauer“, „Dr. Vogt“) hat Vorrang vor allgemeiner Terminsuche
    const hatArztName = kern.some((w) => w.length >= 4 && this.suche.personenNamen.has(w));
    if (hatArztName && !absicht.aufenthalt) {
      const r = this._arztAntwort(st, themaWoerter.join(" "), hat(/ (chefarzt|chefaerztin|chefaerzte|leiter|leiterin|leitung|leitet|direktor) /));
      if (r) { merke("match", r.standortId || (st ? st.id : null), "Ärzte"); return r; }
    }

    // 10. Termin
    if (absicht.termin) {
      if (personenBezug && this.context.lastPerson && themaWoerter.length === 0) {
        const p = this.context.lastPerson;
        const pst = st || (p.standortId ? this.suche.standort(p.standortId) : null);
        if (pst) {
          merke("match", pst.id, "Termin Arzt");
          const r = this._terminAntwort(pst, p.name);
          if (p.url && !r.links.some((l) => l.url === p.url)) r.links.unshift({ label: p.seitenTitel || p.name, url: p.url });
          r.kontextPerson = p;
          return r;
        }
      }
      const terminThema = themaWoerter.length ? themaWoerter.join(" ") : (bezug && this.context.lastThema ? this.context.lastThema : "");
      if (!st) {
        // Mit Thema, aber ohne Ort: erst zeigen, wo es das gibt
        if (themaWoerter.length === 0) { merke("info", null, "Termin ohne Ort"); return this._frageNachOrt("An welchem Standort möchtest Du einen Termin?", "Termin"); }
      } else {
        const amOrt = !terminThema ? [] : this.suche.suche(terminThema, { standort: st.id, verwandte: this._verwandte(st.id), nurStandort: true, max: 1 });
        if (!terminThema || (amOrt[0] && amOrt[0].seite.s && amOrt[0].abdeckung >= 0.9) || (themaWoerter.length === 0 && bezug)) {
          merke("match", st.id, "Termin");
          return this._terminAntwort(st, terminThema);
        }
      }
    }

    // 11. Ärzte und Leitung
    if (absicht.arzt) {
      const r = this._arztAntwort(st, themaWoerter.join(" "), hat(/ (chefarzt|chefaerztin|chefaerzte|leiter|leiterin|leitung|leitet|direktor) /));
      if (r) { merke("match", r.standortId || (st ? st.id : null), "Ärzte"); return r; }
    }

    // 12. Freie Suche in der Website-Wissensbasis
    const suchText = themaWoerter.length ? themaWoerter.join(" ") : kern.join(" ");
    let th = null;
    if (this.themen) {
      const gefaltetFrage = wsFalte(frage);
      if (/^anderes thema\b/.test(gefaltetFrage)) {
        merke("fallback", st ? st.id : null, "Themenwahl");
        return this._themenwahlAntwort(st);
      }
      th = this.themen.erkenne(gefaltetFrage, themaWoerter.length ? themaWoerter : kern);
      if (th.sicher && !absicht.aufenthalt) {
        const r = this._themenAntwort(th.sicher, th.unterthema, st, ort, absicht.termin, suchText);
        if (r) {
          merke(r.clinic ? "match" : "info", r.standortId || null, "Thema: " + th.sicher.name);
          this.context.lastThema = th.sicher.name;
          return r;
        }
      } else if (!th.sicher && th.kandidaten.length >= 2 && th.punkte[0] >= 2 && th.punkte[1] === th.punkte[0]) {
        // Zwei Themen gleich stark genannt („Knie und Hüfte“): nachfragen, bevor die Suche eines davon herausgreift
        merke("info", st ? st.id : null, "Meinst Du");
        return this._meinstDuAntwort(th.kandidaten.filter((t, i) => th.punkte[i] === th.punkte[0]), st);
      }
    }
    let treffer = this.suche.suche(suchText, { standort: st ? st.id : null, verwandte: st ? this._verwandte(st.id) : [] });
    if (st) {
      // Angaben zu Aufenthalt, Anfahrt und Kontakt gelten nur für die jeweilige Klinik: nie von einem anderen Standort übernehmen
      const eigene = [st.id].concat(this._verwandte(st.id));
      treffer = treffer.filter((t) => !t.seite.s || eigene.includes(t.seite.s) || !AUFENTHALT_TYPEN.includes(t.seite.typ));
    }
    if (st && (!treffer[0] || treffer[0].titel < 1)) {
      // Am genannten Standort steht das Thema nur am Rand: lieber zeigen, wo es wirklich behandelt wird
      const ueberall = this.suche.suche(suchText, {});
      const hier = treffer[0] || { titel: 0, abdeckung: 0 };
      if (ueberall[0] && ueberall[0].abdeckung >= 0.6 && ueberall[0].abdeckung >= hier.abdeckung && ueberall[0].titel > hier.titel + 0.3 && !AUFENTHALT_TYPEN.includes(ueberall[0].seite.typ)) treffer = ueberall;
    }
    // Beiwörter wie „OP“ oder „operiert“ tragen das Thema nicht
    const WEICH = /^(op|operation|operationen|operiert|operieren|operiere|eingriff|untersuchung|behandlung|therapie|problem|probleme|kaputt|gerissen|verletzt|entzuendet|geschwollen|spezialist|spezialisten|arzt|aerztin|aerzte|doktor)$/;
    const basis = themaWoerter.length ? themaWoerter : kern;
    const ohneWeich = basis.filter((w) => !WEICH.test(w));
    const hatBeiwort = ohneWeich.length > 0 && ohneWeich.length < basis.length;
    if (st && hatBeiwort) {
      // Trägt nur das Beiwort den Treffer am genannten Standort („Schulter OP Kassel“ -> THS-Operation), zählt das eigentliche Thema
      const hierKern = this.suche.suche(ohneWeich.join(" "), { standort: st.id, verwandte: this._verwandte(st.id), nurStandort: true, max: 15 });
      const kernPasst = this._guete(hierKern[0]) === "sicher" && hierKern[0].titel >= 1;
      if (kernPasst) {
        if (treffer[0] && !hierKern.some((t) => t.eintrag === treffer[0].eintrag)) treffer = hierKern;
      } else {
        const ueberallKern = this.suche.suche(ohneWeich.join(" "), {}).filter((t) => !AUFENTHALT_TYPEN.includes(t.seite.typ));
        treffer = this._guete(ueberallKern[0]) === "sicher" ? ueberallKern : [];
        treffer.fremd = true;
      }
    }
    // Zweiter Versuch ohne Beiwörter, wenn die Frage sonst ins Leere läuft (nicht nach gezieltem Fremd-Verwurf)
    if (this._guete(treffer[0]) !== "sicher" && !treffer.fremd) {
      if (hatBeiwort) {
        let t2 = this.suche.suche(ohneWeich.join(" "), { standort: st ? st.id : null, verwandte: st ? this._verwandte(st.id) : [] });
        if (st) {
          const eigene = [st.id].concat(this._verwandte(st.id));
          t2 = t2.filter((t) => !t.seite.s || eigene.includes(t.seite.s) || !AUFENTHALT_TYPEN.includes(t.seite.typ));
        }
        if (this._guete(t2[0]) === "sicher") treffer = t2;
      }
    }
    const bester = treffer[0];
    // Ein Ort aus dem Gesprächsverlauf zählt nicht als genannt: die Frage selbst muss ihn nennen
    const ortGenannt = !!(ort && ort.art !== "verlauf");
    const eigene = st ? [st.id].concat(this._verwandte(st.id).filter((id) => (this.suche.standort(id) || {}).ort === st.ort)) : [];
    // Liegt der Treffer an einem anderen Ort als dem genannten, bleibt die bisherige Antwort („Dort finde ich das nicht“)
    const woanders = ortGenannt && st && bester && bester.seite.s && !eigene.includes(bester.seite.s);
    let rate = !woanders && this._guete(bester) === "sicher" && this._ratetKrankheit(bester, frage, ort ? ort.woerter : []);
    // Eine Region mit mehreren Standorten gilt ebenfalls als genannt: dann zählen alle Standorte der Region
    const region = !st && ort && ort.art === "region" ? ort : null;
    if (rate && ortGenannt && (st || region)) {
      const amOrt = st ? eigene : this._regionStandorte(region);
      const moegliche = this.themen.vonSeite(bester.seite).filter((x) => !x.nurAusdruecklich && !th.gesperrt.includes(x.id));
      const gestuetzt = (x) => th.sicher === x || th.kandidaten.includes(x);
      if (moegliche.length === 1 && gestuetzt(moegliche[0]) && moegliche[0].standorte.some((x) => amOrt.includes(x.id))) {
        const rk = this._themenAntwort(moegliche[0], null, st, ort, absicht.termin);
        if (rk) {
          merke("info", rk.standortId || null, "Thema: " + moegliche[0].name);
          this.context.lastThema = moegliche[0].name;
          return rk;
        }
      }
      // Trägt die Themenerkennung der Frage das Thema nicht, bleibt der Eintrag wie gefunden (offener Punkt zur Zweckbestimmung: „ich kann nicht schlafen, wohne in München“ zeigt weiter den Eintrag „Atemaussetzer im Schlaf“)
      rate = false;
    }
    if (this._guete(bester) === "sicher" && !rate) {
      // Fragen zum Aufenthalt (Besuch, Parken, Aufnahme) sind je Klinik verschieden: erst den Ort klären
      if (!st && ["a-z", "aufenthalt", "kontakt"].includes(bester.seite.typ)) {
        merke("info", null, "Aufenthalt ohne Ort");
        const stichwort = bester.eintrag.t && bester.eintrag.t.length <= 32 ? bester.eintrag.t.replace(/:$/, "") : stichwortAus(themaWoerter);
        const r0 = this._frageNachOrt("Das ist je Klinik verschieden. Um welchen Standort geht es?", stichwort);
        r0.offenesThema = suchText;
        return r0;
      }
      const r = this._trefferAntwort(treffer, st, ort, absicht.termin, stichwortAus(hatBeiwort ? ohneWeich : themaWoerter));
      if (!r.clinic) r.offenesThema = suchText;
      merke(r.clinic ? "match" : "info", r.standortId || null, "Website: " + bester.seite.id);
      this.context.lastThema = themaWoerter.join(" ") || this.context.lastThema;
      return r;
    }

    // 12b. Unsichere Treffer: mit den erkannten Themen nachfragen, sonst die Themenwahl zeigen
    if (this.themen) {
      // Fragen zu Kontakt, Ärzten, Aufenthalt oder mit Treffer auf einer Aufenthaltsseite sind organisatorisch: kein Themenraten
      const organisatorisch = absicht.kontakt || absicht.arzt || absicht.aufenthalt
        || (treffer[0] && AUFENTHALT_TYPEN.includes(treffer[0].seite.typ) && this._guete(treffer[0]) !== "nichts");
      const kandidaten = organisatorisch ? [] : th.kandidaten.slice();
      for (const t of organisatorisch ? [] : treffer.slice(0, 4)) {
        if (this._guete(t) === "nichts") continue;
        // Themen aus Suchtreffern nur, wenn die Frage sie nicht ausschließt und sie nicht nach Diagnose klingen
        for (const x of this.themen.vonSeite(t.seite)) if (!kandidaten.includes(x) && !x.nurAusdruecklich && !th.gesperrt.includes(x.id)) kandidaten.push(x);
      }
      if (kandidaten.length) {
        merke("info", st ? st.id : null, "Meinst Du");
        return this._meinstDuAntwort(kandidaten.slice(0, 3), st);
      }
      merke("fallback", st ? st.id : null, "Themenwahl");
      return this._themenwahlAntwort(st);
    }

    // 13. Nichts gefunden: ehrlich sagen und Kontakt anbieten
    merke("fallback", st ? st.id : null, "Nicht gefunden");
    if (st) {
      const karte = this._klinikKarte(st);
      return this._antwort({
        type: "fallback", title: "Dazu finde ich nichts", standortId: st.id,
        message: "Dazu finde ich auf unserer Website nichts für " + wsHtml(st.ort) + ". Am schnellsten hilft Dir das Team vor Ort" + (karte.phone ? " unter **" + wsHtml(karte.phone) + "**" : "") + ".",
        links: [st.kontaktUrl && { label: "Kontakt " + st.ort, url: st.kontaktUrl }, st.fachbereicheUrl && { label: "Fachbereiche " + st.ort, url: st.fachbereicheUrl }].filter(Boolean),
        chips: this._standortChips(st)
      });
    }
    return this._antwort({
      type: "fallback", title: "Dazu finde ich nichts",
      message: "Dazu finde ich auf unserer Website nichts. Beschreib Dein Anliegen gern mit anderen Worten, zum Beispiel die betroffene Körperregion oder den Fachbereich, oder wähle einen Standort.",
      chips: ["Alle Standorte", "Ich habe Beschwerden", "Termin vereinbaren"]
    });
  }

  // ---------------------------------------------------------------- Themen

  /** Wie gut ein Suchtreffer die Frage trifft: "sicher" (Antwort zeigen), "unsicher" (nachfragen) oder "nichts" */
  _guete(treffer) {
    if (!treffer) return "nichts";
    if (treffer.abdeckung >= 0.6 && treffer.punkte >= 4) return "sicher";
    if (treffer.punkte >= 2.5 && (treffer.abdeckung >= 0.3 || treffer.titel >= 0.5)) return "unsicher";
    return "nichts";
  }

  /**
   * Ein sicherer Treffer auf einer Themenseite, dessen Titel die Frage kaum nennt, läse sich wie eine Vermutung zur Gesundheit:
   * dann nur das Thema anbieten. Ausgenommen sind Personeneinträge und Fragen mit dem Namen einer Ärztin oder eines Arztes.
   */
  _ratetKrankheit(treffer, frage, ortWoerter = []) {
    if (!this.themen) return false;
    if (treffer.eintrag.p || wsFalte(frage).split(" ").some((w) => w.length >= 4 && !ortWoerter.includes(w) && this.suche.personenNamen.has(w))) return false;
    // Themen, die nur auf ausdrückliche Nennung erscheinen (Krebs, Parkinson), lassen sich nicht anbieten: dann bleibt der Treffer
    if (!this.themen.vonSeite(treffer.seite).some((x) => !x.nurAusdruecklich)) return false;
    return this._titelAbdeckung(treffer.eintrag.t || treffer.seite.titel, frage) < 0.6;
  }

  /** Anteil der Titelwörter, die die Frage selbst nennt (gleicher Wortstamm, Wortanfang ab vier Buchstaben, oder das Titelwort ist das Grundwort eines Fragewortes) */
  _titelAbdeckung(titel, frage) {
    const stamm = (t) => wsWoerter(t).filter((w) => !SUCH_STOPP.has(w)).map(wsStamm);
    const fw = stamm(frage);
    const passt = (t, f) => t === f || (t.length >= 4 && f.length >= 4 && (t.startsWith(f) || f.startsWith(t)))
      || (t.length >= 5 && f.endsWith(t));
    // Aufzählungen mit Bindestrich („Kopf-, Hals- und Gesichtsschmerzen“) bilden eine Gruppe, jedes Glied zählt als ein Titelwort.
    // Die Gruppe gilt als ganz genannt, wenn die Frage das Schlusswort nennt (gleicher Stamm oder Grundwort ab 5 Buchstaben)
    // oder ein Glied mit dem Grundwort des Schlusswortes („Kopfschmerzen“). Sonst wird jedes Glied einzeln beurteilt.
    // Ein Glied nennt dabei nie das Schlusswort: Ein Fragewort, das ein Glied trifft und nicht länger ist als dieses
    // („wirbel“), zählt für das Schlusswort nicht („Wirbelkörperbruch“). Geht es über das Glied hinaus
    // („gallenblasenerkrankung“), wird es für das Schlusswort normal beurteilt.
    const L = "A-Za-zÄÖÜäöüß";
    let gesamt = 0;
    let treffer = 0;
    const ohneGruppen = String(titel).replace(new RegExp("((?:[" + L + "]+-,?\\s+)+)(?:und|oder|bzw\\.?|sowie)\\s+([" + L + "]+)", "g"), (_, glieder, schluss) => {
      const xs = glieder.match(new RegExp("[" + L + "]+(?=-)", "g")).map((w) => [wsStamm(wsFalte(w)), wsFalte(w)]);
      const y = wsStamm(wsFalte(schluss));
      const ganz = fw.some((f) => f === y || (y.length >= 5 && f.endsWith(y))
        || xs.some(([xs1, xf]) => [xs1, xf].some((x) => f.startsWith(x) && f.length - x.length >= 5 && y.endsWith(f.slice(x.length)))));
      const woerter = xs.map((x) => x[0]).concat(y);
      gesamt += woerter.length;
      const fy = fw.filter((f) => !xs.some((x) => passt(x[0], f) && f.length <= Math.max(x[0].length, x[1].length)));
      treffer += ganz ? woerter.length
        : xs.filter((x) => fw.some((f) => passt(x[0], f))).length + (fy.some((f) => passt(y, f)) ? 1 : 0);
      return " ";
    });
    const tw = stamm(ohneGruppen);
    gesamt += tw.length;
    treffer += tw.filter((t) => fw.some((f) => passt(t, f))).length;
    return gesamt ? treffer / gesamt : 1;
  }

  /** Text eines Unterthemas, wie auf der Website, ohne die Schlusszeile „Wir helfen Dir vor Ort in:“ */
  _unterthemaText(thema, unterthema) {
    const seite = this.wissen.seiten.find((x) => x.id === thema.seitenId);
    const e = seite && seite.e[unterthema.ei];
    if (!e || !e.x) return "";
    const text = String(e.x).replace(/\s*(?:Wir\s+)?helfen Dir vor Ort in\b[\s\S]*$/i, "");
    return wsHtml(wsKuerze(text, 320)).replace(/\n/g, "<br>");
  }

  _themenAntwort(thema, unterthema, st, ort, willTermin, suchText) {
    const name = unterthema ? unterthema.t.replace(/:$/, "") : thema.name;
    const alle = unterthema && unterthema.orte.length ? thema.standorte.filter((s) => unterthema.orte.includes(s.id)) : thema.standorte;
    const vorsatz = unterthema ? this._unterthemaText(thema, unterthema) : "";
    const mit = (satz) => (vorsatz ? vorsatz + "<br><br>" : "") + satz;
    const mehr = { label: "Mehr zu " + thema.name, url: thema.url };
    const staedte = [...new Set(alle.map((s) => s.ort))];

    if (alle.length === 0) {
      // Zu diesem Thema nennt die Website keine Standorte; wer einen Ort nennt, bekommt die Zentrale statt eines Suchtreffers
      if (st) {
        const zentrale = st.telefonAnzeige || st.telefon || "";
        const links = [mehr];
        if (st.fachbereicheUrl) links.push({ label: "Fachbereiche " + st.ort, url: st.fachbereicheUrl });
        return this._antwort({
          type: "info", title: name, art: "themenkarte", standortId: st.id, clinic: this._klinikKarte(st),
          message: mit("Zu " + wsHtml(name) + " finde ich auf unserer Website keinen Standort." +
            (zentrale ? "<br><br>Die Zentrale in " + wsHtml(st.ort) + " erreichst Du unter: **" + wsHtml(zentrale) + "**" : "")),
          links, chips: this._standortChips(st)
        });
      }
      return this._antwort({
        type: "info", title: name, art: "themenkarte", offenesThema: name,
        message: mit("Zu " + wsHtml(name) + " findest Du alles auf dieser Seite. Sag mir Deinen Wohnort, dann nenne ich Dir die nächste Klinik."),
        links: [mehr], chips: this._ortsChips("")
      });
    }
    // Region mit mehreren Standorten: nur die Standorte der Region, die das Thema anbieten
    if (!st && ort && ort.art === "region") {
      const inRegion = this._regionStandorte(ort);
      const dort = alle.filter((s) => inRegion.includes(s.id));
      const dortStaedte = [...new Set(dort.map((s) => s.ort))];
      if (dortStaedte.length === 0) {
        // Das Unterthema fehlt in der Region, das Oberthema ist dort: dessen Karte für die Region, ohne Aussage zum Unterthema
        const ober = unterthema && thema.standorte.some((s) => inRegion.includes(s.id)) ? this._themenAntwort(thema, null, null, ort, willTermin) : null;
        if (ober) { ober.message = mit(ober.message); return ober; }
        return this._antwort({
          type: "info", title: name, art: "themenkarte",
          message: mit("Zu " + wsHtml(name) + " finde ich " + wsHtml(ort.anzeige) + " nichts auf unserer Website. Diese Standorte nennt die Website dazu:"),
          links: [mehr], chips: staedte.map((o) => name + " " + o)
        });
      }
      if (dortStaedte.length === 1) st = this.suche.standort(dort[0].id);
      else {
        return this._antwort({
          type: "info", title: name, art: "themenkarte",
          message: mit(wsHtml(name) + " behandeln wir " + wsHtml(ort.anzeige) + " an diesen Standorten:"),
          links: [mehr], chips: dortStaedte.map((o) => name + " " + o)
        });
      }
    }
    if (!st && staedte.length === 1) st = this.suche.standort(alle[0].id);

    if (!st) {
      return this._antwort({
        type: "info", title: name, art: "themenkarte", offenesThema: name,
        message: mit(wsHtml(name) + " behandeln wir an " + staedte.length + " Standorten. Wo wohnst Du? Dann zeige ich Dir den nächsten."),
        links: [mehr], chips: staedte.map((o) => name + " " + o)
      });
    }

    // Klinik und MVZ zählen zusammen, wenn sie in derselben Stadt liegen (Adorf ist nicht Schöneck)
    const eigene = [st.id].concat(this._verwandte(st.id).filter((id) => (this.suche.standort(id) || {}).ort === st.ort));
    const hier = alle.filter((s) => eigene.includes(s.id));
    if (hier.length === 0) {
      // Das Unterthema fehlt am Ort, das Oberthema ist dort („Rückenschmerzen Bremen“): Karte des Oberthemas, ohne Aussage zum Unterthema
      const ober = unterthema && thema.standorte.some((s) => eigene.includes(s.id)) ? this._themenAntwort(thema, null, st, ort, willTermin) : null;
      if (ober) { ober.message = mit(ober.message); return ober; }
      const rang = (s) => { const i = ort && ort.reihenfolge ? ort.reihenfolge.indexOf(s.id) : -1; return i < 0 ? 99 : i; };
      const andere = alle.slice().sort((a, b) => rang(a) - rang(b));
      return this._antwort({
        // Die Karte trägt keinen Standort, der genannte Ort gilt aber für Folgefragen („kann ich da einen Termin buchen?“)
        type: "info", title: name, art: "themenkarte", kontextStandortId: st.id,
        message: mit("Zu " + wsHtml(name) + " finde ich " + wsHtml(ort && ort.art === "region" ? ort.anzeige : "in " + st.ort) + " nichts auf unserer Website. Diese Standorte nennt die Website dazu:"),
        links: [mehr], chips: [...new Set(andere.map((s) => name + " " + s.ort))]
      });
    }

    const zeilen = [];
    const links = [];
    // Kein Link zweimal und keine Beschriftung zweimal: bei gleicher Beschriftung zählt die Ersatzbeschriftung, dann eine Nummer
    const dazu = (label, url, ersatz) => {
      if (links.some((l) => l.url === url)) return;
      let l = label;
      if (ersatz && links.some((x) => x.label === l)) l = ersatz;
      for (let n = 2; links.some((x) => x.label === l); n++) l = label + " " + n;
      links.push({ label: l, url });
    };
    // Die Themenseiten dieses Standorts stehen vor den Fachbereichen, beschriftet mit Thema und Standortname (Schwerpunktseiten zuerst)
    const themenSeiten = this.wissen.seiten
      .filter((p) => p.typ === "thema" && eigene.includes(p.s) && this.themen.vonSeite(p).includes(thema))
      .sort((a, b) => (/^schwerpunkt-/.test(b.id) ? 1 : 0) - (/^schwerpunkt-/.test(a.id) ? 1 : 0));
    for (const p of themenSeiten.slice(0, 4)) {
      const stand = this.suche.standort(p.s);
      dazu(name + ": " + ((stand && stand.name) || st.ort), p.url, p.titel.replace(/\s+/g, " "));
    }
    // Ist ein MVZ direkt gefragt („ambulanter Neurologe Kassel“), auch die MVZ-Startseite verlinken
    if (st.art === "mvz" && st.url) dazu(st.name || ("MVZ " + st.ort), st.url);
    // Nennt die Frage eine Nachbarstadt mit eigener MVZ-Sprechstunde („Plauen“), diese Sprechstunde mit anbieten
    if (ort && ort.art === "naehe" && ort.stadt) {
      const stadtSlug = wsFalte(ort.stadt);
      for (const vid of this._verwandte(st.id)) {
        for (const p of this.suche.seitenVon(vid, "fachbereich")) {
          if (wsFalte(p.id).includes(stadtSlug)) dazu(p.titel.replace(/\s+/g, " "), p.url);
        }
      }
    }
    const ortGefaltet = wsFalte(st.ort);
    const gezeigt = new Set();
    for (const s of hier) {
      const stand = this.suche.standort(s.id);
      for (const b of s.bereiche) {
        if (links.some((l) => l.url === b.url)) continue;
        if (b.nurLink) { dazu(wsFalte(b.titel) === ortGefaltet ? "Fachbereiche " + st.ort : b.titel, b.url); continue; }
        const nurOrt = wsFalte(b.titel) === ortGefaltet;
        // Steht der Ort für die Startseite des Standorts (Themenliste, F7), heißt der Link wie der Standort
        const ortLabel = stand && stand.url === b.url && stand.name ? stand.name : "Fachbereiche " + st.ort;
        dazu(nurOrt ? ortLabel : b.titel, b.url, stand && stand.name && b.titel + " (" + stand.name + ")");
        // Hat der Bereich keine eigene Nummer, gilt die Zentrale desselben Standorts, nie die eines anderen
        const tel = b.tel || (stand && (stand.telefonAnzeige || stand.telefon)) || "";
        const telZeile = tel ? "<br>Telefon: **" + wsHtml(tel) + "**" : "";
        if (zeilen.length === 0) {
          zeilen.push("**" + wsHtml(name) + "** behandeln wir in " + wsHtml(st.ort) + (nurOrt ? "." : ": " + wsHtml(b.titel).replace(/\.?$/, ".")) + telZeile);
        } else if (!nurOrt) {
          zeilen.push(wsHtml(b.titel).replace(/\.?$/, ".") + telZeile);
        } else if (tel && !gezeigt.has(tel)) {
          zeilen.push(telZeile.replace(/^<br>/, ""));
        }
        if (tel) gezeigt.add(tel);
      }
    }
    if (zeilen.length === 0) {
      const zentrale = (hier.find((x) => x.tel) || {}).tel || st.telefonAnzeige || st.telefon || "";
      zeilen.push("**" + wsHtml(name) + "** behandeln wir in " + wsHtml(st.ort) + "." + (zentrale ? "<br>Telefon: **" + wsHtml(zentrale) + "**" : ""));
    }
    dazu(mehr.label, mehr.url);
    // Trifft ein über den Themennamen hinausgehendes Stichwort (z. B. „Nierensteine“) ein Fachzentrum am Ort, mit verlinken
    if (suchText) {
      const nameStaemme = new Set(wsWoerter(name).map(wsStamm));
      const extraWoerter = wsWoerter(suchText).filter((w) => w.length >= 4 && !nameStaemme.has(wsStamm(w)));
      if (extraWoerter.length) {
        const willSchmerz = extraWoerter.some((w) => w.includes("schmerz"));
        const spezial = this.suche.suche(extraWoerter.join(" "), { standort: st.id, verwandte: this._verwandte(st.id), nurStandort: true, typen: ["fachbereich"], max: 2 });
        for (const sp of spezial) {
          const slug = wsFalte(sp.seite.id);
          if (!willSchmerz && slug.includes("schmerzmedizin")) continue;
          if ((sp.abdeckung >= 0.8 && sp.titel >= 0.5) || (sp.punkte >= 25 && slug.includes("zentrum"))) {
            dazu(sp.seite.titel.replace(/\s+/g, " "), sp.seite.url);
          }
        }
      }
    }
    if (willTermin) {
      for (const g of this._doctolibLinks(st, name).slice(0, 3)) dazu("Online-Termin: " + g.seite.titel.replace(/\s+/g, " "), g.url);
    }
    return this._antwort({
      type: "match", title: name + " in " + st.ort, art: "themenkarte",
      message: mit(zeilen.join("<br><br>")),
      clinic: this._klinikKarte(st), standortId: st.id,
      links: links.slice(0, 10), chips: this._standortChips(st)
    });
  }

  /** Kontakt- und Fachbereichsseite des Standorts (wie im bisherigen „Nichts gefunden“) */
  _ortLinks(st) {
    if (!st) return [];
    return [st.kontaktUrl && { label: "Kontakt " + st.ort, url: st.kontaktUrl }, st.fachbereicheUrl && { label: "Fachbereiche " + st.ort, url: st.fachbereicheUrl }].filter(Boolean);
  }

  /** Standorte einer Region: ihre Kliniken und deren MVZ im selben Ort */
  _regionStandorte(region) {
    const ids = region.ids.slice();
    for (const id of region.ids) {
      const ortVon = (this.suche.standort(id) || {}).ort;
      for (const v of this._verwandte(id)) if ((this.suche.standort(v) || {}).ort === ortVon && !ids.includes(v)) ids.push(v);
    }
    return ids;
  }

  _meinstDuAntwort(kandidaten, st) {
    return this._antwort({
      type: "info", title: "Meinst Du eines dieser Themen?", art: "meinst-du",
      message: "Ich bin nicht sicher, worum es geht. Tippe ein Thema an oder beschreibe es mit anderen Worten.",
      standortId: st ? st.id : undefined,
      links: this._ortLinks(st),
      chips: kandidaten.map((t) => t.name + (st ? " " + st.ort : "")).concat("Anderes Thema")
    });
  }

  _themenwahlAntwort(st) {
    const karte = st ? this._klinikKarte(st) : null;
    return this._antwort({
      type: "fallback", title: "Dazu finde ich nichts Passendes", art: "themenwahl",
      message: "Geht es um eines dieser Themen? " + (karte && karte.phone ? "Sonst erreichst Du uns am Telefon unter **" + wsHtml(karte.phone) + "**." : "Wähle einen Standort, dann nenne ich Dir die Nummer."),
      standortId: st ? st.id : undefined,
      links: this._ortLinks(st),
      chips: this._themenChips().concat("Alle Standorte")
    });
  }

  // ---------------------------------------------------------------- Antworten

  _standortListe(titel, text) {
    const zeilen = this.suche.standorte.filter((s) => s.url).map((s) => ({ label: s.name || s.ort, url: s.url }));
    return this._antwort({ title: titel, message: text, links: zeilen, chips: this._ortsChips("") });
  }

  /** Standorte einer Region mit mehreren Standorten (ohne Thema) */
  _regionListe(region) {
    const ids = this._regionStandorte(region);
    const zeilen = this.suche.standorte.filter((s) => ids.includes(s.id) && s.url).map((s) => ({ label: s.name || s.ort, url: s.url }));
    const orte = [...new Set(this.suche.standorte.filter((s) => s.art === "klinik" && region.ids.includes(s.id)).map((s) => s.ort))];
    return this._antwort({
      title: "Unsere Standorte " + region.anzeige,
      message: wsHtml(wsGross(region.anzeige)) + " findest Du uns an diesen Standorten. Wähle einen, dann zeige ich Dir Fachbereiche, Kontakt und Termine.",
      links: zeilen, chips: orte
    });
  }

  _frageNachOrt(text, praefix) {
    return this._antwort({ title: "Welcher Standort?", message: text, chips: this._ortsChips(praefix) });
  }

  _standortAntwort(st, ort, schwerpunkt) {
    const karte = this._klinikKarte(st);
    let text = "";
    // Bei einer Postleitzahl ist der Bezugspunkt nur die Leitregion, nicht die Adresse: deshalb ohne Kilometer
    if (ort && ort.art === "naehe" && ort.plz) text += "Für Deine Postleitzahl (Raum " + wsHtml(wsGross(ort.stadt)) + ") liegt dieser Standort am nächsten.<br><br>";
    else if (ort && ort.art === "naehe") text += "Von " + wsHtml(wsGross(ort.stadt)) + " aus liegt dieser Standort am nächsten (rund " + ort.km + " km Luftlinie).<br><br>";
    text += "**" + wsHtml(karte.name) + "**";
    if (karte.address) text += "<br>" + wsHtml(karte.address);
    if (karte.phone) text += "<br>Telefon: **" + wsHtml(karte.phone) + "**";
    const links = [
      st.kontaktUrl && { label: "Kontakt und Ansprechpartner", url: st.kontaktUrl },
      st.fachbereicheUrl && { label: "Fachbereiche", url: st.fachbereicheUrl },
      st.azUrl && { label: "Klinik von A bis Z (Anfahrt, Aufnahme, Besuch)", url: st.azUrl }
    ].filter(Boolean);
    return this._antwort({ type: "match", title: schwerpunkt ? schwerpunkt + " " + st.ort : karte.name, message: text, clinic: karte, standortId: st.id, links, chips: this._standortChips(st) });
  }

  _aufenthaltAntwort(st) {
    const az = this.wissen.seiten.find((s) => s.s === st.id && s.typ === "a-z");
    const links = [];
    if (st.azUrl) links.push({ label: "Klinik von A bis Z", url: st.azUrl });
    for (const s of this.suche.seitenVon(st.id, "aufenthalt")) links.push({ label: s.titel.replace(/\s+/g, " "), url: s.url });
    const themen = az ? az.e.map((e) => e.t).filter((t) => t && t.length < 34 && !/:$/.test(t)).slice(0, 6) : [];
    return this._antwort({
      title: "Dein Aufenthalt in " + st.ort, standortId: st.id,
      message: "Alles rund um Deinen Aufenthalt in **" + wsHtml(st.name || st.ort) + "** steht in der Klinik von A bis Z. Frag mich einfach nach einem Stichwort.",
      links: links.slice(0, 5),
      chips: themen.length ? themen.map((t) => t + " " + st.ort) : this._standortChips(st)
    });
  }

  _fachbereicheAntwort(st) {
    const seiten = this.suche.seitenVon(st.id, "fachbereich");
    const verw = this._verwandte(st.id).flatMap((id) => this.suche.seitenVon(id, "fachbereich"));
    const links = seiten.concat(verw).map((s) => ({ label: s.titel.replace(/\s+/g, " "), url: s.url })).slice(0, 24);
    if (links.length === 0 && st.fachbereicheUrl) links.push({ label: "Fachbereiche " + st.ort, url: st.fachbereicheUrl });
    return this._antwort({
      title: "Fachbereiche " + st.ort, standortId: st.id,
      message: "Diese Fachbereiche und Zentren stehen auf unserer Website für **" + wsHtml(st.name || st.ort) + "**:",
      links, chips: ["Termin " + st.ort, "Kontakt " + st.ort, "Anderer Standort"]
    });
  }

  _doctolibLinks(st, thema) {
    const ids = [st.id].concat(this._verwandte(st.id));
    const gefunden = [];
    for (const seite of this.wissen.seiten) {
      if (!ids.includes(seite.s)) continue;
      for (const e of seite.e) for (const [, url] of e.l) {
        if (!/doctolib\.de/i.test(url) || gefunden.some((g) => g.url === url)) continue;
        gefunden.push({ url, seite });
      }
    }
    if (thema && gefunden.length > 1) {
      const w = wsWoerter(thema).flatMap((x) => [x].concat(LAIEN_BEGRIFFE[x] || [])).map(wsStamm);
      const passend = gefunden.filter((g) => w.some((x) => wsFalte(g.seite.titel + " " + g.seite.id + " " + g.url).includes(x)));
      if (passend.length) return passend;
    }
    return gefunden;
  }

  _terminAntwort(st, thema) {
    const karte = this._klinikKarte(st);
    const links = this._doctolibLinks(st, thema).slice(0, 6).map((g) => ({ label: "Online-Termin: " + g.seite.titel.replace(/\s+/g, " "), url: g.url }));
    let text;
    if (links.length) {
      text = "Für **" + wsHtml(st.ort) + "** kannst Du online über Doctolib buchen. Wähle die passende Praxis:";
    } else {
      text = "Einen Online-Kalender finde ich für **" + wsHtml(st.ort) + "** auf unserer Website nicht. Termine vereinbarst Du direkt mit dem zuständigen Fachbereich" + (karte.phone ? " oder über die Zentrale unter **" + wsHtml(karte.phone) + "**" : "") + ".";
    }
    if (thema) {
      const fach = this.suche.suche(thema, { standort: st.id, verwandte: this._verwandte(st.id), nurStandort: true, typen: ["fachbereich"], max: 1 })[0];
      // Hat das sichere Thema hier nur Zentren als Links, gehört eine fremde Fachbereichsseite nicht in die Antwort
      let themaHier = null;
      if (this.themen) {
        const themaGefaltet = wsFalte(thema);
        const sicher = this.themen.erkenne(themaGefaltet, themaGefaltet.split(" ").filter(Boolean)).sicher;
        if (sicher) {
          const eigene = [st.id].concat(this._verwandte(st.id).filter((id) => (this.suche.standort(id) || {}).ort === st.ort));
          const eintrag = sicher.standorte.find((x) => eigene.includes(x.id) && x.bereiche.some((b) => b.nurLink));
          if (eintrag) themaHier = { thema: sicher, eintrag };
        }
      }
      // Zuständig ist die Seite nur mit eigener Zeile (kein nurLink) oder mit der gemeinsamen Nummer des Standorts
      const zustaendig = () => {
        const b = themaHier.eintrag.bereiche.find((x) => x.url === fach.seite.url);
        if (!b) return false;
        if (!b.nurLink) return true;
        if (!themaHier.eintrag.tel) return false;
        const seiteTel = (fach.seite.e.find((x) => x.tel.length && !x.p) || { tel: [] }).tel[0];
        return !seiteTel || seiteTel[1].replace(/\D/g, "") === themaHier.eintrag.tel.replace(/\D/g, "");
      };
      if (themaHier && !(fach && fach.abdeckung >= 0.6 && zustaendig())) {
        if (themaHier.eintrag.tel) {
          text += "<br><br>**" + wsHtml(themaHier.thema.name) + "** in " + wsHtml(st.ort) + ": Telefon **" + wsHtml(themaHier.eintrag.tel) + "**.";
        }
        links.unshift({ label: "Mehr zu " + themaHier.thema.name, url: themaHier.thema.url });
      } else if (fach && fach.abdeckung >= 0.6) {
        const name = fach.seite.titel.replace(/\s+/g, " ");
        const tel = (fach.seite.e.find((x) => x.tel.length && !x.p) || { tel: [] }).tel[0];
        text += "<br><br>Zuständig ist: **" + wsHtml(name) + "**" + (tel ? ", Telefon **" + wsHtml(tel[1]) + "**" : "") + ".";
        links.unshift({ label: name, url: fach.seite.url });
      }
    }
    if (st.kontaktUrl) links.push({ label: "Kontakt und Terminvereinbarung " + st.ort, url: st.kontaktUrl });
    if (st.fachbereicheUrl) links.push({ label: "Fachbereiche " + st.ort, url: st.fachbereicheUrl });
    return this._antwort({ title: "Termin in " + st.ort, standortId: st.id, message: text, links, chips: ["Fachbereiche " + st.ort, "Kontakt " + st.ort, "Anderer Standort"] });
  }

  _arztAntwort(st, thema, nurLeitung) {
    let treffer;
    const leitendeVon = (standort) => {
      const liste = [];
      for (const seite of this.suche.seitenVon(standort.id)) for (const e of seite.e) {
        if (e.p && /chef|leit|direktor/i.test(e.x)) liste.push({ seite, eintrag: e });
      }
      return liste;
    };
    if (thema) {
      treffer = this.suche.suche(thema, { standort: st ? st.id : null, verwandte: st ? this._verwandte(st.id) : [], nurPersonen: true, nurStandort: !!st, max: 40 }).filter((t) => t.abdeckung >= 0.6);
      // Leitungsfrage mit allgemeinem Beiwort („wer leitet die Elena Klinik medizinisch“): auf Leitung des Standorts zurückfallen
      if (treffer.length === 0 && nurLeitung && st) treffer = leitendeVon(st);
    } else if (st) {
      // ohne Thema: die auf der Website genannten leitenden Ärzte des Standorts
      treffer = leitendeVon(st);
    } else {
      return this._frageNachOrt("Für welchen Standort suchst Du die Ärzte?", "Ärzte");
    }
    let vorspann = "So steht es auf unserer Website:";
    // Einträge, deren „Funktion“ selbst ein Name ist, sind keine Personen-Einträge (z. B. Krankheitsbild mit Ansprechpartner)
    treffer = treffer.filter((t) => !/^(univ\.|prof\.|dr\.|pd\b|priv\.)/i.test(t.eintrag.x.trim()));
    // Wenn ein konkreter Arztname gesucht wurde („Dr. Vogt“), nur Personen mit diesem Namen im Titel zeigen (nicht „Vogtland“)
    const themaWoerter = wsWoerter(thema || "");
    const gesuchteNamen = themaWoerter.filter((w) => w.length >= 4 && this.suche.personenNamen.has(w));
    if (gesuchteNamen.length) {
      const passendeNamen = treffer.filter((t) => {
        const worte = wsFalte(t.eintrag.t.split(",")[0]).split(" ");
        return gesuchteNamen.some((n) => worte.includes(n));
      });
      if (passendeNamen.length) treffer = passendeNamen;
    }
    // Eigene Arztseiten und zum Thema passende Seiten vor allgemeinen Seiten ordnen
    const themaStaemme = themaWoerter.filter((w) => w.length >= 4).map(wsStamm);
    const seitenRang = (s) => {
      const idF = wsFalte(s.id);
      const titF = wsFalte(s.titel || "");
      if (themaWoerter.some((w) => w.length >= 4 && idF === w)) return 0;
      if (themaStaemme.some((stamm) => idF.includes(stamm) || titF.includes(stamm))) return 1;
      if (s.typ === "leitung") return 2;
      if (s.typ === "fachbereich") return 3;
      return 4;
    };
    treffer.sort((a, b) => seitenRang(a.seite) - seitenRang(b.seite) || (b.punkte || 0) - (a.punkte || 0));
    if (nurLeitung) {
      let leitend = treffer.filter((t) => /chef|leit|direktor/i.test(t.eintrag.x));
      const staemme = wsWoerter(thema || "").map(wsStamm);
      const zumThema = leitend.filter((t) => staemme.some((s) => wsFalte(t.eintrag.x).includes(s)));
      if (zumThema.length) leitend = zumThema;
      const rang = (t) => (/chef|direktor/i.test(t.eintrag.x) && !/stellv|vertret|oberarzt|oberärzt/i.test(t.eintrag.x) ? 0 : 1);
      leitend.sort((a, b) => rang(a) - rang(b) || seitenRang(a.seite) - seitenRang(b.seite) || (b.punkte || 0) - (a.punkte || 0));
      if (leitend.length) treffer = leitend;
      else if (treffer.length) vorspann = "Einen Chefarzt nennt unsere Website dafür nicht ausdrücklich. Genannt werden:";
    }
    const gesehen = new Set();
    const personen = [];
    for (const t of treffer) {
      const schluessel = wsFalte(t.eintrag.t.split(",")[0]);
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      personen.push(t);
      if (personen.length >= 6) break;
    }
    if (personen.length === 0) return null;
    // Standort aus den Treffern ableiten, wenn kein Ort genannt war (Klinik bevorzugen)
    let zielStandort = st;
    if (!zielStandort) {
      const sIds = [...new Set(treffer.filter((t) => gesehen.has(wsFalte(t.eintrag.t.split(",")[0])) && t.seite.s).map((t) => t.seite.s))];
      const klinikId = sIds.find((id) => (this.suche.standort(id) || {}).art === "klinik") || sIds[0];
      const alleVerwandt = klinikId && sIds.every((id) => id === klinikId || this._verwandte(klinikId).includes(id));
      if (alleVerwandt) zielStandort = this.suche.standort(klinikId);
    }
    const zeilen = personen.map((p) => {
      const funktion = (p.eintrag.x.split("\n").find((z) => !/^Telefon/i.test(z)) || "").trim();
      const wo = p.seite.s && (!zielStandort || p.seite.s !== zielStandort.id) ? " (" + ((this.suche.standort(p.seite.s) || {}).ort || "") + ")" : "";
      const tel = personen.length <= 2 && p.eintrag.tel && p.eintrag.tel[0] ? ", Telefon **" + wsHtml(p.eintrag.tel[0][1]) + "**" : "";
      return "• **" + wsHtml(p.eintrag.t) + "**" + (funktion ? ", " + wsHtml(wsKuerze(funktion, 140)) : "") + wsHtml(wo) + tel;
    });
    const links = [];
    const dazu = (label, url) => { if (url && !/\.squarespace\.com(?:\/|$)/i.test(url) && !links.some((l) => l.url === url)) links.push({ label, url }); };
    if (nurLeitung && zielStandort) {
      const leitungsSeite = this.suche.seitenVon(zielStandort.id, "leitung")[0];
      if (leitungsSeite) dazu(leitungsSeite.titel.replace(/\s+/g, " "), leitungsSeite.url);
    }
    for (const p of personen) dazu(p.seite.titel.replace(/\s+/g, " "), p.seite.url);
    // Bei konkretem Arzt (1–2 Personen) auch weitere Fachbereichs- oder Sprechstundenseiten derselben Person verlinken
    if (personen.length <= 2) {
      for (const t of treffer) {
        if (gesehen.has(wsFalte(t.eintrag.t.split(",")[0])) && (t.seite.typ === "fachbereich" || t.seite.typ === "leitung")) {
          dazu(t.seite.titel.replace(/\s+/g, " "), t.seite.url);
        }
      }
    }
    const titel = personen.length === 1 && !nurLeitung
      ? personen[0].eintrag.t
      : (zielStandort ? "Ärzte in " + zielStandort.ort : "Ärzte");
    const kontextPerson = personen.length === 1 ? {
      name: personen[0].eintrag.t.split(",")[0].trim(),
      standortId: zielStandort ? zielStandort.id : (personen[0].seite.s || null),
      url: personen[0].seite.url,
      seitenTitel: personen[0].seite.titel.replace(/\s+/g, " "),
      tel: (personen[0].eintrag.tel && personen[0].eintrag.tel[0] && personen[0].eintrag.tel[0][1]) || ""
    } : null;
    return this._antwort({
      title: titel, standortId: zielStandort ? zielStandort.id : null,
      kontextPerson,
      message: vorspann + "<br>" + zeilen.join("<br>") + "<br><br>Termine und Rückfragen laufen über den jeweiligen Fachbereich.",
      links: links.slice(0, 5),
      chips: zielStandort ? ["Termin " + zielStandort.ort, "Fachbereiche " + zielStandort.ort, "Kontakt " + zielStandort.ort] : this._ortsChips("Ärzte")
    });
  }

  _notfallFolgeAntwort(notfallArt) {
    if (notfallArt === "krise") {
      return this._antwort({
        title: "Schnelle Hilfe in der Krise",
        message: "Wenn es Dir gerade sehr schlecht geht, ruf bitte direkt die **Telefonseelsorge** unter **0800 111 0 111** an (kostenlos, anonym, rund um die Uhr). In akuter Gefahr wähle bitte sofort die **112**.",
        closedWorldBoundary: true,
        behalteNotfall: true,
        chips: ["Alle Standorte", "Neue Frage stellen"]
      });
    }
    const notfallSeiten = this.suche.suche("notaufnahme", { typen: ["fachbereich"], max: 8 })
      .filter((t) => t.abdeckung >= 0.8 && t.seite.s);
    const gesehen = new Set();
    const orte = [];
    const links = [];
    for (const t of notfallSeiten) {
      const s = this.suche.standort(t.seite.s);
      if (!s || gesehen.has(s.id)) continue;
      gesehen.add(s.id);
      orte.push(s.ort);
      links.push({ label: t.seite.titel.replace(/\s+/g, " ") + " (" + s.ort + ")", url: t.seite.url });
    }
    const leitSatz = notfallArt === "notrufSofort"
      ? "Wähle bitte sofort den Notruf **112** – der Rettungsdienst bringt Dich in die nächste geeignete Klinik."
      : "Geh bitte in die **nächste Notaufnahme** in Deiner Nähe – unabhängig vom Träger. Wenn es schlimmer wird oder Du nicht selbst hinkommst, wähle bitte die **112**.";
    const paracelsusZeile = orte.length
      ? "<br><br>Eine Notaufnahme bzw. Notfallmedizin nennt unsere Website bei Paracelsus an diesen Standorten: **" + wsHtml(orte.join(" und ")) + "**."
      : "";
    return this._antwort({
      title: "Wohin im Notfall?",
      message: leitSatz + paracelsusZeile,
      closedWorldBoundary: true,
      behalteNotfall: true,
      links,
      chips: ["Alle Standorte", "Neue Frage stellen"]
    });
  }

  _personenKontaktAntwort(person, st) {
    const karte = this._klinikKarte(st);
    const nr = person.tel || karte.phone;
    const zeilen = [
      "**" + wsHtml(person.name) + "** findest Du an unserem Standort **" + wsHtml(karte.name) + "**.",
      nr ? "Telefon: **" + wsHtml(nr) + "**" : "",
      "Termine und Rückfragen laufen über den jeweiligen Fachbereich oder die Zentrale."
    ].filter(Boolean);
    const links = [];
    const dazu = (label, url) => { if (url && !/\.squarespace\.com(?:\/|$)/i.test(url) && !links.some((l) => l.url === url)) links.push({ label, url }); };
    dazu(person.seitenTitel || person.name, person.url);
    if (st.kontaktUrl) dazu("Kontakt " + st.ort, st.kontaktUrl);
    return this._antwort({
      type: "match",
      title: person.name,
      standortId: st.id,
      kontextPerson: person,
      clinic: karte,
      message: zeilen.join("<br><br>"),
      links,
      chips: ["Termin " + st.ort, "Fachbereiche " + st.ort, "Kontakt " + st.ort]
    });
  }

  _trefferAntwort(treffer, st, ort, willTermin, stichwort) {
    const bester = treffer[0];
    const seite = bester.seite;
    const e = bester.eintrag;
    const links = [];
    const dazu = (label, url) => { if (url && !/\.squarespace\.com(?:\/|$)/i.test(url) && !links.some((l) => l.url === url)) links.push({ label, url }); };
    const seitenName = seite.titel.replace(/\s+/g, " ");
    const titel = e.t ? e.t.replace(/:$/, "") : seitenName;
    let text = e.x ? wsHtml(wsKuerze(e.x, 520)).replace(/\n/g, "<br>") : "";

    // Übersichtsseite mit „Wir helfen Dir vor Ort in …“
    if (e.o && e.o.length) {
      const orte = e.o.map((o) => o[0]);
      const idVon = (name) => (this.suche.erkenneStandort(name) || {}).id;
      let hinweis;
      if (st) {
        const dabei = e.o.some((o) => idVon(o[0]) === st.id || this._verwandte(st.id).includes(idVon(o[0])));
        hinweis = dabei
          ? "Das behandeln wir in **" + wsHtml(st.ort) + "**."
          : "Für " + wsHtml(st.ort) + " steht das nicht auf unserer Website. Wir behandeln es in: **" + wsHtml(orte.join(", ")) + "**.";
      } else {
        hinweis = "Das behandeln wir in: **" + wsHtml(orte.join(", ")) + "**.";
      }
      text = text.replace(/(<br>)?Wir helfen Dir vor Ort in:?\s*$/i, "");
      text += (text ? "<br><br>" : "") + hinweis;
      const reihenfolge = e.o.slice();
      const rangListe = ort && ort.reihenfolge ? ort.reihenfolge : (st ? [st.id] : []);
      const rang = (o) => { const i = rangListe.indexOf(idVon(o[0])); return i < 0 ? 99 : i; };
      reihenfolge.sort((a, b) => rang(a) - rang(b));
      for (const [name, url] of reihenfolge) dazu("Fachbereich in " + name, url);
      dazu("Mehr dazu: " + seitenName, seite.url);
      return this._antwort({
        title: titel, message: text, links: links.slice(0, 8), standortId: st ? st.id : null,
        sources: [{ label: seitenName.slice(0, 60), url: seite.url }],
        chips: reihenfolge.slice(0, 5).map((o) => (stichwort || titel.split(/[ (]/)[0]) + " " + o[0])
      });
    }

    const zustaendig = seite.s ? this.suche.standort(seite.s) : null;
    if (willTermin && zustaendig) {
      for (const g of this._doctolibLinks(zustaendig, titel + " " + seite.id).slice(0, 3)) dazu("Online-Termin: " + g.seite.titel.replace(/\s+/g, " "), g.url);
    }
    for (const [label, url] of e.l) dazu(label || "Mehr erfahren", url);
    dazu("Zur Seite: " + seitenName, seite.url);

    // Telefonnummer aus dem Eintrag oder vom Fachbereich auf derselben Seite
    const tel = e.tel[0] || (seite.e.find((x) => x.tel.length && !x.p) || seite.e.find((x) => x.tel.length) || { tel: [] }).tel[0];
    if (tel) text += (text ? "<br><br>" : "") + "Telefon: **" + wsHtml(tel[1]) + "**";

    // Ohne genannten Ort: zeigen, wo es das Thema noch gibt
    let chips = [];
    if (!st && zustaendig) {
      const andere = [];
      for (const t of treffer.slice(1)) {
        if (t.seite.s && t.seite.s !== seite.s && t.abdeckung >= bester.abdeckung && t.punkte >= bester.punkte * 0.6) {
          const name = (this.suche.standort(t.seite.s) || {}).ort;
          if (name && name !== zustaendig.ort && !andere.includes(name)) andere.push(name);
        }
      }
      if (andere.length) {
        const alle = [zustaendig.ort].concat(andere).slice(0, 6);
        const wort = stichwort || titel.split(/[ (]/)[0];
        return this._antwort({
          title: wort,
          message: "Dazu finde ich etwas an mehreren Standorten: **" + wsHtml(alle.join(", ")) + "**. Welcher liegt für Dich am nächsten? Du kannst mir auch Deinen Wohnort nennen.",
          standortId: null,
          sources: [{ label: seitenName.slice(0, 60), url: seite.url }],
          chips: alle.slice(0, 5).map((n) => wort + " " + n)
        });
      }
    }
    if (zustaendig && chips.length === 0) chips = this._standortChips(zustaendig);
    if (st && ort && ort.art !== "naehe" && zustaendig && zustaendig.id !== st.id && !this._verwandte(st.id).includes(zustaendig.id)) {
      // Kam der Ort aus einer Region („in Bayern“), nennt der Satz die Region, nicht den Ort der Klinik
      text = (ort.art === "region" ? wsHtml(wsGross(ort.anzeige)) : "Für " + wsHtml(st.ort)) + " finde ich das auf unserer Website nicht, aber in " + wsHtml(zustaendig.ort) + ":<br><br>" + text;
    }
    if (st && !zustaendig && treffer.fremd) {
      text = (ort && ort.art === "region" ? wsHtml(wsGross(ort.anzeige)) : "Für " + wsHtml(st.ort)) + " finde ich dazu nichts auf unserer Website. Allgemein steht dort:<br><br>" + text;
    }
    if (ort && ort.art === "naehe" && zustaendig && zustaendig.id !== ort.id) {
      text = (ort.plz ? "Im Raum " : "In der Nähe von ") + wsHtml(wsGross(ort.stadt)) + " finde ich das nicht, aber in " + wsHtml(zustaendig.ort) + ":<br><br>" + text;
    }
    if (!st && ort && ort.art === "region" && zustaendig && !this._regionStandorte(ort).includes(zustaendig.id)) {
      text = wsHtml(wsGross(ort.anzeige)) + " finde ich das nicht, aber in " + wsHtml(zustaendig.ort) + ":<br><br>" + text;
    }

    return this._antwort({
      type: zustaendig ? "match" : "info",
      title: titel + (zustaendig && !wsFalte(titel).includes(wsFalte(zustaendig.ort)) ? " (" + zustaendig.ort + ")" : ""),
      message: text,
      clinic: zustaendig ? this._klinikKarte(zustaendig) : undefined,
      standortId: zustaendig ? zustaendig.id : null,
      links: links.slice(0, 5),
      sources: [{ label: seitenName.slice(0, 60), url: seite.url }],
      chips
    });
  }
}

if (typeof window !== "undefined") {
  window.ParacelsusBotEngine = ParacelsusBotEngine;
  window.ParacelsusWissensSuche = ParacelsusWissensSuche;
  window.ParacelsusAnalyticsStore = ParacelsusAnalyticsStore;
  window.scrubPII = scrubPII;
  window.getLevenshteinDistance = getLevenshteinDistance;
  window.normalizeSpokenAndPhoneticInput = normalizeSpokenAndPhoneticInput;
  window.classifyUnrelatedQuery = classifyUnrelatedQuery;
  window.UNRELATED_QUERY_CATEGORIES = UNRELATED_QUERY_CATEGORIES;
  window.generateSpokenSummary = generateSpokenSummary;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    ParacelsusBotEngine,
    ParacelsusWissensSuche,
    ParacelsusAnalyticsStore,
    scrubPII,
    PII_STOPPWOERTER,
    PII_EINLEITUNG,
    erkenneNotfall,
    NOTFALL_REGELN,
    NOTFALL_HINWEIS,
    NOTFALL_112_ZUERST,
    getLevenshteinDistance,
    normalizeSpokenAndPhoneticInput,
    classifyUnrelatedQuery,
    UNRELATED_QUERY_CATEGORIES,
    generateSpokenSummary,
    wsFalte,
    wsStamm,
    wsGross,
    wsKm,
    SUCH_STOPP
  };
}
})();
