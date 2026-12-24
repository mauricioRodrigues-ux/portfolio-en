(function () {
  var d = document, $ = function (id) { return d.getElementById(id); };
  var phone = $('phone'), answer = $('answer'), select = $('problem'), bar = $('bar'), seen = new Set();
  var buttons = d.querySelectorAll('[data-problem]');
  var text = {
    screen: 'We replace the screen when the glass, the picture or the touch fails. It comes with a three-month warranty.',
    battery: 'We test the battery and replace it if it’s worn. You see the price before we start.',
    charge: 'It’s often the charging port. We test the port, the battery and the board to be sure.',
    camera: 'We test the focus and the picture, then show you the options before any work.',
    power: 'It could be the battery, the screen or the logic board. We find out which one, and we repair boards here.',
    other: 'Tell us what it’s doing in the form, and our technicians will tell you what to do next.'
  };

  /* one choice drives the drawn phone, the answer and the form */
  function pick(p) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-problem') === p)); });
    phone.setAttribute('data-state', p || 'idle');
    if (text[p]) answer.textContent = text[p];
    select.value = p;
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () { pick(b.getAttribute('data-problem')); });
  });
  d.querySelectorAll('[data-ask]').forEach(function (a) {
    a.addEventListener('click', function () { pick(a.getAttribute('data-ask')); });
  });
  select.addEventListener('change', function () { pick(select.value); });

  /* phone bar: hidden wherever the screen already has its own button */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      bar.classList.toggle('visivel', seen.size === 0);
    });
    [$('hero'), d.querySelector('.placa .cta'), $('estimate')].forEach(function (el) { io.observe(el); });
  }

  /* example page: nothing leaves the browser */
  d.querySelector('.orcamento').addEventListener('submit', function (e) {
    e.preventDefault();
    var o = this.querySelector('.enviado');
    o.textContent = 'This is a portfolio page, so nothing was sent. On a live site, this request arrives with the ad that brought you here.';
    o.hidden = false;
  });
})();
