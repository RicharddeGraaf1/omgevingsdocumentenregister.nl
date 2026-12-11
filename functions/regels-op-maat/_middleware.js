// Voorbeeldkaart voor gedeelde links naar de Digitale zandbak (voorheen Regels op maat) (besluit gebruiker 2026-12-07).
//
// WhatsApp, Slack, Teams en LinkedIn voeren geen javascript uit: zij lezen alleen de HTML die de
// server stuurt. De titel die app.js in het tabblad zet ("Bouwen · Broekhem 33, Valkenburg · …")
// zien zij dus niet. Deze middleware vult daarom op de server, uit de query van de link, de
// <title>, de description en de og-/twitter-tags in public/regels-op-maat/index.html.
//
// Alleen wat in de link staat, niets opgehaald: geen API-call per voorbeeld, en een crawler kan
// zo ook niets anders laten opvragen. Onderwerpnamen staan in thema.js (browsercode); die halen
// we hier niet binnen, de kaart noemt de vraag (?vraag=) en de locatie (?locatie=).
//
// Draait na functions/_middleware.js (www-redirect). Alle andere bestanden onder /regels-op-maat/
// (app.js, rom.css, …) gaan ongewijzigd door.

const NAAM = 'Digitale zandbak · Omgevingsdocumentenregister';
const STANDAARD_OMSCHRIJVING =
  'Welke regels gelden op een adres of perceel? Experimentele omgeving van omgevingsdocumentenregister.nl — ' +
  'onafhankelijk, geen officiële overheidsbron.';

/** Ingekort en zonder stuurtekens: dit komt letterlijk uit een link van een ander. */
function schoon(v, max) {
  if (!v) return '';
  const t = String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

/** Titel en omschrijving uit de query. Geëxporteerd voor de test. */
export function voorbeeld(searchParams) {
  const locatie = schoon(searchParams.get('locatie'), 100);
  const heeftPunt = searchParams.has('x') && searchParams.has('y');
  const vraag = schoon(searchParams.get('vraag'), 80);
  if (!locatie && !heeftPunt) return { titel: NAAM, omschrijving: STANDAARD_OMSCHRIJVING };
  const waar = locatie || 'een gekozen punt op de kaart';
  const titel = (vraag ? '“' + vraag + '” · ' : '') + 'Regels op ' + waar;
  const omschrijving = (vraag ? 'Regels bij “' + vraag + '” ' : 'Welke regels gelden ') +
    'op ' + waar + ': omgevingsplan, verordeningen en bestemmingsplannen per onderwerp, tot op het artikel. ' +
    'Onafhankelijk register, geen officiële overheidsbron.';
  return { titel, omschrijving };
}

function attr(v) {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const isPagina = url.pathname === '/regels-op-maat/' || url.pathname === '/regels-op-maat/index.html';
  if (!isPagina || (request.method !== 'GET' && request.method !== 'HEAD')) return context.next();

  const antwoord = await context.next();
  if (!antwoord.ok || !(antwoord.headers.get('content-type') || '').includes('text/html')) return antwoord;

  const { titel, omschrijving } = voorbeeld(url.searchParams);
  // og:url = de link zoals gedeeld (met query), zodat de kaart bij precies deze locatie hoort.
  const deelUrl = 'https://' + url.host + '/regels-op-maat/' + url.search;
  const tags = [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', NAAM],
    ['property', 'og:locale', 'nl_NL'],
    ['property', 'og:title', titel],
    ['property', 'og:description', omschrijving],
    ['property', 'og:url', deelUrl],
    ['name', 'twitter:card', 'summary'],
    ['name', 'twitter:title', titel],
    ['name', 'twitter:description', omschrijving],
  ].map(([k, n, v]) => '<meta ' + k + '="' + n + '" content="' + attr(v) + '">').join('\n');

  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(titel === NAAM ? NAAM : titel + ' · ' + NAAM); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', omschrijving); } })
    .on('head', { element(e) { e.append('\n' + tags + '\n', { html: true }); } })
    .transform(antwoord);
}
