/* Meest gekozen vragen (overleg 2026-12-07, actie 5).
 *
 * Voorbeeldvragen die de gebruiker aanleverde (2026-12-09), in de volgorde van die lijst:
 * meeste stemmen eerst. De tekst van elke vraag staat er ongewijzigd. Vragen over beleid
 * (hoogwater, mobiliteit, stikstof) staan er niet in: die leiden niet naar een werkzaamheid.
 *
 * Per vraag:
 *   vraag   de vraag zoals de bezoeker hem kiest
 *   werk    id van een werkzaamheid in werkzaamheden.js; daar leidt de vraag naartoe
 *   aantal  optioneel: hoe vaak gekozen, ongewijzigd uit de bron (wordt hier niet herberekend)
 * "bron" zegt waar de lijst vandaan komt; die regel staat onder het blok.
 */
window.RomMeestGekozen = {
"bron": "voorbeeldvragen, gekozen op basis van waar mensen het vaakst naar zoeken",
"vragen": [
  { "vraag": "Wat zijn hier de regels omtrent asbest verwijderen?", "werk": "asbest" },
  { "vraag": "Wat zijn de regels omtrent het bouwen van een dakkapel?", "werk": "dakkapel" },
  { "vraag": "Wat zijn de regels omtrent het beginnen van een B&B?", "werk": "aanhuis" },
  { "vraag": "Mag ik hier een kapperszaak beginnen?", "werk": "aanhuis" },
  { "vraag": "Mag ik hier een boom verwijderen?", "werk": "boom" },
  { "vraag": "Mag hier een mantelzorgwoning geplaatst worden?", "werk": "mantelzorg" },
  { "vraag": "Mag ik water uit de sloot onttrekken voor het besproeien van gewassen?", "werk": "beregenen" }
]
};
