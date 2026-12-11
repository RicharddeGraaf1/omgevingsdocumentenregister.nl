// Cloudflare Pages Function — server-side proxy naar de OCD-API (ocd.elconteo.nl).
//
// Waarom een proxy en niet rechtstreeks vanuit de browser:
//   1. OCD_API_KEY_PUBLIC blijft server-side (staat nooit in de HTML)
//   2. Cloudflare-edge in het pad → DDoS-bescherming + WAF
//   3. Same-origin vanuit de browser, dus geen CORS-configuratie nodig
//
// Whitelist: alleen de paden die dit register gebruikt. Zonder whitelist is
// dit een open proxy op de hele OCD-API.
//
// Caching: alleen browser-caching via `Cache-Control` (zie de noot bij s-maxage
// hieronder: de edge cachet Function-antwoorden niet vanzelf). Bewust GEEN
// `caches.default.put` en geen `cf: { cacheTtl }` — die twee lagen zijn niet
// via zone-Purge-Everything te legen, waardoor een foute response uren blijft
// hangen (geleerd op omgevingsvergunningenregister.nl, 2026-06-01).

// De eigen naam van de OCD-API, niet het Railway-adres: de OCD-API draait sinds 2026-10-28 op
// Hetzner (zie c:/GIT/OCD/docs/railway-naar-hetzner-plan.md).
const UPSTREAM = 'https://ocd.elconteo.nl';

const ALLOWED_PREFIXES = [
  '/health',
  '/v1/gezagen',
  '/v1/register',
  '/v1/regelingen/zoek',
  '/v1/viewer/filter-options',
  '/v1/viewer/gio',
  // Regels op maat (/regels-op-maat/): documenten en artikelen op een punt.
  '/v1/viewer/regelmix',
  '/v1/viewer/regeling',
  '/v1/viewer/teksten',
  '/v1/viewer/wro',
  // Vragenbomen: werkzaamheid x overheid -> vergunningcheck + dragende artikelen.
  '/v1/vergunningcheck',
  // Regels op maat: zoeken op een vraag binnen een locatie (geen taalmodel).
  '/v1/regelteksten-bij-vraag',
  // Vectortiles met de locaties (werkingsgebieden) op de PDOK-RD-piramide.
  '/v1/tiles',
  // Welke OW-objecten liggen op dit punt (voor "geldt op uw locatie").
  '/v1/viewer/objecten',
  // Digitale zandbak, tab Over deze locatie: vergunningen rond een punt, per zaak gebundeld.
  // Alleen /zaken: de lijst-, facet- en detailendpoints blijven dicht.
  '/v1/vergunningen/zaken',
];

export async function onRequest({ request, env, params }) {
  const segments = Array.isArray(params.catchall) ? params.catchall : [params.catchall];
  const upstreamPath = '/' + segments.join('/');

  const isAllowed = ALLOWED_PREFIXES.some(
    (p) => upstreamPath === p || upstreamPath.startsWith(p + '/')
  );
  if (!isAllowed) {
    return new Response('Not Found', { status: 404 });
  }

  // Eén POST-endpoint is toegestaan: de batch-tekstopvraag. Die is POST omdat
  // er een wid-lijst in gaat, niet omdat hij iets muteert — de hele OCD-API is
  // read-only. Al het andere blijft GET.
  // Twee POST-endpoints zijn toegestaan; beide zijn read-only (de hele OCD-API is
  // dat). POST omdat er een wid-lijst resp. een vraag in gaat, niet omdat ze muteren.
  const POST_TOEGESTAAN = upstreamPath === '/v1/viewer/teksten' ||
                          upstreamPath === '/v1/regelteksten-bij-vraag';
  if (request.method !== 'GET' && request.method !== 'HEAD' &&
      !(request.method === 'POST' && POST_TOEGESTAAN)) {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const url = new URL(request.url);
  const upstreamReq = new Request(UPSTREAM + upstreamPath + url.search, request);
  upstreamReq.headers.set('X-Api-Key', env.OCD_API_KEY_PUBLIC || '');
  upstreamReq.headers.delete('host');
  upstreamReq.headers.delete('cookie');

  const response = await fetch(upstreamReq);

  // Alleen geslaagde GET's cachen. Een fout antwoord mag niet blijven plakken.
  if (request.method === 'GET' && response.ok) {
    const headers = new Headers(response.headers);
    // browser 5 min. De s-maxage staat erbij, maar LET OP: antwoorden van een
    // Pages Function komen NIET vanzelf in de edge-cache van Cloudflare — elke
    // bezoeker raakt OCD. Gemeten 2026-09-18: landelijk beeld deed twee keer
    // achter elkaar 30 s. Reken bij een traag endpoint dus niet op deze header;
    // maak het endpoint zelf snel (zie OCD p2p.mv_regeling_omvang).
    headers.set('Cache-Control', 'public, max-age=300, s-maxage=86400');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
}
