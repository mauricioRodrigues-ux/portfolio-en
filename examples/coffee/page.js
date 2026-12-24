(function () {
  var d = document, $ = function (id) { return d.getElementById(id); };
  var usd = function (v, c) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = matchMedia('(max-width: 899px)');

  /* cost calculator */
  var DAYS = 22, CUP = 0.34, MODELS = { compact: { name: 'compact', rent: 290 }, full: { name: 'full-size', rent: 390 } };
  var s = { people: +$('people').value, cups: +$('cups').value, model: d.querySelector('input[name="model"]:checked').value, used: false };
  function calc() {
    var n = s.people * s.cups * DAYS, refills = n * CUP, m = MODELS[s.model], total = m.rent + refills;
    $('out-people').textContent = s.people;
    $('out-cups').textContent = s.cups;
    $('total').textContent = usd(Math.round(total));
    $('per-cup').textContent = usd(total / n, 2);
    $('rent').textContent = usd(m.rent);
    $('cups-label').textContent = n.toLocaleString('en-US') + ' cups a month';
    $('refills').textContent = usd(Math.round(refills));
  }
  ['people', 'cups'].forEach(function (k) {
    $(k).addEventListener('input', function (e) { s[k] = +e.target.value; s.used = true; calc(); });
  });
  d.querySelectorAll('input[name="model"]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) { s.model = r.value; s.used = true; calc(); } });
  });
  calc();

  /* what the visitor did on the page goes along with the quote request, unless they already typed */
  var drink = null, auto = '';
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#quote"]');
    if (!a) return;
    var box = $('message'), t = [];
    if (box.value && box.value !== auto) return;
    if (drink) t.push('I tried the ' + drink.toLowerCase() + ' on your page.');
    if (s.used || a.hasAttribute('data-with-math')) {
      t.push('We have about ' + s.people + ' people, ' + s.cups + (s.cups > 1 ? ' cups' : ' cup') + ' a day each. I ran the numbers with the ' + MODELS[s.model].name + ' machine: ' + $('total').textContent + ' a month.');
    }
    box.value = auto = t.join(' ');
  });

  /* the machine: pick a drink and the offer shows up next to it */
  var machine = $('machine'), lcd = $('lcd'), order = $('order'), caption = $('caption'), timers = [];
  var bar = $('bar'), hero = d.querySelector('.abertura'), seen = new Set();
  function line(t) { t = t.slice(0, 16); return t + Array(17 - t.length).join(' '); }
  d.querySelectorAll('.bebida__num').forEach(function (n, i) { n.style.animationDelay = (i * 55) + 'ms'; });
  if ('IntersectionObserver' in window && !reduced) {
    var calls = 0;
    machine.classList.add('espera');
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting || machine.classList.contains('usada') || calls >= 2) return;
        calls++;
        machine.classList.remove('chamando'); void machine.offsetWidth; machine.classList.add('chamando');
      });
    }, { threshold: .4 }).observe(machine);
  }
  function offer(name) {
    $('order-title').textContent = 'Your ' + name.toLowerCase() + ' is ready.';
    caption.hidden = true;
    order.hidden = false;
    updateBar();
    if (phone.matches) {
      var m = machine.getBoundingClientRect(), free = innerHeight - order.offsetHeight - 10;
      var gap = Math.min(m.bottom - free, m.top - 10);
      if (gap > 0) scrollBy({ top: gap, behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    var r = order.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0) order.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }
  d.querySelectorAll('.bebida').forEach(function (b) {
    b.addEventListener('click', function () {
      timers.forEach(clearTimeout); timers = [];
      machine.classList.remove('chamando', 'espera'); machine.classList.add('usada');
      d.querySelectorAll('.bebida').forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', 'true');
      var label = b.getAttribute('data-lcd'), name = b.querySelector('.bebida__nome').textContent, steps = 12;
      drink = name;
      machine.style.setProperty('--cor', b.getAttribute('data-cor'));
      machine.classList.remove('servindo', 'pronto', 'preparando');
      void machine.offsetWidth;
      function done() { machine.classList.remove('preparando'); lcd.textContent = line(label) + '\nREADY. ENJOY!'; offer(name); }
      if (reduced) { machine.classList.add('pronto'); done(); return; }
      machine.classList.add('preparando', 'servindo');
      for (var i = 0; i <= steps; i++) (function (i) {
        timers.push(setTimeout(function () {
          lcd.textContent = line(label) + '\n' + Array(i + 1).join('█') + Array(steps - i + 1).join(' ');
        }, i * 110));
      })(i);
      timers.push(setTimeout(done, steps * 110 + 200));
    });
  });

  /* phone bar: hidden wherever the screen already has its own button */
  function updateBar() {
    bar.classList.toggle('visivel', seen.size === 0);
    order.classList.toggle('recolhido', !seen.has(hero));
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      updateBar();
    });
    [hero, $('calc'), $('quote')].forEach(function (el) { io.observe(el); });
  }

  /* example page: nothing leaves the browser */
  d.querySelector('.orcamento').addEventListener('submit', function (e) {
    e.preventDefault();
    var o = this.querySelector('.enviado');
    o.textContent = 'This is a portfolio page, so nothing was sent. On a live site, this request arrives with the ad that brought you here.';
    o.hidden = false;
  });
})();
