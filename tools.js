/* Workbench tools: four small working prototypes that run entirely in the browser.
   Nothing you paste or upload is sent anywhere. They are rule-based, not an AI model,
   and they are written generically: change the config blocks (TEMPLATES, ENTITIES,
   KB, FIT_HINTS) to suit any company or template. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = 0;
  var nid = function (p) { return p + '-' + (++uid); };

  /* ---------- shared helpers ---------- */
  function copyText(text, btn) {
    var label = btn.textContent;
    var done = function (m) { btn.textContent = m; setTimeout(function () { btn.textContent = label; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Press Ctrl+C'); });
    else done('Press Ctrl+C');
  }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function lev(a, b) {
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) m[i] = [i];
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var low1 = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };

  /* =========================================================
     1. Migration file checker (the DTW template checker)
     ========================================================= */
  /* Each template lists its columns. type: text | int | number | date | email | enum.
     Field names follow common SAP Business One Data Transfer Workbench headings;
     edit a list, or choose "Custom" to type your own. */
  var YN = ['Y', 'N', 'tYES', 'tNO'];
  var TEMPLATES = {
    bp: { name: 'Business partners', cols: [
      { n: 'CardCode', req: 1, uniq: 1, max: 15 }, { n: 'CardName', req: 1, max: 100 },
      { n: 'CardType', req: 1, type: 'enum', vals: ['C', 'S', 'L', 'cCustomer', 'cSupplier', 'cLid'] },
      { n: 'GroupCode', type: 'int' }, { n: 'Phone1', max: 20 }, { n: 'EmailAddress', type: 'email', max: 100 },
      { n: 'Currency', max: 3 }, { n: 'CreditLimit', type: 'number', min: 0 }] },
    items: { name: 'Items', cols: [
      { n: 'ItemCode', req: 1, uniq: 1, max: 50 }, { n: 'ItemName', req: 1, max: 100 },
      { n: 'ItemsGroupCode', req: 1, type: 'int' }, { n: 'InventoryItem', type: 'enum', vals: YN },
      { n: 'SalesItem', type: 'enum', vals: YN }, { n: 'PurchaseItem', type: 'enum', vals: YN },
      { n: 'BarCode', max: 254 }, { n: 'SalesUnit', max: 20 }] },
    orders: { name: 'Documents (order lines)', cols: [
      { n: 'RecordKey', req: 1, type: 'int' }, { n: 'CardCode', req: 1, max: 15 },
      { n: 'DocDate', req: 1, type: 'date' }, { n: 'DocDueDate', type: 'date' },
      { n: 'ItemCode', req: 1, max: 50 }, { n: 'Quantity', req: 1, type: 'number', min: 0.000001 },
      { n: 'UnitPrice', type: 'number', min: 0 }, { n: 'WarehouseCode', max: 8 }] },
    custom: { name: 'Custom (type your own)', cols: [] }
  };
  var DTW_SAMPLE = {
    bp: 'CardCode,CardName,CardType,GroupCode,Phone1,EmailAddress,Currency,CreditLimit\n' +
      'C10001,Acme Traders,C,100,044-2233-4455,accounts@acme.example,INR,50000\n' +
      'C10002,Bright Foods,C,100,,sales@brightfoods.example,INR,25000\n' +
      'C10001,Acme Traders (copy),C,100,044-2233-4455,accounts@acme.example,INR,50000\n' +
      'S20001,North Steel,S,abc,044-9988-7766,orders@northsteel,INR,0\n' +
      ',Unnamed Supplier,S,200,,,INR,0\n' +
      'C10003, Delta Logistics ,X,100,,billing@delta.example,INR,-500\n' +
      'C10004,Eastern Retail,C,100,044-1100-2200,hello@eastern.example,INR,10000,extra'
  };

  function parseDelimited(text) {
    var first = (text.split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || '');
    var counts = { '\t': first.split('\t').length, ',': first.split(',').length, ';': first.split(';').length };
    var d = ',';
    if (counts['\t'] > counts[d]) d = '\t';
    if (counts[';'] > counts[d]) d = ';';
    var rows = [], row = [], cur = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && !cur) q = true;
      else if (c === d) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function validDate(s) {
    var m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(s);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3], dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }
  /* returns { problems:[{row,col,level,msg,fix}], rows, cols } */
  function checkFile(text, cols, opts) {
    var out = [], rows = parseDelimited(text.replace(/^\uFEFF/, '')), header, body, base = 2, k;
    var add = function (row, col, level, msg, fix) { out.push({ row: row, col: col, level: level, msg: msg, fix: fix }); };
    while (rows.length && rows[0].every(function (c) { return !c.trim(); })) rows.shift();
    if (!rows.length) return { empty: true, problems: out };
    header = rows[0].map(function (h) { return h.trim(); });
    body = rows.slice(1);
    if (opts.skipDesc && body.length) { body = body.slice(1); base = 3; }
    /* headers */
    var seen = {}, map = {}, known = {};
    cols.forEach(function (c) { known[c.n.toLowerCase()] = c; });
    header.forEach(function (h, idx) {
      var key = h.toLowerCase();
      if (!h) { add(1, 'column ' + (idx + 1), 'error', 'The heading is empty.', 'Give the column a heading, or delete the column.'); return; }
      if (seen[key] !== undefined) add(1, h, 'error', 'This heading appears twice (columns ' + (seen[key] + 1) + ' and ' + (idx + 1) + ').', 'Keep one and remove the other.');
      else seen[key] = idx;
      if (cols.length) {
        var c = known[key];
        if (c) { map[idx] = c; if (c.n !== h) add(1, h, 'warning', 'Heading is spelled "' + h + '" but the template uses "' + c.n + '".', 'Rename it to "' + c.n + '" so the import maps it.'); }
        else {
          var best = null, bd = 99;
          cols.forEach(function (cc) { var dd = lev(key, cc.n.toLowerCase()); if (dd < bd) { bd = dd; best = cc; } });
          add(1, h, 'warning', 'This heading is not in the template, so it would be ignored or rejected.', best && bd <= 3 ? 'Did you mean "' + best.n + '"?' : 'Remove the column or check the template.');
        }
      }
    });
    cols.forEach(function (c) { if (c.req && seen[c.n.toLowerCase()] === undefined) add(1, c.n, 'error', 'Required column "' + c.n + '" is missing.', 'Add a "' + c.n + '" column and fill it for every row.'); });
    /* rows */
    var uniq = {}, nRows = 0;
    body.forEach(function (r, ri) {
      var rowNo = ri + base;
      if (r.every(function (c) { return !c.trim(); })) { add(rowNo, '', 'warning', 'The row is empty.', 'Delete blank rows before importing.'); return; }
      nRows++;
      if (r.length !== header.length) add(rowNo, '', 'error', 'The row has ' + r.length + ' values but the file has ' + header.length + ' columns.', r.length > header.length ? 'There is an extra value (often a stray comma). Remove it.' : 'A value is missing. Check for a missing comma or a blank cell.');
      header.forEach(function (h, idx) {
        var c = map[idx], v = r[idx] === undefined ? '' : r[idx];
        if (!c) return;
        var t = v.trim();
        if (v !== t && t) add(rowNo, c.n, 'warning', 'The value has spaces at the start or end: "' + v + '".', 'Trim the spaces; they can create a second, look-alike record.');
        if (!t) { if (c.req) add(rowNo, c.n, 'error', 'Required value is empty.', 'Fill in ' + c.n + '.'); return; }
        if (c.max && t.length > c.max) add(rowNo, c.n, 'error', 'Too long: ' + t.length + ' characters, the limit is ' + c.max + '.', 'Shorten it to ' + c.max + ' characters or fewer.');
        if (c.type === 'int' && !/^-?\d+$/.test(t)) add(rowNo, c.n, 'error', '"' + t + '" is not a whole number.', 'Use digits only, for example 100.');
        if (c.type === 'number') {
          if (/^-?\d+,\d+$/.test(t)) add(rowNo, c.n, 'error', '"' + t + '" uses a comma as the decimal mark.', 'Use a full stop, for example ' + t.replace(',', '.') + '.');
          else if (!/^-?\d+(\.\d+)?$/.test(t)) add(rowNo, c.n, 'error', '"' + t + '" is not a number.', 'Use digits and one full stop only, with no currency sign or thousand separators.');
          else if (c.min !== undefined && +t < c.min) add(rowNo, c.n, 'error', 'Value ' + t + ' is below the minimum of ' + (c.min < 0.001 && c.min > 0 ? '0 (must be above zero)' : c.min) + '.', 'Check the sign and the amount.');
        }
        if (c.type === 'date' && !validDate(t)) add(rowNo, c.n, 'error', '"' + t + '" is not a valid date in YYYYMMDD format.', 'Write the date as YYYYMMDD, for example 20250131.');
        if (c.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) add(rowNo, c.n, 'error', '"' + t + '" does not look like a valid email address.', 'Check for a missing domain such as ".com".');
        if (c.type === 'enum' && c.vals.indexOf(t) < 0) add(rowNo, c.n, 'error', '"' + t + '" is not an allowed value.', 'Use one of: ' + c.vals.join(', ') + '.');
        if (c.uniq) {
          var key = c.n + '|' + t.toLowerCase();
          if (uniq[key]) add(rowNo, c.n, 'error', 'Duplicate of row ' + uniq[key] + ': "' + t + '".', 'Each ' + c.n + ' must be unique. Remove the duplicate or give it a new code.');
          else uniq[key] = rowNo;
        }
      });
    });
    /* whole-file duplicates for unknown templates */
    if (!cols.length) {
      var rowsSeen = {};
      body.forEach(function (r, ri) {
        var k2 = r.map(function (x) { return x.trim().toLowerCase(); }).join('\u0001');
        if (!k2.replace(/\u0001/g, '')) return;
        if (rowsSeen[k2]) add(ri + base, '', 'error', 'This row is an exact copy of row ' + rowsSeen[k2] + '.', 'Remove the duplicate row.'); else rowsSeen[k2] = ri + base;
      });
    }
    return { problems: out, rows: nRows, cols: header.length };
  }

  function mountDtw(body) {
    var id = nid('dtw');
    body.innerHTML =
      '<p class="t-lede">Check a migration file before you import it. Paste the rows or choose a CSV file. It finds missing fields, wrong formats and duplicates, and tells you how to fix each one.</p>' +
      '<div class="t-grid">' +
      '<div class="t-field"><label for="' + id + '-tpl">Template</label><select id="' + id + '-tpl">' + Object.keys(TEMPLATES).map(function (k) { return '<option value="' + k + '">' + esc(TEMPLATES[k].name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="t-field" id="' + id + '-cw" hidden><label for="' + id + '-cc">Required columns (comma separated)</label><input id="' + id + '-cc" type="text" placeholder="Code, Name, Email"><label for="' + id + '-cu" class="t-sub">Columns that must be unique</label><input id="' + id + '-cu" type="text" placeholder="Code"></div>' +
      '</div>' +
      '<div class="t-field"><label for="' + id + '-in">Paste your data (first row = headings)</label><textarea id="' + id + '-in" rows="7" spellcheck="false" placeholder="CardCode,CardName,CardType&#10;C10001,Acme Traders,C"></textarea></div>' +
      '<div class="t-row"><label class="t-file">Choose a CSV file<input id="' + id + '-file" type="file" accept=".csv,.txt,.tsv,text/csv,text/plain"></label>' +
      '<label class="t-check"><input id="' + id + '-skip" type="checkbox"> Second row is a description row (like standard DTW templates)</label></div>' +
      '<div class="t-actions"><button class="btn btn-coral" type="button" id="' + id + '-go">Check file</button><button class="btn btn-line" type="button" id="' + id + '-sample">Load a sample with mistakes</button></div>' +
      '<div class="t-out" id="' + id + '-out" aria-live="polite"></div>';
    var tpl = $('#' + id + '-tpl', body), inp = $('#' + id + '-in', body), out = $('#' + id + '-out', body), cw = $('#' + id + '-cw', body), lastCsv = '';
    tpl.addEventListener('change', function () { cw.hidden = tpl.value !== 'custom'; });
    $('#' + id + '-file', body).addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (f.size > 2e6) { out.innerHTML = '<p class="t-warn">That file is over 2 MB. Try a smaller part of it.</p>'; return; }
      var r = new FileReader(); r.onload = function () { inp.value = r.result; run(); }; r.readAsText(f);
    });
    $('#' + id + '-sample', body).addEventListener('click', function () {
      tpl.value = 'bp'; cw.hidden = true; $('#' + id + '-skip', body).checked = false; inp.value = DTW_SAMPLE.bp; run();
    });
    $('#' + id + '-go', body).addEventListener('click', run);
    function cols() {
      if (tpl.value !== 'custom') return TEMPLATES[tpl.value].cols;
      var req = $('#' + id + '-cc', body).value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      var uq = $('#' + id + '-cu', body).value.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
      var names = req.concat(uq.filter(function (u) { return !req.some(function (r) { return r.toLowerCase() === u; }); }).map(function (u) { return u; }));
      return names.map(function (n) { return { n: n, req: req.indexOf(n) >= 0 ? 1 : 0, uniq: uq.indexOf(n.toLowerCase()) >= 0 ? 1 : 0 }; });
    }
    function run() {
      var text = inp.value;
      if (!text.trim()) { out.innerHTML = '<p class="t-warn">Paste some data or choose a file first.</p>'; return; }
      var r = checkFile(text, cols(), { skipDesc: $('#' + id + '-skip', body).checked });
      if (r.empty) { out.innerHTML = '<p class="t-warn">There is nothing to check yet.</p>'; return; }
      var errs = r.problems.filter(function (p) { return p.level === 'error'; }).length, warns = r.problems.length - errs;
      var verdict = errs ? '<p class="t-verdict bad">Not ready to import: fix the ' + errs + ' error' + (errs > 1 ? 's' : '') + ' below.</p>' : '<p class="t-verdict good">' + (warns ? 'No errors. Look at the warnings, then it is ready to import.' : 'No problems found. Ready to import.') + '</p>';
      var html = verdict + '<p class="t-meta">Checked ' + r.rows + ' data row' + (r.rows === 1 ? '' : 's') + ' and ' + r.cols + ' column' + (r.cols === 1 ? '' : 's') + ': <b>' + errs + '</b> error' + (errs === 1 ? '' : 's') + ', <b>' + warns + '</b> warning' + (warns === 1 ? '' : 's') + '.</p>';
      if (r.problems.length) {
        var shown = r.problems.slice().sort(function (a, b) { return (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1) || a.row - b.row; }).slice(0, 200);
        html += '<div class="t-scroll" tabindex="0" role="region" aria-label="Problems found"><table class="t-table"><thead><tr><th scope="col">Row</th><th scope="col">Column</th><th scope="col">Problem</th><th scope="col">How to fix</th></tr></thead><tbody>' +
          shown.map(function (p) { return '<tr><td>' + p.row + '</td><td>' + esc(p.col) + '</td><td><span class="t-badge ' + p.level + '">' + p.level + '</span> ' + esc(p.msg) + '</td><td>' + esc(p.fix) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        if (r.problems.length > 200) html += '<p class="t-meta">Showing the first 200 of ' + r.problems.length + '. Fix these and check again.</p>';
        html += '<div class="t-actions"><button class="btn btn-line" type="button" data-dl>Download the list (CSV)</button></div>';
        lastCsv = 'Row,Column,Level,Problem,How to fix\n' + r.problems.map(function (p) { return [p.row, p.col, p.level, p.msg, p.fix].map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
      }
      out.innerHTML = html;
      var dl = $('[data-dl]', out); if (dl) dl.addEventListener('click', function () { download('file-check.csv', lastCsv, 'text/csv'); });
    }
  }

  /* =========================================================
     2. Notes to FDD
     ========================================================= */
  var ROLES = /\b(sales (?:manager|rep(?:resentative)?|team|executive|head)|finance (?:manager|team|head)|finance|accountant|accounts (?:team|payable|receivable)|warehouse (?:manager|team|staff|operator)|store ?keeper|purchas\w* (?:manager|team|officer)|procurement(?: team)?|production (?:manager|team|supervisor)|planner|plant manager|quality (?:team|manager|inspector)|hr (?:team|manager)|it (?:team|admin)|admin(?:istrator)?|manager|director|supervisor|customer|vendor|supplier|clerk|cfo|ceo|management|approver|operator|user)s?\b/i;
  var MODAL = /\b(?:needs? to|need to|has to|have to|must|should|shall|wants? to|want to|would like to|to be able to|able to|requires?|required to|can|will|needs?|wants?)\b/i;
  var RULE = /\b(if|when|whenever|unless|above|below|over|under|more than|less than|greater than|at least|at most|only|except|cannot|can't|must not|never|always|within|exceeds?|beyond)\b/i;
  var REQ = /\b(need|needs|should|must|shall|want|wants|require|requires|required|has to|have to|able to|to be able|asks? for|asked for|requested?|expects?)\b/i;
  var WEAK = /\b(can|will)\b/i;
  var OPEN = /\?|\b(tbc|tbd|not sure|unclear|to confirm|to be confirmed|check with|maybe|perhaps|unknown|depends)\b/i;
  var SEQ = /\b(first|then|after that|next|finally|once|afterwards|before|followed by|step)\b/i;
  var STOP = /^(the|a|an|of|to|for|and|or|in|on at by with is are be it this that they we our their as if when then from into so can will should must need needs want wants not all any each every have has per) *$/i;
  /* Standard first, configuration second, code last. Add your own patterns here. */
  var FIT_HINTS = [
    { re: /\bapprov(?:e|es|al|als|ing)\b|authori[sz]/i, fit: 'Standard feature', how: 'Approval procedures with an approval template and stages.' },
    { re: /credit limit|credit check|overdue customer|block(ed)? (?:customer|order)/i, fit: 'Standard feature', how: 'Credit limit and commitment limit on the business partner, with the credit-limit approval.' },
    { re: /price list|discount|special price|period and volume|promotion|pricing/i, fit: 'Configuration', how: 'Price lists, special prices for business partners, and period and volume discounts.' },
    { re: /alert|notif|remind|email me|message when/i, fit: 'Configuration', how: 'Alerts management or a scheduled query alert.' },
    { re: /\bbatch|serial|expir|trace|\blot\b/i, fit: 'Standard feature', how: 'Batch or serial number management with traceability reports.' },
    { re: /extra field|new field|capture|record the|additional (?:detail|information)|custom field|\budf\b|user.defined/i, fit: 'Configuration', how: 'User-defined fields, with formatted searches to help data entry.' },
    { re: /report|dashboard|\bkpi\b|summary|analys|chart/i, fit: 'Configuration', how: 'Standard reports, Crystal or SSRS layouts, or a saved query.' },
    { re: /\bprint|layout|\bpdf\b|invoice format|\blabel|template/i, fit: 'Configuration', how: 'A print layout designed in the layout designer.' },
    { re: /import|migrat|opening balance|upload|load data|bulk/i, fit: 'Standard feature', how: 'Data Transfer Workbench import with checked templates.' },
    { re: /integrat|\bapi\b|portal|e-?commerce|third.party|\bsync|mobile app|website|webhook/i, fit: 'Development', how: 'Service Layer or DI API integration. Confirm that no standard option covers it first.' },
    { re: /automatic|auto-?(?:create|post|generate)|schedule|every night|batch job/i, fit: 'Development (confirm)', how: 'Check document generation wizards and recurring transactions before any code.' }
  ];

  function splitNotes(text) {
    var lines = text.split(/\r?\n/).map(function (l) { return l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, '').trim(); }).filter(Boolean), out = [];
    lines.forEach(function (l) {
      l.replace(/([.!?])\s+(?=[A-Z"'(])/g, '$1\u0000').split('\u0000').forEach(function (s) { s = s.trim(); if (s.length > 2) out.push(s); });
    });
    return out;
  }
  /* light stemmer so create/creating, invoice/invoices and receive/received compare equal */
  function stem(w) {
    if (/ies$/.test(w)) w = w.slice(0, -3) + 'y';
    else if (/(?:sses|xes|ches|shes)$/.test(w)) w = w.slice(0, -2);
    else if (/(?:ss|us|is)$/.test(w)) w = w;
    else if (/s$/.test(w)) w = w.slice(0, -1);
    else if (/ing$/.test(w) && w.length > 5) w = w.slice(0, -3);
    else if (/ed$/.test(w) && w.length > 4) w = w.slice(0, -2);
    return w.replace(/e$/, '');
  }
  function tokens(s) { return (s.toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || []).filter(function (w) { return !STOP.test(w); }).map(stem); }
  function analyse(text) {
    var sents = splitNotes(text), res = { stories: [], rules: [], questions: [], context: [], steps: [], params: [], roles: {}, hints: [] };
    sents.forEach(function (s) {
      var clean = s.replace(/[.\s]+$/, '');
      if (OPEN.test(s)) { res.questions.push(clean.replace(/\s*\?+$/, '') + '?'); }
      var isRule = RULE.test(s), isReq = REQ.test(s) || (WEAK.test(s) && !isRule);
      var nums = s.match(/(?:\d[\d,]*(?:\.\d+)?\s?%|\b\d[\d,]{2,}\b|\b\d+\s?(?:days?|hours?|weeks?|months?|units?|users?)\b)/g);
      if (nums) nums.forEach(function (n) { res.params.push({ value: n.trim(), from: clean }); });
      if (SEQ.test(s)) res.steps.push(clean);
      if (OPEN.test(s)) return;
      if (isReq) {
        var goal = clean, mm = MODAL.exec(clean);
        var subj = mm ? clean.slice(0, mm.index) : clean;
        var rm = ROLES.exec(subj), role = rm ? rm[1].toLowerCase().replace(/s$/, '') : 'user';
        res.roles[role] = (res.roles[role] || 0) + 1;
        if (mm) goal = clean.slice(mm.index + mm[0].length).trim();
        else if (rm) goal = clean.replace(rm[0], '').trim();
        var benefit = '', bm = /(?:,\s*)?\b(so that|so we can|so they can|so I can|in order to|because|to avoid|to reduce|to prevent|to stop)\s+(.+)$/i.exec(goal);
        if (bm) {
          var cn = bm[1].toLowerCase();
          benefit = /^(in order to|to avoid|to reduce|to prevent|to stop)$/.test(cn) ? 'we can ' + (cn.indexOf('order') > 0 ? '' : cn.replace(/^to /, '') + ' ') + bm[2].trim() : bm[2].trim();
          goal = goal.slice(0, bm.index).trim();
        }
        goal = goal.replace(/^(?:to\s+)?(?:be\s+)?(?:able\s+to\s+)?(?:to\s+)?/i, '');
        if (!goal) goal = clean;
        var cond = '', cm = /\b(?:if|when|whenever|unless|above|over|more than|greater than|below|under|less than|exceeds?)\b.*$/i.exec(goal);
        if (cm && cm.index > 8) { cond = cm[0]; }
        res.stories.push({ role: role, goal: low1(goal.replace(/[.,;]+$/, '')), benefit: benefit, cond: cond, src: clean, toks: tokens(clean) });
      } else if (isRule) res.rules.push({ text: clean, toks: tokens(clean) });
      else res.context.push(clean);
    });
    res.stories.forEach(function (st) {
      st.rules = [];
      st.hint = null;
      for (var i = 0; i < FIT_HINTS.length; i++) if (FIT_HINTS[i].re.test(st.src)) { st.hint = FIT_HINTS[i]; break; }
    });
    res.rules.forEach(function (r) {
      var best = null, bs = 1;
      res.stories.forEach(function (st) { var sc = r.toks.filter(function (t) { return st.toks.indexOf(t) >= 0; }).length; if (sc > bs) { bs = sc; best = st; } });
      if (best) best.rules.push(r.text); else r.free = true;
    });
    res.rules = res.rules.filter(function (r) { return r.free; });
    return res;
  }
  function buildFdd(res, title) {
    var P = [], md = [], n = 0;
    var T = title || 'Untitled process';
    var h = function (t) { P.push({ h: t }); md.push('\n## ' + t + '\n'); };
    var p = function (t) { P.push({ p: t }); md.push(t + '\n'); };
    var list = function (items, ord) { P.push({ l: items, ord: ord }); md.push(items.map(function (x, i) { return (ord ? (i + 1) + '. ' : '- ') + x; }).join('\n') + '\n'); };
    md.push('# Functional design: ' + T + '\n\n> Draft generated from workshop notes. Review every line before sharing.\n');
    h('1. Purpose');
    p('This document describes how SAP Business One will support: ' + T + '. It turns the workshop notes into requirements, rules, tests and open points.');
    h('2. Stakeholders and roles');
    var roles = Object.keys(res.roles);
    list(roles.length ? roles.map(function (r) { return cap(r) + ' (' + res.roles[r] + ' requirement' + (res.roles[r] > 1 ? 's' : '') + ')'; }) : ['No roles were named in the notes. Add the process owner and key users.']);
    h('3. Requirements as user stories');
    if (!res.stories.length) p('No requirements were recognised. Try sentences such as "The sales manager needs to approve discounts above 10%".');
    res.stories.forEach(function (st) {
      n++;
      var ac = [];
      if (st.cond) {
        var act = st.goal.replace(st.cond, '').trim() || st.goal;
        ac.push('Given the condition (' + st.cond.replace(/[.,;]+$/, '') + ') is met, when the ' + st.role + ' works on the record, then they ' + act + '.');
        ac.push('Given the condition is not met, then this step is not required and normal processing continues.');
      }
      else ac.push('Given the ' + st.role + ' has the right authorisation, when they ' + st.goal + ', then the result is saved and can be seen in the standard documents or reports.');
      st.rules.forEach(function (r) { ac.push('Rule: ' + r); });
      ac.push('Given the data is incomplete or invalid, then the system shows a clear message and nothing is saved. [confirm]');
      st.ac = ac;
      var story = 'As a ' + st.role + ', I want to ' + st.goal + ', so that ' + (st.benefit || '[benefit to be confirmed]') + '.';
      st.text = story; st.id = 'US-' + String(n).padStart(2, '0');
      P.push({ story: st }); md.push('### ' + st.id + '\n**' + story + '**\n\nAcceptance criteria:\n' + ac.map(function (a) { return '- ' + a; }).join('\n') + '\n' + (st.hint ? '\nLikely approach: **' + st.hint.fit + '**. ' + st.hint.how + '\n' : ''));
    });
    h('4. Business rules');
    list(res.rules.length ? res.rules.map(function (r) { return r.text; }) : ['No standalone rules were recognised. Rules written under a story are listed in its acceptance criteria.']);
    h('5. Process flow');
    var steps = res.steps.length ? res.steps : res.stories.map(function (s) { return cap(s.role) + ' ' + s.goal; });
    list(steps.length ? steps : ['Describe the steps in order: who does what, and in which SAP window.'], true);
    h('6. Standard, configuration or development');
    var fit = res.stories.filter(function (s) { return s.hint; });
    list(fit.length ? fit.map(function (s) { return s.id + ': ' + s.hint.fit + '. ' + s.hint.how; }) : ['Nothing matched a known standard feature. Run a fit-gap review before deciding.']);
    p('Order of preference: standard features first, configuration second, development last.');
    h('7. Numbers and thresholds to confirm');
    var seenp = {}; var ps = res.params.filter(function (x) { var k = x.value + x.from; if (seenp[k]) return false; seenp[k] = 1; return true; });
    list(ps.length ? ps.map(function (x) { return x.value + ': "' + x.from + '"'; }) : ['No numbers were found in the notes.']);
    h('8. Test scenarios for UAT');
    var tests = res.stories.map(function (s) { return s.id + ': ' + cap(s.role) + ' can ' + s.goal + '. Expected: the outcome in the acceptance criteria.'; });
    list(tests.length ? tests : ['Add one test per requirement once requirements are agreed.']);
    h('9. Open questions');
    var qs = res.questions.slice();
    res.stories.forEach(function (s) { if (!s.benefit) qs.push('What is the business benefit of ' + s.id + '?'); });
    if (!/\b(data|volume|records|migrat)/i.test(res.src || '')) qs.push('How much data, and how many users, will this involve?');
    list(qs);
    return { blocks: P, md: md.join('\n') };
  }
  var FDD_SAMPLE = 'Weekly pricing review\n' +
    'The sales manager needs to approve any discount above 10% so that margins are protected.\n' +
    'The finance team should see all approved discounts in one report at month end.\n' +
    'First the sales rep enters the order. Then the manager gets an alert if the discount is over 10%.\n' +
    'The warehouse team must be able to trace which batch went into each delivery, to avoid recalls hitting the wrong customers.\n' +
    'We need to import about 2,000 customers from the old Excel sheet.\n' +
    'Orders above 50,000 can only be released after finance approval.\n' +
    'Not sure whether the website needs to sync orders automatically?\n' +
    'Sales reps want to capture the delivery slot on every order.';

  function mountFdd(body) {
    var id = nid('fdd');
    body.innerHTML =
      '<p class="t-lede">Paste workshop or call notes. You get user stories, acceptance criteria, rules, test scenarios and open questions as a first FDD draft. It works by spotting needs, rules, roles and numbers in your sentences, so write them plainly, one idea per line.</p>' +
      '<div class="t-field"><label for="' + id + '-t">Process or project name (optional)</label><input id="' + id + '-t" type="text" placeholder="e.g. Discount approval"></div>' +
      '<div class="t-field"><label for="' + id + '-n">Your notes</label><textarea id="' + id + '-n" rows="9" spellcheck="true" placeholder="The sales manager needs to approve any discount above 10%.&#10;Finance should see approved discounts in one report."></textarea></div>' +
      '<div class="t-actions"><button class="btn btn-coral" type="button" id="' + id + '-go">Draft the FDD</button><button class="btn btn-line" type="button" id="' + id + '-s">Load sample notes</button></div>' +
      '<div class="t-out" id="' + id + '-out" aria-live="polite"></div>';
    var nt = $('#' + id + '-n', body), tt = $('#' + id + '-t', body), out = $('#' + id + '-out', body);
    $('#' + id + '-s', body).addEventListener('click', function () { tt.value = 'Weekly pricing review'; nt.value = FDD_SAMPLE.split('\n').slice(1).join('\n'); run(); });
    $('#' + id + '-go', body).addEventListener('click', run);
    function run() {
      if (!nt.value.trim()) { out.innerHTML = '<p class="t-warn">Paste some notes first.</p>'; return; }
      var res = analyse(nt.value); res.src = nt.value;
      var fdd = buildFdd(res, tt.value.trim());
      var html = '<div class="t-actions"><button class="btn btn-line" type="button" data-copy>Copy as Markdown</button><button class="btn btn-line" type="button" data-dl>Download .md</button></div><div class="t-doc" tabindex="0" role="region" aria-label="FDD draft">';
      fdd.blocks.forEach(function (b) {
        if (b.h) html += '<h3>' + esc(b.h) + '</h3>';
        else if (b.p) html += '<p>' + esc(b.p) + '</p>';
        else if (b.l) html += '<' + (b.ord ? 'ol' : 'ul') + '>' + b.l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</' + (b.ord ? 'ol' : 'ul') + '>';
        else if (b.story) {
          var s = b.story;
          html += '<div class="t-story"><p><span class="t-badge">' + s.id + '</span> <b>' + esc(s.text) + '</b></p><ul>' + s.ac.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' + (s.hint ? '<p class="t-meta">Likely approach: <b>' + esc(s.hint.fit) + '</b>. ' + esc(s.hint.how) + '</p>' : '') + '</div>';
        }
      });
      html += '</div><p class="t-meta">A draft to review, not a finished design. Items in [square brackets] need an answer from the client.</p>';
      out.innerHTML = html;
      $('[data-copy]', out).addEventListener('click', function (e) { copyText(fdd.md, e.currentTarget); });
      $('[data-dl]', out).addEventListener('click', function () { download('fdd-draft.md', fdd.md, 'text/markdown'); });
    }
  }

  /* =========================================================
     3. Ask in plain English, get the SQL
     ========================================================= */
  /* Each entity lists its tables and columns. Add your own tables or UDFs here. */
  var ENTITIES = {
    inv:   { table: 'OINV', label: 'A/R invoices', doc: 1, party: 'customer', date: 'DocDate', due: 'DocDueDate', tot: 'DocTotal', cols: ['DocNum', 'DocDate', 'CardCode', 'CardName', 'DocTotal', 'DocStatus'], desc: 'the A/R invoice header table' },
    ord:   { table: 'ORDR', label: 'sales orders', doc: 1, party: 'customer', date: 'DocDate', due: 'DocDueDate', tot: 'DocTotal', cols: ['DocNum', 'DocDate', 'DocDueDate', 'CardCode', 'CardName', 'DocTotal', 'DocStatus'], desc: 'the sales order header table' },
    del:   { table: 'ODLN', label: 'deliveries', doc: 1, party: 'customer', date: 'DocDate', due: 'DocDueDate', tot: 'DocTotal', cols: ['DocNum', 'DocDate', 'CardCode', 'CardName', 'DocTotal', 'DocStatus'], desc: 'the delivery header table' },
    po:    { table: 'OPOR', label: 'purchase orders', doc: 1, party: 'vendor', date: 'DocDate', due: 'DocDueDate', tot: 'DocTotal', cols: ['DocNum', 'DocDate', 'DocDueDate', 'CardCode', 'CardName', 'DocTotal', 'DocStatus'], desc: 'the purchase order header table' },
    apinv: { table: 'OPCH', label: 'A/P invoices', doc: 1, party: 'vendor', date: 'DocDate', due: 'DocDueDate', tot: 'DocTotal', cols: ['DocNum', 'DocDate', 'CardCode', 'CardName', 'DocTotal', 'DocStatus'], desc: 'the A/P invoice header table' },
    pay:   { table: 'ORCT', label: 'incoming payments', doc: 1, party: 'customer', date: 'DocDate', tot: 'DocTotal', nostatus: 1, cols: ['DocNum', 'DocDate', 'CardCode', 'CardName', 'DocTotal'], desc: 'the incoming payment header table' },
    bp:    { table: 'OCRD', label: 'business partners', party: 1, cols: ['CardCode', 'CardName', 'CardType', 'Balance', 'Phone1', 'E_Mail'], tot: 'Balance', desc: 'the business partner master table' },
    item:  { table: 'OITM', label: 'items', cols: ['ItemCode', 'ItemName', 'OnHand', 'ItmsGrpCod'], tot: 'OnHand', desc: 'the item master table' }
  };
  var ENT_WORDS = [
    ['apinv', /\b(a\/?p invoices?|purchase invoices?|vendor invoices?|supplier invoices?|bills?)\b/],
    ['inv', /\b(a\/?r invoices?|sales invoices?|invoices?)\b/],
    ['ord', /\b(sales orders?|customer orders?)\b/],
    ['po', /\b(purchase orders?|pos?|buying orders?)\b/],
    ['del', /\b(deliver(?:y|ies)|delivery notes?|shipments?)\b/],
    ['pay', /\b(incoming payments?|receipts?|payments? received|collections?|payments?)\b/],
    ['inv', /\b(sales|revenue|turnover)\b/],
    ['apinv', /\b(purchases|spend|spending)\b/],
    ['item', /\b(items?|products?|materials?|skus?|stock|inventory|on hand|in stock)\b/],
    ['bp', /\b(customers?|clients?|vendors?|suppliers?|business partners?|partners?)\b/]
  ];
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  var DIALECTS = {
    sqlserver: { name: 'SQL Server', id: function (a, c) { return a + '.' + c; }, tbl: function (t, a) { return t + ' ' + a; }, today: 'CAST(GETDATE() AS date)', year: 'YEAR(GETDATE())', month: 'MONTH(GETDATE())',
      som: 'DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)', prevSom: 'DATEADD(month, -1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))',
      daysAgo: function (n) { return 'DATEADD(day, -' + n + ', CAST(GETDATE() AS date))'; }, top: function (n) { return { sel: 'TOP ' + n + ' ', tail: '' }; } },
    hana: { name: 'SAP HANA', id: function (a, c) { return a + '."' + c + '"'; }, tbl: function (t, a) { return '"' + t + '" ' + a; }, today: 'CURRENT_DATE', year: 'YEAR(CURRENT_DATE)', month: 'MONTH(CURRENT_DATE)',
      som: 'ADD_DAYS(LAST_DAY(ADD_MONTHS(CURRENT_DATE, -1)), 1)', prevSom: 'ADD_DAYS(LAST_DAY(ADD_MONTHS(CURRENT_DATE, -2)), 1)',
      daysAgo: function (n) { return 'ADD_DAYS(CURRENT_DATE, -' + n + ')'; }, top: function (n) { return { sel: '', tail: 'LIMIT ' + n } } }
  };
  var SQL_EXAMPLES = ['Top 10 customers by sales this year', 'Customers with overdue invoices', 'Open sales orders', 'Total sales last month', 'How many invoices in the last 30 days',
    'Items out of stock', 'Purchase orders pending this month', 'Invoices for "Acme" above 50000', 'List all vendors'];

  function parseQuestion(q) {
    var s = q.toLowerCase().replace(/[?!]+$/, ''), r = { q: q };
    var i;
    for (i = 0; i < ENT_WORDS.length; i++) if (ENT_WORDS[i][1].test(s)) { r.ent = ENT_WORDS[i][0]; break; }
    r.vendor = /\b(vendors?|suppliers?)\b/.test(s);
    r.stock = /\b(stock|on hand|inventory|out of stock|low stock|below \d+ in stock)\b/.test(s);
    r.count = /\b(how many|count|number of)\b/.test(s);
    r.sum = /\b(total|sum|revenue|how much|worth|value of)\b/.test(s) || /\b(sales|purchases?|spend)\b/.test(s) && /\b(total|by|top)\b/.test(s);
    var tm = /\btop\s+(\d{1,3})\b/.exec(s); if (tm) r.top = +tm[1]; else if (/\b(best|biggest|largest|highest)\b/.test(s)) r.top = 10;
    r.by = /\b(by|per|each|top|best|biggest|largest|highest)\b.*\b(customers?|vendors?|suppliers?|clients?)\b|\b(customers?|vendors?|suppliers?)\b.*\b(by|per)\b (?:sales|revenue|value|purchases?|spend|amount)/.test(s) || /\b(top|best|biggest|largest|highest)\s*\d*\s*(customers?|vendors?|suppliers?|clients?)\b/.test(s);
    r.partyFirst = /\b(customers?|clients?|vendors?|suppliers?)\b.*\b(with|who|that|having|owing|owe)\b/.test(s);
    r.bought = /\b(bought|purchased|ordered|spent|buy|buying)\b/.test(s);
    r.overdue = /\b(overdue|past due|late|unpaid|outstanding)\b/.test(s);
    r.open = /\b(open|pending|not (?:yet )?(?:delivered|invoiced|received)|undelivered|to be delivered)\b/.test(s);
    r.outOfStock = /\b(out of stock|zero stock|no stock|nothing in stock)\b/.test(s);
    /* time */
    var m;
    if (/\btoday\b/.test(s)) r.time = { k: 'today' };
    else if (/\byesterday\b/.test(s)) r.time = { k: 'yesterday' };
    else if ((m = /\b(?:last|past|previous)\s+(\d{1,3})\s+(day|week|month)s?\b/.exec(s))) r.time = { k: 'days', n: +m[1] * (m[2] === 'week' ? 7 : m[2] === 'month' ? 30 : 1) };
    else if (/\bthis month\b/.test(s)) r.time = { k: 'thisMonth' };
    else if (/\blast month\b/.test(s)) r.time = { k: 'lastMonth' };
    else if (/\bthis year\b|\bytd\b|\byear to date\b/.test(s)) r.time = { k: 'thisYear' };
    else if (/\blast year\b|\bprevious year\b/.test(s)) r.time = { k: 'lastYear' };
    else if ((m = new RegExp('\\b(' + MONTHS.join('|') + ')\\b(?:\\s+(\\d{4}))?').exec(s))) r.time = { k: 'month', m: MONTHS.indexOf(m[1]) + 1, y: m[2] ? +m[2] : null };
    else if ((m = /\b(?:in|for|during)\s+(20\d{2}|19\d{2})\b/.exec(s))) r.time = { k: 'year', y: +m[1] };
    /* amount */
    if ((m = /\b(?:above|over|more than|greater than|exceeding|at least|>)\s*(?:rs\.?|inr|\$|usd)?\s*([\d,]+(?:\.\d+)?)/.exec(s))) r.min = +m[1].replace(/,/g, '');
    if ((m = /\b(?:below|under|less than|fewer than|at most|<)\s*(?:rs\.?|inr|\$|usd)?\s*([\d,]+(?:\.\d+)?)/.exec(s))) r.max = +m[1].replace(/,/g, '');
    /* names: quoted first, then "for/from/named X" */
    if ((m = /["\u201c]([^"\u201d]{2,40})["\u201d]/.exec(q))) r.name = m[1].trim();
    else if ((m = /\b(?:for|from|named|called|containing|of|with name)\s+(?:the\s+)?(?:customer\s+|vendor\s+|supplier\s+)?([A-Z][A-Za-z0-9&.\-]*(?:\s+[A-Z][A-Za-z0-9&.\-]*){0,3})/.exec(q))) r.name = m[1].trim();
    return r;
  }
  function timeCond(D, col, t) {
    var c = D.id('T0', col), y = t.y;
    switch (t.k) {
      case 'today': return [c + ' = ' + D.today, 'only today'];
      case 'yesterday': return [c + ' = ' + (D === DIALECTS.hana ? 'ADD_DAYS(CURRENT_DATE, -1)' : 'DATEADD(day, -1, CAST(GETDATE() AS date))'), 'only yesterday'];
      case 'days': return [c + ' >= ' + D.daysAgo(t.n), 'the last ' + t.n + ' days'];
      case 'thisMonth': return [c + ' >= ' + D.som + ' AND ' + c + ' < ' + (D === DIALECTS.hana ? 'ADD_MONTHS(' + D.som + ', 1)' : 'DATEADD(month, 1, ' + D.som + ')'), 'the current month'];
      case 'lastMonth': return [c + ' >= ' + D.prevSom + ' AND ' + c + ' < ' + D.som, 'the previous calendar month'];
      case 'thisYear': return ['YEAR(' + c + ') = ' + D.year, 'the current year'];
      case 'lastYear': return ['YEAR(' + c + ') = ' + D.year + ' - 1', 'the previous year'];
      case 'year': return ['YEAR(' + c + ') = ' + y, 'the year ' + y];
      case 'month': return ['YEAR(' + c + ') = ' + (y || D.year) + ' AND MONTH(' + c + ') = ' + t.m, MONTHS[t.m - 1] + ' ' + (y || 'of this year')];
    }
  }
  function buildSql(r, D) {
    var ex = [], where = [], sel = [], from, group = '', order = '', topN = null, e, k, c, ent;
    var q = function (v) { return "'" + String(v).replace(/'/g, "''") + "'"; };
    var id = function (col, a) { return D.id(a || 'T0', col); };
    /* decide the entity */
    var key = r.ent;
    if (!key) return null;
    if (key === 'bp' && r.overdue) key = 'inv';
    if (key === 'bp' && (r.by || r.bought)) { key = r.vendor ? 'apinv' : 'inv'; r.by = true; }
    e = ENTITIES[key];
    var asGroup = !!(e.doc && (r.by || r.partyFirst));
    from = D.tbl(e.table, 'T0');
    ex.push({ part: 'FROM ' + e.table, why: 'This is ' + e.desc + (e.doc ? ', one row per document.' : '.') });
    /* documents */
    if (e.doc) {
      if (!e.nostatus) {
        where.push(id('CANCELED') + " = 'N'"); ex.push({ part: "CANCELED = 'N'", why: 'Leaves out cancelled documents so they are not counted twice.' });
      }
      if (r.overdue && e.due) {
        where.push(id('DocStatus') + " = 'O'", id(e.due) + ' < ' + D.today);
        ex.push({ part: "DocStatus = 'O' and " + e.due + ' < today', why: 'Open documents whose due date has already passed, which is what overdue means.' });
      } else if ((r.open || (key === 'po' && /pending/.test(r.q.toLowerCase()))) && !e.nostatus) {
        where.push(id('DocStatus') + " = 'O'"); ex.push({ part: "DocStatus = 'O'", why: 'Only documents that are still open (not fully copied to the next document or closed).' });
      }
      if (r.time) { var tc = timeCond(D, e.date, r.time); where.push(tc[0]); ex.push({ part: tc[0], why: 'Limits the result to ' + tc[1] + ', using the document date.' }); }
      if (r.name) { where.push(id('CardName') + ' LIKE ' + q('%' + r.name + '%')); ex.push({ part: 'CardName LIKE ' + q('%' + r.name + '%'), why: 'Matches the ' + e.party + ' name containing "' + r.name + '".' }); }
      if (!asGroup && r.min !== undefined) { where.push(id(e.tot) + ' > ' + r.min); ex.push({ part: e.tot + ' > ' + r.min, why: 'Only documents above this total. DocTotal includes tax.' }); }
      if (!asGroup && r.max !== undefined) { where.push(id(e.tot) + ' < ' + r.max); ex.push({ part: e.tot + ' < ' + r.max, why: 'Only documents below this total.' }); }
      if (asGroup) {
        sel = [id('CardCode'), id('CardName'), 'SUM(' + id(e.tot) + ') AS TotalAmount', 'COUNT(*) AS Documents'];
        group = 'GROUP BY ' + id('CardCode') + ', ' + id('CardName');
        order = 'ORDER BY TotalAmount DESC';
        var hv = [];
        if (r.min !== undefined) hv.push('SUM(' + id(e.tot) + ') > ' + r.min);
        if (r.max !== undefined) hv.push('SUM(' + id(e.tot) + ') < ' + r.max);
        if (hv.length) group += '\nHAVING ' + hv.join(' AND ');
        ex.push({ part: 'GROUP BY CardCode, CardName', why: 'One row per ' + e.party + ', with the total and the number of documents.' });
        if (hv.length) ex.push({ part: 'HAVING ' + hv.join(' AND '), why: 'Keeps only ' + e.party + 's whose combined total meets the amount you gave (tax included).' });
        ex.push({ part: 'ORDER BY TotalAmount DESC', why: 'Biggest first.' });
        topN = r.top || null;
      } else if (r.count) {
        sel = ['COUNT(*) AS Documents']; ex.push({ part: 'COUNT(*)', why: 'Counts the matching documents instead of listing them.' });
      } else if (r.sum) {
        sel = ['SUM(' + id(e.tot) + ') AS TotalAmount', 'COUNT(*) AS Documents']; ex.push({ part: 'SUM(' + e.tot + ')', why: 'Adds up the document totals (tax included).' });
      } else {
        sel = e.cols.map(function (cn) { return id(cn); }); order = 'ORDER BY ' + id(e.date || 'DocNum') + ' DESC';
        ex.push({ part: 'ORDER BY ' + (e.date || 'DocNum') + ' DESC', why: 'Newest first.' });
        topN = r.top || 100;
      }
    } else if (key === 'bp') {
      var typ = r.vendor ? 'S' : /\b(customers?|clients?)\b/.test(r.q.toLowerCase()) ? 'C' : null;
      if (typ) { where.push(id('CardType') + ' = ' + q(typ)); ex.push({ part: "CardType = '" + typ + "'", why: 'C is customer, S is supplier, L is lead.' }); }
      if (r.name) { where.push(id('CardName') + ' LIKE ' + q('%' + r.name + '%')); ex.push({ part: 'CardName LIKE ' + q('%' + r.name + '%'), why: 'Name contains "' + r.name + '".' }); }
      if (r.min !== undefined) { where.push(id('Balance') + ' > ' + r.min); ex.push({ part: 'Balance > ' + r.min, why: 'Account balance above this amount.' }); }
      if (r.max !== undefined) { where.push(id('Balance') + ' < ' + r.max); ex.push({ part: 'Balance < ' + r.max, why: 'Account balance below this amount.' }); }
      if (r.count) { sel = ['COUNT(*) AS Partners']; ex.push({ part: 'COUNT(*)', why: 'Counts the matching partners.' }); }
      else { sel = e.cols.map(function (cn) { return id(cn); }); order = 'ORDER BY ' + id('CardName'); topN = r.top || 100; ex.push({ part: 'ORDER BY CardName', why: 'Alphabetical.' }); }
    } else if (key === 'item') {
      if (r.outOfStock) { where.push(id('OnHand') + ' <= 0'); ex.push({ part: 'OnHand <= 0', why: 'Nothing left in stock across all warehouses.' }); }
      if (r.max !== undefined) { where.push(id('OnHand') + ' < ' + r.max); ex.push({ part: 'OnHand < ' + r.max, why: 'Stock below this quantity.' }); }
      if (r.min !== undefined) { where.push(id('OnHand') + ' > ' + r.min); ex.push({ part: 'OnHand > ' + r.min, why: 'Stock above this quantity.' }); }
      if (r.name) { where.push(id('ItemName') + ' LIKE ' + q('%' + r.name + '%')); ex.push({ part: 'ItemName LIKE ' + q('%' + r.name + '%'), why: 'Item name contains "' + r.name + '".' }); }
      where.push(id('frozenFor') + " = 'N'"); ex.push({ part: "frozenFor = 'N'", why: 'Skips inactive (frozen) items.' });
      if (r.count) { sel = ['COUNT(*) AS Items']; ex.push({ part: 'COUNT(*)', why: 'Counts the matching items.' }); }
      else { sel = e.cols.map(function (cn) { return id(cn); }); order = 'ORDER BY ' + id('ItemCode'); topN = r.top || 100; ex.push({ part: 'ORDER BY ItemCode', why: 'Sorted by item code.' }); }
    }
    var t = topN ? D.top(topN) : { sel: '', tail: '' };
    if (topN) ex.push({ part: D === DIALECTS.hana ? 'LIMIT ' + topN : 'TOP ' + topN, why: 'Returns only the first ' + topN + ' rows.' });
    var sql = 'SELECT ' + t.sel + sel.join(',\n       ') + '\nFROM ' + from + (where.length ? '\nWHERE ' + where.join('\n  AND ') : '') + (group ? '\n' + group : '') + (order ? '\n' + order : '') + (t.tail ? '\n' + t.tail : '') + ';';
    return { sql: sql, ex: ex, label: e.label };
  }

  function mountSql(body) {
    var id = nid('sql');
    body.innerHTML =
      '<p class="t-lede">Type a business question in plain English and get a read-only SQL query for SAP Business One tables, with each part explained. It understands customers, vendors, items, invoices, orders, deliveries and payments, dates, amounts and names.</p>' +
      '<div class="t-field"><label for="' + id + '-q">Your question</label><div class="t-inline"><input id="' + id + '-q" type="text" placeholder="Top 10 customers by sales this year" autocomplete="off"><button class="btn btn-coral" type="button" id="' + id + '-go">Get SQL</button></div></div>' +
      '<div class="t-field"><label for="' + id + '-d">Database</label><select id="' + id + '-d"><option value="sqlserver">SQL Server</option><option value="hana">SAP HANA</option></select></div>' +
      '<p class="t-sub" id="' + id + '-exl">Try one of these:</p><div class="t-chips" role="group" aria-labelledby="' + id + '-exl">' + SQL_EXAMPLES.map(function (x) { return '<button class="t-chip" type="button">' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<div class="t-out" id="' + id + '-out" aria-live="polite"></div>';
    var qi = $('#' + id + '-q', body), dsel = $('#' + id + '-d', body), out = $('#' + id + '-out', body);
    $('#' + id + '-go', body).addEventListener('click', run);
    qi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    dsel.addEventListener('change', function () { if (qi.value.trim()) run(); });
    $$('.t-chip', body).forEach(function (b) { b.addEventListener('click', function () { qi.value = b.textContent; run(); }); });
    function run() {
      var qs = qi.value.trim();
      if (!qs) { out.innerHTML = '<p class="t-warn">Type a question first.</p>'; return; }
      var r = parseQuestion(qs), built = buildSql(r, DIALECTS[dsel.value]);
      if (!built) {
        out.innerHTML = '<p class="t-warn">I could not tell what to look up. I can answer questions about customers, vendors, items, invoices, sales orders, purchase orders, deliveries and incoming payments. Mention one of them, and optionally a time (this month, last 30 days, 2024), an amount (above 50000) or a name in quotes.</p>';
        return;
      }
      out.innerHTML = '<h3 class="t-h">Query for ' + esc(built.label) + '</h3><pre class="t-code" tabindex="0"><code>' + esc(built.sql) + '</code></pre>' +
        '<div class="t-actions"><button class="btn btn-line" type="button" data-copy>Copy SQL</button></div>' +
        '<h3 class="t-h">What each part does</h3><dl class="t-ex">' + built.ex.map(function (x) { return '<div><dt><code>' + esc(x.part) + '</code></dt><dd>' + esc(x.why) + '</dd></div>'; }).join('') + '</dl>' +
        '<p class="t-meta">Read-only: this only reads data. Column names follow standard SAP Business One; check them against your version, and try the query on a test company first.</p>';
      $('[data-copy]', out).addEventListener('click', function (e) { copyText(built.sql, e.currentTarget); });
    }
  }

  /* =========================================================
     4. End-user help assistant
     ========================================================= */
  /* Replace or extend this with a company's own training material. */
  var KB = [
    { t: 'Create a sales order', kw: 'sales order so customer order create new order', path: 'Sales - A/R > Sales Order', steps: ['Open Sales - A/R > Sales Order.', 'Choose the customer in the customer field. The name and terms fill in.', 'Set the posting, delivery and document dates.', 'Add each item on a row: item number, quantity. The price comes from the price list.', 'Check the totals and warehouse, then click Add.'] },
    { t: 'Create an A/R invoice', kw: 'ar invoice sales invoice bill customer billing invoice', path: 'Sales - A/R > A/R Invoice', steps: ['If there is a delivery or order, open it and use Copy To > A/R Invoice. Otherwise open Sales - A/R > A/R Invoice.', 'Check the customer, dates, items, quantities and prices.', 'Check the tax code and payment terms.', 'Click Add. The invoice is posted to the books.'] },
    { t: 'Create a delivery', kw: 'delivery note dispatch ship goods customer', path: 'Sales - A/R > Delivery', steps: ['Open Sales - A/R > Delivery, or open the sales order and use Copy To > Delivery.', 'Check the items, quantities and warehouse. For batch items, choose the batches.', 'Click Add. Stock is reduced.'] },
    { t: 'Create a purchase order', kw: 'purchase order po buy vendor supplier order', path: 'Purchasing - A/P > Purchase Order', steps: ['Open Purchasing - A/P > Purchase Order.', 'Choose the vendor.', 'Set the delivery date and add the items with quantities and prices.', 'Check the totals, then click Add.'] },
    { t: 'Receive goods against a purchase order (goods receipt PO)', kw: 'goods receipt grpo grn receive stock vendor delivery inward', path: 'Purchasing - A/P > Goods Receipt PO', steps: ['Open Purchasing - A/P > Goods Receipt PO and choose the vendor.', 'Use Copy From > Purchase Orders and select the order and the lines received.', 'Check quantities against the delivery note, and the warehouse. Enter batch or serial numbers if needed.', 'Click Add. Stock increases.'] },
    { t: 'Enter a vendor invoice (A/P invoice)', kw: 'ap invoice vendor invoice supplier bill purchase invoice payable', path: 'Purchasing - A/P > A/P Invoice', steps: ['Open Purchasing - A/P > A/P Invoice and choose the vendor.', 'Use Copy From > Goods Receipt PO to bring in the received lines.', 'Enter the vendor invoice number in the reference field and check the amounts and tax.', 'Click Add.'] },
    { t: 'Add a business partner (customer or vendor)', kw: 'business partner master data new customer new vendor supplier add create bp', path: 'Business Partners > Business Partner Master Data', steps: ['Open Business Partners > Business Partner Master Data.', 'Choose the type: Customer, Vendor or Lead. Enter the code and name.', 'Fill the General, Contact Persons, Addresses and Payment Terms tabs.', 'Click Add.'] },
    { t: 'Add a new item', kw: 'item master data new item product material create add sku', path: 'Inventory > Item Master Data', steps: ['Open Inventory > Item Master Data.', 'Enter the item code and description, and choose the item group.', 'Use the Purchasing, Sales and Inventory tabs to set units, default warehouse and the tracking method (batch or serial).', 'Click Add.'] },
    { t: 'Record a payment received from a customer', kw: 'incoming payment receipt customer pay collect reconcile invoice payment received', path: 'Banking > Incoming Payments > Incoming Payments', steps: ['Open Banking > Incoming Payments > Incoming Payments.', 'Choose the customer. Their open invoices are listed.', 'Tick the invoices being paid and check the amounts.', 'Fill the Payment Means tab (cash, cheque, bank transfer or card).', 'Click Add.'] },
    { t: 'Pay a vendor', kw: 'outgoing payment pay vendor supplier payable', path: 'Banking > Outgoing Payments > Outgoing Payments', steps: ['Open Banking > Outgoing Payments > Outgoing Payments.', 'Choose the vendor and tick the open invoices to pay.', 'Fill the Payment Means tab, then click Add.'] },
    { t: 'Transfer stock between warehouses', kw: 'stock transfer warehouse move inventory transfer bin', path: 'Inventory > Inventory Transactions > Stock Transfer', steps: ['Open Inventory > Inventory Transactions > Stock Transfer.', 'Choose the From and To warehouses.', 'Add the items and quantities.', 'Click Add.'] },
    { t: 'Find a record', kw: 'find search look up locate document customer item find mode wildcard', path: 'Any window: Ctrl+F', steps: ['Open the window and press Ctrl+F (or click the Find button) to switch to Find mode.', 'Type part of the code, name or number. Use * as a wildcard, for example ACM*.', 'Press Enter. Use the arrows to move between matches.'] },
    { t: 'Cancel a document posted by mistake', kw: 'cancel reverse undo wrong document mistake delete', path: 'Data > Cancel', steps: ['Open the document.', 'Choose Data > Cancel. This posts a reversal; it does not delete the original.', 'If the document was already copied to a following document, cancel the following one first.', 'If the system will not cancel it, ask your administrator or finance lead.'] }
  ];
  var SYN = { grn: 'goods receipt', grpo: 'goods receipt', receipt: 'receipt', client: 'customer', supplier: 'vendor', bill: 'invoice', po: 'purchase order', so: 'sales order', ar: 'ar', ap: 'ap', pay: 'payment', paid: 'payment', stock: 'inventory', product: 'item', sku: 'item' };
  function htok(s) {
    var out = [];
    (s.toLowerCase().replace(/a\/r/g, 'ar').replace(/a\/p/g, 'ap').match(/[a-z]{2,}/g) || []).forEach(function (w) {
      var e = SYN[w] ? SYN[w] : w;
      e.split(' ').forEach(function (x) { if (!/^(the|and|how|can|do|does|did|you|your|what|where|when|why|which|who|are|for|with|from|this|that|have|has|get|make|need|want|please|help|new|one|any|its|into|out|use|using|i|a|to|in|on|of|is|it|me|my|we|us)$/.test(x)) out.push(stem(x)); });
    });
    return out;
  }
  function indexKb(list) { return list.map(function (a) { return { a: a, title: htok(a.t), kw: htok(a.kw), steps: htok(a.steps.join(' ')) }; }); }
  function answer(q, idx) {
    var qt = htok(q), scores = idx.map(function (it) {
      var s = 0;
      qt.forEach(function (w) { if (it.title.indexOf(w) >= 0) s += 3; if (it.kw.indexOf(w) >= 0) s += 2; if (it.steps.indexOf(w) >= 0) s += 0.5; });
      return { it: it, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    if (!qt.length || !scores.length || scores[0].s < 3) return null;
    return { best: scores[0].it.a, related: scores.slice(1, 3).filter(function (x) { return x.s >= 3 && x.s >= scores[0].s * 0.5; }).map(function (x) { return x.it.a; }) };
  }
  function parseNotes(text) {
    return text.split(/\n\s*\n/).map(function (b) {
      var lines = b.split(/\r?\n/).map(function (l) { return l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, '').trim(); }).filter(Boolean);
      if (lines.length < 2) return null;
      return { t: lines[0], kw: lines[0], path: '', steps: lines.slice(1), own: 1 };
    }).filter(Boolean);
  }
  function mountHelp(body) {
    var id = nid('help'), mine = [];
    body.innerHTML =
      '<p class="t-lede">Ask how to do something in SAP Business One, for example "How do I create a goods receipt?". It answers from a set of how-to notes and says so when it does not know. You can add your own training notes below, so it works for any company.</p>' +
      '<div class="t-chat" tabindex="0" id="' + id + '-log" role="log" aria-live="polite" aria-label="Conversation"><div class="msg bot"><p>Hello! Ask me how to do a task. I know ' + KB.length + ' common ones to start with.</p></div></div>' +
      '<form class="t-inline" id="' + id + '-f"><label class="sr-only" for="' + id + '-q">Your question</label><input id="' + id + '-q" type="text" placeholder="How do I create a goods receipt?" autocomplete="off"><button class="btn btn-coral" type="submit">Ask</button></form>' +
      '<p class="t-sub" id="' + id + '-tl">Popular questions:</p><div class="t-chips" role="group" aria-labelledby="' + id + '-tl">' + ['How do I create a sales order?', 'How do I receive goods from a vendor?', 'How do I record a customer payment?', 'How do I find a customer?', 'I posted an invoice by mistake'].map(function (x) { return '<button class="t-chip" type="button">' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<details class="t-more"><summary>Add your own training notes</summary><p class="t-meta">One article per block, with a blank line between blocks. The first line is the title; the lines under it are the steps.</p><label class="sr-only" for="' + id + '-notes">Your training notes</label><textarea id="' + id + '-notes" rows="6" placeholder="Create a quotation&#10;Open Sales - A/R > Sales Quotation&#10;Choose the customer&#10;Add items and click Add"></textarea><div class="t-actions"><button class="btn btn-line" type="button" id="' + id + '-use">Use my notes</button></div><p class="t-meta" id="' + id + '-nmsg" aria-live="polite"></p></details>' +
      '<p class="t-meta">Menu names follow standard SAP Business One and can differ by version or language. Your own notes are used only in this window and are never sent anywhere.</p>';
    var log = $('#' + id + '-log', body), qi = $('#' + id + '-q', body), idx = indexKb(KB);
    function say(who, html) { var d = document.createElement('div'); d.className = 'msg ' + who; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; }
    function article(a) {
      return '<p><b>' + esc(a.t) + '</b></p>' + (a.path ? '<p class="t-meta">Menu: <code>' + esc(a.path) + '</code></p>' : '') + '<ol>' + a.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    }
    function ask(q) {
      q = q.trim(); if (!q) return;
      say('you', '<p>' + esc(q) + '</p>');
      var r = answer(q, idx);
      if (!r) {
        say('bot', '<p>I do not have that in my notes yet, so I will not guess. Try asking about one of these:</p><ul>' + KB.concat(mine).slice(0, 8).map(function (a) { return '<li>' + esc(a.t) + '</li>'; }).join('') + '</ul><p>You can also add your own notes below.</p>');
      } else {
        say('bot', article(r.best) + (r.related.length ? '<p class="t-meta">You might also want: ' + r.related.map(function (a) { return esc(a.t); }).join('; ') + '.</p>' : ''));
      }
    }
    $('#' + id + '-f', body).addEventListener('submit', function (e) { e.preventDefault(); var v = qi.value; qi.value = ''; ask(v); qi.focus(); });
    $$('.t-chip', body).forEach(function (b) { b.addEventListener('click', function () { ask(b.textContent); }); });
    $('#' + id + '-use', body).addEventListener('click', function () {
      mine = parseNotes($('#' + id + '-notes', body).value);
      idx = indexKb(mine.concat(KB));
      $('#' + id + '-nmsg', body).textContent = mine.length ? 'Added ' + mine.length + ' article' + (mine.length > 1 ? 's' : '') + '. Ask about them now.' : 'No articles found. Put a title on the first line and the steps on the lines below it.';
    });
  }

  /* =========================================================
     Dialog wiring
     ========================================================= */
  var TOOLS = {
    dtw: { title: 'DTW template checker', sub: 'Find and fix migration file problems before import.', mount: mountDtw },
    fdd: { title: 'Notes to FDD', sub: 'Turn workshop notes into a first design draft.', mount: mountFdd },
    sql: { title: 'Ask SAP B1 in plain English', sub: 'A question in, a read-only SQL query out.', mount: mountSql },
    help: { title: 'End-user help assistant', sub: 'Ask how to do a task in SAP Business One.', mount: mountHelp }
  };
  function init() {
    var dlg = $('#tool'), body = $('#tool-body');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var opener = null;
    $$('[data-tool]').forEach(function (b) {
      b.hidden = false;
      b.addEventListener('click', function () {
        var t = TOOLS[b.getAttribute('data-tool')]; if (!t) return;
        opener = b;
        $('#tool-title').textContent = t.title; $('#tool-sub').textContent = t.sub;
        body.innerHTML = ''; t.mount(body);
        dlg.showModal();
        // on phones leave focus alone: it would scroll the heading away and raise the keyboard
        var f = $('textarea, input[type=text]', body); if (f && window.innerWidth > 700) f.focus({ preventScroll: true });
      });
    });
    $$('[data-close-tool]', dlg).forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    if (!('closedBy' in dlg)) dlg.addEventListener('click', function (e) {
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    dlg.addEventListener('close', function () { body.innerHTML = ''; if (opener) opener.focus(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  /* exposed for tests only */
  window.__tools = { checkFile: checkFile, TEMPLATES: TEMPLATES, analyse: analyse, parseQuestion: parseQuestion, buildSql: buildSql, DIALECTS: DIALECTS, answer: answer, indexKb: indexKb, KB: KB };
})();
