#!/usr/bin/env bash
# Cetak kubeconfig BER-TOKEN untuk ditempel ke halaman Lab (browser).
# Prasyarat: belajar-ro.yaml sudah di-apply, kubectl-mu bisa akses cluster.
#
#   ./buat-kubeconfig.sh                          # server default https://127.0.0.1:6443 (tunnel)
#   ./buat-kubeconfig.sh https://<ip-cluster>:6443   # atau tunjuk server sendiri
#
# CATATAN: hasilnya untuk BROWSER (trust CA ikut OS). Kalau mau dipakai kubectl
# juga, tambahkan certificate-authority-data sendiri. JANGAN commit hasilnya.
set -euo pipefail

SERVER="${1:-https://127.0.0.1:6443}"
NS=kube-system
SECRET=belajar-ro-token

TOKEN=$(kubectl -n "$NS" get secret "$SECRET" -o jsonpath='{.data.token}' | base64 -d)
[ -n "$TOKEN" ] || { echo "token kosong — belajar-ro.yaml sudah di-apply?" >&2; exit 1; }

cat <<EOF
apiVersion: v1
kind: Config
clusters:
  - name: belajar
    cluster:
      server: $SERVER
users:
  - name: belajar-ro
    user:
      token: $TOKEN
contexts:
  - name: belajar-ro@belajar
    context:
      cluster: belajar
      user: belajar-ro
current-context: belajar-ro@belajar
EOF
