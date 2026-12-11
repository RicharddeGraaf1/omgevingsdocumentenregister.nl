/* Indeling K: onderwerpen voor burgers, bovenop indeling I (2026-12-11).
 *
 * Bron: het ontwerp "Onderwerpen zoeken voor burgers" (canvas, 2026-12-09) dat de gebruiker op
 * 2026-12-11 aanleverde. Dat ontwerp heeft twee lagen:
 *   - voor burgers: vijf groepen met elk vier of vijf onderwerpen in de woorden van een inwoner
 *     ("Aanbouw, schuur of dakkapel"), met synoniemen in het zoekveld ("uitbouw" → dat onderwerp);
 *   - "Geavanceerd zoeken" voor bedrijven, adviseurs en beleidsmakers: de twaalf thema's met hun
 *     subonderwerpen. Dat zijn precies de tegels en subonderwerpen van indeling I.
 * K deelt de artikelen dus niet opnieuw in. Een burgeronderwerp is een bundel subonderwerpen van I
 * (naar), soms aangevuld met regels uit een ander subonderwerp die over hetzelfde gaan (ook: alleen
 * de regels waarvan opschrift, kopjes, activiteiten of gebiedsaanwijzingen op het patroon passen).
 * Een regel over bouwen in het beschermd stadsgezicht hoort bij "Aanbouw, schuur of dakkapel", een
 * regel over sloop in datzelfde stadsgezicht niet.
 *
 * Verschil met J: een werkzaamheid van J wijst naar precies één subonderwerp; een onderwerp van K
 * bundelt er meer. Dat vindt meer, maar maakt de lijst langer. De benchmark meet die ruil
 * (tests/rom-benchmark, K_KEUZE en toegang_k).
 *
 * Per onderwerp:
 *   id      korte sleutel, ook in de link (?plan=)
 *   naam    wat de bezoeker ziet
 *   zoek    synoniemen voor het zoekveld; een treffer toont "uitbouw → Aanbouw, schuur of dakkapel"
 *   naar    [[tegel, subonderwerp], ...] uit indeling I
 *   ook     [{ "naar": [tegel, sub], "als": patroon }]: alleen regels die op het patroon passen
 *           (kleine letters, zonder accenten; zelfde regels als de patronen in indeling-i.js)
 *
 * Alles hieronder is JSON, zodat de benchmark (tests/rom-benchmark/run_benchmark.py) het ook leest.
 */
