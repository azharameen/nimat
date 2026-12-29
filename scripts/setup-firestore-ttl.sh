#!/usr/bin/env bash
set -euo pipefail

# Idempotently enable Firestore TTL on `expireAt` for server-managed TV pairing collections.
# Usage:
#   ./scripts/setup-firestore-ttl.sh              # applies to both dev and prod databases in nimat-ai
#   PROJECT_ID=nimat-ai ./scripts/setup-firestore-ttl.sh

PROJECT_ID="${PROJECT_ID:-nimat-ai}"
DEV_DB="${DEV_DB:-ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438}"
PROD_DB="${PROD_DB:-(default)}"

for DB in "$DEV_DB" "$PROD_DB"; do
  for COLLECTION in tv_pairings tv_pairing_codes; do
    echo "Enabling Firestore TTL on ${COLLECTION}.expireAt in ${PROJECT_ID}/${DB}..."
    gcloud firestore fields ttls update expireAt \
      --collection-group="${COLLECTION}" \
      --enable-ttl \
      --project="${PROJECT_ID}" \
      --database="${DB}" \
      --quiet
  done
done

echo "Firestore TTL policies configured."
