/*
 * kit-lp · kit.js · v2.2 (22/12/2026)
 * Rastreamento e consentimento das landing pages, num arquivo só.
 *
 * Configuração: antes deste arquivo, na página,
 *   <script>window.KIT = { ga4: 'G-XXXX', pixel: '1234', ... }</script>
 * Campos (todos opcionais):
 *   gtm               'GTM-XXXX'. Se existir, o kit só alimenta o dataLayer e o
 *                     Tag Manager cuida das tags (ga4, pixel e googleAds são ignorados).
 *                     Só para contêiner montado com as tags de evento. O 'GTM-' que o
 *                     Analytics mostra na instalação NÃO serve: conta a visita e perde o
 *                     lead (provado em 22/12/2026). Nesse caso, use o 'G-' em ga4.
 *   ga4               'G-XXXX'
 *   pixel             id do Pixel da Meta
 *   googleAds         'AW-XXXX'
 *   conversoes        { whatsapp: 'AW-XXXX/rotulo', telefone: '...', formulario: '...' }
 *   mensagemComOrigem true por padrão: acrescenta à mensagem do WhatsApp de onde a
 *                     pessoa veio ("Vi o anúncio de vocês no Instagram.")
 *   codigoNaMensagem  false por padrão: acrescenta "(cód. <utm_content>)" no fim
 *   frases            troca as frases de origem (ver FRASES)
 *   politica          endereço da política de privacidade (padrão politica-de-privacidade.html,
 *                     ou privacy-policy.html em inglês)
 *   idioma            'pt' (padrão) ou 'en': textos da barra e frases de origem
 *   esperarAceite     false por padrão. true: o Google só carrega depois do aceite
 *                     (modo básico, o mais seguro para cliente da Europa)
 *   teste             true: não carrega nada de fora e guarda tudo em window.__kit.log
 *
 * Eventos no dataLayer (nomes fixos em toda página do kit):
 *   clique_whatsapp, clique_telefone, clique_email, clique_agendamento,
 *   agendamento_feito (Calendly embutido), envio_formulario, rolagem_fim
 * Cada um leva: local (data-kit-local do elemento), origem_canal, e as UTMs da visita.
 * Com idioma 'en' tudo sai em inglês (tabela INGLES): whatsapp_click, phone_click, email_click,
 *   booking_click, booking_done, form_submit, scroll_end; placement e traffic_channel.
 */
