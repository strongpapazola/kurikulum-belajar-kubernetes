/* KBK — klien Kubernetes langsung dari browser.
   Kubeconfig HANYA hidup di localStorage browser ini. Situs ini statis:
   tidak ada backend, tidak ada telemetri, tidak ada yang dikirim ke mana-mana.
   Batasan browser yang jujur:
     1. API server wajib mengizinkan CORS (k3s: kube-apiserver-arg cors-allowed-origins).
     2. Sertifikat API server wajib dipercaya OS/browser (import server-ca.crt sekali).
     3. fetch() TIDAK bisa menyodorkan client certificate -> kubeconfig wajib pakai token.
   Detail + resep: cluster-setup/README.md */
(function () {
  'use strict';
  var KEY = 'kbk.kubeconfig';
  var ST = 'kbk.status';

  function KbkErr(kind, pesan, status) {
    this.kind = kind;
    this.pesan = pesan || '';
    this.status = status || 0;
  }

  function parseKubeconfig(text) {
    if (!text || !text.trim()) throw new KbkErr('parse', 'Kubeconfig kosong.');
    var doc;
    try { doc = jsyaml.load(text); }
    catch (e) { throw new KbkErr('parse', 'YAML tidak valid: ' + e.message); }
    if (!doc || typeof doc !== 'object' || !doc.clusters || !doc.users)
      throw new KbkErr('parse', 'Ini tampaknya bukan kubeconfig (butuh bagian clusters: dan users:).');

    var ctxName = doc['current-context'] || ((doc.contexts && doc.contexts[0]) || {}).name;
    var ctxEntry = (doc.contexts || []).filter(function (c) { return c.name === ctxName; })[0] || {};
    var ctx = ctxEntry.context || {};
    var clEntry = doc.clusters.filter(function (c) { return c.name === ctx.cluster; })[0] || doc.clusters[0];
    var cl = (clEntry || {}).cluster || {};
    var usEntry = doc.users.filter(function (u) { return u.name === ctx.user; })[0] || doc.users[0];
    var u = (usEntry || {}).user || {};

    if (!cl.server) throw new KbkErr('parse', 'clusters[].cluster.server tidak ketemu.');
    if (!u.token) {
      if (u['client-certificate-data'] || u['client-certificate'])
        throw new KbkErr('auth',
          'Kubeconfig ini pakai CLIENT CERTIFICATE (bawaan k3s). fetch() di browser tidak bisa ' +
          'menyodorkan client cert — buat kubeconfig ber-TOKEN dulu: lihat folder cluster-setup/ di repo ini.');
      if (u.exec || u['auth-provider'])
        throw new KbkErr('auth',
          'Kubeconfig ini pakai plugin exec/auth-provider — itu cuma jalan di kubectl. ' +
          'Buat kubeconfig ber-token: cluster-setup/.');
      throw new KbkErr('auth', 'Tidak menemukan users[].user.token di kubeconfig.');
    }
    return {
      server: String(cl.server).replace(/\/+$/, ''),
      token: u.token,
      context: ctxName || '(tanpa nama)',
      user: (usEntry || {}).name || '?',
      ns: ctx.namespace || 'default',
      http: /^http:\/\//.test(cl.server)
    };
  }

  function save(text) {
    var cfg = parseKubeconfig(text);
    localStorage.setItem(KEY, text);
    setStatus({ state: 'saved', server: cfg.server });
    return cfg;
  }
  function read() {
    var t = localStorage.getItem(KEY);
    if (!t) return null;
    try { return parseKubeconfig(t); } catch (e) { return null; }
  }
  function ada() { return !!localStorage.getItem(KEY); }
  function forget() { localStorage.removeItem(KEY); localStorage.removeItem(ST); if (window.KBK_CHIP) window.KBK_CHIP(); }
  function setStatus(s) { s.t = Date.now(); localStorage.setItem(ST, JSON.stringify(s)); if (window.KBK_CHIP) window.KBK_CHIP(); }
  function getStatus() { try { return JSON.parse(localStorage.getItem(ST) || 'null'); } catch (e) { return null; } }

  async function api(path, opts) {
    opts = opts || {};
    var cfg = read();
    if (!cfg) throw new KbkErr('nocfg', 'Belum ada kubeconfig tersimpan.');
    var res;
    try {
      res = await fetch(cfg.server + path, {
        headers: { Authorization: 'Bearer ' + cfg.token },
        cache: 'no-store'
      });
    } catch (e) {
      setStatus({ state: 'fail', server: cfg.server });
      throw new KbkErr('network', String((e && e.message) || e));
    }
    if (!res.ok) {
      if (res.status === 401) setStatus({ state: 'fail', server: cfg.server });
      throw new KbkErr('http', 'HTTP ' + res.status, res.status);
    }
    return opts.raw ? res.text() : res.json();
  }

  async function tes() {
    var v = await api('/version');
    var cfg = read();
    setStatus({ state: 'ok', server: cfg.server, versi: v.gitVersion || '?' });
    return v;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function diagnosisHTML(err) {
    var root = window.KBK_ROOT || '.';
    if (!(err instanceof KbkErr))
      return '<div class="diag"><b>Error tak terduga:</b> ' + esc(err && err.message || err) + '</div>';
    if (err.kind === 'nocfg')
      return '<div class="diag"><b>Belum ada kubeconfig.</b> Buka <a href="' + root +
        '/lab.html">halaman Lab</a>, tempel kubeconfig ber-token-mu (dibuat lewat <code>cluster-setup/</code>).</div>';
    if (err.kind === 'parse' || err.kind === 'auth')
      return '<div class="diag"><b>Kubeconfig bermasalah:</b> ' + esc(err.pesan) + '</div>';
    if (err.kind === 'http') {
      var s = err.status, pesan;
      if (s === 401) pesan = '<b>401 — token ditolak.</b> Token salah/kadaluarsa. Bikin ulang lewat <code>cluster-setup/buat-kubeconfig.sh</code>.';
      else if (s === 403) pesan = '<b>403 — RBAC menolak.</b> Token-mu hidup, tapi tidak punya izin untuk resource ini. (Di modul 08 ini justru bahan pelajaran!)';
      else if (s === 404) pesan = '<b>404 — resource tidak ada.</b> Biasanya CRD-nya belum terpasang: komponen (Flux/APISIX/CNPG) belum di-install di cluster ini.';
      else pesan = '<b>HTTP ' + s + '.</b> Cek ulang path & cluster.';
      return '<div class="diag">' + pesan + '</div>';
    }
    /* network: TypeError "failed to fetch" — CORS / TLS / rute, browser sengaja tak membocorkan yang mana */
    return '<div class="diag"><b>Browser gagal menghubungi API server</b> (<code>failed to fetch</code>). ' +
      'Browser sengaja merahasiakan sebabnya; cek urut dari atas — resep lengkap di <code>cluster-setup/README.md</code>:' +
      '<ol>' +
      '<li><b>Jalur.</b> Tunnel SSH / VPN ke cluster nyala? (server kubeconfig-mu biasanya <code>https://127.0.0.1:6443</code>)</li>' +
      '<li><b>Sertifikat.</b> CA k3s (<code>server-ca.crt</code>) sudah di-import & dipercaya OS? Tes: buka URL server-nya langsung di tab baru — kalau merah, ini sebabnya.</li>' +
      '<li><b>CORS.</b> k3s belum diberi <code>cors-allowed-origins</code> untuk origin situs ini? Tab Network → lihat preflight OPTIONS.</li>' +
      '<li><b>Private Network Access.</b> Chrome/Brave bisa memblokir situs publik (github.io) yang menembak alamat lokal. Kalau lab macet di sini: buka situs ini versi lokal (<code>python3 -m http.server</code>) saat praktik.</li>' +
      '</ol></div>';
  }

  window.KBK = {
    parse: parseKubeconfig, save: save, read: read, ada: ada, forget: forget,
    api: api, tes: tes, status: getStatus, setStatus: setStatus,
    esc: esc, diagnosisHTML: diagnosisHTML, Err: KbkErr
  };
})();
