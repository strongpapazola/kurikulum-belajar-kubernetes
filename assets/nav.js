/* nav.js — menyuntik topbar, footer, pager modul, dan chip status koneksi.
   Halaman cukup menaruh data-root ("." di root, ".." di modul/). */
(function () {
  'use strict';
  var ROOT = document.documentElement.getAttribute('data-root') || '.';
  window.KBK_ROOT = ROOT;

  var MODUL = [
    { n: '01', slug: '01-peta-dunia', judul: 'Peta dunia Kubernetes', desc: 'cluster = kompleks, node = rumah, pod = kamar — dan kantor RT bernama API server' },
    { n: '02', slug: '02-pod-deployment-service', judul: 'Pod, Deployment, Service', desc: 'pod itu fana; mandor yang menjaga jumlah; resepsionis dengan nomor tetap' },
    { n: '03', slug: '03-namespace', judul: 'Namespace', desc: 'membagi satu cluster jadi blok-blok: staging, production, infra' },
    { n: '04', slug: '04-storage-pvc-pv', judul: 'Storage: PVC, PV, StorageClass', desc: 'tiket, sertifikat, dan pabrik disk — plus kenapa local-path node-bound' },
    { n: '05', slug: '05-helm', judul: 'Helm', desc: 'resep masakan YAML: satu chart, banyak values, upgrade & rollback' },
    { n: '06', slug: '06-gitops-flux', judul: 'GitOps & Flux', desc: 'git jadi sumber kebenaran; kurir yang menyamakan cluster dengan repo' },
    { n: '07', slug: '07-gateway-apisix', judul: 'Gateway: APISIX', desc: 'satpam depan — host & path menentukan paket diantar ke service mana' },
    { n: '08', slug: '08-secrets-sops-rbac', judul: 'Secrets, SOPS, RBAC', desc: 'base64 bukan enkripsi; amplop bersegel di git; kartu akses API' },
    { n: '09', slug: '09-database-cnpg', judul: 'Database: CNPG', desc: 'Postgres diasuh operator — replika, failover otomatis, backup' },
    { n: '10', slug: '10-monitoring', judul: 'Monitoring & metrics', desc: 'timbangan kilat metrics-server, buku harian Prometheus, kacamata Grafana' },
    { n: '11', slug: '11-multi-node-ha', judul: 'Multi-node & HA', desc: 'nambah rumah (worker), buka cabang kantor RT (master) — dan kenapa otak wajib ganjil' }
  ];
  window.KBK_MODUL = MODUL;

  function chipHTML() {
    var s = window.KBK && window.KBK.status();
    if (!window.KBK || !window.KBK.ada()) return '<span class="chip" title="belum ada kubeconfig">⚪ belum konek</span>';
    if (!s || s.state === 'saved') return '<span class="chip saved" title="kubeconfig tersimpan, belum dites">🟡 belum dites</span>';
    if (s.state === 'ok') return '<span class="chip ok" title="' + window.KBK.esc(s.server) + '">🟢 ' + window.KBK.esc(s.versi || 'terhubung') + '</span>';
    return '<span class="chip bad" title="tes terakhir gagal">🔴 gagal konek</span>';
  }
  window.KBK_CHIP = function () {
    var el = document.getElementById('kbk-chip');
    if (el) el.innerHTML = chipHTML();
  };

  var header =
    '<header class="topbar"><div class="bar">' +
    '<a class="brand" href="' + ROOT + '/index.html">☸ kurikulum-k8s</a>' +
    '<nav><a href="' + ROOT + '/index.html">Kurikulum</a><a href="' + ROOT + '/lab.html">Lab</a></nav>' +
    '<span id="kbk-chip" onclick="location.href=\'' + ROOT + '/lab.html\'"></span>' +
    '</div></header>';
  document.body.insertAdjacentHTML('afterbegin', header);

  /* pager antar modul (hanya di halaman modul/) */
  var file = location.pathname.split('/').pop();
  var idx = -1;
  MODUL.forEach(function (m, i) { if (file === m.slug + '.html') idx = i; });
  if (idx >= 0) {
    var prev = MODUL[idx - 1], next = MODUL[idx + 1];
    var pager = '<div class="pager">' +
      (prev ? '<a href="' + prev.slug + '.html">← ' + prev.n + ' · ' + prev.judul + '</a>' : '<span></span>') +
      (next ? '<a href="' + next.slug + '.html">' + next.n + ' · ' + next.judul + ' →</a>' : '<span></span>') +
      '</div>';
    document.body.insertAdjacentHTML('beforeend', pager);
    /* tombol "tandai selesai" kecil di pager */
    var doneKey = 'kbk.done.' + MODUL[idx].slug;
    var btn = document.createElement('button');
    btn.className = 'btn2';
    btn.style.cssText = 'display:block;margin:0 auto 26px;';
    function labelDone() { btn.textContent = localStorage.getItem(doneKey) ? '✓ selesai — batalkan?' : 'tandai modul ini selesai'; }
    btn.onclick = function () {
      if (localStorage.getItem(doneKey)) localStorage.removeItem(doneKey);
      else localStorage.setItem(doneKey, '1');
      labelDone();
    };
    labelDone();
    document.body.insertBefore(btn, document.body.lastElementChild);
  }

  document.body.insertAdjacentHTML('beforeend',
    '<footer class="kaki">dibangun dari sesi belajar beneran · situs statis tanpa backend — ' +
    'kubeconfig-mu tidak pernah meninggalkan browser ini (localStorage, tombol lupakan ada di Lab)</footer>');

  window.KBK_CHIP();
})();
