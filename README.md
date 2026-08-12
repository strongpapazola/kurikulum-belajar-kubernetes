# kurikulum-belajar-kubernetes ☸

Kurikulum Kubernetes berbahasa manusia — 11 modul dari nol sampai GitOps —
dengan **lab hidup**: tombol di tiap modul benar-benar bertanya ke cluster-mu
sendiri, langsung dari browser (`fetch()` → API Kubernetes).

**Privasi by design:** situs 100% statis (tanpa backend, tanpa telemetri).
Kubeconfig ditempel di halaman Lab dan disimpan **hanya di localStorage
browser** — tidak pernah dikirim ke mana pun, dihapus satu klik.

## Struktur

```
index.html            etalase kurikulum (+ progres per modul, localStorage)
lab.html              kelola kubeconfig + 17 panel jelajah (read-only)
modul/01..11-*.html   materi: pod, storage, helm, flux, gateway, secrets, cnpg, monitoring, multi-node
assets/kube.js        parse kubeconfig, simpan localStorage, klien fetch + diagnosis error
assets/labs.js        registry lab (GET-only: nodes, pvc, helmreleases, top pods, ...)
cluster-setup/        resep membuka 3 tembok browser: token RBAC, CORS k3s, trust CA
```

## Jalankan lokal

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Deploy ke GitHub Pages

1. Push repo ini ke GitHub.
2. **Settings → Pages → Source: GitHub Actions** — workflow
   `.github/workflows/pages.yml` sudah disertakan (deploy statis tiap push ke `main`).
3. Situs hidup di `https://USERNAME.github.io/kurikulum-belajar-kubernetes/`.

## Konek ke cluster beneran

Browser punya 3 tembok (client-cert tak bisa dipakai `fetch()`, CORS, trust TLS).
Resep membukanya — token read-only `belajar-ro`, `cors-allowed-origins` di k3s,
import `server-ca.crt` — lengkap di [`cluster-setup/README.md`](cluster-setup/README.md).

Kalau semua siap: buka **Lab**, tempel kubeconfig ber-token, tekan *simpan & tes* —
chip di pojok kanan atas jadi 🟢 dan semua tombol lab menyala.

> Lab hanya melakukan `GET` (read-only), dan RBAC-nya sengaja tidak boleh membaca
> Secret — malah dipamerkan sebagai demo 403 di modul 08.
