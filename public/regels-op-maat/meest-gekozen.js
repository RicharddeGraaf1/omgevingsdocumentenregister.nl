/* Meest gekozen vragen (overleg 2026-12-07, actie 5).
 *
 * Deze lijst is bewust leeg tot de echte gegevens er zijn: de gebruiker heeft de meest gekozen
 * vragen in een Excel-bestand. Geen lijst verzinnen: zolang "vragen" leeg is, toont de site dit
 * blok niet.
 *
 * Per vraag:
 *   vraag   de vraag zoals de bezoeker hem kiest ("Mag ik een dakkapel plaatsen?")
 *   werk    id van een werkzaamheid in werkzaamheden.js; daar leidt de vraag naartoe
 *   aantal  optioneel: hoe vaak gekozen, ongewijzigd uit de bron (wordt hier niet herberekend)
 * "bron" zegt waar de lijst vandaan komt; die regel staat onder het blok.
 */
window.RomMeestGekozen = {
"bron": null,
"vragen": []
};
