/* Indeling J: werkzaamheden (overleg 2026-12-07, keuze "werkzaamheden bovenop indeling I").
 *
 * Een werkzaamheid is een ingang in de taal van de bezoeker ("Een dakkapel plaatsen") die naar
 * een subonderwerp van indeling I wijst (indeling-i.js). Er is dus geen tweede indeling van de
 * artikelen: J telt en toont wat I al heeft ingedeeld, alleen de ingang is anders. Het aantal bij een
 * werkzaamheid is het aantal regels onder dat subonderwerp, ongewijzigd.
 *
 * Per werkzaamheid:
 *   id      korte sleutel; ook het doel van een "meest gekozen" vraag (meest-gekozen.js)
 *   naam    wat de bezoeker ziet, als handeling
 *   naar    [tegel, subonderwerp] uit indeling I
 *   zoek    extra woorden voor het zoekveld (de woorden van het subonderwerp tellen al mee)
 *
 * Alles hieronder is JSON, zodat ook een script het kan lezen.
 */
window.RomWerkzaamheden = {
"versie": "2026-12-07",
"groepen": [
{ "id": "thuis", "naam": "Thuis en in de tuin", "icoon": "i-bouwen", "werk": [
  { "id": "aanbouw", "naam": "Een aanbouw, serre of veranda bouwen", "naar": ["i-bouwen", "aanbouw"], "zoek": ["veranda", "serre", "uitbouw", "erker"] },
  { "id": "schuur", "naam": "Een schuur, garage of tuinhuis bouwen", "naar": ["i-bouwen", "aanbouw"], "zoek": ["schuur", "garage", "tuinhuis", "carport", "berging", "overkapping"] },
  { "id": "dakkapel", "naam": "Een dakkapel, dakopbouw of dakterras maken", "naar": ["i-bouwen", "dak"], "zoek": ["dakkapel", "dakopbouw", "dakterras", "dakraam"] },
  { "id": "schutting", "naam": "Een schutting, hek of tuinmuur plaatsen", "naar": ["i-bouwen", "erf"], "zoek": ["schutting", "hek", "erfafscheiding", "pergola", "zwembad"] },
  { "id": "huis", "naam": "Een huis bouwen, ophogen of vergroten", "naar": ["i-bouwen", "maat"], "zoek": ["nieuwbouw", "verdieping", "bouwhoogte", "kelder"] },
  { "id": "uiterlijk", "naam": "De gevel, kozijnen of kleur veranderen", "naar": ["i-bouwen", "uiterlijk"], "zoek": ["gevel", "kozijn", "kleur", "welstand"] },
  { "id": "slopen", "naam": "Iets slopen", "naar": ["i-bouwen", "slopen"], "zoek": ["sloop", "asbest"] },
  { "id": "boom", "naam": "Een boom kappen", "naar": ["i-groen", "bomen"], "zoek": ["kappen", "boom", "houtopstand", "kapvergunning"] },
  { "id": "zonnepanelen", "naam": "Zonnepanelen plaatsen", "naar": ["i-energie", "zon"], "zoek": ["zonnepaneel", "zonnepanelen", "zonnecollector"] },
  { "id": "warmtepomp", "naam": "Een warmtepomp of bodemenergie aanleggen", "naar": ["i-energie", "warmte"], "zoek": ["warmtepomp", "bodemwarmte", "airco"] },
  { "id": "uitrit", "naam": "Een uitrit of inrit maken", "naar": ["i-verkeer", "uitrit"], "zoek": ["uitrit", "inrit", "oprit"] },
  { "id": "graven", "naam": "Graven, ophogen of grond afvoeren", "naar": ["i-bodem", "graven"], "zoek": ["graven", "ophogen", "grond"] },
  { "id": "lozen", "naam": "Regenwater of afvalwater lozen", "naar": ["i-water", "lozen"], "zoek": ["regenwater", "riool", "afvoer"] }
]},
{ "id": "wonen", "naam": "Wonen en verhuren", "icoon": "i-wonen", "werk": [
  { "id": "splitsen", "naam": "Een woning splitsen of kamers verhuren", "naar": ["i-wonen", "splitsen"], "zoek": ["splitsen", "kamerverhuur", "kamers"] },
  { "id": "aanhuis", "naam": "Aan huis werken of een B&B beginnen", "naar": ["i-wonen", "aanhuis"], "zoek": ["bed and breakfast", "b&b", "praktijk", "kapper"] },
  { "id": "mantelzorg", "naam": "Een mantelzorgwoning plaatsen", "naar": ["i-wonen", "zorg"], "zoek": ["mantelzorg", "tiny house", "woonboot"] },
  { "id": "gebruik", "naam": "Een pand of terrein anders gebruiken", "naar": ["i-wonen", "gebruik"], "zoek": ["functiewijziging", "ander gebruik"] }
]},
{ "id": "bedrijf", "naam": "Een bedrijf of winkel", "icoon": "i-ondernemen", "werk": [
  { "id": "winkel", "naam": "Een winkel beginnen", "naar": ["i-ondernemen", "winkel"], "zoek": ["winkel", "detailhandel"] },
  { "id": "horeca", "naam": "Een horecazaak of terras beginnen", "naar": ["i-ondernemen", "horeca"], "zoek": ["horeca", "terras", "cafe", "restaurant"] },
  { "id": "bedrijf", "naam": "Een bedrijf vestigen of uitbreiden", "naar": ["i-ondernemen", "bedrijf"], "zoek": ["bedrijf", "werkplaats", "loods"] },
  { "id": "reclame", "naam": "Reclame maken of een standplaats innemen", "naar": ["i-ondernemen", "reclame"], "zoek": ["reclame", "uithangbord", "standplaats"] },
  { "id": "geluid", "naam": "Geluid maken of geluidhinder voorkomen", "naar": ["i-hinder", "geluid"], "zoek": ["geluid", "lawaai", "muziek"] }
]},
{ "id": "erfgoed", "naam": "Monumenten en archeologie", "icoon": "i-erfgoed", "werk": [
  { "id": "monument", "naam": "Een monument verbouwen of onderhouden", "naar": ["i-erfgoed", "monument"], "zoek": ["monument", "rijksmonument"] },
  { "id": "archeologie", "naam": "Graven waar archeologie in de grond kan zitten", "naar": ["i-erfgoed", "archeologie"], "zoek": ["archeologie", "archeologisch"] }
]},
{ "id": "buiten", "naam": "Buiten, water en recreatie", "icoon": "i-recreatie", "werk": [
  { "id": "evenement", "naam": "Een evenement organiseren", "naar": ["i-recreatie", "evenement"], "zoek": ["evenement", "festival", "feest"] },
  { "id": "kamperen", "naam": "Kamperen of een recreatiewoning", "naar": ["i-recreatie", "verblijf"], "zoek": ["kamperen", "camping", "vakantiewoning"] },
  { "id": "ligplaats", "naam": "Een boot aanleggen of een steiger bouwen", "naar": ["i-recreatie", "varen"], "zoek": ["boot", "steiger", "ligplaats"] },
  { "id": "sloot", "naam": "Werken aan een sloot, dijk of oever", "naar": ["i-water", "keringen"], "zoek": ["sloot", "dijk", "oever", "dempen"] }
]},
{ "id": "agrarisch", "naam": "Boerderij en dieren", "icoon": "i-landbouw", "werk": [
  { "id": "dieren", "naam": "Dieren of vee houden", "naar": ["i-landbouw", "vee"], "zoek": ["vee", "paarden", "kippen", "stal"] },
  { "id": "kas", "naam": "Een kas bouwen of gewassen telen", "naar": ["i-landbouw", "teelt"], "zoek": ["kas", "teelt", "tuinbouw"] },
  { "id": "mest", "naam": "Mest opslaan of uitrijden", "naar": ["i-landbouw", "mest"], "zoek": ["mest", "kuilvoer"] }
]}
]
};
