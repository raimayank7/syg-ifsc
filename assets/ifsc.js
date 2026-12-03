/* ifsc.shareyourgroup.com: code checker, bank search, page filters, tap-to-copy. Everything runs in the browser. */
(function () {
  'use strict';
  var d = document, N = window.SYG, esc = N.esc, $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var index = null;
  function getIndex() { return index || (index = N.json('/data/index.json')); }

  /* a sponsor picture that does not load leaves no broken-picture box */
  d.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.closest && t.closest('.sponsor')) t.remove(); }, true);

  /* tap an IFSC code in a table to copy it */
  d.addEventListener('click', function (e) {
    var td = e.target.closest('[data-ifsc-table] td.mono');
    if (td) N.copy(td.textContent.trim(), td.textContent.trim() + ' copied');
  });
  $$('[data-ifsc-table] td.mono').slice(0, 400).forEach(function (td) { td.title = 'Tap to copy'; });
  var st = d.createElement('style'); st.textContent = '[data-ifsc-table] td.mono{cursor:pointer;color:var(--link)}'; d.head.appendChild(st);

  /* filter the branch rows of this page */
  var flt = $('[data-filter]');
  if (flt) {
    var rows = $$(flt.getAttribute('data-rows') || '[data-ifsc-table] tbody tr'), text = null, own = !flt.getAttribute('data-rows'), note = $('[data-filter-n]'), first = note ? note.textContent : '';
    flt.addEventListener('input', function () {
      if (!text) text = rows.map(function (r) { return r.textContent.toLowerCase(); });
      var words = flt.value.toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      rows.forEach(function (r, i) { var ok = words.every(function (w) { return text[i].indexOf(w) > -1; }); r.hidden = !ok; if (ok) n++; });
      $$('[data-ifsc-groups] h2').forEach(function (h) {
        var box = h.nextElementSibling, any = box && $$('tbody tr', box).some(function (r) { return !r.hidden; });
        h.hidden = !any; if (box) box.hidden = !any;
      });
      if (note) note.textContent = words.length ? (n ? n + (n === 1 ? ' row matches.' : ' rows match.') + (own ? ' Tap a code to copy it.' : '') : 'Nothing on this page matches. Check the spelling, or try fewer letters.') : first;
    });
  }
  /* filter a list of links (banks, places) */
  $$('[data-list-filter]').forEach(function (inp) {
    var items = null;
    inp.addEventListener('input', function () {
      if (!items) items = $$(inp.getAttribute('data-list-filter')).reduce(function (a, ul) { return a.concat($$('li', ul)); }, []).map(function (li) { return [li, li.textContent.toLowerCase()]; });
      var words = inp.value.toLowerCase().split(/\s+/).filter(Boolean);
      items.forEach(function (x) { x[0].hidden = !words.every(function (w) { return x[1].indexOf(w) > -1; }); });
      $$('[data-banks]').forEach(function (ul) { var any = $$('li', ul).some(function (li) { return !li.hidden; }); ul.hidden = !any; if (ul.previousElementSibling) ul.previousElementSibling.hidden = !any; });
    });
  });

  /* NBFC search: the registered list (name or CIN) or the cancelled list (name), loaded on first use */
  $$('[data-nbfc-search]').forEach(function (inp) {
    var data = null, outBox = inp.closest('p').nextElementSibling, can = inp.getAttribute('data-mode') === 'can';
    var KN = { P2P: 'P2P lending platform', MFI: 'Microfinance', HFC: 'Housing finance', AA: 'Account aggregator', CIC: 'Core investment', Factor: 'Factoring', IFC: 'Infrastructure finance', IDF: 'Infrastructure debt fund', PD: 'Primary dealer', NOFHC: 'Financial holding', MGC: 'Mortgage guarantee', 'Type-I': 'Type I (no public funds)', ICC: 'Investment and credit' };
    function load() { return data || (data = N.json(inp.getAttribute('data-nbfc-search'))); }
    inp.addEventListener('focus', function () { load().catch(function () {}); }, { once: true });
    inp.addEventListener('input', function () {
      var q = inp.value.toLowerCase().replace(/\s+/g, ' ').trim();
      if (q.length < 3) { outBox.innerHTML = ''; return; }
      load().then(function (j) {
        var words = q.split(' '), hits = j.r.filter(function (r) { var t = (r[0] + ' ' + (can ? '' : r[5])).toLowerCase(); return words.every(function (w) { return t.indexOf(w) > -1; }); });
        outBox.innerHTML = '<p class="hint">' + (hits.length ? hits.length.toLocaleString('en-IN') + (hits.length === 1 ? ' match' : ' matches') + (hits.length > 30 ? '; the first 30 are shown, type more letters' : '') : 'No match in this list (as on ' + esc(j.asof) + '). Check the spelling, or try one word of the name.') + '</p>' +
          (hits.length ? '<ul class="dym">' + hits.slice(0, 30).map(function (r) {
            return can ? '<li><b>' + esc(r[0]) + '</b> <span>Registration cancelled · RBI ' + esc(r[1]) + ' office</span></li>'
              : '<li><b>' + esc(r[0]) + '</b> <span>' + esc(KN[r[1]] || r[1]) + ' · ' + esc(r[3]) + ' layer · RBI ' + esc(r[2]) + ' office' + (r[4] ? ' · <b>takes deposits</b>' : '') + (r[5] ? ' · <span class="mono">' + esc(r[5]) + '</span>' : '') + '</span></li>';
          }).join('') + '</ul>' : '');
      }).catch(function () { outBox.innerHTML = '<p class="hint">The list did not load. Check your connection and try again.</p>'; });
    });
  });

  /* bank search on the home page */
  var bq = $('[data-bank-search]'), bout = $('[data-bank-out]');
  if (bq) {
    var run = function () {
      var words = bq.value.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) { bout.hidden = true; return; }
      getIndex().then(function (ix) {
        var hits = ix.banks.filter(function (b) { var n = b[0].toLowerCase(); return words.every(function (w) { return n.indexOf(w) > -1; }); })
          .sort(function (a, b) { return b[2] - a[2]; }).slice(0, 12);
        bout.innerHTML = hits.length ? hits.map(function (b) { return '<li><a href="/bank/' + b[1] + '/">' + esc(b[0]) + ' <small>' + b[2].toLocaleString('en-IN') + (b[2] === 1 ? ' branch' : ' branches') + '</small></a></li>'; }).join('')
          : '<li>No bank with that name. Try fewer letters, or see <a href="/banks/">all banks</a>.</li>';
        bout.hidden = false;
      }).catch(function () { bout.innerHTML = '<li>The bank list did not load. Check your connection and try again.</li>'; bout.hidden = false; });
    };
    bq.addEventListener('input', run);
    bq.addEventListener('focus', function () { getIndex().catch(function () {}); }, { once: true });
  }

  /* IFSC checker */
  var form = $('[data-ifsc-form]'), out = $('[data-ifsc-out]');
  function say(html) { out.innerHTML = '<div class="result rise">' + html + '</div>'; }
  function check(raw, quiet) {
    var code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) { if (!quiet) say('<h2>Type a code first</h2><p>An IFSC code has 11 characters, for example SBIN0000691.</p>'); return; }
    if (/^[A-Z]{4}IN[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(code)) { swiftCode(code); return; }   // a SWIFT code of an Indian bank: 5th and 6th characters IN
    if (code.length === 11 && code.charAt(4) === 'O') code = code.slice(0, 4) + '0' + code.slice(5);   // letter O typed for the zero
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      var why = code.length !== 11 ? 'It has ' + code.length + ' characters; an IFSC code has exactly 11.' : !/^[A-Z]{4}/.test(code) ? 'The first 4 characters must be letters (the bank).' : 'The 5th character must be the digit zero.';
      say('<h2>This is not a valid IFSC code</h2><p class="big">' + esc(code) + '</p><p>' + why + '</p>');
      getIndex().then(function (ix) { suggest(ix, code); }).catch(function () {});
      return;
    }
    out.innerHTML = '<div class="shim" style="height:150px;margin-top:14px"></div>';
    getIndex().then(function (ix) {
      var bank4 = code.slice(0, 4), part = ix.parts[bank4];
      var none = function () { say('<h2>No bank uses the code ' + esc(bank4) + '</h2><p class="big">' + esc(code) + '</p><p>The first four letters do not belong to any bank in our list (data as of ' + esc(ix.asof) + '), and the code is not in the older lists we keep either. Check the letters with the person who gave you the code.</p>'); suggest(ix, code); };
      var missing = function () { say('<h2>Branch not found</h2><p class="big">' + esc(code) + '</p><p>The bank code ' + esc(bank4) + ' exists, but no branch has this exact code in our list (data as of ' + esc(ix.asof) + '), and it is not among the old codes we keep. It may be mistyped or very new. Check it on the cheque book or with the bank.</p>'); suggest(ix, code); };
      if (part == null) return oldCode(ix, code, none);
      return N.json('/data/' + bank4 + (part ? '-' + (code.slice(4).split('').reduce(function (n, c) { return n + c.charCodeAt(0); }, 0) % part) : '') + '.json').then(function (j) {
        var r = j[code.slice(4)];
        if (!r) return oldCode(ix, code, missing);
        var b = ix.banks[r[0]], s = ix.states[r[3]] || ['', ''], f = r[8];
        if (r[2] && r[1].toLowerCase().indexOf(r[2].toLowerCase()) > -1) r[2] = '';   // the place is already in the branch name
        var tag = function (on, name) { return '<span class="tag ' + (on ? 'yes' : 'no') + '">' + name + '</span>'; };
        var line = b[0] + ', ' + r[1] + ' branch' + (r[2] ? ', ' + r[2] : '') + ': IFSC ' + code + (r[5] ? ', MICR ' + r[5] : '');
        var was = from && from.n === code ? '<p class="note">This is the code that replaced the old code <b class="mono">' + esc(from.o) + '</b>. ' + esc(from.w) + '</p>' + (from.f ? '<p class="note warn"><b>Check before you pay:</b> the old branch was at PIN code <b class="mono">' + esc(from.f) + '</b>, and this branch is in another place. The list of the bank joins the two, but some branches were moved or merged into a branch in a nearby town. Confirm the code with the bank or the account holder before you send money.</p>' : '') : '';
        from = null;
        if (swiftNote && r[7] === swiftNote) was = '<p class="note">The SWIFT code <b class="mono">' + esc(swiftNote) + '</b> belongs to this branch. A sender abroad uses the SWIFT code; the IFSC code below is for transfers inside India.</p>' + was;
        swiftNote = null;
        say(was + '<h2>' + esc(b[0]) + '</h2><p class="big">' + code + '</p><p><b>' + esc(r[1]) + '</b>' + (r[2] ? ', ' + esc(r[2]) : '') + (s[0] ? ', ' + esc(s[0]) : '') + '</p>' +
          '<dl class="facts"><dt>Address</dt><dd>' + esc(r[4] || 'Not given') + '</dd><dt>MICR code</dt><dd>' + esc(r[5] || 'None for this branch') + '</dd>' +
          (r[6] ? '<dt>Phone</dt><dd>' + esc(r[6]) + '</dd>' : '') + (r[7] ? '<dt>SWIFT code</dt><dd>' + esc(r[7]) + '</dd>' : '') + '</dl>' +
          '<div class="tags">' + tag(f & 1, 'NEFT') + tag(f & 2, 'RTGS') + tag(f & 4, 'IMPS') + (f & 8 ? tag(1, 'UPI') : '') + '</div>' +
          '<div class="acts"><button class="btn" type="button" data-copy="' + code + '" data-done="' + code + ' copied">Copy code</button>' +
          '<button class="btn ghost" type="button" data-share="' + esc(line) + '" data-url="https://ifsc.shareyourgroup.com/?ifsc=' + code + '">Share</button>' +
          (f & 16 && s[1] ? '<a class="btn ghost" href="https://branches.shareyourgroup.com/' + s[1] + '/' + b[1] + '/' + code.toLowerCase() + '/">Branch page</a>' : '') +
          (s[1] ? '<a class="btn ghost" href="/bank/' + b[1] + '/' + s[1] + '/">More ' + esc(b[0]) + ' branches</a>' : '') + '</div>' +
          '<p class="hint">Data as of ' + esc(ix.asof) + '. Confirm the code and account number before a large payment.</p>');
        nearby(ix, code, r);
        N.recent('syg-ifsc', { u: code, t: b[0] + ', ' + r[1] });
        recent();
        try { history.replaceState(null, '', location.pathname + '?ifsc=' + code + '#check'); } catch (e) {}
      });
    }).catch(function () { say('<h2>The data did not load</h2><p>Check your internet connection and press Check code again.</p>'); });
  }
  /* "Did you mean": a code that is not in the list is tried with the usual typing slips (look-alike characters such as
     I/L/1, O/0, S/5, B/8; two characters swapped; one character wrong, missing or extra), and the real codes found that way
     are offered below the message. It reads only the checker's own data files and never calls a code right unless that
     exact code is in the list. */
  var LOOK = { I: '1L', L: 'I1', 1: 'IL', O: '0DQ', 0: 'OD', D: '0O', Q: 'O0', S: '5', 5: 'S', B: '8', 8: 'B', Z: '2', 2: 'Z', G: '6', 6: 'G', U: 'V', V: 'U', T: '7', 7: 'T' };
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', DIG = '0123456789';
  var GOOD = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  function variants(code) {
    var seen = {}, res = [];
    function add(c, rank) { if (c !== code && GOOD.test(c) && !(c in seen)) { seen[c] = 1; res.push([c, rank]); } }
    function set(s, i, ch) { return s.slice(0, i) + ch + s.slice(i + 1); }
    var i, j, k, m, s, look, l2, pool;
    if (code.length === 11) {
      for (i = 0; i < 11; i++) { look = LOOK[code[i]] || ''; for (k = 0; k < look.length; k++) add(set(code, i, look[k]), 1); }   // one look-alike
      for (i = 0; i < 10; i++) add(code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2), 1);                       // two swapped
      for (i = 0; i < 11; i++) { look = LOOK[code[i]] || ''; for (k = 0; k < look.length; k++) { s = set(code, i, look[k]);   // two look-alikes
        for (j = i + 1; j < 11; j++) { l2 = LOOK[code[j]] || ''; for (m = 0; m < l2.length; m++) add(set(s, j, l2[m]), 2); } } }
      for (i = 0; i < 11; i++) { pool = i === 4 ? '0' : i < 4 ? ABC : (/[0-9]/.test(code[i]) ? DIG : ABC + DIG);           // one wrong character
        for (k = 0; k < pool.length; k++) add(set(code, i, pool[k]), 3); }
    } else if (code.length === 10) {                                                                                        // one character missing
      for (i = 0; i <= 10; i++) { pool = i < 4 ? ABC : i === 4 ? '0' : ABC + DIG; for (k = 0; k < pool.length; k++) add(code.slice(0, i) + pool[k] + code.slice(i), i === 4 ? 1 : 3); }
    } else if (code.length === 12) {                                                                                        // one character extra
      for (i = 0; i < 12; i++) add(code.slice(0, i) + code.slice(i + 1), 2);
    }
    return res;
  }
  function fileOf(ix, c) {
    var part = ix.parts[c.slice(0, 4)];
    if (part == null) return null;
    return '/data/' + c.slice(0, 4) + (part ? '-' + (c.slice(4).split('').reduce(function (n, x) { return n + x.charCodeAt(0); }, 0) % part) : '') + '.json';
  }
  function suggest(ix, code) {
    var host = $('.result', out); if (!host) return;
    var box = d.createElement('div'); box.className = 'dym-box'; host.appendChild(box);
    var files = {}, order = [];
    variants(code).forEach(function (v) {
      var f = fileOf(ix, v[0]); if (!f) return;
      if (!files[f]) { files[f] = { best: v[1], list: [] }; order.push(f); }
      files[f].best = Math.min(files[f].best, v[1]); files[f].list.push(v);
    });
    order.sort(function (a, b) { return files[a].best - files[b].best || files[b].list.length - files[a].list.length; });
    order = order.slice(0, 8);   // at most 8 small data files, so a phone is not kept waiting
    if (!order.length) return;
    box.innerHTML = '<p class="hint">Looking for codes you may have meant…</p>';
    Promise.all(order.map(function (f) { return N.json(f).then(function (j) { return [f, j]; }, function () { return [f, {}]; }); })).then(function (res) {
      if (!host.isConnected) return;
      var hits = [];
      res.forEach(function (x) { files[x[0]].list.forEach(function (v) { var r = x[1][v[0].slice(4)]; if (r) hits.push([v[0], v[1], r]); }); });
      hits.sort(function (a, b) { return a[1] - b[1]; });
      if (!hits.length) { box.innerHTML = '<p class="hint">We found no real code that is one typing slip away from this one.</p>'; return; }
      var top = hits.slice(0, 5);
      box.innerHTML = '<h3>Did you mean' + (top.length > 1 ? ' one of these' : '') + '?</h3><ul class="dym">' + top.map(function (h) {
        var b = ix.banks[h[2][0]] || ['', ''], s = ix.states[h[2][3]] || ['', ''];
        return '<li><a class="mono" href="/?ifsc=' + h[0] + '#check" data-pick="' + h[0] + '">' + h[0] + '</a> <span>' + esc(b[0]) + ', ' + esc(h[2][1]) +
          (h[2][2] && h[2][1].toLowerCase().indexOf(h[2][2].toLowerCase()) < 0 ? ', ' + esc(h[2][2]) : '') + (s[0] ? ', ' + esc(s[0]) : '') + '</span></li>';
      }).join('') + '</ul><p class="hint">These real codes differ from what you typed by one common typing slip. Pick the one that matches the branch on the cheque book or passbook; do not guess for a payment.</p>';
    });
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest('[data-pick]');
    if (!a || !form) return;
    e.preventDefault(); form.ifsc.value = a.getAttribute('data-pick'); check(form.ifsc.value);
  });
  /* a SWIFT code: the branch it belongs to, where our list has it. A code that is not in the list is never called wrong. */
  var swiftNote = null;
  function swiftCode(code) {
    out.innerHTML = '<div class="shim" style="height:150px;margin-top:14px"></div>';
    N.json('/data/swift.json').then(function (j) {
      var b = j.b[code.slice(0, 4)], ifsc = j.c[code], more = '<p class="hint">SWIFT codes are issued by SWIFT, not by us. Confirm the code with the bank before someone sends you money. <a href="/receive-money-from-abroad/">How to receive money from abroad</a></p>';
      if (ifsc) { swiftNote = code; check(ifsc); return; }
      var head = '<p class="tags"><span class="tag yes">SWIFT code</span></p>';
      if (code.length === 8 && b && b[3] === code) {
        say(head + '<h2>' + esc(b[0]) + '</h2><p class="big">' + esc(code) + '</p><p>This is the SWIFT code of ' + esc(b[0]) + ' for the whole bank in our data. A sender abroad uses it together with your name, account number and branch. Ask the bank whether your branch needs anything more.</p>' +
          '<div class="acts"><button class="btn" type="button" data-copy="' + code + '" data-done="' + code + ' copied">Copy code</button><a class="btn ghost" href="/bank/' + b[1] + '/">' + esc(b[0]) + ' IFSC codes</a></div>' + more);
      } else if (code.length === 8 && b && b[2]) {
        say(head + '<h2>' + esc(b[0]) + '</h2><p class="big">' + esc(code) + '</p><p>These are the first eight characters of the SWIFT codes of ' + esc(b[0]) + '. Eight characters alone name the bank\'s main office. ' + b[2].toLocaleString('en-IN') + ' of its branches have a full 11-character code of their own in our list.</p>' +
          '<div class="acts"><a class="btn" href="/swift/' + b[1] + '/">See the branch codes</a></div>' + more);
      } else if (b) {
        say('<h2>This branch code is not in our list</h2><p class="big">' + esc(code) + '</p><p>The first four letters belong to ' + esc(b[0]) + ', but our list has no branch with this exact SWIFT code. That does not mean the code is wrong: our list holds only the codes in the open data we use. Check it with the bank.</p>' +
          '<div class="acts">' + (b[2] ? '<a class="btn" href="/swift/' + b[1] + '/">' + esc(b[0]) + ' SWIFT codes</a>' : '<a class="btn" href="/swift/">SWIFT codes</a>') + '</div>' + more);
      } else {
        say('<h2>This looks like a SWIFT code, but it is not in our list</h2><p class="big">' + esc(code) + '</p><p>A SWIFT code has 8 or 11 characters with IN (India) in the fifth and sixth places, and this one fits. Our list holds the SWIFT codes of only a few banks, so we cannot tell you whose it is. That does not mean the code is wrong: check it with the bank.</p>' +
          '<div class="acts"><a class="btn" href="/swift/">SWIFT codes in our list</a></div>' + more);
      }
    }).catch(function () { say('<h2>The data did not load</h2><p>Check your internet connection and press Check code again.</p>'); });
  }
  /* under a checked code: the branches of OTHER banks in the same PIN code area (taken from the PIN code in each address) */
  function nearby(ix, code, r) {
    var m = String(r[4] || '').match(/(?:^|\D)([1-9]\d{2})\s?(\d{3})(?!\d)/g);
    if (!m) return;
    var pin = m[m.length - 1].replace(/\D/g, '');
    N.json('/data/pin/' + pin.slice(0, 3) + '.json').then(function (j) {
      var all = (j[pin] || []).filter(function (x) { return x[0] !== code; });
      var others = all.filter(function (x) { return x[1] !== r[0]; }), same = all.length - others.length;
      if (!others.length || out.textContent.indexOf(code) < 0) return;
      others.sort(function (a, c) { return ix.banks[a[1]][0] < ix.banks[c[1]][0] ? -1 : ix.banks[a[1]][0] > ix.banks[c[1]][0] ? 1 : 0; });
      var SHOW = 12, banks = {}, turn = [];
      others.forEach(function (x) { banks[x[1]] = (banks[x[1]] || 0) + 1; x.push(banks[x[1]]); });
      others.sort(function (a, c) { return a[3] - c[3]; });      // one branch of every bank first, then their second branches (the sort keeps the name order)
      var rows = others.map(function (x, i) {
        return '<tr' + (i >= SHOW ? ' hidden' : '') + '><td data-l="Bank">' + esc(ix.banks[x[1]][0]) + '</td><td data-l="Branch">' + esc(x[2]) + '</td><td data-l="IFSC code"><a class="mono" style="display:inline-block;padding:11px 0" href="/?ifsc=' + x[0] + '#check">' + x[0] + '</a></td></tr>';
      }).join('');
      var box = d.createElement('div');
      box.className = 'result rise';
      box.innerHTML = '<h2>Other banks near this branch</h2><p>' + others.length + (others.length === 1 ? ' branch' : ' branches') + ' of ' + Object.keys(banks).length + (Object.keys(banks).length === 1 ? ' other bank has' : ' other banks have') +
        ' the same PIN code, <b>' + pin + '</b>, in ' + (others.length === 1 ? 'its address' : 'their addresses') + ':</p>' +
        '<div class="tbl"><table class="stack"><thead><tr><th>Bank</th><th>Branch</th><th>IFSC code</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (others.length > SHOW ? '<p><button class="btn ghost" type="button" data-more>Show all ' + others.length + ' branches</button></p>' : '') +
        (same ? '<p class="hint">' + esc(ix.banks[r[0]][0]) + ' has ' + same + ' more ' + (same === 1 ? 'branch' : 'branches') + ' with this PIN code.</p>' : '') +
        '<p class="hint">A PIN code covers one post office delivery area, so these branches are close by, not always on the same street. Tap a code to check it.</p>';
      var more = box.querySelector('[data-more]');
      if (more) more.addEventListener('click', function () { [].forEach.call(box.querySelectorAll('tr[hidden]'), function (t) { t.hidden = false; }); more.parentNode.hidden = true; });
      out.appendChild(box);
    }).catch(function () {});
  }
  /* a code that is no longer in use: say what happened to it, and offer the code that replaced it */
  var from = null;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function oldCode(ix, code, otherwise) {
    var bank4 = code.slice(0, 4);
    if (!ix.old || !ix.old[bank4]) { otherwise(); return; }
    return N.json('/data/old/' + bank4 + '.json').then(function (j) {
      var r = j[code.slice(4)];
      if (!r) { otherwise(); return; }
      var ev = r[0] >= 0 ? ix.ev[r[0]] : null, s = ix.states[r[4]] || ['', ''], last = r[6] ? MON[+r[6].slice(5, 7) - 1] + ' ' + r[6].slice(0, 4) : '';
      var cur = null;
      if (!ev) ix.banks.some(function (b) { if (b[0] === r[1]) { cur = b; return true; } });
      var head, what, acts = '';
      if (ev && ev.k === 'merged') {
        head = 'This is an old code of ' + esc(ev.old) + ', which merged into ' + esc(ev.into);
        what = '<p><b>What happened:</b> ' + esc(ev.old) + ' merged into ' + esc(ev.into) + (/^the /.test(ev.on) ? ' in ' : ' on ') + esc(ev.on) + '. ' + (ev.stop ? 'Its old IFSC codes stopped working on ' + esc(ev.stop) + '. A payment sent to this code now fails and the money comes back. ' : 'This code is no longer in the list of the Reserve Bank, so a payment sent to it is likely to be refused and returned. ') +
          'The account itself is safe: it is now an account of ' + esc(ev.into) + '.</p>';
        if (r[7]) {
          if (r[9]) what += '<p>After the merger this branch first got the ' + esc(ev.into) + ' code <b class="mono">' + esc(r[9]) + '</b>, which has left the list of the Reserve Bank since.' + (r[8] === 3 ? ' ' + esc(ev.into) + ' later listed the branch it was joined with.' : ' We found the current branch by its name and place.') + '</p>';
          if (r[10]) what += '<p class="note warn">The branch the bank lists for this old code is in another place (another PIN code and town). Confirm with ' + esc(ev.into) + ' before you send money to it.</p>';
          what += '<p class="ask"><b>Do you want to know the new IFSC code of this branch?</b></p>';
          acts = '<button class="btn" type="button" data-new="' + esc(r[7]) + '" data-old="' + code + '" data-far="' + esc(r[10] || '') + '" data-why="' + esc(r[8] === 3 ? 'It comes from the list of old and new codes that ' + ev.into + ' published for these branches, and it is in the current list.' : r[8] === 1 && ev.grp === 'sbi' ? 'It follows the numbering in the lists State Bank of India published after the merger, and it is in the current list.' : r[8] === 1 ? 'It is worked out by the rule ' + ev.into + ' published for these branches, and it is in the current list.' : 'We matched it by branch name and place, so confirm it with ' + ev.into + ' before you pay.') + '">Yes, show the new code</button>' +
            '<a class="btn ghost" href="/merged-banks/' + ev.slug + '/">No, tell me about the merger</a>';
        } else {
          if (r[9]) what += '<p>After the merger this branch first got the ' + esc(ev.into) + ' code <b class="mono">' + esc(r[9]) + '</b>. That code has left the list of the Reserve Bank too, so it does not work for payments either.</p>';
          what += '<p>We could not match this old branch to one current branch of ' + esc(ev.into) + ' with confidence (some branches were closed or joined with a nearby branch after the merger). Ask the account holder for the new code, or look for the branch in the list of ' + esc(ev.into) + '.</p>';
          acts = (ev.intoSlug ? '<a class="btn" href="/bank/' + ev.intoSlug + '/' + (s[1] ? s[1] + '/' : '') + '">See ' + esc(ev.into) + ' branches' + (s[0] ? ' in ' + esc(s[0]) : '') + '</a>' : '') +
            '<a class="btn ghost" href="/merged-banks/' + ev.slug + '/">About the merger</a>';
        }
      } else if (ev && ev.k === 'closed') {
        head = 'This is an old code of ' + esc(ev.old) + ', which is no longer on the register of banks';
        what = '<p><b>What happened:</b> ' + esc(ev.how) + '</p><p>We have no record of a code that replaced this one. Do not send money to it. Ask the person you want to pay for their current account details.</p>';
        acts = '<a class="btn" href="/merged-banks/' + ev.slug + '/">Read more about this bank</a>';
      } else if (ev) {
        head = 'This is an old code of ' + esc(ev.old);
        what = '<p><b>What happened:</b> ' + esc(ev.how) + '</p>';
        acts = '<a class="btn" href="/merged-banks/' + ev.slug + '/">Read more</a>';
      } else if (cur) {
        head = 'This code of ' + esc(r[1]) + ' is no longer in use';
        what = '<p><b>What happened:</b> ' + esc(r[1]) + ' is still working, but this branch code is no longer in the list of the Reserve Bank. A bank takes a code out when it closes a branch, joins it with a nearby branch or gives the branch a new code. ' +
          'The accounts were not closed: they moved to another branch of ' + esc(r[1]) + ', and that branch has its own code.</p>' +
          (r[7] ? '<p class="ask"><b>' + (r[8] === 3 ? esc(r[1]) + ' listed the branch that took this one over.' : 'We found a current branch with the same name in the same place.') + ' Do you want to see its code?</b></p>' : '<p>Ask the account holder for the code printed on a new cheque book or passbook, or look for the branch below.</p>');
        acts = (r[7] ? '<button class="btn" type="button" data-new="' + esc(r[7]) + '" data-old="' + code + '" data-far="' + esc(r[10] || '') + '" data-why="' + (r[8] === 3 ? 'It comes from the list of joined branches that the bank published, and it is in the current list.' : 'We matched it by branch name and place, so confirm it with the bank before you pay.') + '">Yes, show that code</button>' : '') +
          '<a class="btn' + (r[7] ? ' ghost' : '') + '" href="/bank/' + cur[1] + '/' + (s[1] ? s[1] + '/' : '') + '">See ' + esc(r[1]) + ' branches' + (s[0] ? ' in ' + esc(s[0]) : '') + '</a>';
      } else {
        head = 'This is an old code of ' + esc(r[1]);
        what = '<p><b>What happened:</b> ' + esc(r[1]) + ' is no longer in the list of the Reserve Bank under this name. A bank leaves the list when it merges with another bank, changes its name, or closes. We do not have a confirmed record of which it was for this bank, so we do not guess. Ask the account holder for the current bank name and code.</p>';
        acts = '<a class="btn" href="/merged-banks/">Merged and closed banks</a>';
      }
      say('<p class="tags"><span class="tag no">No longer in use</span></p><h2>' + head + '</h2><p class="big" style="text-decoration:line-through">' + code + '</p>' +
        '<p><b>' + esc(r[2]) + '</b>' + (r[3] && r[2].toLowerCase().indexOf(r[3].toLowerCase()) < 0 ? ', ' + esc(r[3]) : '') + (s[0] ? ', ' + esc(s[0]) : '') + '</p>' +
        '<dl class="facts"><dt>Bank then</dt><dd>' + esc(r[1]) + '</dd>' + (r[5] ? '<dt>Address then</dt><dd>' + esc(r[5]) + '</dd>' : '') + (last ? '<dt>Last listed</dt><dd>' + last + '</dd>' : '') + '</dl>' +
        what + '<div class="acts">' + acts + '</div><p class="hint">Old codes come from the lists published since ' + esc(ix.since || 'February 2016') + '. Current data as of ' + esc(ix.asof) + '.</p>');
      try { history.replaceState(null, '', location.pathname + '?ifsc=' + code + '#check'); } catch (e) {}
    }).catch(function () { say('<h2>The data did not load</h2><p>Check your internet connection and press Check code again.</p>'); });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-new]');
    if (!b || !form) return;
    from = { n: b.getAttribute('data-new'), o: b.getAttribute('data-old'), w: b.getAttribute('data-why'), f: b.getAttribute('data-far') || '' };
    form.ifsc.value = from.n; check(from.n);
  });
  function recent() {
    var box = $('[data-recent]'), list = N.recent('syg-ifsc');
    if (!box || !list.length) return;
    box.innerHTML = '<p class="hint">Codes you checked lately (kept only in this browser): ' + list.map(function (x) { return '<a href="/?ifsc=' + esc(x.u) + '#check" title="' + esc(x.t) + '" class="mono">' + esc(x.u) + '</a>'; }).join(' · ') + '</p>';
  }
  if (form) {
    form.addEventListener('submit', function (e) { e.preventDefault(); check(form.ifsc.value); });
    var m = /[?&]ifsc=([A-Za-z0-9]{11})/.exec(location.search);
    if (m) { form.ifsc.value = m[1].toUpperCase(); check(m[1], true); }
    recent();
  }
})();
