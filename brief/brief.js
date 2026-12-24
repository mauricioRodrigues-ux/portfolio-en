/* Formulário do cliente. Nada sai daqui sozinho: guarda no navegador e monta um texto para colar na conversa.
   Link que já abre no serviço certo: ?for=page, site, setup ou check. */
(function () {
  var d = document, $ = function (i) { return d.getElementById(i); }, f = $('brief'), CHAVE = 'brief-v1';
  var TIPO = { page: 'Landing page', site: 'Website', setup: 'Tracking setup', check: 'Tracking check' };
  var todas = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var campos = todas('input, textarea, select', f);
  var tipo = function () { var t = f.querySelector('[name=tipo]:checked'); return t ? t.value : ''; };

  function valor(q) {
    var marcaveis = todas('input[type=radio], input[type=checkbox]', q);
    if (marcaveis.length) return marcaveis.filter(function (i) { return i.checked; }).map(function (i) { return i.name === 'tipo' ? TIPO[i.value] : i.value; }).join(', ');
    return q.querySelector('input, textarea, select').value.trim();
  }
  function rotulo(q) {
    if (q.dataset.l) return q.dataset.l;
    var l = q.querySelector('label').cloneNode(true), o = l.querySelector('i'); if (o) o.remove();
    return l.textContent.trim();
  }
  function pergunta(q) { var l = q.querySelector('legend'); return l ? l.textContent.trim() : rotulo(q); }
  var visivel = function (e) { return !e.closest('[hidden]'); };

  function monta() {
    var t = tipo();
    todas('[data-for]', f).forEach(function (e) { e.hidden = !t || e.dataset.for.split(' ').indexOf(t) < 0; });
    todas('.parte', f).forEach(function (p) { if (p.id !== 'job' && !p.dataset.for) p.hidden = !t; });
    $('send').hidden = !t;
    var s = f.querySelector('[name=saude]:checked'); $('saude-nota').hidden = !s || s.value !== 'Yes';

    var linhas = ['PROJECT BRIEF'], faltam = [], lista = $('partes'); lista.textContent = '';
    todas('.parte', f).filter(visivel).forEach(function (p) {
      var n = 0; linhas.push('', p.querySelector('h2').textContent.toUpperCase());
      todas('.q', p).filter(visivel).forEach(function (q) {
        var v = valor(q);
        if (!v && q.hasAttribute('data-need')) { n++; faltam.push(q); }
        linhas.push(rotulo(q).replace(/[?:]$/, '') + ': ' + (v || '(no answer)'));
      });
      var li = d.createElement('li'), a = d.createElement('a'), c = d.createElement('span');
      a.href = '#' + p.id; a.textContent = p.querySelector('h2').textContent;
      c.textContent = n ? n + ' to go' : 'Done'; c.className = n ? '' : 'feito';
      a.append(c); li.append(a); lista.append(li);
    });
    if (faltam.length) linhas.push('', 'STILL MISSING', faltam.map(function (q) { return '- ' + pergunta(q); }).join('\n'));
    $('texto').textContent = linhas.join('\n');

    var a = $('falta'); a.textContent = '';
    if (!faltam.length) a.textContent = 'Everything is answered.';
    else {
      var l = d.createElement('a'); l.href = '#'; l.textContent = pergunta(faltam[0]);
      l.onclick = function (e) { e.preventDefault(); faltam[0].scrollIntoView({ block: 'center' }); faltam[0].querySelector('input, textarea, select').focus({ preventScroll: true }); };
      a.append(faltam.length === 1 ? 'One answer is missing: ' : faltam.length + ' answers are missing. Next one: ', l, (/\?$/.test(l.textContent) ? '' : '.') + ' You can also send it like this and finish in the chat.');
    }
  }
  function guarda() {
    var o = {};
    campos.forEach(function (i) {
      if (i.type === 'radio' || i.type === 'checkbox') { if (i.checked) (o[i.name] = o[i.name] || []).push(i.value); }
      else if (i.value) o[i.id] = i.value;
    });
    try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch (e) {}
  }
  function recupera() {
    var o = {}; try { o = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) {}
    campos.forEach(function (i) {
      if (i.type === 'radio' || i.type === 'checkbox') i.checked = (o[i.name] || []).indexOf(i.value) >= 0;
      else i.value = o[i.id] || '';
    });
  }
  function avisa(feito) {
    var anexos = [];
    if ((f.querySelector('[name=logo]:checked') || {}).value === 'Yes, attached in the chat') anexos.push('your logo');
    if ((f.querySelector('[name=fotos]:checked') || {}).value === 'Yes, attached in the chat') anexos.push('your photos');
    if (/^(setup|check)$/.test(tipo())) anexos = [];
    $('aviso').textContent = feito + (anexos.length ? ' and attach ' + anexos.join(' and ') + '.' : '.');
  }

  f.addEventListener('input', function (e) {
    // "No ads yet" não combina com as outras respostas
    if (e.target.name === 'ads' && e.target.checked) todas('[name=ads]', f).forEach(function (i) { if ((i.value === 'No ads yet') !== (e.target.value === 'No ads yet')) i.checked = false; });
    $('aviso').textContent = ''; guarda(); monta();
  });
  f.addEventListener('submit', function (e) { e.preventDefault(); });
  $('copiar').addEventListener('click', function () {
    var t = $('texto').textContent, ok = function () { avisa('Copied. Now paste it in our chat'); };
    var manual = function () {
      var det = $('texto').closest('details'), r = d.createRange(), s = getSelection(); det.open = true;
      r.selectNodeContents($('texto')); s.removeAllRanges(); s.addRange(r);
      var foi = false; try { foi = d.execCommand('copy'); } catch (e) {}
      if (foi) ok(); else $('aviso').textContent = 'Your browser blocked the copy. The text is selected below, so copy it from there.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, manual); else manual();
  });
  $('baixar').addEventListener('click', function () {
    var a = d.createElement('a'), n = $('nome').value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    a.href = URL.createObjectURL(new Blob([$('texto').textContent.replace(/\n/g, '\r\n')], { type: 'text/plain' }));
    a.download = 'brief' + (n ? '-' + n : '') + '.txt'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    avisa('Downloaded. Now attach the file in our chat');
  });
  $('limpar').addEventListener('click', function () {
    if (!confirm('Clear all your answers? This can\'t be undone.')) return;
    try { localStorage.removeItem(CHAVE); } catch (e) {}
    recupera(); $('aviso').textContent = ''; monta(); scrollTo(0, 0);
  });

  recupera();
  var pede = new URLSearchParams(location.search).get('for');
  if (TIPO[pede]) { f.querySelector('[name=tipo][value=' + pede + ']').checked = true; guarda(); }
  monta();
})();
