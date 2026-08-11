/* Registry lab — tiap lab = satu (rangkaian) GET ke API Kubernetes, read-only.
   Dipakai lab.html (semua panel) dan halaman modul (subset via data-lab). */
(function () {
  'use strict';
  var api = function (p, o) { return window.KBK.api(p, o); };
  var esc = function (s) { return window.KBK.esc(s); };

  function umur(ts) {
    if (!ts) return '';
    var s = (Date.now() - new Date(ts).getTime()) / 1e3;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + 'm';
    if (s < 172800) return Math.floor(s / 3600) + 'j';
    return Math.floor(s / 86400) + 'hr';
  }
  function memMi(v) {
    if (!v) return 0;
    var m = String(v).match(/^(\d+)(Ki|Mi|Gi)?$/);
    if (!m) return 0;
    var n = +m[1];
    if (m[2] === 'Ki') return n / 1024;
    if (m[2] === 'Gi') return n * 1024;
    if (m[2] === 'Mi') return n;
    return n / (1024 * 1024); /* byte */
  }
  function cpuM(v) {
    if (!v) return 0;
    var m = String(v).match(/^(\d+)(m|n|u)?$/);
    if (!m) return 0;
    var n = +m[1];
    if (m[2] === 'n') return n / 1e6;
    if (m[2] === 'u') return n / 1e3;
    if (m[2] === 'm') return n;
    return n * 1000;
  }
  function kondisi(o, tipe) {
    var cs = (o.status && o.status.conditions) || [];
    var c = cs.filter(function (x) { return x.type === (tipe || 'Ready'); })[0] || {};
    return { ok: c.status === 'True', pesan: c.message || c.reason || '' };
  }
  function pil(ok, txt) {
    return '<span class="pill ' + (ok ? 'pill-ok' : 'pill-bad') + '">' + esc(txt) + '</span>';
  }
  function tabel(cols, rows, kosongMsg) {
    if (!rows.length) return '<div class="kosong">' + esc(kosongMsg || 'kosong — tidak ada datanya (dan itu jawaban yang sah)') + '</div>';
    var h = '<div class="tbl-scroll"><table class="k"><thead><tr>';
    cols.forEach(function (c) { h += '<th>' + esc(c) + '</th>'; });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>';
      r.forEach(function (v) { h += '<td>' + (v && v.__html ? v.__html : esc(v)) + '</td>'; });
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function html(s) { return { __html: s }; }
  function potong(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  var L = {};

  L.version = { judul: 'Versi cluster', jalan: async function () {
    var v = await api('/version');
    return tabel(['apa', 'nilai'], [
      ['gitVersion', v.gitVersion], ['platform', v.platform], ['goVersion', v.goVersion]
    ]);
  }};

  L.nodes = { judul: 'Daftar node', jalan: async function () {
    var d = await api('/api/v1/nodes');
    return tabel(['node', 'ip internal', 'k8s', 'os', 'status'], d.items.map(function (n) {
      var st = n.status || {};
      var ready = ((st.conditions || []).filter(function (c) { return c.type === 'Ready'; })[0] || {}).status === 'True';
      var ip = ((st.addresses || []).filter(function (a) { return a.type === 'InternalIP'; })[0] || {}).address;
      return [n.metadata.name, ip, (st.nodeInfo || {}).kubeletVersion,
        potong((st.nodeInfo || {}).osImage, 24), html(pil(ready, ready ? 'Ready' : 'NotReady'))];
    }));
  }};

  L.namespaces = { judul: 'Namespace + jumlah pod', jalan: async function () {
    var ns = await api('/api/v1/namespaces');
    var pods = await api('/api/v1/pods');
    var hitung = {};
    pods.items.forEach(function (p) { var k = p.metadata.namespace; hitung[k] = (hitung[k] || 0) + 1; });
    return tabel(['namespace', 'status', 'pod', 'umur'], ns.items.map(function (n) {
      return [n.metadata.name, (n.status || {}).phase, hitung[n.metadata.name] || 0, umur(n.metadata.creationTimestamp)];
    }));
  }};

  L.pods = { judul: 'Semua pod', jalan: async function () {
    var d = await api('/api/v1/pods');
    return tabel(['ns', 'pod', 'fase', 'restart', 'node'], d.items.map(function (p) {
      var rc = ((p.status || {}).containerStatuses || []).reduce(function (a, c) { return a + (c.restartCount || 0); }, 0);
      var fase = (p.status || {}).phase || '?';
      return [p.metadata.namespace, p.metadata.name, html(pil(fase === 'Running' || fase === 'Succeeded', fase)), rc, (p.spec || {}).nodeName];
    }));
  }};

  L.deploy = { judul: 'Deployment (mandor replika)', jalan: async function () {
    var d = await api('/apis/apps/v1/deployments');
    return tabel(['ns', 'deployment', 'siap/target', 'image'], d.items.map(function (x) {
      var st = x.status || {};
      var img = ((((x.spec || {}).template || {}).spec || {}).containers || [{}])[0].image || '';
      var ok = (st.readyReplicas || 0) === (x.spec.replicas || 0);
      return [x.metadata.namespace, x.metadata.name, html(pil(ok, (st.readyReplicas || 0) + '/' + (x.spec.replicas || 0))), potong(img, 44)];
    }));
  }};

  L.services = { judul: 'Service & NodePort', jalan: async function () {
    var d = await api('/api/v1/services');
    return tabel(['ns', 'service', 'tipe', 'port'], d.items.map(function (s) {
      var ports = ((s.spec || {}).ports || []).map(function (p) {
        return p.port + (p.nodePort ? ':' + p.nodePort : '') + '/' + (p.protocol || 'TCP');
      }).join(', ');
      return [s.metadata.namespace, s.metadata.name, (s.spec || {}).type, ports];
    }));
  }};

  L.pvc = { judul: 'PVC (tiket klaim disk)', jalan: async function () {
    var d = await api('/api/v1/persistentvolumeclaims');
    return tabel(['ns', 'pvc', 'status', 'ukuran', 'storageclass', 'pv (sertifikat)'], d.items.map(function (c) {
      var st = c.status || {};
      return [c.metadata.namespace, c.metadata.name, html(pil(st.phase === 'Bound', st.phase || '?')),
        ((st.capacity || {}).storage) || ((c.spec.resources || {}).requests || {}).storage,
        c.spec.storageClassName, potong(c.spec.volumeName || '-', 24)];
    }), 'belum ada PVC — belum ada yang minta disk');
  }};

  L.pv = { judul: 'PV (sertifikat disk)', jalan: async function () {
    var d = await api('/api/v1/persistentvolumes');
    return tabel(['pv', 'ukuran', 'reclaim', 'status', 'diklaim oleh', 'node (terpaku di)'], d.items.map(function (v) {
      var ref = v.spec.claimRef || {};
      var node = '';
      try {
        node = v.spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values.join(',');
      } catch (e) { node = '-'; }
      return [potong(v.metadata.name, 24), (v.spec.capacity || {}).storage, v.spec.persistentVolumeReclaimPolicy,
        html(pil((v.status || {}).phase === 'Bound', (v.status || {}).phase || '?')), ref.namespace ? ref.namespace + '/' + ref.name : '-', node];
    }), 'belum ada PV — pabrik belum pernah diminta bekerja');
  }};

  L.sc = { judul: 'StorageClass (pabrik disk)', jalan: async function () {
    var d = await api('/apis/storage.k8s.io/v1/storageclasses');
    return tabel(['storageclass', 'provisioner', 'binding', 'reclaim'], d.items.map(function (s) {
      return [s.metadata.name, s.provisioner, s.volumeBindingMode, s.reclaimPolicy];
    }));
  }};

  L.helmreleases = { judul: 'HelmRelease (Flux)', jalan: async function () {
    var d = await api('/apis/helm.toolkit.fluxcd.io/v2/helmreleases');
    return tabel(['ns target', 'release', 'chart', 'versi', 'ready'], d.items.map(function (h) {
      var spec = ((h.spec || {}).chart || {}).spec || {};
      var k = kondisi(h);
      return [h.spec.targetNamespace || h.metadata.namespace, h.metadata.name, spec.chart, spec.version || 'latest',
        html(pil(k.ok, k.ok ? 'True' : 'False') + (k.ok ? '' : ' <span class="kosong">' + esc(potong(k.pesan, 60)) + '</span>'))];
    }), 'tidak ada HelmRelease — cluster ini belum dihuni Flux?');
  }};

  L.gitrepo = { judul: 'GitRepository (sumber kebenaran)', jalan: async function () {
    var d = await api('/apis/source.toolkit.fluxcd.io/v1/gitrepositories');
    return tabel(['nama', 'url', 'revisi'], d.items.map(function (g) {
      var rev = ((g.status || {}).artifact || {}).revision || '';
      return [g.metadata.name, potong((g.spec || {}).url, 48), potong(rev.split(':').pop(), 12)];
    }), 'tidak ada GitRepository — Flux belum bootstrap');
  }};

  L.kustomization = { judul: 'Kustomization (penjaga folder)', jalan: async function () {
    var d = await api('/apis/kustomize.toolkit.fluxcd.io/v1/kustomizations');
    return tabel(['nama', 'path', 'ready', 'revisi'], d.items.map(function (k) {
      var c = kondisi(k);
      var rev = (k.status || {}).lastAppliedRevision || '';
      return [k.metadata.name, (k.spec || {}).path, html(pil(c.ok, c.ok ? 'True' : 'False') + (c.ok ? '' : ' <span class="kosong">' + esc(potong(c.pesan, 60)) + '</span>')), potong(rev.split(':').pop(), 12)];
    }), 'tidak ada Kustomization');
  }};

  L.apisix = { judul: 'ApisixRoute (buku satpam gerbang)', jalan: async function () {
    var d = await api('/apis/apisix.apache.org/v2/apisixroutes');
    var rows = [];
    d.items.forEach(function (r) {
      ((r.spec || {}).http || []).forEach(function (h) {
        var b = (h.backends || [{}])[0];
        rows.push([r.metadata.namespace, r.metadata.name,
          ((h.match || {}).hosts || []).join(' '), ((h.match || {}).paths || []).join(' '),
          b.serviceName ? b.serviceName + ':' + b.servicePort : '-']);
      });
    });
    return tabel(['ns', 'route', 'host', 'path', 'backend'], rows, 'tidak ada ApisixRoute — gerbang belum diberi buku tamu');
  }};

  L.cnpg = { judul: 'Cluster Postgres (CNPG)', jalan: async function () {
    var d = await api('/apis/postgresql.cnpg.io/v1/clusters');
    return tabel(['ns', 'cluster', 'instances', 'fase', 'primary saat ini'], d.items.map(function (c) {
      var st = c.status || {};
      return [c.metadata.namespace, c.metadata.name, (c.spec || {}).instances,
        html(pil(st.phase === 'Cluster in healthy state', st.phase || '?')), st.currentPrimary || '-'];
    }), 'belum ada Cluster CNPG — operator siaga tapi belum ada DB yang dilahirkan (normal)');
  }};

  L.secretsdemo = { judul: 'Coba intip Secret (harusnya DITOLAK)', jalan: async function () {
    try {
      await api('/api/v1/secrets?limit=1');
    } catch (e) {
      if (e && e.status === 403)
        return '<div class="callout"><b>403 Forbidden — sempurna.</b> Token <code>belajar-ro</code> memang sengaja ' +
          'tidak diberi izin membaca Secret. Ini RBAC bekerja: bukan errornya yang penting, tapi <i>penolakannya</i>. ' +
          'Password DB-mu aman dari situs ini.</div>';
      throw e;
    }
    return '<div class="callout warn"><b>Lho, 200 OK?</b> Token-mu ternyata boleh baca Secret — itu kebanyakan izin ' +
      'untuk sebuah situs belajar. Pakai ServiceAccount <code>belajar-ro</code> dari <code>cluster-setup/</code>.</div>';
  }};

  L.topnodes = { judul: 'Timbangan node (kubectl top nodes)', jalan: async function () {
    var d = await api('/apis/metrics.k8s.io/v1beta1/nodes');
    return tabel(['node', 'cpu', 'memori'], d.items.map(function (n) {
      var u = n.usage || {};
      return [n.metadata.name, Math.round(cpuM(u.cpu)) + 'm', Math.round(memMi(u.memory)) + ' Mi'];
    }), 'metrics-server tidak terpasang?');
  }};

  L.toppods = { judul: '15 pod paling rakus memori', jalan: async function () {
    var d = await api('/apis/metrics.k8s.io/v1beta1/pods');
    var rows = d.items.map(function (p) {
      var tot = (p.containers || []).reduce(function (a, c) { return a + memMi((c.usage || {}).memory); }, 0);
      return { ns: p.metadata.namespace, nama: p.metadata.name, mi: tot };
    }).sort(function (a, b) { return b.mi - a.mi; }).slice(0, 15);
    return tabel(['ns', 'pod', 'memori'], rows.map(function (r) {
      return [r.ns, potong(r.nama, 44), Math.round(r.mi) + ' Mi'];
    }));
  }};

  async function runLab(id, out, btn) {
    var lab = L[id];
    if (!lab || !out) return;
    if (btn) btn.disabled = true;
    out.innerHTML = '<div class="lab-loading">menghubungi cluster…</div>';
    try { out.innerHTML = await lab.jalan(); }
    catch (e) { out.innerHTML = window.KBK.diagnosisHTML(e); }
    if (btn) btn.disabled = false;
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.lab-btn');
    if (!b || !b.dataset.lab) return;
    var wadah = b.closest('.lab');
    runLab(b.dataset.lab, wadah && wadah.querySelector('.lab-out'), b);
  });

  window.KBK_LABS = L;
  window.KBK_RUNLAB = runLab;
})();