window.RomIndelingK = {
"versie": "2026-12-11",
"bron": "Ontwerp ‘Onderwerpen zoeken voor burgers’, 2026-12-09",
"veel_gezocht": [
  { "label": "Dakkapel", "plan": "aanbouw" },
  { "label": "Uitbouw", "plan": "aanbouw" },
  { "label": "Schutting", "plan": "schutting" },
  { "label": "Boom kappen", "plan": "boom" },
  { "label": "Zonnepanelen", "plan": "zon" }
],
"groepen": [
{ "id": "huis", "naam": "Uw huis en tuin", "icoon": "i-bouwen", "onderwerpen": [
  { "id": "aanbouw", "naam": "Aanbouw, schuur of dakkapel",
    "zoek": ["uitbouw", "aanbouw", "schuur", "dakkapel", "tuinhuis", "garage", "serre", "veranda", "carport", "overkapping", "dakopbouw", "dakterras", "erker", "berging", "bijgebouw"],
    "naar": [["i-bouwen", "aanbouw"], ["i-bouwen", "dak"], ["i-bouwen", "vergunning"]],
    "ook": [
      { "naar": ["i-erfgoed", "gezicht"], "als": "bouw" },
      { "naar": ["i-erfgoed", "monument"], "als": "bouw|wijzig" },
      { "naar": ["i-erfgoed", "archeologie"], "als": "bouw" }
    ] },
  { "id": "schutting", "naam": "Schutting of erfafscheiding",
    "zoek": ["schutting", "hek", "heg", "erfafscheiding", "tuinmuur", "perceelafscheiding", "afscheiding", "pergola"],
    "naar": [["i-bouwen", "erf"]],
    "ook": [{ "naar": ["i-groen", "groen"], "als": "erfafscheiding|haag|heg" }] },
  { "id": "boom", "naam": "Boom kappen",
    "zoek": ["boom", "bomen", "kappen", "omzagen", "kapvergunning", "houtopstand", "snoeien"],
    "naar": [["i-groen", "bomen"]] },
  { "id": "uitrit", "naam": "Uitrit of inrit",
    "zoek": ["uitrit", "inrit", "oprit", "parkeerplaats", "stoep", "uitweg"],
    "naar": [["i-verkeer", "uitrit"]],
    "ook": [{ "naar": ["i-verkeer", "parkeren"], "als": "uitrit|inrit|oprit|uitweg|parkeerplaats" }] }
]},
{ "id": "energie", "naam": "Energie", "icoon": "i-energie", "onderwerpen": [
  { "id": "zon", "naam": "Zonnepanelen",
    "zoek": ["zonnepaneel", "zonnepanelen", "zonne-energie", "zonnecollector", "zonneboiler"],
    "naar": [["i-energie", "zon"]] },
  { "id": "warmtepomp", "naam": "Warmtepomp of airco",
    "zoek": ["warmtepomp", "airco", "buitenunit", "installatie"],
    "naar": [["i-energie", "warmte"]],
    "ook": [{ "naar": ["i-hinder", "geluid"], "als": "warmtepomp|airco|installatie|buitenunit" }] },
  { "id": "bodemenergie", "naam": "Bodemenergie",
    "zoek": ["bodemwarmte", "bodemenergie", "bron", "bodemlus", "wko", "aardwarmte", "boren"],
    "naar": [["i-energie", "warmte"]],
    "ook": [{ "naar": ["i-water", "drinkwater"], "als": "bodemenergie|boring|boren|bodemwarmte|gesloten bodem|open bodem" }] },
  { "id": "besparen", "naam": "Energie besparen",
    "zoek": ["isoleren", "isolatie", "besparen", "energielabel", "verduurzamen"],
    "naar": [["i-energie", "besparen"], ["i-energie", "klimaat"]] }
]},
{ "id": "woning", "naam": "Gebruik van uw woning", "icoon": "i-wonen", "onderwerpen": [
  { "id": "splitsen", "naam": "Woning splitsen",
    "zoek": ["splitsen", "appartement", "kamerverhuur", "kamers verhuren", "verkamering", "samenvoegen"],
    "naar": [["i-wonen", "splitsen"]] },
  { "id": "mantelzorg", "naam": "Mantelzorgwoning",
    "zoek": ["mantelzorg", "mantelzorgwoning", "kangoeroewoning"],
    "naar": [["i-wonen", "zorg"]] },
  { "id": "aanhuis", "naam": "Werken aan huis",
    "zoek": ["kapsalon", "praktijk", "kantoor aan huis", "bedrijf aan huis", "beroep aan huis", "b&b", "bed and breakfast"],
    "naar": [["i-wonen", "aanhuis"]] },
  { "id": "woonvorm", "naam": "Woonboot en andere woonvormen",
    "zoek": ["tiny house", "woonwagen", "woonboot", "woonark", "woonvorm"],
    "naar": [["i-wonen", "zorg"], ["i-wonen", "woning"]] }
]},
{ "id": "bedrijf", "naam": "Bedrijf", "icoon": "i-ondernemen", "onderwerpen": [
  { "id": "vestigen", "naam": "Bedrijf vestigen of uitbreiden",
    "zoek": ["winkel", "horeca", "restaurant", "cafe", "bedrijf", "kantoor", "werkplaats", "datacenter", "detailhandel", "sportschool"],
    "naar": [["i-ondernemen", "winkel"], ["i-ondernemen", "horeca"], ["i-ondernemen", "bedrijf"], ["i-ondernemen", "kantoor"], ["i-ondernemen", "datacenter"]] },
  { "id": "reclame", "naam": "Reclame en uitstalling",
    "zoek": ["reclamebord", "uithangbord", "terras", "uitstalling", "reclame", "standplaats"],
    "naar": [["i-ondernemen", "reclame"]] },
  { "id": "milieu", "naam": "Milieuregels voor uw bedrijf",
    "zoek": ["milieu", "opslag", "milieuregels", "afval", "tankstation"],
    "naar": [["i-ondernemen", "milieu"]] },
  { "id": "landbouw", "naam": "Landbouw en veehouderij",
    "zoek": ["kippen", "paard", "vee", "boerderij", "kas", "mest", "teelt"],
    "naar": [["i-landbouw", "vee"], ["i-landbouw", "agrarisch"], ["i-landbouw", "mest"], ["i-landbouw", "teelt"]] }
]},
{ "id": "omgeving", "naam": "In uw omgeving", "icoon": "i-hinder", "onderwerpen": [
  { "id": "overlast", "naam": "Geluid en overlast",
    "zoek": ["lawaai", "herrie", "overlast", "muziek", "geluid", "stank", "geur", "rook", "houtkachel", "trillingen", "licht"],
    "naar": [["i-hinder", "geluid"], ["i-hinder", "geur"], ["i-hinder", "trillingen"], ["i-hinder", "licht"], ["i-hinder", "lucht"]] },
  { "id": "water", "naam": "Water, sloten en steigers",
    "zoek": ["sloot", "steiger", "regenwater", "vijver", "boot", "ligplaats", "grondwater", "wateroverlast", "riool", "dijk"],
    "naar": [["i-water", "keringen"], ["i-water", "lozen"], ["i-water", "onttrekken"], ["i-water", "overlast"], ["i-recreatie", "varen"]] },
  { "id": "verkeer", "naam": "Verkeer en parkeren",
    "zoek": ["parkeren", "laadpaal", "parkeerplaats", "verkeer", "fietsenstalling"],
    "naar": [["i-verkeer", "parkeren"], ["i-verkeer", "wegen"]] },
  { "id": "natuur", "naam": "Natuur en beschermde dieren",
    "zoek": ["vleermuis", "zwaluw", "vogels", "natuur", "beschermde dieren", "jacht", "natura 2000"],
    "naar": [["i-groen", "soorten"], ["i-groen", "gebieden"]] },
  { "id": "evenement", "naam": "Evenement organiseren",
    "zoek": ["feest", "festival", "markt", "buurtfeest", "evenement", "kermis"],
    "naar": [["i-recreatie", "evenement"]] }
]}
],
"geavanceerd": {
  "naam": "Geavanceerd zoeken",
  "uitleg": "Voor bedrijven, adviseurs en beleidsmakers: alle thema’s, regels en beleid op deze locatie."
}
};
