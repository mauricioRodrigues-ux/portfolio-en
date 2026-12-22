/* US phone and ZIP fields: digits only, stops at the right length, formats as you type. */
document.addEventListener('input', function (e) {
  var i = e.target, phone = i.type === 'tel';
  if (!phone && !/zip$/.test(i.name)) return;
  var before = i.value.slice(0, i.selectionStart).replace(/\D/g, '').length;
  var n = i.value.replace(/\D/g, '');
  if (phone && n[0] === '1') { n = n.slice(1); before = Math.max(before - 1, 0); } // +1 from autofill
  n = n.slice(0, phone ? 10 : 5);
  var v = !phone || n.length < 4 ? n
    : '(' + n.slice(0, 3) + ') ' + n.slice(3, 6) + (n.length > 6 ? '-' + n.slice(6) : '');
  if (v === i.value) return;
  i.value = v;
  var p = 0;
  if (before >= n.length) p = v.length;
  else while (before > 0) if (/\d/.test(v[p++])) before--;
  i.setSelectionRange(p, p);
});