(function () {
  'use strict';

  var w = window, d = document;
  var C = w.KIT || {};
  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
  var LOG = (w.__kit = w.__kit || { log: [] }).log;

  var DIA = 864e5;
  var CHAVE_ORIGEM = 'kit_origem';
  var CHAVE_CONSENT = 'kit_consentimento';
  var UTMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var CLIQUES = ['gclid', 'gbraid', 'wbraid', 'fbclid'];

  var EN = C.idioma === 'en';
  var temTags = !!(C.gtm || C.ga4 || C.pixel || C.googleAds);
  var consentido = false;
  var pixelCarregado = false;

  function registrar(tipo, dados) { LOG.push({ tipo: tipo, dados: dados, quando: Date.now() }); }
  function ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ } }

  /* ---------- Origem da visita ---------- */

  function daUrl() {
    var q = new URLSearchParams(location.search), o = {};
    UTMS.concat(CLIQUES).forEach(function (p) {
      var v = q.get(p);
      if (v) o[p] = v.slice(0, 150);
    });
    return o;
  }

  var PAINEIS = /^(business|eventsmanager|adsmanager)\.facebook\.com$|^(tagassistant|tagmanager|analytics|ads)\.google\.com$/;

  function referenciaExterna() {
    if (!d.referrer) return 'direto';
    try {
      var h = new URL(d.referrer).hostname.replace(/^www\./, '');
      // Aberta pelos painéis (Eventos de teste, Tag Assistant etc.): é quem está testando, não um cliente.
      if (PAINEIS.test(h)) return 'direto';
      return h === location.hostname.replace(/^www\./, '') ? 'direto' : h;
    } catch (e) { return 'direto'; }
  }

  function semCliques(o) {
    var r = {};
    for (var k in o) if (CLIQUES.indexOf(k) < 0) r[k] = o[k];
    return r;
  }

  var agora = Date.now();
  var daVisita = daUrl();
  if (!Object.keys(daVisita).length) daVisita = { referencia: referenciaExterna() };
  var salvo = ler(CHAVE_ORIGEM);
  if (salvo && (!salvo.quando || agora - salvo.quando > 90 * DIA)) salvo = null;
  var primeira = salvo ? salvo.primeira : daVisita;
  // Visita sem campanha não apaga a campanha anterior como "última".
  var ultima = (daVisita.referencia === 'direto' && salvo) ? salvo.ultima : daVisita;

  function salvarOrigem() {
    // Identificadores de clique (gclid, fbclid) só ficam guardados com consentimento.
    var p = consentido ? primeira : semCliques(primeira);
    var u = consentido ? ultima : semCliques(ultima);
    gravar(CHAVE_ORIGEM, { primeira: p, ultima: u, quando: salvo ? salvo.quando : agora, pagina: location.pathname });
  }

  var PAGO = /paid|cpc|ppc|ads|anuncio/i;

  function canal(o) {
    o = o || ultima;
    var s = (o.utm_source || '').toLowerCase();
    var m = (o.utm_medium || '').toLowerCase();
    var pago = PAGO.test(m);
    if (o.gclid || o.gbraid || o.wbraid || (s === 'google' && pago)) return 'google_anuncio';
    if (/^(ig|instagram)$/.test(s)) return pago ? 'instagram_anuncio' : 'instagram';
    if (/^(fb|facebook)$/.test(s)) return pago ? 'facebook_anuncio' : 'facebook';
    if (/^(meta|msg|an)$/.test(s) || (o.fbclid && pago)) return 'meta_anuncio';
    if (o.fbclid) return 'meta';
    if (s) return s + (pago ? '_anuncio' : '');
    var r = o.referencia || 'direto';
    if (/(^|\.)google\./.test(r)) return 'google_busca';
    if (/instagram\./.test(r)) return 'instagram';
    if (/facebook\./.test(r)) return 'facebook';
    if (/(chatgpt|openai|perplexity|gemini|copilot|claude)\./.test(r)) return 'ia';
    return r === 'direto' ? 'direto' : 'site_' + r;
  }

  var FRASES = EN ? {
    google_anuncio: 'I saw your ad on Google.',
    google_busca: 'I found you on Google.',
    instagram_anuncio: 'I saw your ad on Instagram.',
    facebook_anuncio: 'I saw your ad on Facebook.',
    meta_anuncio: 'I saw your ad.',
    instagram: 'I found you on Instagram.',
    facebook: 'I found you on Facebook.'
  } : {
    google_anuncio: 'Vi o anúncio de vocês no Google.',
    google_busca: 'Achei vocês no Google.',
    instagram_anuncio: 'Vi o anúncio de vocês no Instagram.',
    facebook_anuncio: 'Vi o anúncio de vocês no Facebook.',
    meta_anuncio: 'Vi o anúncio de vocês.',
    instagram: 'Vim pelo Instagram de vocês.',
    facebook: 'Vim pelo Facebook de vocês.'
  };
  var frases = Object.assign({}, FRASES, C.frases || {});

  function fraseOrigem() {
    var f = frases[canal()] || '';
    if (C.codigoNaMensagem) {
      var cod = ultima.utm_content || ultima.utm_campaign;
      if (cod) f = (f ? f + ' ' : '') + (EN ? '(ref. ' : '(cód. ') + cod + ')';
    }
    return f;
  }

  /* ---------- Tags (Google e Meta) ---------- */

  function injetar(src) {
    if (C.teste) { registrar('script', src); return; }
    var s = d.createElement('script');
    s.async = true;
    s.src = src;
    d.head.appendChild(s);
  }

  var CONSENT_NEGADO = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };
  var CONSENT_DADO = { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' };

  // Consent Mode v2: o Google começa negado e só passa a gravar cookie com o aceite.
  w.gtag('consent', 'default', Object.assign({ wait_for_update: 500 }, CONSENT_NEGADO));

  var googleCarregado = false;
  function carregarGoogle() {
    if (googleCarregado) return;
    googleCarregado = true;
    if (C.gtm) {
      w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      injetar('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(C.gtm));
    } else if (C.ga4 || C.googleAds) {
      injetar('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4 || C.googleAds));
      w.gtag('js', new Date());
      if (C.ga4) w.gtag('config', C.ga4);
      if (C.googleAds) w.gtag('config', C.googleAds);
    }
  }
  // Global Privacy Control (sinal de "não compartilhe" dos EUA): tratado como esperarAceite.
  var gpc = navigator.globalPrivacyControl === true;
  if (!C.esperarAceite && !gpc) carregarGoogle();

  function carregarPixel() {
    if (pixelCarregado || !C.pixel || C.gtm) return;
    pixelCarregado = true;
    if (C.teste) {
      w.fbq = w.fbq || function () { registrar('fbq', [].slice.call(arguments)); };
    } else {
      /* Código oficial do Pixel da Meta, só depois do aceite. */
      !function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
        t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      }(w, d, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    }
    w.fbq('init', String(C.pixel));
    w.fbq('track', 'PageView');
  }

  function aplicarConsentimento(sim) {
    consentido = !!sim;
    w.gtag('consent', 'update', sim ? CONSENT_DADO : CONSENT_NEGADO);
    w.dataLayer.push({ event: nomeFora(sim ? 'consentimento_aceito' : 'consentimento_recusado') });
    if (sim) { carregarGoogle(); carregarPixel(); }
    else if (pixelCarregado && w.fbq) w.fbq('consent', 'revoke');
    salvarOrigem();
    registrar('consentimento', consentido);
  }

  /* ---------- Eventos ---------- */

  var MAPA = {
    clique_whatsapp: { ga: 'generate_lead', metodo: 'whatsapp', meta: 'Contact', conv: 'whatsapp' },
    clique_telefone: { ga: 'generate_lead', metodo: 'telefone', meta: 'Contact', conv: 'telefone' },
    clique_email: { ga: 'generate_lead', metodo: 'email', meta: 'Contact' },
    clique_agendamento: { ga: 'generate_lead', metodo: 'agendamento', meta: 'Contact' },
    agendamento_feito: { ga: 'generate_lead', metodo: 'agendamento_confirmado', meta: 'Schedule', conv: 'agendamento' },
    envio_formulario: { ga: 'generate_lead', metodo: 'formulario', meta: 'Lead', conv: 'formulario' },
    rolagem_fim: { ga: 'scroll_fim' }
  };

  // O cliente de fora lê estes nomes no relatório dele.
  var INGLES = {
    clique_whatsapp: 'whatsapp_click', clique_telefone: 'phone_click', clique_email: 'email_click',
    clique_agendamento: 'booking_click', agendamento_feito: 'booking_done', envio_formulario: 'form_submit',
    rolagem_fim: 'scroll_end', scroll_fim: 'scroll_end',
    telefone: 'phone', agendamento: 'booking', agendamento_confirmado: 'booking_confirmed', formulario: 'form',
    local: 'placement', origem_canal: 'traffic_channel',
    google_busca: 'google_search', direto: 'direct', ia: 'ai_assistant',
    consentimento_aceito: 'consent_accepted', consentimento_recusado: 'consent_declined'
  };
  function nomeFora(t) { return EN && t ? INGLES[t] || t.replace(/_anuncio$/, '_ad') : t; }

  function evento(nome, local) {
    var dados = { event: nomeFora(nome) };
    dados[nomeFora('local')] = local || '';
    dados[nomeFora('origem_canal')] = nomeFora(canal());
    UTMS.forEach(function (k) { if (ultima[k]) dados[k] = ultima[k]; });
    w.dataLayer.push(dados);
    registrar('evento', dados);
    if (C.gtm) return; // o Tag Manager decide o resto
    var m = MAPA[nome];
    if (!m) return;
    if (C.ga4) {
      var g = { method: nomeFora(m.metodo) };
      g[nomeFora('local')] = local || '';
      g[nomeFora('origem_canal')] = nomeFora(canal());
      w.gtag('event', nomeFora(m.ga), g);
    }
    var conv = C.conversoes && m.conv && C.conversoes[m.conv];
    if (conv) w.gtag('event', 'conversion', { send_to: conv });
    if (m.meta && consentido && w.fbq) w.fbq('track', m.meta, { content_name: local || '' });
  }

  var RE_WHATS = /^(https?:\/\/)?(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|whatsapp:)/i;
  // Ferramentas de agendamento mais comuns lá fora (nos EUA o cliente agenda, não chama no WhatsApp).
  var RE_AGENDA = /(calendly\.com|(^|\/\/)cal\.com\/|acuityscheduling\.com|squareup\.com\/appointments|book\.squareup\.com|setmore\.com|calendar\.app\.google|tidycal\.com|zcal\.co|booksy\.com|vagaro\.com|simplybook\.|housecallpro\.com|getjobber\.com)/i;

  function comOrigem(href) {
    var f = C.mensagemComOrigem === false ? '' : fraseOrigem();
    if (!f) return href;
    try {
      var u = new URL(href, location.href);
      var t = u.searchParams.get('text') || '';
      if (t.indexOf(f) >= 0) return href;
      var novo = t ? t.replace(/\s+$/, '') + ' ' + f : (EN ? 'Hi! ' : 'Olá! ') + f;
      u.searchParams.delete('text');
      // %20 em vez de "+": o "+" nem sempre vira espaço no WhatsApp.
      var resto = u.search ? u.search + '&' : '?';
      return u.origin + u.pathname + resto + 'text=' + encodeURIComponent(novo) + u.hash;
    } catch (e) { return href; }
  }

  function localDe(el) {
    var c = el.closest('[data-kit-local]');
    if (c) return c.getAttribute('data-kit-local');
    var s = el.closest('section[id], header, footer');
    return s ? (s.id || s.tagName.toLowerCase()) : '';
  }

  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href], [data-scaleads-whatsapp-bound]');
    if (!a) return;
    // Link assumido pelo widget do ScaleAds: só medir, nunca mexer nem disparar o gatilho dele.
    if (a.getAttribute('data-scaleads-whatsapp-bound') === '1') { evento('clique_whatsapp', localDe(a)); return; }
    var href = a.getAttribute('href') || '';
    if (RE_WHATS.test(href)) {
      if (!a.hasAttribute('data-kit-href')) a.setAttribute('data-kit-href', href);
      a.setAttribute('href', comOrigem(a.getAttribute('data-kit-href')));
      evento('clique_whatsapp', localDe(a));
    } else if (/^tel:/i.test(href)) {
      evento('clique_telefone', localDe(a));
    } else if (/^mailto:/i.test(href)) {
      evento('clique_email', localDe(a));
    } else if (RE_AGENDA.test(href) || a.hasAttribute('data-kit-agendamento')) {
      evento('clique_agendamento', localDe(a));
    }
  }, true);

  d.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.hasAttribute || !f.hasAttribute('data-kit-form')) return;
    var campos = {};
    campos[nomeFora('origem_canal')] = nomeFora(canal());
    UTMS.forEach(function (k) { if (ultima[k]) campos[k] = ultima[k]; });
    for (var k in campos) {
      var i = f.querySelector('input[name="' + k + '"]');
      if (!i) { i = d.createElement('input'); i.type = 'hidden'; i.name = k; f.appendChild(i); }
      i.value = campos[k];
    }
    evento('envio_formulario', f.getAttribute('data-kit-local') || localDe(f));
  }, true);

  // Calendly embutido na página avisa quando o horário foi marcado.
  w.addEventListener('message', function (e) {
    if (!/(^|\.)calendly\.com$/.test((e.origin || '').replace(/^https?:\/\//, ''))) return;
    if (e.data && e.data.event === 'calendly.event_scheduled') evento('agendamento_feito', 'calendly');
  });

  var rolou = false;
  w.addEventListener('scroll', function () {
    if (rolou) return;
    var de = d.documentElement;
    if ((w.scrollY + w.innerHeight) / Math.max(de.scrollHeight, 1) >= 0.9) { rolou = true; evento('rolagem_fim', ''); }
  }, { passive: true });

  /* ---------- Barra de consentimento (LGPD) ---------- */

  var CSS =
    '.kit-cookies{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:520px;margin:0 auto;' +
    'background:var(--kit-cookies-fundo,#1f1b18);color:var(--kit-cookies-texto,#f4efe9);border-radius:6px;' +
    'padding:14px 16px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.25);' +
    'display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}' +
    '.kit-cookies p{margin:0;flex:1 1 240px}.kit-cookies a{color:inherit;text-decoration:underline}' +
    '.kit-cookies div{display:flex;gap:8px}' +
    '.kit-cookies button{font:inherit;font-weight:600;padding:8px 14px;border-radius:4px;cursor:pointer;' +
    'border:1px solid currentColor;background:transparent;color:inherit}' +
    '.kit-cookies button[data-kit-aceitar]{background:var(--kit-cookies-destaque,#f4efe9);' +
    'color:var(--kit-cookies-fundo,#1f1b18);border-color:transparent}' +
    '.kit-cookies button:focus-visible{outline:2px solid currentColor;outline-offset:2px}';

  var barra = null;

  function decidir(sim) {
    gravar(CHAVE_CONSENT, { valor: sim ? 'aceito' : 'recusado', quando: Date.now() });
    if (barra) { barra.remove(); barra = null; }
    aplicarConsentimento(sim);
  }

  function mostrarBarra() {
    if (barra || !temTags) return;
    if (!d.getElementById('kit-cookies-css')) {
      var st = d.createElement('style');
      st.id = 'kit-cookies-css';
      st.textContent = CSS;
      d.head.appendChild(st);
    }
    barra = d.createElement('div');
    barra.className = 'kit-cookies';
    barra.setAttribute('role', 'region');
    var T = EN
      ? { rotulo: 'Cookie notice', texto: 'We use cookies to measure visits and improve our ads.', mais: 'Learn more', nao: 'Decline', sim: 'Accept', pol: 'privacy-policy.html' }
      : { rotulo: 'Aviso de cookies', texto: 'Usamos cookies para medir as visitas e melhorar nossos anúncios.', mais: 'Saiba mais', nao: 'Recusar', sim: 'Aceitar', pol: 'politica-de-privacidade.html' };
    barra.setAttribute('aria-label', T.rotulo);
    barra.innerHTML =
      '<p>' + T.texto + ' <a href="' + (C.politica || T.pol) + '">' + T.mais + '</a></p>' +
      '<div><button type="button" data-kit-recusar>' + T.nao + '</button>' +
      '<button type="button" data-kit-aceitar>' + T.sim + '</button></div>';
    barra.querySelector('[data-kit-recusar]').addEventListener('click', function () { decidir(false); });
    barra.querySelector('[data-kit-aceitar]').addEventListener('click', function () { decidir(true); });
    d.body.appendChild(barra);
  }

  // Qualquer elemento com data-kit-cookies (ex.: link no rodapé) reabre a barra.
  d.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-kit-cookies]');
    if (el) { e.preventDefault(); mostrarBarra(); }
  });

  function iniciar() {
    var escolha = ler(CHAVE_CONSENT);
    if (escolha && escolha.quando && agora - escolha.quando < 365 * DIA) aplicarConsentimento(escolha.valor === 'aceito');
    else { salvarOrigem(); mostrarBarra(); }
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();

  w.KIT_rastreio = {
    versao: 2.2,
    primeira: primeira,
    ultima: ultima,
    canal: canal,
    fraseOrigem: fraseOrigem,
    consentir: decidir,
    mostrarBarra: mostrarBarra
  };
})();
