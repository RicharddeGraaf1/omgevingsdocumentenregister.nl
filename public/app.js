/* Omgevingsdocumentenregister — router + views.
 * Zero-build vanilla. Praat met de OCD-API via de /api-proxy (Pages Function),
 * zodat de API-sleutel server-side blijft. Lokaal: rechtstreeks naar :8002.
 */
(function () {
  'use strict';

  /* Altijd same-origin via de proxy — ook lokaal.
     Hier stond een lokaal-uitzondering die rechtstreeks naar
     http://localhost:8002 ging. Dat brak zodra een tweede bestand (gio.js)
     bij dezelfde pagina hoorde: die praatte via /api, app.js via 8002, en de
     ene helft van het scherm werkte terwijl de andere "Failed to fetch" gaf.
     Bovendien is 8002 cross-origin, dus het hing ook nog aan de CORS-lijst
     van de API. Lokaal draai je de proxy: c:/tmp/register-lokaal.py. */
  var API = '/api';
  var view = document.getElementById('view');

  /* ── Helpers ──────────────────────────────────────────── */

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      // Via de CSSOM, niet als attribuut: de CSP (style-src zonder 'unsafe-inline')
      // blokkeert style="…"-attributen stil. Zo bleven staafjes en de GIO-plaat
      // zonder afmetingen (gevonden 2026-09-16).
      else if (k === 'style') { if (attrs[k] != null) n.style.cssText = attrs[k]; }
      else if (k === 'html') n.innerHTML = attrs[k];
      else if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }

  function api(pad) {
    return fetch(API + pad, { headers: { 'Accept': 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('API gaf ' + r.status + ' op ' + pad);
      return r.json();
    });
  }

  function apiPost(pad, body) {
    return fetch(API + pad, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error('API gaf ' + r.status + ' op ' + pad);
      return r.json();
    });
  }

  function nl(n) { return (n == null) ? '—' : Number(n).toLocaleString('nl-NL'); }

  /** FRBR-work uit een expression: '/akn/…/omgevingsplan/nld@2026-03-12;1' → '/akn/…/omgevingsplan'.
   *  Dit is de sleutel waarop de satellieten hun oordeel publiceren; op de
   *  expression sleutelen zou elke link laten rotten bij een nieuwe versie. */
  function werkVan(expression) {
    return String(expression || '').split('/nld@')[0];
  }

  function isOw(id) { return String(id).indexOf('/akn/') === 0; }

  /** Link naar de documentpagina. Ow-expressies beginnen met '/', IMRO-idn's
   *  niet — zonder normalisatie werd dat '/documentNL.IMRO…'. */
  function documentHref(id) {
    return '/document/' + String(id).replace(/^\//, '');
  }

  function leeg(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function laden(tekst) { return el('p', { class: 'loading', text: tekst || 'Bezig met ophalen…' }); }

  function fout(e) {
    return el('div', { class: 'error' }, [
      el('p', { text: 'Er ging iets mis bij het ophalen: ' + e.message }),
      el('p', { class: 'muted', text: 'Er wordt hier bewust niets getoond in plaats van een gok of een oude waarde.' })
    ]);
  }

  function kruimels(paden) {
    var n = el('nav', { class: 'crumbs', 'aria-label': 'Kruimelpad' });
    paden.forEach(function (p, i) {
      if (i) n.appendChild(document.createTextNode(' / '));
      n.appendChild(p.href ? el('a', { href: p.href, text: p.tekst }) : el('span', { text: p.tekst }));
    });
    return n;
  }

  function kop(titel, lead) {
    return el('div', { class: 'page-head' }, [
      el('div', { class: 'kop-tekst' }, [
        el('h1', { text: titel }),
        lead ? el('p', { class: 'lead', text: lead }) : null
      ])
    ]);
  }

  /** Kop met ruimte rechts voor de oordelen van aangesloten bronnen. */
  function kopMetLenzen(titel, soort, id) {
    var blok = kop(titel);
    // Een documenttitel is brontekst (stijl C: serif); een bronhouder niet.
    if (soort === 'documenten') blok.classList.add('page-head-bron');
    Lenzen.strook(blok, soort, id);
    return blok;
  }

  /* ── Router ───────────────────────────────────────────── */

  var routes = [
    { m: /^\/(zoeken)?$/, fn: viewZoeken, nav: 'zoeken' },
    { m: /^\/document(\/.+)$/, fn: viewDocument, nav: 'zoeken' },
    { m: /^\/bronhouders\/([^/]+)$/, fn: viewBronhouder, nav: 'bronhouders' },
    { m: /^\/bronhouders\/?$/, fn: viewBronhouders, nav: 'bronhouders' },
    { m: /^\/landelijk-beeld\/?$/, fn: viewLandelijk, nav: 'landelijk-beeld' },
    { m: /^\/over-het-register\/?$/, fn: viewOver, nav: 'over-het-register' },
    { m: /^\/vragenbomen\/([^/]+)\/([^/]+)\/?$/, fn: vbPagina, nav: 'vragenbomen' },
    { m: /^\/vragenbomen\/([^/]+)\/?$/, fn: vbOverheden, nav: 'vragenbomen' },
    { m: /^\/vragenbomen\/?$/, fn: vbZoek, nav: 'vragenbomen' }
  ];

  function router() {
    var pad = decodeURIComponent(location.pathname);
    leeg(view);
    for (var i = 0; i < routes.length; i++) {
      var hit = routes[i].m.exec(pad);
      if (hit) {
        markeerNav(routes[i].nav);
        routes[i].fn(hit);
        return;
      }
    }
    markeerNav(null);
    view.appendChild(kop('Pagina niet gevonden'));
    view.appendChild(el('p', {}, [el('a', { href: '/zoeken', text: 'Naar zoeken' })]));
  }

  function markeerNav(sleutel) {
    document.querySelectorAll('.site-nav a').forEach(function (a) {
      if (a.getAttribute('data-nav') === sleutel) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function ga(pad) { history.pushState(null, '', pad); router(); window.scrollTo(0, 0); }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var href = a.getAttribute('href');
    // data-volledig: een eigen pagina buiten deze SPA (Regels op maat) — gewoon laden.
    if (!href || href.charAt(0) !== '/' || a.hasAttribute('target') || a.hasAttribute('data-volledig')) return;
    e.preventDefault();
    ga(href);
  });
  window.addEventListener('popstate', router);

  /* ── Thema ────────────────────────────────────────────── */
  var tt = document.getElementById('themeToggle');
  var bewaard = null;
  try { bewaard = localStorage.getItem('odr-thema'); } catch (e) { /* private mode */ }
  if (bewaard) document.documentElement.setAttribute('data-theme', bewaard);
  tt.addEventListener('click', function () {
    var nu = document.documentElement.getAttribute('data-theme');
    var donkerNu = nu ? nu === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    var volgend = donkerNu ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', volgend);
    try { localStorage.setItem('odr-thema', volgend); } catch (e) { /* negeren */ }
    tt.querySelector('.tt-label').textContent = volgend === 'dark' ? 'Donker' : 'Licht';
  });

  /* ── View: zoeken ─────────────────────────────────────── */

  function zoekStaat() {
    var p = new URLSearchParams(location.search);
    return {
      q: p.get('q') || '',
      bestuurslaag: p.getAll('bestuurslaag'),
      documenttype: p.getAll('documenttype'),
      wro: p.get('wro') === '1',
      offset: parseInt(p.get('offset') || '0', 10),
      sort_by: p.get('sort_by') || 'relevantie'
    };
  }

  function zoekUrl(s) {
    var p = new URLSearchParams();
    if (s.q) p.set('q', s.q);
    s.bestuurslaag.forEach(function (v) { p.append('bestuurslaag', v); });
    s.documenttype.forEach(function (v) { p.append('documenttype', v); });
    if (s.wro) p.set('wro', '1');
    if (s.offset) p.set('offset', String(s.offset));
    if (s.sort_by !== 'relevantie') p.set('sort_by', s.sort_by);
    var qs = p.toString();
    return '/zoeken' + (qs ? '?' + qs : '');
  }

  var LIMIT = 25;

  function viewZoeken() {
    var s = zoekStaat();

    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Zoeken in omgevingsdocumenten' }]));
    view.appendChild(kop('Zoeken in omgevingsdocumenten',
      'Alle omgevingsdocumenten onder de Omgevingswet, plus de bestemmingsplannen en beheersverordeningen die onder het overgangsrecht nog gelden.'));

    var invoer = el('input', { type: 'search', id: 'q', value: s.q, placeholder: 'bijvoorbeeld: geluidzone industrie' });
    var form = el('form', { class: 'searchbar' }, [
      el('div', { class: 'field' }, [
        el('label', { for: 'q', text: 'Zoek in titel, identificatie of artikeltekst' }),
        invoer
      ]),
      el('button', { class: 'btn', type: 'submit', text: 'Zoeken' })
    ]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      s.q = invoer.value.trim(); s.offset = 0;
      ga(zoekUrl(s));
    });
    view.appendChild(form);

    var zij = el('aside', { class: 'facets', 'aria-label': 'Verfijnen' });
    var hoofd = el('div');
    view.appendChild(el('div', { class: 'cols' }, [zij, hoofd]));

    hoofd.appendChild(laden());

    Promise.all([
      api('/v1/regelingen/zoek' + bouwQuery(s)),
      api('/v1/viewer/filter-options').catch(function () { return null; })
    ]).then(function (r) {
      toonFacetten(zij, s, r[0], r[1]);
      toonResultaten(hoofd, s, r[0]);
    }).catch(function (e) { leeg(hoofd); hoofd.appendChild(fout(e)); });
  }

  function bouwQuery(s) {
    var p = new URLSearchParams();
    if (s.q) p.set('q', s.q);
    if (s.bestuurslaag.length) p.set('bestuurslaag', s.bestuurslaag.join(','));
    if (s.documenttype.length) p.set('documenttype', s.documenttype.join(','));
    // Wro alleen mét zoekterm: zonder `q` haalt de bron élk ruimtelijk
    // instrument op (tienduizenden rijen) om er één pagina uit te snijden.
    if (s.wro && s.q) p.set('wro', 'true');
    p.set('limit', String(LIMIT));
    p.set('offset', String(s.offset));
    p.set('sort_by', s.sort_by);
    return '?' + p.toString();
  }

  function toonFacetten(zij, s, res, opties) {
    leeg(zij);
    zij.appendChild(el('h2', { text: 'Verfijnen' }));

    var lagen = (res.facets && res.facets.bestuurslaag) || {};
    var fsL = el('fieldset', { class: 'facet' }, [el('legend', { text: 'Bestuurslaag' })]);
    Object.keys(lagen).sort().forEach(function (laag) {
      fsL.appendChild(vinkje(laag, lagen[laag], s.bestuurslaag.indexOf(laag) !== -1, function (aan) {
        s.bestuurslaag = wissel(s.bestuurslaag, laag, aan); s.offset = 0; ga(zoekUrl(s));
      }));
    });
    zij.appendChild(fsL);

    if (opties && opties.documenttypen) {
      var fsD = el('fieldset', { class: 'facet' }, [el('legend', { text: 'Documenttype' })]);
      opties.documenttypen.slice(0, 18).forEach(function (t) {
        fsD.appendChild(vinkje(t, null, s.documenttype.indexOf(t) !== -1, function (aan) {
          s.documenttype = wissel(s.documenttype, t, aan); s.offset = 0; ga(zoekUrl(s));
        }));
      });
      zij.appendChild(fsD);
    }

    var fsR = el('fieldset', { class: 'facet' }, [el('legend', { text: 'Regime' })]);
    fsR.appendChild(vinkje('Wro-plannen meenemen (oud regime)', null, s.wro, function (aan) {
      s.wro = aan; s.offset = 0; ga(zoekUrl(s));
    }));
    if (s.wro && !s.q) {
      fsR.appendChild(el('p', { class: 'muted', style: 'margin:4px 0 0',
        text: 'Wro-plannen worden pas meegenomen zodra je een zoekterm invult — de voorraad is te groot om ongefilterd te doorlopen.' }));
    }
    zij.appendChild(fsR);

    zij.appendChild(el('p', { class: 'muted', style: 'margin-top:14px' , text:
      'Aantallen staan alleen bij bestuurslaag: dat is de enige dimensie waarvoor de bron vandaag een telling meegeeft. Liever geen getal dan een geschat getal.' }));
  }

  function vinkje(label, n, aan, bij) {
    var inp = el('input', { type: 'checkbox' });
    inp.checked = !!aan;
    inp.addEventListener('change', function () { bij(inp.checked); });
    return el('label', {}, [inp, el('span', { text: label }), n != null ? el('span', { class: 'n', text: nl(n) }) : null]);
  }

  function wissel(lijst, waarde, aan) {
    var uit = lijst.filter(function (v) { return v !== waarde; });
    if (aan) uit.push(waarde);
    return uit;
  }

  function toonResultaten(hoofd, s, res) {
    leeg(hoofd);

    var balk = el('div', { class: 'resultbar' }, [
      el('span', { class: 'count', html: '<b>' + nl(res.totaal) + '</b> documenten' })
    ]);
    var chips = el('div', { class: 'chips' });
    if (s.q) chips.appendChild(chip('“' + s.q + '”', function () { s.q = ''; s.offset = 0; ga(zoekUrl(s)); }));
    s.bestuurslaag.forEach(function (v) {
      chips.appendChild(chip(v, function () { s.bestuurslaag = wissel(s.bestuurslaag, v, false); s.offset = 0; ga(zoekUrl(s)); }));
    });
    s.documenttype.forEach(function (v) {
      chips.appendChild(chip(v, function () { s.documenttype = wissel(s.documenttype, v, false); s.offset = 0; ga(zoekUrl(s)); }));
    });
    balk.appendChild(chips);
    hoofd.appendChild(balk);

    if (!res.regelingen.length) {
      hoofd.appendChild(el('p', { class: 'loading', text: 'Geen documenten gevonden voor deze combinatie.' }));
      return;
    }

    var lijst = el('ul', { class: 'hits' });
    res.regelingen.forEach(function (r) {
      var werk = werkVan(r.expression);
      var titelLink = el('a', { href: documentHref(r.expression), text: r.titel || '(zonder opschrift)' });

      lijst.appendChild(el('li', { class: 'hit' }, [
        el('h3', {}, [titelLink]),
        el('div', { class: 'side' }, [
          el('span', { class: 'tag ' + (r.regime === 'Ow' ? 'tag-ow' : 'tag-wro'), text: r.regime === 'Ow' ? 'STOP/TPOD' : 'IMRO · oud regime' }),
          r.totaal_artikelen ? el('div', { style: 'margin-top:6px', text: nl(r.totaal_artikelen) + ' artikelen' }) : null,
          (r.hits_in_tekst != null) ? el('div', { text: nl(r.hits_in_tekst) + ' treffers' }) : null
        ]),
        el('div', { class: 'id', text: werk }),
        el('div', { class: 'meta', text: [r.documenttype, r.bronhouder && r.bronhouder.naam, r.bronhouder && r.bronhouder.bestuurslaag].filter(Boolean).join(' · ') })
      ]));
    });
    hoofd.appendChild(lijst);

    var pager = el('div', { class: 'pager' });
    if (s.offset > 0) {
      pager.appendChild(knop('← Vorige', function () { s.offset = Math.max(0, s.offset - LIMIT); ga(zoekUrl(s)); }));
    }
    pager.appendChild(el('span', { class: 'muted', text: (s.offset + 1) + '–' + Math.min(s.offset + LIMIT, res.totaal) + ' van ' + nl(res.totaal) }));
    if (s.offset + LIMIT < res.totaal) {
      pager.appendChild(knop('Volgende →', function () { s.offset += LIMIT; ga(zoekUrl(s)); }));
    }
    hoofd.appendChild(pager);
  }

  function chip(tekst, bij) {
    var b = el('button', { type: 'button', 'aria-label': 'Filter ' + tekst + ' verwijderen', text: '×' });
    b.addEventListener('click', bij);
    return el('span', { class: 'chip' }, [document.createTextNode(tekst), b]);
  }

  function knop(tekst, bij) {
    var b = el('button', { class: 'btn btn-ghost', type: 'button', text: tekst });
    b.addEventListener('click', bij);
    return b;
  }

  /* ── View: documentdetail ─────────────────────────────── */

  function viewDocument(hit) {
    var id = hit[1];
    var werk = werkVan(id);

    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Zoeken', href: '/zoeken' }, { tekst: 'Document' }]));
    var kopBlok = el('div');
    view.appendChild(kopBlok);
    kopBlok.appendChild(laden('Document ophalen…'));

    var inhoud = el('div');
    view.appendChild(inhoud);

    if (isOw(id)) {
      // encodeURIComponent, niet concatenatie: de route is
      // /v1/viewer/regeling/{expression:path}/boom en `expression` moet mét
      // leidende slash aankomen — die staat ook zo in p2p.regeling. Plakken
      // gaf /v1/viewer/regeling/akn/… en dus een lookup zonder slash → 404.
      // Zelfde conventie als OCDviewer (ocd.repository.ts).
      api('/v1/viewer/regeling/' + encodeURIComponent(id) + '/boom').then(function (d) {
        var r = d.regeling || {};
        leeg(kopBlok);
        kopBlok.appendChild(kopMetLenzen(r.titel || '(zonder opschrift)', 'documenten', werk));
        kopBlok.appendChild(metaLijst([
          ['Documenttype', r.type],
          ['Regime', 'Omgevingswet (STOP/TPOD)'],
          ['Werk-identificatie', werk],
          ['Expressie', r.expression],
          ['Vigerend', r.inactief ? 'nee — ' + (r.reden_inactief || 'vervangen') : 'ja, dit is de versie die het register kent']
        ]));
        toonBoom(inhoud, d, id);
      }).catch(function (e) { leeg(kopBlok); kopBlok.appendChild(fout(e)); });
    } else {
      api('/v1/viewer/wro/' + encodeURIComponent(id.replace(/^\//, '')) + '/detail').then(function (d) {
        var p = d.plan || {};
        leeg(kopBlok);
        kopBlok.appendChild(kopMetLenzen(p.naam || '(zonder naam)', 'documenten', werk));
        kopBlok.appendChild(metaLijst([
          ['Plantype', p.type],
          ['Regime', 'Wro (IMRO) — geldig tot uiterlijk 1 januari 2032'],
          ['Planidentificatie', p.idn],
          ['Planstatus', p.status],
          ['Datum', p.datum],
          ['Bronhouder', p.bronhouder]
        ]));
        toonWro(inhoud, d);
      }).catch(function (e) { leeg(kopBlok); kopBlok.appendChild(fout(e)); });
    }
  }

  function metaLijst(paren) {
    var dl = el('dl', { class: 'kpis' });
    paren.forEach(function (p) {
      if (p[1] == null || p[1] === '') return;
      dl.appendChild(el('div', { class: 'kpi' }, [
        el('dt', { text: p[0] }),
        el('dd', { class: (String(p[1]).length > 26 || String(p[1]).charAt(0) === '/') ? 'mono' : '', text: String(p[1]) })
      ]));
    });
    return dl;
  }

  /* wid -> <li> in de boom, gevuld tijdens het renderen. Nodig voor het
     onderwerp-filter: de API geeft wids terug, de boom kent knopen. */
  var widLi = {};

  /* Onderwerp-strook boven de boom.
   *
   * Bewust GEEN etiket op documentniveau. Een omgevingsplan raakt mediaan 5 van
   * de 9 onderwerpen (Arnhem alle 9), en `procedures` zit op 94% van alle
   * documenten — als kenmerk onderscheidt het dus niets. Wat het wél is, is een
   * VERDELING: "hier zit veel over geluid en weinig over infrastructuur". Daarom
   * tellingen naast elke naam, en daarom filtert een klik de boom in plaats van
   * dat er een badge verschijnt.
   *
   * De classificatie zit op artikelniveau (mediaan 1 onderwerp per element);
   * daar is hij scherp. Zie docs/onderwerpen-plan.md voor de metingen. */
  function toonOnderwerpen(doel, expression) {
    // De sectie NU aanmaken en plaatsen, pas later vullen. Eerder gebeurde het
    // appenden in de .then() en landde de strook dus onder het kolommenblok dat
    // intussen al was toegevoegd — zichtbaar als "filter staat onder de boom".
    var sectie = el('section', { class: 'onderwerpen' });
    doel.appendChild(sectie);

    api('/v1/viewer/regeling/' + encodeURIComponent(expression) + '/onderwerpen')
      .then(function (d) {
        // Tel wat de boom kan AANWIJZEN, niet wat de API telt.
        //
        // De API telt regel-onderdelen: de classificatie zit op lid-niveau. De
        // boom vouwt leden in hun artikel (`registreerVerborgen`), dus 29 leden
        // kunnen één artikel zijn — en dan belooft de knop 29 terwijl je er één
        // ziet oplichten. `widLi` is hier gegarandeerd gevuld: `toonBoom` bouwt
        // de boom synchroon af voordat deze `.then()` aan de beurt komt.
        function trefferKnopen(wids) {
          var gezien = new Set();
          (wids || []).forEach(function (w) { if (widLi[w]) gezien.add(widLi[w]); });
          return gezien;
        }

        /* Benoem de eenheid, want een kaal getal naast een categorie laat de
           lezer raden waar het over gaat — en als hij dan artikelen telt en op
           iets anders uitkomt, lijkt het register te haperen. In de praktijk
           zijn het bijna altijd artikelen (Arnhem: 725 artikelen tegen 4
           divisieteksten), maar dat "bijna" hardcoderen zou weer een belofte
           zijn die soms niet klopt. Daarom geteld naar het type dat in de boom
           voor de knoop staat. */
        function omschrijf(knopen) {
          var per = {};
          knopen.forEach(function (li) {
            var s = li.querySelector('.nd-type');
            var naam = ((s && s.textContent) || 'element').toLowerCase();
            per[naam] = (per[naam] || 0) + 1;
          });
          return Object.keys(per)
            .sort(function (a, b) { return per[b] - per[a]; })
            .map(function (k) { return per[k] + ' ' + k + (per[k] > 1 ? 'en' : ''); })
            .join(', ');
        }

        function meet(x) {
          var knopen = trefferKnopen(x.wids);
          return { naam: x.naam, wids: x.wids, n: knopen.size, uitleg: omschrijf(knopen) };
        }
        var lijst = (d.categorieen || d.onderwerpen || []).map(function (o) {
          var h = meet(o);
          h.sub = (o.sub || []).map(meet).filter(function (s) { return s.n > 0; });
          return h;
        }).filter(function (o) { return o.n > 0; }).sort(function (a, b) { return b.n - a.n; });
        var typen = (d.type_bepalingen || []).map(meet)
          .filter(function (t) { return t.n > 0; })
          .sort(function (a, b) { return b.n - a.n; });
        var onbekend = meet(d.niet_ingedeeld || { naam: 'niet ingedeeld', wids: [] });
        if (!lijst.length && !typen.length) { sectie.remove(); return; }

        sectie.appendChild(el('h3', { text: 'Regels filteren' }));
        var rij = el('div', { class: 'ow-rij' });
        var subrij = el('div', { class: 'ow-rij ow-sub' });
        var typerij = el('div', { class: 'ow-rij ow-type' });
        var aslabel = el('p', { class: 'ow-aslabel muted', text: 'Soort bepaling' });
        var actief = {};      // categorie      -> wids
        var actiefSub = {};   // subcategorie   -> wids
        var actiefType = {};  // typeBepaling   -> wids

        function herteken() {
          // Subcategorieën van álle actieve hoofdcategorieën, grootste eerst.
          // Verdwijnt een hoofdcategorie, dan verdwijnen zijn subs mee — anders
          // blijf je filteren op iets wat je niet meer ziet staan.
          leeg(subrij);
          var zichtbaar = {};
          lijst.forEach(function (o) {
            if (!actief[o.naam]) return;
            (o.sub || []).forEach(function (sc) { zichtbaar[sc.naam] = sc; });
          });
          Object.keys(actiefSub).forEach(function (naam) {
            if (!zichtbaar[naam]) delete actiefSub[naam];
          });
          var namen = Object.keys(zichtbaar).sort(function (a, b) {
            return zichtbaar[b].n - zichtbaar[a].n;
          });
          namen.forEach(function (naam) {
            var sc = zichtbaar[naam];
            var k = el('button', { type: 'button', class: 'ow ow-sub-knop',
              title: sc.naam + ' — ' + sc.uitleg,
              'aria-pressed': actiefSub[naam] ? 'true' : 'false' }, [
              el('span', { class: 'ow-naam', text: sc.naam }),
              el('span', { class: 'ow-n', text: String(sc.n) })
            ]);
            k.addEventListener('click', function () {
              if (actiefSub[naam]) delete actiefSub[naam]; else actiefSub[naam] = sc.wids || [];
              herteken();
            });
            subrij.appendChild(k);
          });
          // Staat er een subcategorie aan, dan is DIE het onderwerp-filter —
          // anders het hoofdniveau. Allebei tegelijk zou de smalle keuze weer
          // verbreden. Het type-filter is een aparte as en komt er los bij.
          var onderwerp = Object.keys(actiefSub).length ? actiefSub : actief;
          tekenTypen(onderwerp);
          pasFilterToe(onderwerp, actiefType);
        }

        /* De type-rij hoort zich te schikken naar wat erboven aanstaat: staat
           `geur` aan, dan zijn de soorten bepaling die je ziet de soorten die
           BINNEN geur voorkomen, met hun aantal daarbinnen. Anders belooft een
           knop "meldingsplicht 344" iets wat na het klikken nul treffers geeft,
           en dat leest als een kapot filter.

           Eenrichtingsverkeer: het onderwerp begrenst de typen, niet andersom.
           Wederzijds herschalen zou betekenen dat elke klik beide rijen
           hertekent en je de knop die je net indrukte ziet verspringen. */
        function tekenTypen(onderwerp) {
          leeg(typerij);
          var namen = Object.keys(onderwerp);
          var binnen = null;
          if (namen.length) {
            binnen = new Set();
            namen.forEach(function (n) {
              (onderwerp[n] || []).forEach(function (w) { binnen.add(w); });
            });
          }

          var zichtbaar = typen.map(function (t) {
            if (!binnen) return t;
            var wids = (t.wids || []).filter(function (w) { return binnen.has(w); });
            return { naam: t.naam, wids: wids, n: trefferKnopen(wids).size,
                     uitleg: t.uitleg };
          }).filter(function (t) { return t.n > 0; })
            .sort(function (a, b) { return b.n - a.n; });

          // Een type dat door de nieuwe onderwerp-keuze wegvalt, mag niet als
          // onzichtbaar filter blijven hangen.
          var bestaat = {};
          zichtbaar.forEach(function (t) { bestaat[t.naam] = t; });
          Object.keys(actiefType).forEach(function (naam) {
            if (!bestaat[naam]) delete actiefType[naam];
            else actiefType[naam] = bestaat[naam].wids;
          });

          aslabel.style.display = zichtbaar.length ? '' : 'none';
          zichtbaar.forEach(function (t) {
            var k = el('button', { type: 'button', class: 'ow ow-type-knop',
              title: t.naam + ' — ' + t.uitleg,
              'aria-pressed': actiefType[t.naam] ? 'true' : 'false' }, [
              el('span', { class: 'ow-naam', text: t.naam }),
              el('span', { class: 'ow-n', text: String(t.n) })
            ]);
            k.addEventListener('click', function () {
              if (actiefType[t.naam]) delete actiefType[t.naam];
              else actiefType[t.naam] = t.wids || [];
              herteken();
            });
            typerij.appendChild(k);
          });
        }

        lijst.forEach(function (o) {
          var knop = el('button', { type: 'button', class: 'ow',
            title: o.naam + ' — ' + o.uitleg, 'aria-pressed': 'false' }, [
            el('span', { class: 'ow-naam', text: o.naam }),
            el('span', { class: 'ow-n', text: String(o.n) })
          ]);
          knop.addEventListener('click', function () {
            if (actief[o.naam]) delete actief[o.naam]; else actief[o.naam] = o.wids || [];
            knop.setAttribute('aria-pressed', actief[o.naam] ? 'true' : 'false');
            herteken();
          });
          rij.appendChild(knop);
        });
        // "Niet ingedeeld" hoort zichtbaar te zijn, niet weggemoffeld: het is
        // de eerlijke prijs van de keuze om liever niets te zeggen dan iets
        // verkeerds. Zonder deze knop lijkt het document volledig ingedeeld.
        if (onbekend.n) {
          var knopOnbekend = el('button', { type: 'button', class: 'ow ow-onbekend',
            title: 'Artikelen waar het register geen categorie voor heeft — '
                 + onbekend.uitleg, 'aria-pressed': 'false' }, [
            el('span', { class: 'ow-naam', text: 'niet ingedeeld' }),
            el('span', { class: 'ow-n', text: String(onbekend.n) })
          ]);
          knopOnbekend.addEventListener('click', function () {
            if (actief['(niet ingedeeld)']) delete actief['(niet ingedeeld)'];
            else actief['(niet ingedeeld)'] = onbekend.wids || [];
            knopOnbekend.setAttribute('aria-pressed',
              actief['(niet ingedeeld)'] ? 'true' : 'false');
            herteken();
          });
          rij.appendChild(knopOnbekend);
        }

        sectie.appendChild(rij);
        sectie.appendChild(subrij);

        // Tweede as: wat VOOR bepaling is het. "Laat me alle meldplichten zien"
        // is een andere vraag dan "laat me alles over geur zien" — en tot
        // 2026-08 kon je die eerste niet stellen omdat de typen als
        // subcategorie tussen de onderwerpen stonden.
        //
        // De knoppen zelf worden door `tekenTypen` gezet, want hun aantal hangt
        // af van wat erboven aanstaat.
        if (typen.length) {
          sectie.appendChild(aslabel);
          sectie.appendChild(typerij);
        }
        herteken();

        // Dezelfde eenheid als de knoppen: knopen in de boom, niet de
        // regel-onderdelen die de API telt. Anders staat er een noemer onder
        // een rij getallen die iets anders meet.
        var alle = new Set();
        lijst.forEach(function (o) {
          (o.wids || []).forEach(function (w) { if (widLi[w]) alle.add(widLi[w]); });
        });
        if (alle.size) {
          sectie.appendChild(el('p', { class: 'ow-dekking muted', text:
            omschrijf(alle) + ' ingedeeld op categorie'
            + (onbekend.n ? ', ' + onbekend.n + ' niet' : '')
            + '. Indeling op basis van de kopjes boven het artikel; '
            + 'geen juridische status.' }));
        }
      })
      .catch(function () { sectie.remove(); });
  }

  /* Twee ASSEN, dus een DOORSNEDE en geen vereniging.
     Binnen een as is het "of" (geur of geluid), tussen de assen "en" —
     "toepassingsbereik binnen geur" is de vraag die iemand stelt, niet
     "alles wat geur is plus alles wat toepassingsbereik is". Een as zonder
     actieve knop legt geen beperking op. */
  function pasFilterToe() {
    var boom = document.querySelector('.doc-boom .boom');
    if (!boom) return;
    Array.prototype.forEach.call(boom.querySelectorAll('li'), function (li) {
      li.classList.remove('ow-raakt', 'ow-pad');
    });

    var assen = [];
    Array.prototype.forEach.call(arguments, function (as) {
      var namen = Object.keys(as || {});
      if (!namen.length) return;
      var set = new Set();
      namen.forEach(function (n) { (as[n] || []).forEach(function (w) { set.add(w); }); });
      assen.push(set);
    });

    boom.classList.toggle('ow-filter', assen.length > 0);
    if (!assen.length) return;

    var treffers = assen[0];
    for (var i = 1; i < assen.length; i++) {
      var vorige = treffers;
      treffers = new Set();
      assen[i].forEach(function (w) { if (vorige.has(w)) treffers.add(w); });
    }

    treffers.forEach(function (wid) {
      var li = widLi[wid];
      if (!li) return;
      li.classList.add('ow-raakt');
      // Voorouders zichtbaar houden, anders verdwijnt de treffer met zijn
      // hoofdstuk mee en zie je een lege boom.
      for (var p = li.parentNode; p && p !== boom; p = p.parentNode) {
        if (p.tagName === 'LI') p.classList.add('ow-pad');
      }
    });
  }

  function toonBoom(node, d, expression) {
    widLi = {};
    node.appendChild(el('h2', { text: 'Documentstructuur' }));
    var n = telBoom(d.boom || []);
    node.appendChild(el('p', { class: 'muted', text:
      n.elementen + ' elementen, waarvan ' + n.metTekst + ' met tekst' }));

    // Strook boven het kolommenblok: hij hoort bij de boom, niet bij de tekst,
    // en blijft zo ook staan als de boom over de volle breedte gaat.
    toonOnderwerpen(node, expression);

    var kolommen = el('div', { class: 'doc-cols' });
    var links = el('div', { class: 'doc-boom' });
    var rechts = el('div', { class: 'doc-tekst' });
    kolommen.appendChild(links);
    kolommen.appendChild(rechts);
    var breed = el('button', { type: 'button', class: 'breedschakelaar', 'aria-pressed': 'false',
      text: 'Boom over volle breedte' });
    breed.addEventListener('click', function () {
      var aan = kolommen.classList.toggle('alleen-boom');
      breed.setAttribute('aria-pressed', String(aan));
      breed.textContent = aan ? 'Tekst er weer naast' : 'Boom over volle breedte';
    });
    node.appendChild(breed);
    node.appendChild(kolommen);

    var ul = el('ul', { class: 'boom' });
    (d.boom || []).forEach(function (k) {
      var knoop = boomNode(k, expression, rechts);
      if (knoop) ul.appendChild(knoop);
    });
    links.appendChild(ul);

    // Meteen het eerste onderdeel met tekst openen; een leeg rechterpaneel
    // naast een boom van honderd regels nodigt niet uit.
    var eerste = eersteMetTekst(d.boom || []);
    if (eerste) toonInhoud(expression, eerste, rechts);
    else rechts.appendChild(el('p', { class: 'tekst-hint', text: 'Dit document heeft geen leesbare tekst-elementen.' }));
  }

  function eersteMetTekst(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].heeft_tekst) return nodes[i];
      var d = eersteMetTekst(nodes[i].kinderen || []);
      if (d) return d;
    }
    return null;
  }

  /* Voorkeur voor de begrijpelijke weergave onthouden over artikelen heen. */
  var begrijpelijkAan = false;
  try { begrijpelijkAan = localStorage.getItem('odr-begrijpelijk') === '1'; } catch (e) { /* private mode */ }

  /** Verzamelt een knoop plus zijn tekstdragende nakomelingen, in leesvolgorde. */
  function tekstKnopen(n, uit) {
    uit = uit || [];
    if (n.heeft_tekst) uit.push(n);
    (n.kinderen || []).forEach(function (k) { tekstKnopen(k, uit); });
    return uit;
  }

  /** Haalt de tekst van een onderdeel op en rendert die in het rechterpaneel.
   *  Eén call levert zowel de juridische tekst als de begrijpelijke variant. */
  function toonInhoud(expression, knoop, doel) {
    var vorige = document.querySelectorAll('.boom li.actief');
    Array.prototype.forEach.call(vorige, function (li) { li.classList.remove('actief'); });
    if (knoop._li) knoop._li.classList.add('actief');

    leeg(doel);
    doel.appendChild(laden('Tekst ophalen\u2026'));

    var delen = tekstKnopen(knoop);
    if (!delen.length) delen = [knoop];

    apiPost('/v1/viewer/teksten', { wids: delen.map(function (d) { return d.wid; }) })
      .then(function (res) {
        var perWid = {};
        (res.teksten || []).forEach(function (t) { perWid[t.wid] = t; });
        leeg(doel);
        doel.appendChild(leesPaneel(knoop, delen, perWid));
      })
      .catch(function (e) { leeg(doel); doel.appendChild(fout(e)); });
  }

  function leesPaneel(knoop, delen, perWid) {
    var wrap = el('div', { class: 'leestekst' });

    var metHertaling = delen.filter(function (d) {
      var t = perWid[d.wid];
      return t && t.begrijpelijk;
    }).length;

    var titelTekst = knoop.opschrift || '';
    var kop = el('div', { class: 'lt-kop' }, [
      el('span', { class: 'nr', text: (knoop.type || '') + (knoop.nummer ? ' ' + knoop.nummer : '') }),
      titelTekst ? el('h3', { text: titelTekst }) : null
    ]);

    if (metHertaling) {
      var schakelaar = el('button', { type: 'button', class: 'schuif', 'aria-pressed': String(begrijpelijkAan) }, [
        el('span', { class: 'schuif-baan' }, [el('i')]),
        el('span', { text: 'Begrijpelijke tekst' })
      ]);
      schakelaar.addEventListener('click', function () {
        begrijpelijkAan = !begrijpelijkAan;
        try { localStorage.setItem('odr-begrijpelijk', begrijpelijkAan ? '1' : '0'); } catch (e) { /* negeren */ }
        var nieuw = leesPaneel(knoop, delen, perWid);
        wrap.parentNode.replaceChild(nieuw, wrap);
      });
      kop.appendChild(schakelaar);
    }
    wrap.appendChild(kop);

    if (begrijpelijkAan && metHertaling) {
      wrap.appendChild(el('p', { class: 'waarschuwing', text:
        'Dit is een automatisch gemaakte hertaling zonder juridische status. ' +
        'Alleen de oorspronkelijke tekst telt; zet de schakelaar uit om die te lezen.' }));
    }

    var getoond = 0;
    delen.forEach(function (d) {
      var t = perWid[d.wid];
      if (!t) return;
      var blok = el('div', { class: 'deel' });
      if (d.type === 'Lid' && d.nummer) blok.appendChild(el('span', { class: 'lidnr', text: d.nummer }));
      var body = el('div');
      if (begrijpelijkAan) {
        if (t.begrijpelijk) body.appendChild(el('p', { text: t.begrijpelijk }));
        else body.appendChild(el('p', { class: 'leeg', text: 'Voor dit onderdeel is geen hertaling beschikbaar.' }));
      } else if (t.tekst) {
        renderStop(t.tekst, body, t.iorefs);
      }
      if (body.childNodes.length) { blok.appendChild(body); wrap.appendChild(blok); getoond++; }
    });

    if (!getoond) {
      wrap.appendChild(el('p', { class: 'leeg', text:
        'Dit onderdeel heeft zelf geen tekst; kies een onderliggend onderdeel.' }));
    } else if (metHertaling < delen.length) {
      wrap.appendChild(el('p', { class: 'muted', style: 'margin-top:16px', text:
        metHertaling + ' van ' + delen.length + ' onderdelen heeft een begrijpelijke hertaling.' }));
    }
    return wrap;
  }

  /* STOP-XML naar leesbare HTML.
   * Bewust via DOMParser en echte DOM-knopen, niet innerHTML: de inhoud komt
   * uit de bron en hoort niet als opmaak uitgevoerd te worden. Onbekende
   * elementen vallen terug op hun tekst, zodat er nooit iets wegvalt. */
  var BLOK = { Al: 'p', Kop: 'h4', Titel: 'h4', Opschrift: 'h4' };
  var INLINE = { i: 'em', em: 'em', b: 'strong', strong: 'strong', sup: 'sup', sub: 'sub' };
  var VERWIJZING = { IntRef: 1, ExtRef: 1, IntIoRef: 1, ExtIoRef: 1 };

  function renderStop(xml, doel, iorefs) {
    var doc = null;
    try { doc = new DOMParser().parseFromString(xml, 'application/xml'); } catch (e) { doc = null; }
    if (!doc || doc.getElementsByTagName('parsererror').length) {
      doel.appendChild(el('p', { text: String(xml).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }));
      return;
    }
    Array.prototype.forEach.call(doc.documentElement.childNodes, function (k) { schrijf(k, doel, iorefs); });
  }

  function schrijf(knoop, doel, iorefs) {
    if (knoop.nodeType === 3) {
      if (knoop.nodeValue && knoop.nodeValue.trim()) doel.appendChild(document.createTextNode(knoop.nodeValue));
      return;
    }
    if (knoop.nodeType !== 1) return;
    var naam = knoop.localName;

    if (naam === 'Lid') {
      var nr = '';
      var body = el('div');
      Array.prototype.forEach.call(knoop.childNodes, function (k) {
        if (k.nodeType === 1 && k.localName === 'LidNummer') { nr = k.textContent; return; }
        schrijf(k, body, iorefs);
      });
      doel.appendChild(el('div', { class: 'lid' }, [el('span', { class: 'lidnr', text: nr }), body]));
      return;
    }
    if (naam === 'Lijst') {
      var lijst = el('ul');
      Array.prototype.forEach.call(knoop.childNodes, function (k) { schrijf(k, lijst, iorefs); });
      if (lijst.childNodes.length) doel.appendChild(lijst);
      return;
    }
    if (naam === 'Li') {
      var li = el('li');
      Array.prototype.forEach.call(knoop.childNodes, function (k) {
        if (k.nodeType === 1 && k.localName === 'LiNummer') return;
        schrijf(k, li, iorefs);
      });
      doel.appendChild(li);
      return;
    }
    if (VERWIJZING[naam]) {
      // Een IntIoRef wijst naar de wId van een ExtIoRef in hetzelfde document;
      // die draagt pas de FRBR van het informatieobject. Die twee trappen zijn
      // server-side al gezet en staan in `iorefs`, gesleuteld op @ref.
      //
      // Alleen een knop maken als er ook echt iets achter zit. Een knop die na
      // de klik blijkt niets op te leveren is erger dan gewone tekst — vandaar
      // dat het paneel de metadata mee krijgt bij het tekenen en niet pas erna.
      var ref = naam === 'IntIoRef' && iorefs ? iorefs[knoop.getAttribute('ref')] : null;
      if (ref && window.Gio) {
        var knop = el('button', {
          type: 'button', class: 'verwijzing ioref',
          'aria-expanded': 'false',
          title: (ref.naam || 'informatieobject') + ' — toon op de kaart'
        }, [knoop.textContent]);
        knop.addEventListener('click', function () { window.Gio.open(knop, ref.gio, knoop.textContent); });
        knop.addEventListener('mouseenter', function () { window.Gio.prefetch(ref.gio); });
        doel.appendChild(knop);
        return;
      }
      doel.appendChild(el('span', { class: 'verwijzing', text: knoop.textContent }));
      return;
    }
    if (INLINE[naam]) {
      var inl = el(INLINE[naam]);
      Array.prototype.forEach.call(knoop.childNodes, function (k) { schrijf(k, inl, iorefs); });
      doel.appendChild(inl);
      return;
    }
    var blok = el(BLOK[naam] || 'div');
    Array.prototype.forEach.call(knoop.childNodes, function (k) { schrijf(k, blok, iorefs); });
    if (blok.childNodes.length) doel.appendChild(blok);
  }

  function telBoom(nodes, acc) {
    acc = acc || { elementen: 0, metTekst: 0, annotaties: 0 };
    nodes.forEach(function (n) {
      acc.elementen++;
      if (n.heeft_tekst) acc.metTekst++;
      if (n.annotaties) {
        var a = n.annotaties;
        acc.annotaties += (a.activiteiten || []).length + (a.gebiedsaanwijzingen || []).length + (a.normwaarden || []).length;
      }
      telBoom(n.kinderen || [], acc);
    });
    return acc;
  }

  /* Elementtypen die de boom NIET als eigen regel toont. Een Lid is geen
     structuur maar inhoud: het hoort bij zijn artikel en staat rechts in de
     leestekst. Ze apart opsommen maakte van een omgevingsplan een lijst van
     duizenden regels "LID 1." zonder navigatiewaarde. */
  var VERBERG_IN_BOOM = { Lid: 1 };

  /* Klikbaar is alles waar tekst onder hangt. `heeft_tekst` alleen is niet
     genoeg: een Artikel heeft zijn tekst meestal in zijn Leden staan en
     rapporteert daardoor zelf `false`, terwijl het juist de eenheid is die je
     wilt lezen. */
  var LEESBAAR = { Artikel: 1, Divisietekst: 1, Divisie: 1, Begrip: 1 };

  function registreerVerborgen(n, li) {
    if (n.wid) widLi[n.wid] = li;
    (n.kinderen || []).forEach(function (k) { registreerVerborgen(k, li); });
  }

  function boomNode(n, expression, doel) {
    if (VERBERG_IN_BOOM[n.type]) return null;

    var titel = [n.nummer, n.opschrift].filter(Boolean).join(' ') || n.type;
    var kanLezen = expression && (n.heeft_tekst || LEESBAAR[n.type]);
    var label;
    if (kanLezen) {
      label = el('button', { type: 'button', class: 'nd-titel klikbaar', text: titel });
      label.addEventListener('click', function () { toonInhoud(expression, n, doel); });
    } else {
      label = el('span', { class: 'nd-titel', text: titel });
    }

    var li = el('li', {}, [
      el('div', { class: 'nd' }, [el('span', { class: 'nd-type', text: n.type || '' }), label])
    ]);
    n._li = li;
    if (n.wid) widLi[n.wid] = li;
    // Verborgen nakomelingen (Leden) hun wid tóch registreren, op de dichtstbijzijnde
    // zichtbare knoop. Zonder dit kan het onderwerp-filter alleen Divisieteksten
    // laten oplichten — en die zijn in een omgevingsplan grotendeels de
    // artikelsgewijze toelichting. De regelinhoud zelf zit in de Leden: van de
    // 1.168 ingedeelde onderdelen van Arnhem zijn er 732 Lid en 433 toelichting.
    (n.kinderen || []).forEach(function (k) { if (VERBERG_IN_BOOM[k.type]) registreerVerborgen(k, li); });

    var kinderen = (n.kinderen || [])
      .map(function (k) { return boomNode(k, expression, doel); })
      .filter(Boolean);
    if (kinderen.length) {
      var ul = el('ul');
      kinderen.forEach(function (k) { ul.appendChild(k); });
      li.appendChild(ul);
    }
    return li;
  }

  function toonWro(node, d) {
    var f = ((d.bestemmingen || {}).features) || [];
    node.appendChild(el('h2', { text: 'Planobjecten' }));
    node.appendChild(el('p', { class: 'muted', text: f.length + ' objecten in dit plan. IMRO kent geen IMOW-annotaties — daarom geeft de kwaliteitslens hierboven "niet van toepassing".' }));

    var tb = el('table');
    tb.appendChild(el('thead', {}, [el('tr', {}, [
      el('th', { text: 'Naam' }), el('th', { text: 'Objecttype' }),
      el('th', { text: 'Hoofdgroep' }), el('th', { text: 'Artikel' })
    ])]));
    var body = el('tbody');
    f.slice(0, 300).forEach(function (x) {
      var p = x.properties || {};
      body.appendChild(el('tr', {}, [
        el('td', { text: p.naam || '—' }),
        el('td', { text: p.object_type || '—' }),
        el('td', { text: p.bestemmingshoofdgroep || '—' }),
        el('td', { class: 'mono', text: p.artikelnummer || '—' })
      ]));
    });
    tb.appendChild(body);
    node.appendChild(el('div', { class: 'tablewrap' }, [tb]));
    if (f.length > 300) node.appendChild(el('p', { class: 'muted', text: 'Eerste 300 van ' + nl(f.length) + ' objecten getoond.' }));
  }

  /* ── View: bronhouders ────────────────────────────────── */

  function viewBronhouders() {
    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Bronhouders' }]));
    view.appendChild(kop('Bronhouders', 'Elke overheid die omgevingsdocumenten aanlevert, met wat het register van die overheid kent.'));
    var plek = el('div', {}, [laden()]);
    view.appendChild(plek);

    api('/v1/gezagen').then(function (d) {
      var rijen = (d.bronhouders || []).filter(function (b) { return b.ow_regelingen || b.wro_instrumenten; });
      rijen.sort(function (a, b) { return (b.ow_regelingen || 0) - (a.ow_regelingen || 0); });
      leeg(plek);
      plek.appendChild(el('p', { class: 'muted', text: nl(rijen.length) + ' bronhouders met ten minste één document in het register.' }));

      var tb = el('table');
      tb.appendChild(el('thead', {}, [el('tr', {}, [
        el('th', { text: 'Bronhouder' }), el('th', { text: 'Bestuurslaag' }),
        el('th', { class: 'num', text: 'Ow-documenten' }), el('th', { class: 'num', text: 'Wro-plannen' })
      ])]));
      var body = el('tbody');
      rijen.forEach(function (b) {
        body.appendChild(el('tr', {}, [
          el('td', {}, [el('a', { href: '/bronhouders/' + encodeURIComponent(b.overheidscode), text: b.naam || b.overheidscode })]),
          el('td', { text: b.bestuurslaag || '—' }),
          el('td', { class: 'num', text: nl(b.ow_regelingen) }),
          el('td', { class: 'num', text: nl(b.wro_instrumenten) })
        ]));
      });
      tb.appendChild(body);
      plek.appendChild(el('div', { class: 'tablewrap' }, [tb]));
    }).catch(function (e) { leeg(plek); plek.appendChild(fout(e)); });
  }

  function viewBronhouder(hit) {
    var code = hit[1];
    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Bronhouders', href: '/bronhouders' }, { tekst: code }]));
    var kopBlok = el('div', {}, [laden()]);
    view.appendChild(kopBlok);
    var lijstPlek = el('div');
    view.appendChild(lijstPlek);

    api('/v1/gezagen').then(function (d) {
      var b = (d.bronhouders || []).filter(function (x) { return x.overheidscode === code; })[0];
      leeg(kopBlok);
      if (!b) { kopBlok.appendChild(kop('Onbekende bronhouder')); return; }
      kopBlok.appendChild(kopMetLenzen(b.naam || code, 'bronhouders', code));
      kopBlok.appendChild(metaLijst([
        ['Bronhoudercode', b.overheidscode],
        ['Bestuurslaag', b.bestuurslaag],
        ['Ow-documenten', nl(b.ow_regelingen)],
        ['Wro-plannen', nl(b.wro_instrumenten)]
      ]));

      lijstPlek.appendChild(el('h2', { text: 'Documenten van deze bronhouder' }));
      var plek = el('div', {}, [laden()]);
      lijstPlek.appendChild(plek);
      return api('/v1/regelingen/zoek?bronhouder=' + encodeURIComponent(code) + '&limit=100&sort_by=titel').then(function (res) {
        leeg(plek);
        var tb = el('table');
        tb.appendChild(el('thead', {}, [el('tr', {}, [
          el('th', { text: 'Document' }), el('th', { text: 'Type' }), el('th', { class: 'num', text: 'Artikelen' })
        ])]));
        var body = el('tbody');
        (res.regelingen || []).forEach(function (r) {
          body.appendChild(el('tr', {}, [
            el('td', {}, [
              el('a', { href: documentHref(r.expression), text: r.titel || '(zonder opschrift)' }),
              el('div', { class: 'id', text: werkVan(r.expression) })
            ]),
            el('td', { text: r.documenttype || '—' }),
            el('td', { class: 'num', text: nl(r.totaal_artikelen) })
          ]));
        });
        tb.appendChild(body);
        plek.appendChild(el('div', { class: 'tablewrap' }, [tb]));
      });
    }).catch(function (e) { leeg(kopBlok); kopBlok.appendChild(fout(e)); });
  }

  /* ── View: landelijk beeld ────────────────────────────── */

  function viewLandelijk() {
    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Landelijk beeld' }]));
    view.appendChild(kop('Het register in cijfers',
      'De toestand van de documentvoorraad op dit moment. Alle tellingen komen rechtstreeks uit de datalaag; er wordt niets geschat en niets geëxtrapoleerd.'));

    var plek = el('div', {}, [laden()]);
    view.appendChild(plek);

    Promise.all([
      api('/v1/register/landelijk'),
      Lenzen.laad(Lenzen.LENZEN[0])
    ]).then(function (r) {
      var d = r[0], kwaliteit = r[1];
      leeg(plek);

      plek.appendChild(el('dl', { class: 'kpis' }, [
        kpi('Omgevingsdocumenten (Ow)', nl(d.totalen.ow)),
        kpi('Wro-plannen (nog geldend)', nl(d.totalen.wro)),
        kpi('Bronhouders met documenten', nl(d.totalen.bronhouders))
      ]));

      // ── Bestuurslaag ────────────────────────────────────
      plek.appendChild(el('h2', { text: 'Omgevingsdocumenten per bestuurslaag' }));
      plek.appendChild(staaftabel(
        ['Bestuurslaag', 'Aandeel', 'Documenten'],
        d.per_bestuurslaag.map(function (x) { return [x.bestuurslaag, x.n, null]; })
      ));

      // ── Provincie ───────────────────────────────────────
      plek.appendChild(el('h2', { text: 'Per provincie' }));
      plek.appendChild(el('p', { class: 'muted', text:
        'Alleen gemeentelijke documenten. Een provinciale verordening of een waterschapsverordening hoort niet bij één provinciegebied, en Rijksdocumenten al helemaal niet — die staan in de tabel hierboven.' }));
      var maxOw = Math.max.apply(null, d.per_provincie.map(function (x) { return x.ow; }).concat([1]));
      var tp = el('table');
      tp.appendChild(el('thead', {}, [el('tr', {}, [
        el('th', { text: 'Provincie' }), el('th', { class: 'num', text: 'Gemeenten' }),
        el('th', { text: 'Aandeel' }), el('th', { class: 'num', text: 'Ow-documenten' }),
        el('th', { class: 'num', text: 'Wro-plannen' })
      ])]));
      var bp = el('tbody');
      d.per_provincie.forEach(function (x) {
        bp.appendChild(el('tr', {}, [
          el('td', { text: x.provincie }),
          el('td', { class: 'num', text: nl(x.gemeenten) }),
          el('td', {}, [el('span', { class: 'bar' }, [el('i', { style: 'width:' + Math.round(x.ow / maxOw * 100) + '%' })])]),
          el('td', { class: 'num', text: nl(x.ow) }),
          el('td', { class: 'num', text: nl(x.wro) })
        ]));
      });
      tp.appendChild(bp);
      plek.appendChild(el('div', { class: 'tablewrap' }, [tp]));

      // ── Documenttype ────────────────────────────────────
      plek.appendChild(el('h2', { text: 'Per documenttype' }));
      plek.appendChild(staaftabel(
        ['Documenttype', 'Aandeel', 'Documenten'],
        d.per_documenttype.map(function (x) { return [x.documenttype, x.n, null]; })
      ));

      // ── Opvallend ───────────────────────────────────────
      if ((d.opvallend || []).length) {
        plek.appendChild(el('h2', { text: 'Opvallend in het register' }));
        var grid = el('div', { class: 'lensgrid' });
        d.opvallend.forEach(function (o) {
          var waarde = o.expression
            ? el('a', { href: documentHref(o.expression), text: o.waarde })
            : document.createTextNode(o.waarde);
          grid.appendChild(el('div', { class: 'lens' }, [
            el('div', { class: 'lens-naam', text: o.kop }),
            el('div', { class: 'lens-cijfer', style: 'font-size:19px; line-height:1.25' }, [waarde]),
            el('p', { class: 'lens-dekking', text: o.noot })
          ]));
        });
        plek.appendChild(grid);
      }

      // ── Kwaliteitsverdeling uit de lens ─────────────────
      if (kwaliteit) {
        plek.appendChild(el('h2', { text: 'Annotatiekwaliteit' }));
        plek.appendChild(el('p', { class: 'muted', text:
          'Overgenomen van annotatieconformiteit.nl, peildatum ' + (kwaliteit.peildatum || 'onbekend') + '. ' + (kwaliteit.dekking_lens || '') }));
        var emmers = { 'goed (80–100)': 0, 'matig (60–79)': 0, 'zwak (0–59)': 0 };
        Object.keys(kwaliteit.bronhouders).forEach(function (k) {
          var v = kwaliteit.bronhouders[k].cijfer;
          if (v != null) emmers[v >= 80 ? 'goed (80–100)' : v >= 60 ? 'matig (60–79)' : 'zwak (0–59)']++;
        });
        plek.appendChild(staaftabel(['Categorie', 'Aandeel', 'Bronhouders'],
          Object.keys(emmers).map(function (k) { return [k, emmers[k], null]; })));
      }

      plek.appendChild(el('div', { class: 'notice' }, [
        el('h3', { text: 'Wat hier bewust níet staat' }),
        el('p', { text: 'Ontwikkeling over tijd: nieuwe documenten per kwartaal, mutaties over de laatste dertig dagen, doorlooptijden. De datalaag achter dit register is een momentopname van de geldende situatie en houdt geen betrouwbare geschiedenis bij van de Omgevingswet-kant. Een gereconstrueerde reeks zou volledigheid suggereren die er niet is, dus die staat er niet.' }),
        el('p', { class: 'muted', text: 'Om dezelfde reden toont het register geen ontwerpen of vastgestelde besluiten die nog niet in werking zijn: alles wat u hier ziet, geldt nu.' })
      ]));
    }).catch(function (e) { leeg(plek); plek.appendChild(fout(e)); });
  }

  /** Tabel met een staafje voor het aandeel. rijen = [label, waarde, extra]. */
  function staaftabel(koppen, rijen) {
    var max = Math.max.apply(null, rijen.map(function (r) { return r[1]; }).concat([1]));
    var tb = el('table');
    tb.appendChild(el('thead', {}, [el('tr', {}, [
      el('th', { text: koppen[0] }), el('th', { text: koppen[1] }), el('th', { class: 'num', text: koppen[2] })
    ])]));
    var body = el('tbody');
    rijen.forEach(function (r) {
      body.appendChild(el('tr', {}, [
        el('td', { text: r[0] }),
        el('td', {}, [el('span', { class: 'bar' }, [el('i', { style: 'width:' + Math.round(r[1] / max * 100) + '%' })])]),
        el('td', { class: 'num', text: nl(r[1]) })
      ]));
    });
    tb.appendChild(body);
    return el('div', { class: 'tablewrap' }, [tb]);
  }

  function kpi(t, v) { return el('div', { class: 'kpi' }, [el('dt', { text: t }), el('dd', { text: v })]); }

  /* ── View: over ───────────────────────────────────────── */

  function viewOver() {
    view.appendChild(kruimels([{ tekst: 'Home', href: '/' }, { tekst: 'Over het register' }]));
    view.appendChild(kop('Over het Omgevingsdocumentenregister'));
    var d = el('div', { class: 'prose' });
    d.innerHTML = [
      '<div class="notice"><p><strong>Dit is een onafhankelijk, particulier register.</strong> Het is niet van de Rijksoverheid, een gemeente, provincie, waterschap of enige andere overheid, en het spreekt niet namens hen. Voor de rechtsgeldige tekst geldt altijd de bekendmaking in het Gemeenteblad, Provinciaal blad, Waterschapsblad of de Staatscourant.</p></div>',
      '<h2>Wat er in zit</h2>',
      '<p>Omgevingsdocumenten onder de Omgevingswet — omgevingsplan, omgevingsvisie, programma, omgevingsverordening, waterschapsverordening, projectbesluit, voorbereidingsbesluit, en de AMvB’s en ministeriële regelingen — plus de bestemmingsplannen, inpassingsplannen en beheersverordeningen die onder het overgangsrecht nog gelden tot uiterlijk 1 januari 2032.</p>',
      '<h2>Wat dit register wel en niet doet</h2>',
      '<p>Het register bezit het <em>adres</em>: één vaste, deelbare URL per document en per bronhouder. Het oordeel over een document komt van gespecialiseerde bronnen die elk hun eigen ding meten. <strong>Het register herberekent nooit iets.</strong> Elk cijfer in een lenspaneel staat er precies zoals de bron het publiceert, met de dekking erbij — wat wél en niet gemeten is.</p>',
      '<p>Die dekkingsregel is geen sierlijst. Een kwaliteitsscore die is opgebouwd uit richtlijnen waarvan een deel niet is getoetst, is geen fout cijfer maar wel een onvolledig cijfer. Wie hier een score leest, moet in dezelfde oogopslag kunnen zien hoe compleet de meting is.</p>',
      '<h2>De aangesloten bronnen</h2>',
      '<ul>',
      '<li><a href="https://annotatieconformiteit.nl">annotatieconformiteit.nl</a> — kwaliteit van de annotatie, per document en per bevoegd gezag <em>(aangesloten)</em></li>',
      '<li><a href="https://ponsenkaart.nl">ponsenkaart.nl</a> — voortgang van de overgang van Wro naar Omgevingswet <em>(nog niet aangesloten)</em></li>',
      '<li><a href="https://instructieregels.nl">instructieregels.nl</a> — doorwerking van instructieregels en toepasbare regels <em>(nog niet aangesloten)</em></li>',
      '<li><a href="https://dso-implementatiemonitor.nl">dso-implementatiemonitor.nl</a> — indicatoren uit de Monitor Werking Omgevingswet <em>(nog niet aangesloten)</em></li>',
      '</ul>',
      '<h2>Herkomst</h2>',
      '<p>Documenten en annotaties komen uit het Digitaal Stelsel Omgevingswet; Wro-plannen uit de landelijke voorziening voor ruimtelijke plannen en PDOK. Het register bewaart daar een eigen momentopname van en toont die; het is dus mogelijk dat een zeer recente wijziging er nog niet in staat.</p>',
      '<h2>Toegankelijkheid</h2>',
      '<p>Er is gebouwd op volledige toetsenbordbediening, zichtbare focus, een semantische kopstructuur en statusaanduidingen die nooit alleen op kleur leunen. Er is <strong>nog geen formele toegankelijkheidstoets</strong> uitgevoerd, dus er staat hier ook geen verklaring die het tegendeel suggereert. Loopt u tegen een drempel aan, laat het weten.</p>',
      '<h2>Fouten melden</h2>',
      '<p>De bronhouder is verantwoordelijk voor de inhoud van een document. Ziet u iets dat in dit register verkeerd staat — een document dat ontbreekt, een verkeerde koppeling, een oordeel dat niet klopt — dan gaat dat over het register zelf en niet over het besluit.</p>'
    ].join('');
    view.appendChild(d);
  }

  /* ── Versie in de voettekst ───────────────────────────────
   * Leest de ?v=-token uit zijn eigen script-tag, zodat er geen tweede plek
   * is die bijgewerkt moet worden. Staat er niet voor de sier: twee keer is
   * een fix "niet zichtbaar" geweest terwijl hij gewoon live stond, doordat
   * de browser een oude app.js had. Nu is in één oogopslag — ook op een
   * screenshot — te zien welke build er draait. */
  /* ── Vragenbomen ──────────────────────────────────────
   *
   * De derde as van het register. De andere twee zijn het document
   * (/document/<id>) en de bronhouder (/bronhouders/<code>); een vragenboom
   * hangt aan geen van beide maar aan een ACTIVITEIT, bereikt via een
   * werkzaamheid plus een overheid. Dat adres bestaat verder nergens in het
   * stelsel — het Omgevingsloket heeft er geen permalink voor. Vandaar dat
   * het hier hoort: het register bezit adressen.
   *
   * Gemeten vorm van de data (2026-09-01/02), bepalend voor deze schermen:
   *   werkzaamheid x overheid -> mediaan 1 activiteit
   *   activiteit -> mediaan 3 dragende regelteksten, p90 16, uitschieter 926
   *   de aanvraagboom is grofweg zesmaal zo groot als de check
   *   dekking verschilt sterk: 360 overheden voor tuinmeubilair, 49 voor vuurwerk
   *
   * Wat hier NIET gebeurt: de artikelenlijst inkorten op basis van een
   * aangeklikte vraag. De koppeling vraag->artikel is een tekstuele heuristiek,
   * geen vastgelegd verband; die mag iets oplichten en nooit iets wegnemen.
   */

  var VB_LAAG = { gemeente: 'Gemeenten', waterschap: 'Waterschappen',
                  provincie: 'Provincies', rijk: 'Rijk' };

  function vbZoek(hit) {
    var q = (new URLSearchParams(location.search)).get('q') || '';
    view.appendChild(kruimels([{ tekst: 'Register', href: '/' }, { tekst: 'Vragenbomen' }]));
    view.appendChild(kop('Vragenbomen',
      'Kies wat u wilt doen. Per overheid ziet u de vergunningcheck die daar is ' +
      'gepubliceerd, met daarnaast de wetsartikelen waarop die check rust.'));

    var invoer = el('input', {
      class: 'vb-zoek', type: 'search', value: q, autocomplete: 'off',
      placeholder: 'Bijvoorbeeld: dakkapel, stuw, vuurwerk, rwzi…',
      'aria-label': 'Zoek een werkzaamheid'
    });
    var uit = el('div', { class: 'vb-uit' });
    view.appendChild(el('div', { class: 'vb-zoekbalk' }, [invoer]));
    view.appendChild(uit);

    function haal(term) {
      leeg(uit);
      uit.appendChild(laden('Werkzaamheden zoeken…'));
      api('/v1/vergunningcheck/werkzaamheden?limit=60' +
          (term ? '&q=' + encodeURIComponent(term) : ''))
        .then(function (rijen) {
          leeg(uit);
          if (!rijen.length) {
            uit.appendChild(el('p', { class: 'muted', text:
              'Geen werkzaamheid gevonden voor “' + term + '”. Landelijk zijn er 293; ' +
              'ze worden centraal vastgesteld, een overheid verzint ze niet zelf.' }));
            return;
          }
          var lijst = el('ul', { class: 'vb-lijst' });
          rijen.forEach(function (w) {
            var syn = (w.trefwoorden || []).slice(0, 6).join(' · ');
            lijst.appendChild(el('li', {}, [
              el('a', { class: 'vb-rij', href: '/vragenbomen/' + encodeURIComponent(w.urn) }, [
                el('span', { class: 'vb-naam', text: w.naam }),
                syn ? el('span', { class: 'vb-syn', text: syn }) : null,
                el('span', { class: 'vb-tel', text:
                  w.overheden == null ? '' : nl(w.overheden) + ' overheden' })
              ])
            ]));
          });
          uit.appendChild(lijst);
        })
        .catch(function (e) { leeg(uit); uit.appendChild(fout(e)); });
    }

    var timer = null;
    invoer.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var t = invoer.value.trim();
        history.replaceState(null, '', '/vragenbomen' + (t ? '?q=' + encodeURIComponent(t) : ''));
        haal(t);
      }, 220);
    });
    haal(q);
    invoer.focus();
  }

  function vbOverheden(hit) {
    var urn = decodeURIComponent(hit[1]);
    view.appendChild(kruimels([
      { tekst: 'Register', href: '/' },
      { tekst: 'Vragenbomen', href: '/vragenbomen' },
      { tekst: urn }
    ]));
    var doel = el('div');
    view.appendChild(doel);
    doel.appendChild(laden('Dekking ophalen…'));

    api('/v1/vergunningcheck/' + encodeURIComponent(urn) + '/overheden')
      .then(function (rijen) {
        leeg(doel);
        doel.appendChild(kop('Waar bestaat dit?',
          'Niet elke overheid publiceert elke werkzaamheid. Hieronder staat waar ' +
          'deze wél is klaargezet, en waar er ook echt een gevulde vragenboom achter zit.'));
        var perLaag = {};
        rijen.forEach(function (r) {
          (perLaag[r.bestuurslaag || 'overig'] = perLaag[r.bestuurslaag || 'overig'] || []).push(r);
        });
        Object.keys(VB_LAAG).forEach(function (laag) {
          var groep = perLaag[laag];
          if (!groep || !groep.length) return;
          doel.appendChild(el('h2', { class: 'vb-laagkop ' + vbKlasse(laag),
            text: VB_LAAG[laag] + ' (' + nl(groep.length) + ')' }));
          var ul = el('ul', { class: 'vb-lijst' });
          groep.forEach(function (o) {
            var zonder = o.met_vragenboom === 0;
            ul.appendChild(el('li', {}, [
              el('a', { class: 'vb-rij ' + vbKlasse(laag),
                href: '/vragenbomen/' + encodeURIComponent(urn) + '/' + encodeURIComponent(o.overheid_ns) }, [
                el('span', { class: 'vb-naam', text: o.naam || o.overheid_ns }),
                el('span', { class: 'vb-syn', text: o.overheid_ns }),
                el('span', { class: 'vb-tel' + (zonder ? ' vb-tel--leeg' : ''), text:
                  zonder ? 'aangekondigd, nog niet gevuld'
                         : nl(o.met_vragenboom) + ' van ' + nl(o.activiteiten) + ' met vragenboom' })
              ])
            ]));
          });
          doel.appendChild(ul);
        });
      })
      .catch(function (e) { leeg(doel); doel.appendChild(fout(e)); });
  }

  /* Het registertabblad. Bewust wel kaarten met randen, waar de leeskolom
     hiernaast juist geen kaders kent: een register wordt opgezocht, niet
     gelezen. Alles wat hier staat komt uit de RTR of uit onze eigen
     kruiscontrole daarop - er wordt niets afgeleid en niets ingevuld. */
  function vbRegister(a, werkzaamheid, overheid) {
    var wrap = el('section', { class: 'rg-act ' + vbKlasse(overheid.bestuurslaag) });
    var r = a.registratie;

    wrap.appendChild(el('div', { class: 'vb-actkop' }, [
      el('h2', { text: a.activiteit_naam || '(activiteit zonder naam)' }),
      el('code', { class: 'vb-urn', text: a.activiteit_urn })
    ]));

    if (!r) {
      wrap.appendChild(el('div', { class: 'rg-leeg' }, [
        el('p', { text: 'Van deze activiteit hebben wij de registratiegegevens nog niet opgehaald.' }),
        el('p', { class: 'muted', text:
          'Het zoek-endpoint van de RTR levert per bevoegd gezag maar twintig ' +
          'activiteiten en negeert de paginaparameter, dus deze gegevens komen ' +
          'langs een andere weg binnen. Wat hieronder ontbreekt, ontbreekt bij ' +
          'ons - niet in het register.' })
      ]));
      return wrap;
    }

    /* De einddatum krijgt de zwaarste plek, maar alleen als hij er is. Bijna
       geen enkel bevoegd gezag zet er een; wie dat wel doet zegt daarmee dat
       de registratie op een datum ophoudt. Dat hoort niet weggestopt in een
       veldenlijst. */
    if (r.eind_datum) {
      var dagen = Math.round((new Date(r.eind_datum) - new Date()) / 86400000);
      wrap.appendChild(el('div', {
        class: 'rg-alarm' + (dagen <= 60 ? ' rg-alarm--nabij' : '')
      }, [
        el('strong', { text: dagen < 0
          ? 'Deze registratie is op ' + datum(r.eind_datum) + ' verlopen'
          : 'Deze registratie loopt op ' + datum(r.eind_datum) + ' af' }),
        el('p', { text: dagen < 0
          ? 'Het bevoegd gezag heeft een einddatum gezet die inmiddels voorbij is.'
          : 'Het bevoegd gezag heeft zelf een einddatum gezet. Verreweg de meeste ' +
            'doen dat niet, dus een gevulde einddatum is een uitspraak en geen routine.' })
      ]));
    }

    var grid = el('div', { class: 'rg-grid' });
    grid.appendChild(rgKaart('Registratiegegevens', [
      rgRij('Bevoegd gezag', (overheid.naam || '') +
        (r.oin ? ' - OIN ' + r.oin : '') +
        (r.organisatie_type ? ' * ' + r.organisatie_type + ' ' + (r.organisatie_code || '') : '')),
      rgRij('Bestuurslaag', r.bestuurslaag),
      rgRij('Geregistreerd vanaf', datum(r.begin_datum)),
      rgRij('Geldig tot', r.eind_datum ? datum(r.eind_datum) : 'geen einddatum gezet'),
      rgRij('Werkingsgebied', (r.locaties && r.locaties.length)
        ? r.locaties.map(function (l) { return l.identificatie; }).join(', ')
        : null)
    ]));

    grid.appendChild(rgKaart('Hoe de activiteit zich gedraagt', [
      rgRij('Verfijnbaar', r.verfijnbaar == null ? null : (r.verfijnbaar
        ? 'Ja - de check kan doorvragen naar een specifiekere activiteit.'
        : 'Nee - deze activiteit wordt niet verder opgesplitst in de check.'))
    ], 'Het register kent hier maar een eigenschap. Zichtbaarheid in het ' +
       'Omgevingsloket en magneetgedrag staan niet in de publieke RTR, ook niet ' +
       'op het detail-endpoint. Wij tonen ze daarom niet, ook niet als lege regel.'));

    var rboKind = [
      rgRij('Genoemd in het register', r.rbo_genoemd_in_register == null
        ? null : nl(r.rbo_genoemd_in_register)),
      rgRij('Gevonden in regelbestanden', nl(r.rbo_gevonden_in_regelbestanden))
    ];
    grid.appendChild(rgKaart('Regelbeheerobjecten', rboKind,
      r.rbo_spreekt_elkaar_tegen
        ? 'Deze twee getallen horen gelijk te zijn en zijn dat niet. Wij tonen ' +
          'beide en kiezen niet: het register en de regelbestanden spreken ' +
          'elkaar hier tegen.'
        : null,
      r.rbo_spreekt_elkaar_tegen));

    wrap.appendChild(grid);

    if (r.keten && r.keten.length) {
      var st = el('div', { class: 'rg-kaart rg-kaart--breed' });
      st.appendChild(el('h3', { text: 'Plek in de landelijke structuur' }));
      var ol = el('ol', { class: 'rg-keten' });
      r.keten.forEach(function (k, i) {
        ol.appendChild(el('li', {
          class: 'rg-ketenstap' + (i === r.keten.length - 1 ? ' rg-ketenstap--zelf' : ''),
          text: k.naam || k.identificatie
        }));
      });
      st.appendChild(ol);
      st.appendChild(el('p', { class: 'rg-toe muted', text:
        'Van de algemene tophaak naar deze activiteit. Elke stap is een ' +
        'activiteit die andere activiteiten onder zich hangt; de keten is ' +
        'landelijk en overschrijdt bestuurslagen.' }));
      wrap.appendChild(st);
    }

    var tref = (werkzaamheid.trefwoorden || []);
    var zo = el('div', { class: 'rg-kaart rg-kaart--breed' });
    zo.appendChild(el('h3', { text: 'Zo vindt een initiatiefnemer dit' }));
    zo.appendChild(el('p', { class: 'rg-werk' }, [
      document.createTextNode('Werkzaamheid '),
      el('strong', { text: werkzaamheid.naam })
    ]));
    if (tref.length) {
      var ul = el('ul', { class: 'rg-tref' });
      tref.forEach(function (t) { ul.appendChild(el('li', { text: t })); });
      zo.appendChild(ul);
    } else {
      zo.appendChild(el('p', { class: 'muted', text:
        'Bij deze werkzaamheid staan geen zoektermen geregistreerd.' }));
    }
    wrap.appendChild(zo);
    return wrap;
  }

  function rgKaart(titel, rijen, toelichting, spanning) {
    var k = el('div', { class: 'rg-kaart' + (spanning ? ' rg-kaart--spanning' : '') });
    k.appendChild(el('h3', { text: titel }));
    var dl = el('dl', { class: 'rg-dl' });
    rijen.forEach(function (r) { if (r) { dl.appendChild(r[0]); dl.appendChild(r[1]); } });
    k.appendChild(dl);
    if (toelichting) k.appendChild(el('p', { class: 'rg-toe muted', text: toelichting }));
    return k;
  }

  /* Een lege waarde wordt getoond als leeg, niet weggelaten: dat een veld
     ontbreekt is zelf informatie. */
  function rgRij(label, waarde) {
    return [
      el('dt', { text: label }),
      (waarde == null || waarde === '')
        ? el('dd', { class: 'rg-onbekend', text: 'niet opgehaald' })
        : el('dd', { text: String(waarde) })
    ];
  }

  function datum(d) {
    if (!d) return null;
    var p = String(d).slice(0, 10).split('-');
    if (p.length !== 3) return String(d);
    var m = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
             'augustus', 'september', 'oktober', 'november', 'december'];
    return Number(p[2]) + ' ' + m[Number(p[1]) - 1] + ' ' + p[0];
  }

  function vbKlasse(laag) {
    return laag === 'gemeente' ? 'gem' : laag === 'provincie' ? 'prov'
         : laag === 'waterschap' ? 'water' : laag === 'rijk' ? 'rijk' : '';
  }

  function vbPagina(hit) {
    var urn = decodeURIComponent(hit[1]);
    var oh = decodeURIComponent(hit[2]);
    view.appendChild(kruimels([
      { tekst: 'Register', href: '/' },
      { tekst: 'Vragenbomen', href: '/vragenbomen' },
      { tekst: urn, href: '/vragenbomen/' + encodeURIComponent(urn) },
      { tekst: oh }
    ]));
    var doel = el('div');
    view.appendChild(doel);
    doel.appendChild(laden('Vragenbomen en artikelen ophalen…'));

    api('/v1/vergunningcheck/' + encodeURIComponent(urn) + '/' + encodeURIComponent(oh))
      .then(function (d) {
        leeg(doel);
        doel.appendChild(kop(d.werkzaamheid.naam,
          (d.overheid.naam || oh) + ' — de gepubliceerde vergunningcheck, en de ' +
          'wetsartikelen waarop die rust.'));

        /* Twee ingangen, geen drie. De check en de aanvraag zijn samen één
           verhaal over dezelfde regels; het register is een ánder object —
           andere auteur, eigen geldigheid. Een derde weergave-toggle naast
           juridisch en begrijpelijk zou juist dat verschil platslaan. */
        var paneel = el('div');
        var tabs = el('div', { class: 'vb-tabs', role: 'tablist' });
        var knop = {};
        ['regels', 'register'].forEach(function (naam) {
          knop[naam] = el('button', {
            class: 'vb-tab' + (naam === 'regels' ? ' vb-tab--aan' : ''),
            type: 'button', role: 'tab',
            'aria-selected': naam === 'regels' ? 'true' : 'false',
            text: naam === 'regels'
              ? 'Mag het, en wat moet u meesturen?'
              : 'Wat is er geregistreerd?'
          });
          knop[naam].addEventListener('click', function () { toon(naam); });
          tabs.appendChild(knop[naam]);
        });
        doel.appendChild(tabs);
        doel.appendChild(paneel);

        function toon(naam) {
          Object.keys(knop).forEach(function (k) {
            var aan = k === naam;
            knop[k].className = 'vb-tab' + (aan ? ' vb-tab--aan' : '');
            knop[k].setAttribute('aria-selected', aan ? 'true' : 'false');
          });
          leeg(paneel);
          if (naam === 'regels') {
            (d.activiteiten || []).forEach(function (a) {
              paneel.appendChild(vbActiviteit(a, d.overheid));
            });
            paneel.appendChild(el('p', { class: 'vb-voet muted', text:
              'De begrijpelijke uitleg is machinaal gemaakt en heeft geen juridische ' +
              'status. Bij twijfel geldt de wettekst.' }));
          } else {
            (d.activiteiten || []).forEach(function (a) {
              paneel.appendChild(vbRegister(a, d.werkzaamheid, d.overheid));
            });
            paneel.appendChild(el('p', { class: 'vb-voet muted', text:
              'Deze gegevens komen uit het register van toepasbare regels (RTR) ' +
              'en zijn van het bevoegd gezag zelf. Ze zeggen iets anders dan de ' +
              'omgevingsdocumenten: wat er gepubliceerd is, niet wat er geldt.' }));
          }
        }
        toon('regels');
      })
      .catch(function (e) { leeg(doel); doel.appendChild(fout(e)); });
  }

  function vbActiviteit(a, overheid) {
    var wrap = el('section', { class: 'vb-act ' + vbKlasse(overheid.bestuurslaag) });

    wrap.appendChild(el('div', { class: 'vb-actkop' }, [
      el('h2', { text: a.activiteit_naam || '(activiteit zonder naam)' }),
      el('code', { class: 'vb-urn', text: a.activiteit_urn })
    ]));

    if (!a.in_p2p) {
      wrap.appendChild(el('div', { class: 'vb-gat' }, [
        el('p', { text: 'Deze activiteit staat wel in het register van toepasbare regels, ' +
                        'maar wij vinden hem niet terug in de omgevingsdocumenten.' }),
        el('p', { class: 'muted', text: 'Wij verbergen dat niet: als het een fout is, ' +
                        'hoort iemand het te kunnen zien.' })
      ]));
      return wrap;
    }

    var kolommen = el('div', { class: 'vb-kolommen' });

    /* links — de vragenbomen */
    var links = el('div', { class: 'vb-kol' });
    links.appendChild(el('h3', { text: 'Wat wordt er gevraagd?' }));
    var bomen = (a.regelbeheerobjecten || []);
    if (!bomen.length) {
      links.appendChild(el('p', { class: 'muted', text:
        'Voor deze activiteit is geen vragenboom gepubliceerd.' }));
    } else {
      bomen.forEach(function (r) {
        var rij = el('div', { class: 'vb-boom' + (r.heeft_logica ? '' : ' vb-boom--leeg') });
        var aantal = (r.vragen || []).length;
        rij.appendChild(el('div', { class: 'vb-boomkop' }, [
          el('strong', { text: vbBoomnaam(r.typering) }),
          el('span', { class: 'vb-boommaat', text: !r.heeft_logica
            ? 'aangekondigd, nog niet gevuld'
            : aantal ? nl(aantal) + ' vragen' : nl(r.knopen) + ' stappen' })
        ]));
        rij.appendChild(el('p', { class: 'vb-boomuit', text: vbBoomuitleg(r.typering) }));
        rij.appendChild(vbVragen(r));
        links.appendChild(rij);
      });
    }

    /* rechts — de wet */
    var rechts = el('div', { class: 'vb-kol vb-kol--wet' });
    var teksten = a.regelteksten || [];
    rechts.appendChild(el('h3', {}, [
      document.createTextNode('Waar staat dat?'),
      el('span', { class: 'vb-aantal', text: teksten.length
        ? nl(teksten.length) + ' regelteksten · volledig' : 'geen' })
    ]));
    if (!teksten.length) {
      rechts.appendChild(el('p', { class: 'muted', text:
        'Geen artikelen gevonden die naar deze activiteit verwijzen.' }));
    } else {
      var huidigeRegeling = null;
      teksten.forEach(function (t) {
        if (t.regeling !== huidigeRegeling) {
          huidigeRegeling = t.regeling;
          rechts.appendChild(el('div', { class: 'vb-regeling', text: t.regeling || '(onbekende regeling)' }));
        }
        rechts.appendChild(vbArtikel(t));
      });
    }

    /* Artikelen die de vragenboom ZELF noemt, en die langs de annotatie niet
       te vinden zijn. Ze staan onder de relationele lijst en niet ertussen:
       ze komen langs een andere weg binnen en dat hoort zichtbaar te blijven. */
    var genoemd = a.genoemde_artikelen || [];
    var nietGevonden = a.genoemde_artikelen_niet_gevonden || [];
    if (genoemd.length || nietGevonden.length) {
      rechts.appendChild(vbGenoemd(genoemd, nietGevonden));
    }

    kolommen.appendChild(links);
    kolommen.appendChild(rechts);
    wrap.appendChild(kolommen);
    return wrap;
  }

  /* Dat de vragenboom het artikel noemt is geen vermoeden: de bronhouder heeft
     het nummer zelf in de boom gezet. Daarom staat er WELKE boom hem noemt.
     Welk artikel hij bedoelt kan wel onze vertaling zijn: ongeveer de helft van
     de verwijzingen gebruikt een andere nummering dan het omgevingsplan (gemeten
     2026-12-28, zie ocd-api/vragenboom_artikelen.py in de OCD-repo). Wijkt het
     nummer af, dan staan beide nummers er en zeggen we dat de koppeling van ons
     is. Wat we niet eenduidig vinden, noemen we zonder te gokken. */
  function vbGenoemd(lijst, nietGevonden) {
    var blok = el('div', { class: 'vb-genoemd' });
    blok.appendChild(el('h4', {}, [
      document.createTextNode('Ook genoemd door de vragenboom'),
      lijst.length ? el('span', { class: 'vb-aantal', text: nl(lijst.length) +
        (lijst.length === 1 ? ' artikel' : ' artikelen') }) : null
    ]));
    if (lijst.length) {
      blok.appendChild(el('p', { class: 'vb-genoemduit muted', text:
        'Deze artikelen staan niet hierboven, omdat de annotatie ze aan een ' +
        'andere activiteit heeft gehangen — meestal een bredere, zoals ' +
        '“milieubelastende activiteit”. Het zijn vaak de algemene bepalingen: ' +
        'maatwerkvoorschriften, meet- en rekenbepalingen, toepassingsbereik. ' +
        'De vragenboom verwijst er wél naar.' }));
    }

    lijst.forEach(function (t) {
      var inBoom = (t.nummers_vragenboom || [t.nummer]).join(' en ');
      var anders = inBoom !== t.nummer;
      var bomen = vbBoomnamen(t.genoemd_door);
      var n = el('article', { class: 'vb-art vb-art--genoemd' });
      n.appendChild(el('div', { class: 'vb-artkop' }, [
        el('span', { class: 'vb-artnr', text: 'Artikel ' + t.nummer }),
        t.opschrift ? el('span', { class: 'vb-artop', text: t.opschrift }) : null,
        anders ? el('span', { class: 'vb-artlid', text: 'in de vragenboom: ' + inBoom }) : null
      ]));
      if (t.tekst) n.appendChild(el('p', { class: 'vb-arttx', text: t.tekst }));
      n.appendChild(el('div', { class: anders ? 'vb-vermoed' : 'vb-bron' }, [
        el('span', { text: anders
          ? bomen + ((t.genoemd_door || []).length > 1 ? ' noemen' : ' noemt') +
            ' artikel ' + inBoom + '. De vragenboom gebruikt een ' +
            'andere nummering dan dit omgevingsplan; daar is het artikel ' +
            t.nummer + '. Die koppeling is van ons, niet van de overheid.'
          : 'Genoemd door ' + bomen + '. Vastgelegd door de overheid in de ' +
            'vragenboom zelf, niet door ons afgeleid.' })
      ]));
      blok.appendChild(n);
    });

    if (nietGevonden.length) {
      var nrs = nietGevonden.map(function (t) { return t.nummer_vragenboom; });
      var een = nrs.length === 1;
      blok.appendChild(el('p', { class: 'vb-bron', text:
        'De vragenboom noemt' + (lijst.length ? ' ook' : '') + ' artikel ' + (een ? nrs[0]
          : nrs.slice(0, -1).join(', ') + ' en ' + nrs[nrs.length - 1]) +
        '. ' + (een ? 'Welk artikel van dit omgevingsplan dat is'
          : 'Welke artikelen van dit omgevingsplan dat zijn') +
        ', konden we niet vaststellen.' }));
    }
    return blok;
  }

  function vbBoomnamen(typeringen) {
    return (typeringen || []).map(function (t) {
      return '“' + vbBoomnaam(t) + '”';
    }).join(' en ');
  }

  /* De vragen zoals het Omgevingsloket ze stelt, op inter:prioriteit.
     Geen diagram van de beslisgraaf: die knoopnamen zijn machinetaal. Dit is
     de tekst die de initiatiefnemer werkelijk voorgelegd krijgt. */
  function vbVragen(r) {
    var vragen = r.vragen || [];
    if (!vragen.length) {
      return el('p', { class: 'vb-boomtoggle', text: r.heeft_logica
        ? 'De vragen van deze boom zijn nog niet opgehaald. Dat gebeurt in ' +
          'nachtelijke porties, zodat het stelsel er overdag geen last van heeft.'
        : 'Er is nog geen inhoud gepubliceerd voor deze boom.' });
    }
    var ol = el('ol', { class: 'vb-vragen' });
    vragen.forEach(function (q) {
      var li = el('li', { class: 'vb-vraag' });
      li.appendChild(el('span', { class: 'vb-vraagtx', text: q.label }));
      var meta = el('span', { class: 'vb-vraagmeta' });
      if (q.regel_type === 'Bijlage') meta.appendChild(el('span', { class: 'vb-tag', text: 'bijlage' }));
      else if (q.gegevens_type) meta.appendChild(el('span', { class: 'vb-tag', text: vbType(q.gegevens_type) }));
      li.appendChild(meta);
      if (q.opties && q.opties.length) {
        var ul = el('ul', { class: 'vb-opties' });
        q.opties.forEach(function (o) { ul.appendChild(el('li', { text: o })); });
        li.appendChild(ul);
      }
      if (q.toelichting) li.appendChild(el('p', { class: 'vb-vraaguit', text: q.toelichting }));
      ol.appendChild(li);
    });
    return ol;
  }

  function vbType(t) {
    return { boolean: 'ja / nee', number: 'een getal', date: 'een datum',
             string: 'vrije tekst', list: 'keuze' }[t] || t;
  }

  function vbBoomnaam(t) {
    return t === 'Conclusie' ? 'Mag het?'
         : t === 'Indieningsvereisten' ? 'Wat moet u meesturen?'
         : t === 'Maatregelen' ? 'Waaraan moet u zich houden?' : t;
  }

  function vbBoomuitleg(t) {
    return t === 'Conclusie'
      ? 'Bepaalt of u een vergunning of melding nodig hebt.'
      : t === 'Indieningsvereisten'
      ? 'Bepaalt welke gegevens en bijlagen bij de aanvraag horen.'
      : t === 'Maatregelen'
      ? 'Geeft de voorschriften waaraan u zich tijdens het uitvoeren moet houden.'
      : '';
  }

  function vbArtikel(t) {
    var n = el('article', { class: 'vb-art' });
    var kopregel = el('div', { class: 'vb-artkop' }, [
      el('span', { class: 'vb-artnr', text: 'Artikel ' + (t.artikel || '?') }),
      t.opschrift ? el('span', { class: 'vb-artop', text: t.opschrift }) : null,
      el('span', { class: 'vb-artlid', text: t.niveau === 'Lid' ? 'lid ' + (t.lid || '') : 'artikel' })
    ]);
    n.appendChild(kopregel);
    n.appendChild(el('p', { class: 'vb-arttx', text: t.tekst || '' }));

    if (t.begrijpelijk) {
      n.appendChild(el('div', { class: 'vb-herta', text: t.begrijpelijk }));
    } else {
      n.appendChild(el('div', { class: 'vb-hertaleeg', text: 'Nog geen begrijpelijke uitleg voor dit artikel.' }));
    }

    /* De hint mag nooit als vaststelling lezen: hij draagt zijn bewijs mee én
       de mededeling dat het uit de tekst is afgeleid. */
    if (t.heuristiek_onderdeel) {
      n.appendChild(el('div', { class: 'vb-vermoed' }, [
        el('span', { text: 'Hoort vermoedelijk bij “' + vbBoomnaam(
          t.heuristiek_onderdeel === 'conclusie' ? 'Conclusie'
          : t.heuristiek_onderdeel === 'indieningsvereisten' ? 'Indieningsvereisten'
          : 'Maatregelen') + '”' +
          (t.heuristiek_bewijs ? ' — herkend aan “' + t.heuristiek_bewijs + '”' : '') +
          '. Afgeleid uit de tekst, niet vastgelegd door de overheid.' })
      ]));
    }
    return n;
  }

  (function toonVersie() {
    var eigen = document.currentScript
      || document.querySelector('script[src*="app.js"]');
    var m = eigen && /[?&]v=([^&"]+)/.exec(eigen.getAttribute('src') || '');
    var foot = document.querySelector('.site-foot .wrap');
    if (!foot) return;
    foot.appendChild(el('p', { class: 'muted', text: 'Versie ' + (m ? m[1] : 'onbekend') }));
  })();

  router();
})();
