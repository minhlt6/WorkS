#!/usr/bin/env bash
set -euo pipefail

OUTPUT_ROOT="${1:-./backups}"
PG_CONTAINER="${PG_CONTAINER:-crewlink-postgres}"
PG_USER="${POSTGRES_USER:-crewlink}"
PG_DB="${POSTGRES_DB:-crewlink_db}"
S3_URL="${S3_PUBLIC_ENDPOINT:-${S3_ENDPOINT:-http://127.0.0.1:9000}}"
S3_KEY="${S3_ACCESS_KEY:-minioadmin}"
S3_SECRET="${S3_SECRET_KEY:-minioadmin123}"
PUBLIC_BUCKET="${S3_PUBLIC_BUCKET:-crewlink-public-media}"
PRIVATE_BUCKET="${S3_PRIVATE_BUCKET:-crewlink-private-vault}"
SKIP_S3="${SKIP_S3:-false}"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_DIR="${OUTPUT_ROOT}/${TIMESTAMP}"
mkdir -p "${TARGET_DIR}"
RESOLVED_TARGET="$(cd "${TARGET_DIR}" && pwd)"

echo "[CrewLink Backup] Starting backup into ${RESOLVED_TARGET}"

DUMP_FILE="${RESOLVED_TARGET}/postgres_${PG_DB}.dump"
echo "[1/3] Dumping PostgreSQL (${PG_DB}) from container ${PG_CONTAINER}..."
docker exec "${PG_CONTAINER}" pg_dump -U "${PG_USER}" -d "${PG_DB}" -Fc -f /tmp/crewlink_backup.dump
docker cp "${PG_CONTAINER}:/tmp/crewlink_backup.dump" "${DUMP_FILE}"
docker exec "${PG_CONTAINER}" rm -f /tmp/crewlink_backup.dump

if [[ ! -s "${DUMP_FILE}" ]]; then
  echo "ERROR: PostgreSQL dump file is empty: ${DUMP_FILE}" >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  HASH="$(sha256sum "${DUMP_FILE}" | awk '{print $1}')"
else
  HASH="$(shasum -a 256 "${DUMP_FILE}" | awk '{print $1}')"
fi
echo "${HASH}  postgres_${PG_DB}.dump" > "${DUMP_FILE}.sha256"
echo "      -> Saved ${DUMP_FILE} (SHA-256: ${HASH})"

if [[ "${SKIP_S3}" != "true" ]]; then
  echo "[2/3] Mirroring S3 buckets (${PUBLIC_BUCKET}, ${PRIVATE_BUCKET})..."
  mkdir -p "${RESOLVED_TARGET}/s3/${PUBLIC_BUCKET}" "${RESOLVED_TARGET}/s3/${PRIVATE_BUCKET}"
  docker run --rm --network host -v "${RESOLVED_TARGET}/s3:/backup" minio/mc:latest /bin/sh -c "
    mc alias set target ${S3_URL} ${S3_KEY} ${S3_SECRET} &&
    mc mirror --overwrite target/${PUBLIC_BUCKET} /backup/${PUBLIC_BUCKET} &&
    mc mirror --overwrite target/${PRIVATE_BUCKET} /backup/${PRIVATE_BUCKET}
  "
else
  echo "[2/3] Skipping S3 mirror (SKIP_S3=true)."
fi

echo "[3/3] Writing manifest.json..."
cat > "${RESOLVED_TARGET}/manifest.json" <<EOF
{
  "timestampUtc": "${TIMESTAMP}",
  "database": "${PG_DB}",
  "dumpFile": "postgres_${PG_DB}.dump",
  "dumpSha256": "${HASH}",
  "publicBucket": "${PUBLIC_BUCKET}",
  "privateBucket": "${PRIVATE_BUCKET}",
  "s3Included": $( [[ "${SKIP_S3}" != "true" ]] && echo "true" || echo "false" )
}
EOF

echo "[CrewLink Backup] Completed successfully: ${RESOLVED_TARGET}"
