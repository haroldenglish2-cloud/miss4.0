/* My Career Journey — app logic (vanilla JS, no network calls, no tracking).
 * Records: localStorage (key mcj.state.v1). Files: IndexedDB (db mcj-media).
 * Everything stays on this device; nothing is sent anywhere. */
(function () {
  'use strict';

  var KEY = 'mcj.state.v1';
  var PLACEHOLDER_PHOTO = 'assets/placeholder-photo.svg';
  var SEC = {};
  SECTIONS.forEach(function (s) { SEC[s.key] = s; });
  var urls = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function freshState() {
    return { v: 1, role: 'owner', pin: '', welcomeSeen: false, items: [],
             profile: { name: '', profession: '', gpaDetail: '', fatherMessage: '', photo: false } };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) {
        var base = freshState();
        Object.keys(s).forEach(function (k) { base[k] = s[k]; });
        base.profile = Object.assign(freshState().profile, s.profile || {});
        return base;
      }
    } catch (e) { /* unreadable storage: start fresh, nothing is overwritten until a save */ }
    return freshState();
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { toast('This device could not save. Free up space, then try again.'); return false; }
  }
  function toast(msg) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* ---------- media store (IndexedDB) ---------- */
  var dbP = null;
  function openDB() {
    if (!dbP) dbP = new Promise(function (res, rej) {
      var r = indexedDB.open('mcj-media', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('blobs'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbP;
  }
  function rq(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function blobPut(id, blob) { return openDB().then(function (db) { return rq(db.transaction('blobs', 'readwrite').objectStore('blobs').put(blob, id)); }); }
  function blobGet(id) { return openDB().then(function (db) { return rq(db.transaction('blobs').objectStore('blobs').get(id)); }); }
  function blobDel(id) { return openDB().then(function (db) { return rq(db.transaction('blobs', 'readwrite').objectStore('blobs').delete(id)); }); }
  function blobClear() { return openDB().then(function (db) { return rq(db.transaction('blobs', 'readwrite').objectStore('blobs').clear()); }); }
  function blobToDataURL(b) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b); });
  }
  function guessType(name) {
    var ext = (name.split('.').pop() || '').toLowerCase();
    var map = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', gif: 'image/gif', webp: 'image/webp',
      mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/x-m4v', pdf: 'application/pdf' };
    return map[ext] || 'application/octet-stream';
  }
  function hydrate(root) {
    var els = root.querySelectorAll('[data-fid]');
    Array.prototype.forEach.call(els, function (el) {
      blobGet(el.getAttribute('data-fid')).then(function (b) {
        if (!b) return;
        var u = URL.createObjectURL(b); urls.push(u);
        if (el.tagName === 'A') { el.href = u; el.setAttribute('download', el.getAttribute('data-name') || 'file'); }
        else el.src = u;
      }).catch(function () { /* missing media: leave placeholder text */ });
    });
  }

  /* ---------- records ---------- */
  function newRecord(sec) {
    var owner = state.role === 'owner';
    return { id: uid(), sec: sec, data: {}, files: [], inPortfolio: false,
      by: owner ? 'owner' : 'contributor', visibility: owner ? 'private' : 'family',
      created: Date.now(), updated: Date.now() };
  }
  function visibleItems(sec) {
    return state.items.filter(function (i) {
      return i.sec === sec && (state.role === 'owner' || i.visibility !== 'private');
    });
  }
  function sortItems(list, dir) {
    return list.slice().sort(function (a, b) {
      var da = a.data.date || '', db = b.data.date || '';
      if (da !== db) { if (!da) return 1; if (!db) return -1; return dir === 'asc' ? (da < db ? -1 : 1) : (da < db ? 1 : -1); }
      return b.created - a.created;
    });
  }
  function findItem(id) { return state.items.find(function (i) { return i.id === id; }); }

  async function saveRecord(secKey, r, form, isNew) {
    var sec = SEC[secKey];
    var fd = new FormData(form);
    var data = {};
    sec.fields.forEach(function (f) { data[f.k] = String(fd.get(f.k) || '').trim(); });
    if (secKey !== 'resume' && !data[sec.fields[0].k]) { toast('Please add a title first.'); return false; }
    r.data = data; r.updated = Date.now();
    if (state.role === 'owner' && fd.get('vis')) r.visibility = String(fd.get('vis'));
    var removeIds = fd.getAll('rm');
    for (var i = 0; i < removeIds.length; i++) {
      r.files = r.files.filter(function (f) { return f.id !== removeIds[i]; });
      await blobDel(removeIds[i]).catch(function () {});
    }
    var input = form.querySelector('input[type=file]');
    var picked = input ? Array.prototype.slice.call(input.files || []) : [];
    for (var j = 0; j < picked.length; j++) {
      var file = picked[j], fid = uid();
      await blobPut(fid, file);
      r.files.push({ id: fid, name: file.name, type: file.type || guessType(file.name), size: file.size });
    }
    if (isNew) state.items.push(r);
    return save();
  }

  /* ---------- markup helpers ---------- */
  function fieldsHTML(sec, d) {
    return sec.fields.map(function (f) {
      var v = esc(d[f.k] || '');
      if (f.t === 'area') return '<label>' + esc(f.l) + '<textarea name="' + f.k + '" rows="4">' + v + '</textarea></label>';
      if (f.t === 'select') return '<label>' + esc(f.l) + '<select name="' + f.k + '"><option value=""></option>' +
        f.options.map(function (o) { return '<option' + (d[f.k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
      return '<label>' + esc(f.l) + '<input name="' + f.k + '" type="' + (f.t === 'date' ? 'date' : 'text') + '" value="' + v + '"></label>';
    }).join('');
  }
  function fileEl(f) {
    var t = f.type || '';
    if (t.indexOf('image/') === 0) return '<img class="thumb" data-fid="' + f.id + '" alt="' + esc(f.name) + '">';
    if (t.indexOf('video/') === 0) return '<video class="thumb" data-fid="' + f.id + '" controls playsinline preload="metadata"></video>';
    return '<a class="filelink" data-fid="' + f.id + '" data-name="' + esc(f.name) + '" target="_blank" rel="noopener">📄 ' + esc(f.name) + '</a>';
  }
  function uploadHTML() {
    return '<label class="upload">Attach photos, videos, articles, programmes, certificates or documents' +
      '<input type="file" name="files" multiple></label>';
  }
  function existingFilesHTML(r) {
    if (!r || !r.files || !r.files.length) return '';
    return '<div class="existing"><p class="hint">Already attached (tick to remove):</p>' +
      r.files.map(function (f) {
        return '<div class="exf">' + fileEl(f) + '<label class="chk"><input type="checkbox" name="rm" value="' + f.id + '"> Remove</label></div>';
      }).join('') + '</div>';
  }
  function gpaCardHTML() {
    return '<div class="gpa-card"><div class="gpa-num">' + esc(PROFILE.gpa) + '</div><div><strong>GPA</strong><br>' +
      '<small>' + esc(state.profile.gpaDetail || '[GPA details: term / school, add in Settings]') + '</small></div></div>';
  }
  function card(it) {
    var sec = SEC[it.sec], d = it.data, owner = state.role === 'owner';
    var canEdit = owner || it.by === 'contributor';
    var summary = sec.fields.slice(1).filter(function (f) { return d[f.k]; }).map(function (f) {
      return '<div class="kv"><span>' + esc(f.l) + '</span><p' + (f.t === 'area' ? ' class="pre"' : '') + '>' + esc(d[f.k]) + '</p></div>';
    }).join('');
    var badges = '<span class="badge ' + (it.visibility === 'private' ? 'b-priv' : 'b-fam') + '">' +
      (it.visibility === 'private' ? 'Private (owner only)' : 'Shared with Daddy') + '</span>' +
      (it.inPortfolio ? ' <span class="badge b-gold">In portfolio</span>' : '');
    var actions = '';
    if (canEdit) actions += '<button data-act="edit" data-id="' + it.id + '">Edit</button> <button class="danger" data-act="del" data-id="' + it.id + '">Delete</button> ';
    if (owner) actions += '<button data-act="vis" data-id="' + it.id + '">' + (it.visibility === 'private' ? 'Share with Daddy' : 'Make private') + '</button> ' +
      '<button data-act="pf" data-id="' + it.id + '">' + (it.inPortfolio ? 'Remove from portfolio' : 'Add to portfolio') + '</button>';
    return '<article class="card"><div class="card-head"><h3>' + esc(d.title || '(untitled)') + '</h3>' +
      (d.date ? '<span class="badge">' + esc(d.date) + '</span>' : '') + '</div>' +
      (it.sec === 'corner' ? '' : '') + summary +
      (it.files && it.files.length ? '<div class="files">' + it.files.map(fileEl).join('') + '</div>' : '') +
      '<div class="badges">' + badges + '</div><div class="actions">' + actions + '</div>' +
      (it.by === 'contributor' ? '<p class="hint">Added by Daddy</p>' : '') + '</article>';
  }

  /* ---------- dialogs ---------- */
  function openDialog(title, bodyHTML, onSave) {
    var dlg = document.createElement('dialog');
    dlg.className = 'dlg';
    dlg.innerHTML = '<form class="frm"><h2>' + esc(title) + '</h2>' + bodyHTML +
      '<div class="row end"><button type="button" class="ghost" data-cancel>Cancel</button>' +
      '<button class="btn gold" type="submit">Save</button></div></form>';
    document.body.appendChild(dlg);
    var form = dlg.querySelector('form');
    dlg.querySelector('[data-cancel]').onclick = function () { dlg.close(); };
    form.onsubmit = async function (e) {
      e.preventDefault();
      var ok = await onSave(form);
      if (ok) { dlg.close(); render(); }
    };
    dlg.addEventListener('close', function () { dlg.remove(); });
    dlg.showModal();
    hydrate(dlg);
  }
  function openSectionForm(secKey, rec) {
    var sec = SEC[secKey], isNew = !rec, r = rec || newRecord(secKey);
    var owner = state.role === 'owner';
    var vis = owner
      ? '<label>Who can see this<select name="vis"><option value="private"' + (r.visibility !== 'family' ? ' selected' : '') + '>Only me (private)</option>' +
        '<option value="family"' + (r.visibility === 'family' ? ' selected' : '') + '>Me and Daddy</option></select></label>'
      : '<p class="hint">Visible to you and to the owner.</p>';
    openDialog(isNew ? 'Add to ' + sec.title : 'Edit item', fieldsHTML(sec, r.data) + vis + existingFilesHTML(r) + uploadHTML(),
      function (form) { return saveRecord(secKey, r, form, isNew); });
  }

  /* ---------- portfolio ---------- */
  function portfolioBody() {
    var sel = state.items.filter(function (i) { return i.inPortfolio; });
    if (!sel.length) return '<p class="empty">No items chosen yet.</p>';
    var head = '<div class="pf-head"><h2>' + esc(state.profile.name || '[Her name]') + '</h2>' +
      (state.profile.profession ? '<p>' + esc(state.profile.profession) + '</p>' : '') +
      '<p class="gpa-inline">GPA ' + esc(PROFILE.gpa) + (state.profile.gpaDetail ? ' · ' + esc(state.profile.gpaDetail) : '') + '</p></div>';
    return head + SECTIONS.filter(function (s) { return s.kind !== 'portfolio'; }).map(function (s) {
      var its = sel.filter(function (i) { return i.sec === s.key; });
      if (!its.length) return '';
      return '<section class="pf-sec"><h3>' + esc(s.title) + '</h3>' + its.map(function (i) {
        var imgs = (i.files || []).filter(function (f) { return f.type.indexOf('image/') === 0; }).map(fileEl).join('');
        return '<article class="pf-item"><h4>' + esc(i.data[s.fields[0].k] || '') + '</h4>' +
          s.fields.slice(1).filter(function (f) { return i.data[f.k]; }).map(function (f) {
            return '<p><b>' + esc(f.l) + ':</b> ' + esc(i.data[f.k]) + '</p>';
          }).join('') + (imgs ? '<div class="files">' + imgs + '</div>' : '') + '</article>';
      }).join('') + '</section>';
    }).join('');
  }
  function portfolioText() {
    var sel = state.items.filter(function (i) { return i.inPortfolio; });
    var lines = [(state.profile.name || '[Her name]') + ' — My Professional Portfolio', 'GPA ' + PROFILE.gpa, ''];
    SECTIONS.forEach(function (s) {
      if (s.kind === 'portfolio') return;
      var its = sel.filter(function (i) { return i.sec === s.key; });
      if (!its.length) return;
      lines.push(s.title.toUpperCase());
      its.forEach(function (i) {
        lines.push('- ' + (i.data[s.fields[0].k] || '') + (i.data.date ? ' (' + i.data.date + ')' : ''));
      });
      lines.push('');
    });
    lines.push('Attachments are not included in text shares. Use Save as PDF for a document with photos.');
    return lines.join('\n');
  }
  function portfolioPageHTML() {
    var head = '<header class="page-head"><div><h1>My Professional Portfolio</h1><p class="blurb">' + esc(SEC.portfolio.blurb) + '</p></div></header>';
    if (state.role !== 'owner') return head + '<p class="empty">Owner only. Switch to owner mode in Settings.</p>';
    var groups = SECTIONS.filter(function (s) { return s.kind !== 'portfolio'; }).map(function (s) {
      var its = state.items.filter(function (i) { return i.sec === s.key; });
      if (!its.length) return '';
      return '<h3>' + esc(s.title) + '</h3>' + its.map(function (i) {
        return '<label class="chk pick"><input type="checkbox" data-pf="' + i.id + '"' + (i.inPortfolio ? ' checked' : '') + '> ' +
          esc(i.data[s.fields[0].k] || '(untitled)') + (i.data.date ? ' · ' + esc(i.data.date) : '') + '</label>';
      }).join('');
    }).join('');
    return head + '<div class="panel"><p class="hint">Tick only approved items. Private items can be chosen here by the owner only.</p>' +
      (groups || '<p class="empty">Add items to your sections first.</p>') + '</div>' +
      '<div class="row wrap"><button class="btn gold" data-act="pf-print">Save as PDF / Print</button>' +
      '<button data-act="pf-share">Share</button><button data-act="pf-mail">Email</button><button data-act="pf-text">Text</button></div>' +
      '<h2>Preview</h2><div class="panel preview">' + portfolioBody() + '</div>';
  }

  /* ---------- pages ---------- */
  function welcomeHTML() {
    var name = state.profile.name;
    var PRIV = window.PRIVATE_PROFILE || {};
    var ringSrc = state.profile.photo ? '' : (PRIV.banner ? PRIV.banner.mobile : PLACEHOLDER_PHOTO);
    return '<section class="welcome"><div class="curtain"></div><div class="stage">' +
      (PRIV.congrats ? '<p class="congrats">' + esc(PRIV.congrats) + '</p>' : '<p class="kicker">Presenting</p>') +
      '<div class="photo-ring"><img alt="' + (state.profile.photo ? 'Photo' : (ringSrc === PLACEHOLDER_PHOTO ? 'PLACEHOLDER photo' : 'Photo')) + '"' +
        (state.profile.photo ? ' data-fid="profile-photo"' : '') + ' src="' + (ringSrc || PLACEHOLDER_PHOTO) + '"' + (ringSrc ? ' style="object-position:72% 30%"' : '') + '></div>' +
      (name ? '' : '<span class="ph-tag">PLACEHOLDER: add her name and photo in Settings</span>') +
      '<h1 class="name">' + esc(name || '[Her name]') + '</h1>' +
      '<div class="gpa-gold"><span class="gpa-num">' + esc(PROFILE.gpa) + '</span><span class="gpa-lbl">GPA</span></div>' +
      '<p class="gpa-sub">' + esc(state.profile.gpaDetail || '[GPA details: term / school, add in Settings]') + '</p>' +
      '<button class="btn gold big" data-act="enter">Enter my journey</button></div>' +
      '<blockquote class="father">' + esc(state.profile.fatherMessage || PRIV.fatherMessage || '[Daddy\'s message: add it in Settings]') + '</blockquote></section>';
  }
  function homeHTML() {
    var today = new Date().toISOString().slice(0, 10);
    var upcoming = sortItems(visibleItems('upcoming'), 'asc').filter(function (i) { return !i.data.date || i.data.date >= today; })[0];
    var latest = sortItems(visibleItems('corner'), 'desc')[0];
    var tiles = SECTIONS.filter(function (s) { return s.kind !== 'portfolio'; }).map(function (s) {
      var n = s.kind === 'single' ? (state.items.some(function (i) { return i.sec === s.key; }) ? 1 : 0) : visibleItems(s.key).length;
      return '<a class="tile" href="#/' + s.key + '"><strong>' + n + '</strong><span>' + esc(s.title) + '</span></a>';
    }).join('');
    return '<section class="home"><div class="hero-mini"><h1>' + esc(state.profile.name || '[Her name — add in Settings]') + '</h1>' +
      (state.profile.profession ? '<p>' + esc(state.profile.profession) + '</p>' : '') + gpaCardHTML() + '</div>' +
      '<div class="tiles">' + tiles + '</div><div class="grid2">' +
      '<div class="panel"><h3>Next show</h3>' + (upcoming ? '<p><strong>' + esc(upcoming.data.title) + '</strong><br>' + esc(upcoming.data.date || '') + ' ' + esc(upcoming.data.venue || '') + '</p>' : '<p class="empty">Nothing scheduled yet.</p>') + '</div>' +
      '<div class="panel"><h3>From Daddy</h3>' + (latest ? '<p class="pre">' + esc(latest.data.body || latest.data.title) + '</p>' : '<p class="empty">No messages yet.</p>') + '</div>' +
      '</div><p class="hint"><a href="#/welcome">Replay the welcome screen</a></p></section>';
  }
  function sectionHTML(sec) {
    var head = '<header class="page-head"><div><h1>' + esc(sec.title) + '</h1><p class="blurb">' + esc(sec.blurb) + '</p></div>' +
      (sec.kind === 'single' ? '' : '<button class="btn gold" data-act="add" data-sec="' + sec.key + '">+ Add</button>') + '</header>';
    if (sec.kind === 'single') {
      var rec = state.items.find(function (i) { return i.sec === sec.key; }) || {};
      return head + '<form id="single-form" class="panel frm-inline">' + fieldsHTML(sec, rec.data || {}) +
        existingFilesHTML(rec) + uploadHTML() + '<div class="row"><button class="btn gold" type="submit">Save resume</button>' +
        '<span class="hint">Saved on this device.</span></div></form>';
    }
    var list = sortItems(visibleItems(sec.key), sec.sort || 'desc');
    var gpa = sec.key === 'achievements' ? gpaCardHTML() : '';
    var PRIV = window.PRIVATE_PROFILE || {};
    var banner = (sec.key === 'performances' && PRIV.banner) ?
      '<div class="acting-banner"><picture><source media="(max-width: 700px)" srcset="' + PRIV.banner.mobile + '"><img src="' + PRIV.banner.desktop + '" alt="Acting and film: a cinematic rehearsal photo"></picture>' +
      '<div class="acting-cap"><strong>Acting &amp; Film</strong><span>' + esc(sec.blurb) + '</span></div></div>' : '';
    head = head + banner;
    var empty = '<div class="empty">Nothing here yet. Tap “+ Add” when you are ready. Fields stay empty until real content is added.</div>';
    return head + gpa + (list.length ? '<div class="grid">' + list.map(card).join('') + '</div>' : empty);
  }
  function settingsHTML() {
    var owner = state.role === 'owner';
    var head = '<header class="page-head"><div><h1>Settings</h1><p class="blurb">Profile, roles, backup and ownership.</p></div></header>';
    var profile = owner ? '<form id="profile-form" class="panel frm-inline"><h3>Profile</h3>' +
      '<label>Her name<input name="name" value="' + esc(state.profile.name) + '"></label>' +
      '<label>Profession / title<input name="profession" value="' + esc(state.profile.profession) + '"></label>' +
      '<label>GPA details (term / school)<input name="gpaDetail" value="' + esc(state.profile.gpaDetail) + '"></label>' +
      '<label>Daddy\'s message (paste it verbatim; stored on this device only, not in the app code)<textarea name="fatherMessage" rows="8">' + esc(state.profile.fatherMessage) + '</textarea></label>' +
      '<div class="row"><button class="btn gold" type="submit">Save profile</button></div></form>' +
      '<div class="panel"><h3>Photo</h3><p class="hint">Use an approved photo. Until one is added, a marked placeholder is shown.</p>' +
      '<label class="upload">Choose photo<input type="file" id="photo-input" accept="image/*"></label></div>' : '';
    var role = '<div class="panel"><h3>Role</h3><p>Current: <strong>' + (owner ? 'Owner' : 'Contributor (Daddy)') + '</strong></p>' +
      (owner ? '<button data-act="to-contrib">Switch to contributor view</button>' :
        '<button class="btn gold" data-act="to-owner">Owner sign-in</button>') +
      '<p class="hint">Contributors can add items and messages, and edit only what they added. Private items stay hidden from contributors. The owner PIN is stored on this device only, so it is a convenience lock, not strong security.</p></div>';
    var backup = owner ? '<div class="panel"><h3>Backup and restore</h3>' +
      '<p class="hint">A backup is one JSON file with all text and attached media. Large video libraries make big files. Keep a copy in Google Drive or on your Mac.</p>' +
      '<div class="row wrap"><button class="btn gold" data-act="export">Download backup</button>' +
      '<label class="upload small">Restore from backup<input type="file" id="restore-input" accept=".json,application/json"></label></div></div>' : '';
    var storage = '<div class="panel"><h3>Storage</h3><p id="persist-state" class="hint">Checking…</p></div>';
    var handover = owner ? '<div class="panel"><h3>Ownership</h3><p class="hint">This app and its content belong to the owner. See HANDOFF.md in the project folder for the handover note.</p>' +
      '<button class="danger" data-act="wipe">Erase everything on this device</button></div>' : '';
    var plans = '<div class="panel plans"><h3>Plans</h3>' +
      '<p class="hint">Two free accounts are included: one for her and one for her sister.</p>' +
      '<div class="plan-grid">' +
      '<div class="plan"><strong>Free</strong><div class="price">$0</div><p>Two free accounts: her and her sister.</p></div>' +
      '<div class="plan"><strong>Member</strong><div class="price">$12.99<span>/month</span></div><p>Everyone else. Or <b>$99.99/year</b> (about 36% less than monthly).</p></div>' +
      '</div>' +
      '<p class="hint">Billed monthly or yearly. Payment is by Cash App payment link. Buttons turn on once the links are set in config.js.</p>' +
      '<div class="row wrap">' +
      (typeof PAY_LINKS !== 'undefined' && PAY_LINKS.monthly ? '<a class="btn gold" href="' + esc(PAY_LINKS.monthly) + '" target="_blank" rel="noopener">Pay $12.99 a month (Cash App)</a>' : '<button class="btn gold" disabled>Monthly: link not set yet</button>') +
      (typeof PAY_LINKS !== 'undefined' && PAY_LINKS.yearly ? '<a class="btn gold" href="' + esc(PAY_LINKS.yearly) + '" target="_blank" rel="noopener">Pay $99.99 a year (Cash App)</a>' : '<button class="btn gold" disabled>Yearly: link not set yet</button>') +
      '</div>' +
      '<p class="hint">Stripe (later): buttons stay off until Stripe is set up.</p>' +
      '<div class="row wrap">' +
      (typeof PAY_LINKS !== 'undefined' && PAY_LINKS.stripeMonthly ? '<a class="btn" href="' + esc(PAY_LINKS.stripeMonthly) + '" target="_blank" rel="noopener">Pay monthly (Stripe)</a>' : '<button class="btn" disabled>Stripe monthly: not set up</button>') +
      (typeof PAY_LINKS !== 'undefined' && PAY_LINKS.stripeYearly ? '<a class="btn" href="' + esc(PAY_LINKS.stripeYearly) + '" target="_blank" rel="noopener">Pay yearly (Stripe)</a>' : '<button class="btn" disabled>Stripe yearly: not set up</button>') +
      '</div></div>';
    return head + profile + plans + role + backup + storage + handover;
  }
  function renderNav(route) {
    var owner = state.role === 'owner';
    var links = [{ key: 'welcome', title: 'Welcome' }, { key: 'home', title: 'Home' }].concat(
      SECTIONS.map(function (s) { return { key: s.key, title: s.title }; }),
      [{ key: 'settings', title: 'Settings' }]);
    $('#nav').innerHTML = '<div class="brand"><span>My Career Journey</span></div>' +
      '<div class="role-tag">' + (owner ? 'Owner' : 'Contributor (Daddy)') + '</div><ul>' +
      links.map(function (l) { return '<li><a href="#/' + l.key + '"' + (route === l.key ? ' class="on" aria-current="page"' : '') + '>' + esc(l.title) + '</a></li>'; }).join('') +
      '</ul>';
  }

  function renderPrintArea() { $('#print-area').innerHTML = '<div class="pf-print">' + portfolioBody() + '</div>'; }

  function render() {
    urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = [];
    var route = (location.hash || '').replace(/^#\/?/, '') || (state.welcomeSeen ? 'home' : 'welcome');
    document.body.setAttribute('data-route', route);
    renderNav(route);
    var main = $('#main');
    if (route === 'welcome') main.innerHTML = welcomeHTML();
    else if (route === 'home') main.innerHTML = homeHTML();
    else if (route === 'settings') main.innerHTML = settingsHTML();
    else if (route === 'portfolio') main.innerHTML = portfolioPageHTML();
    else if (SEC[route]) main.innerHTML = sectionHTML(SEC[route]);
    else main.innerHTML = homeHTML();
    renderPrintArea();
    hydrate(document);
    bindRoute(route);
  }
  function bindRoute(route) {
    var single = $('#single-form');
    if (single) single.onsubmit = async function (e) {
      e.preventDefault();
      var rec = state.items.find(function (i) { return i.sec === 'resume'; });
      var isNew = !rec; if (isNew) rec = newRecord('resume');
      if (await saveRecord('resume', rec, e.target, isNew)) { toast('Resume saved'); render(); }
    };
    var pf = $('#profile-form');
    if (pf) pf.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(pf);
      state.profile.name = String(fd.get('name') || '').trim();
      state.profile.profession = String(fd.get('profession') || '').trim();
      state.profile.gpaDetail = String(fd.get('gpaDetail') || '').trim();
      state.profile.fatherMessage = String(fd.get('fatherMessage') || '').trim();
      save(); toast('Profile saved'); render();
    };
    if (route === 'settings' && navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(function (p) {
        var el = $('#persist-state');
        if (el) el.textContent = p ? 'Protected: this device will keep this data unless you clear site data.' :
          'Not yet protected. Your data is saved on this device; keep regular backups.';
      });
    }
  }

  /* ---------- actions ---------- */
  function go(route) {
    if (location.hash === '#/' + route) render(); else location.hash = '#/' + route;
  }
  function switchRole(to) {
    if (to === 'contributor') { state.role = 'contributor'; save(); render(); return; }
    if (state.pin) {
      if (prompt('Owner PIN') !== state.pin) { toast('Wrong PIN'); return; }
    } else {
      var p = prompt('Set an owner PIN (at least 4 characters). It is stored on this device.');
      if (!p || p.length < 4) { toast('PIN needs at least 4 characters'); return; }
      state.pin = p;
    }
    state.role = 'owner'; save(); toast('Owner mode on'); render();
  }
  async function exportBackup() {
    if (state.role !== 'owner') return toast('Owner only');
    var ids = [];
    state.items.forEach(function (i) { (i.files || []).forEach(function (f) { ids.push(f.id); }); });
    if (state.profile.photo) ids.push('profile-photo');
    var media = {};
    for (var i = 0; i < ids.length; i++) {
      var b = await blobGet(ids[i]);
      if (b) media[ids[i]] = await blobToDataURL(b);
    }
    var copy = JSON.parse(JSON.stringify(state)); copy.pin = '';
    var payload = { app: 'my-career-journey', format: 1, exportedAt: new Date().toISOString(), state: copy, media: media };
    var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'my-career-journey-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
    toast('Backup downloaded');
  }
  async function restoreBackup(file) {
    var p = JSON.parse(await file.text());
    if (p.app !== 'my-career-journey' || !p.state) throw new Error('not a My Career Journey backup');
    if (!confirm('Restore replaces everything on this device with the backup. Continue?')) return;
    await blobClear();
    var keys = Object.keys(p.media || {});
    for (var i = 0; i < keys.length; i++) {
      var b = await (await fetch(p.media[keys[i]])).blob();
      await blobPut(keys[i], b);
    }
    var pin = state.pin;
    state = Object.assign(freshState(), p.state, { pin: pin, role: 'owner' });
    state.profile = Object.assign(freshState().profile, p.state.profile || {});
    save(); toast('Restore complete'); go('home'); render();
  }
  async function wipe() {
    if (!confirm('Erase all items and media on this device?')) return;
    if (!confirm('This cannot be undone. Did you export a backup first?')) return;
    await blobClear();
    state = freshState(); save(); location.hash = '#/welcome'; render();
  }
  function portfolioShareText() { return portfolioText(); }

  /* ---------- events ---------- */
  document.addEventListener('click', async function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    try {
      if (act === 'enter') { state.welcomeSeen = true; save(); go('home'); }
      else if (act === 'add') openSectionForm(el.getAttribute('data-sec'), null);
      else if (act === 'edit') { var r = findItem(id); if (r) openSectionForm(r.sec, r); }
      else if (act === 'del') {
        var d = findItem(id); if (!d) return;
        if (!confirm('Delete this item and its attachments?')) return;
        for (var k = 0; k < d.files.length; k++) await blobDel(d.files[k].id).catch(function () {});
        state.items = state.items.filter(function (i) { return i.id !== id; });
        save(); render();
      }
      else if (act === 'vis') { var v = findItem(id); if (v) { v.visibility = v.visibility === 'private' ? 'family' : 'private'; save(); render(); } }
      else if (act === 'pf') { var p2 = findItem(id); if (p2) { p2.inPortfolio = !p2.inPortfolio; save(); render(); } }
      else if (act === 'to-contrib') switchRole('contributor');
      else if (act === 'to-owner') switchRole('owner');
      else if (act === 'export') exportBackup();
      else if (act === 'wipe') wipe();
      else if (act === 'pf-print') { renderPrintArea(); hydrate(document); setTimeout(function () { window.print(); }, 150); }
      else if (act === 'pf-share') {
        var txt = portfolioShareText();
        if (navigator.share) { navigator.share({ title: 'My Professional Portfolio', text: txt }).catch(function () {}); }
        else if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(function () { toast('Portfolio text copied'); }); }
        else toast('Sharing is not available in this browser');
      }
      else if (act === 'pf-mail') location.href = 'mailto:?subject=' + encodeURIComponent('My Professional Portfolio') + '&body=' + encodeURIComponent(portfolioShareText());
      else if (act === 'pf-text') location.href = 'sms:&body=' + encodeURIComponent(portfolioShareText());
    } catch (err) { toast('Something went wrong: ' + (err && err.message ? err.message : err)); }
  });
  document.addEventListener('change', async function (e) {
    var t = e.target;
    try {
      if (t.hasAttribute('data-pf')) {
        var r = findItem(t.getAttribute('data-pf'));
        if (r) { r.inPortfolio = t.checked; save(); render(); }
      } else if (t.id === 'photo-input' && t.files[0]) {
        await blobPut('profile-photo', t.files[0]);
        state.profile.photo = true; save(); toast('Photo saved'); render();
      } else if (t.id === 'restore-input' && t.files[0]) {
        await restoreBackup(t.files[0]);
      }
    } catch (err) { toast('Could not complete: ' + (err && err.message ? err.message : err)); }
  });
  window.addEventListener('hashchange', render);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  render();
})();
