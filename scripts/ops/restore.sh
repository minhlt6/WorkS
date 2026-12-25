#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <backup_directory>" >&2
  exit 1
fi

BACKUP_DIR="$(cd "$1" && pwd)"
PG_CONTAINER="${PG_CONTAINER:-crewlink-postgres}"
PG_USER="${POSTGRES_USER:-crewlink}"
PG_DB="${POSTGRES_DB:-crewlink_db}"
S3_URL="${S3_PUBLIC_ENDPOINT:-${S3_ENDPOINT:-http://127.0.0.1:9000}}"
S3_KEY="${S3_ACCESS_KEY:-minioadmin}"
S3_SECRET="${S3_SECRET_KEY:-minioadmin123}"
PUBLIC_BUCKET="${S3_PUBLIC_BUCKET:-crewlink-public-media}"
PRIVATE_BUCKET="${S3_PRIVATE_BUCKET:-crewlink-private-vault}"
SKIP_S3="${SKIP_S3:-false}"

DUMP_FILE="${BACKUP_DIR}/postgres_${PG_DB}.dump"
SHA_FILE="${DUMP_FILE}.sha256"

if [[ ! -f "${DUMP_FILE}" ]]; then
  echo "ERROR: Dump file not found: ${DUMP_FILE}" >&2
  exit 1
fi

if [[ -f "${SHA_FILE}" ]]; then
  EXPECTED="$(awk '{print $1}' "${SHA_FILE}")"
  if command -v sha256sum >/dev/null 2>&1; then
    ACTUAL="$(sha256sum "${DUMP_FILE}" | awk '{print $1}')"
  else
    ACTUAL="$(shasum -a 256 "${DUMP_FILE}" | awk '{print $1}')"
  fi
  if [[ "${EXPECTED}" != "${ACTUAL}" ]]; then
    echo "ERROR: SHA-256 mismatch! Expected ${EXPECTED}, got ${ACTUAL}" >&2
    exit 1
  fi
  echo "[1/2] SHA-256 checksum verified (${ACTUAL})."
fi

echo "[1/2] Restoring PostgreSQL (${PG_DB}) into container ${PG_CONTAINER}..."
docker cp "${DUMP_FILE}" "${PG_CONTAINER}:/tmp/crewlink_restore.dump"
docker exec "${PG_CONTAINER}" pg_restore -U "${PG_USER}" -d "${PG_DB}" --clean --if-exists --no-owner --no-privileges /tmp/crewlink_restore.dump
docker exec "${PG_CONTAINER}" rm -f /tmp/crewlink_restore.dump

if [[ "${SKIP_S3}" != "true" && -d "${BACKUP_DIR}/s3" ]]; then
  echo "[2/2] Restoring S3 buckets (${PUBLIC_BUCKET}, ${PRIVATE_BUCKET})..."
  docker run --rm --network host -v "${BACKUP_DIR}/s3:/backup" minio/mc:latest /bin/sh -c "
    mc alias set target ${S3_URL} ${S3_KEY} ${S3_SECRET} &&
    mc mb --ignore-existing target/${PUBLIC_BUCKET} &&
    mc mb --ignore-existing target/${PRIVATE_BUCKET} &&
    mc mirror --overwrite /backup/${PUBLIC_BUCKET} target/${PUBLIC_BUCKET} &&
    mc mirror --overwrite /backup/${PRIVATE_BUCKET} target/${PRIVATE_BUCKET}
  "
else
  echo "[2/2] Skipping S3 restore."
fi

echo "[CrewLink Restore] Restore completed successfully from ${BACKUP_DIR}"
