<#
.SYNOPSIS
  Khôi phục toàn vẹn PostgreSQL (kiểm tra SHA-256 trước khi pg_restore) và kho S3 MinIO cho CrewLink VN.
.PARAMETER BackupDir
  Đường dẫn tới thư mục bản sao lưu (ví dụ: .\backups\20261226T003000Z).
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$BackupDir,
  [string]$PgContainer = "crewlink-postgres",
  [string]$PgUser = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "crewlink" }),
  [string]$PgDb = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "crewlink_db" }),
  [string]$S3Endpoint = $(if ($env:S3_PUBLIC_ENDPOINT) { $env:S3_PUBLIC_ENDPOINT } elseif ($env:S3_ENDPOINT) { $env:S3_ENDPOINT } else { "http://localhost:9000" }),
  [string]$S3AccessKey = $(if ($env:S3_ACCESS_KEY) { $env:S3_ACCESS_KEY } else { "minioadmin" }),
  [string]$S3SecretKey = $(if ($env:S3_SECRET_KEY) { $env:S3_SECRET_KEY } else { "minioadmin123" }),
  [string]$PublicBucket = $(if ($env:S3_PUBLIC_BUCKET) { $env:S3_PUBLIC_BUCKET } else { "crewlink-public-media" }),
  [string]$PrivateBucket = $(if ($env:S3_PRIVATE_BUCKET) { $env:S3_PRIVATE_BUCKET } else { "crewlink-private-vault" }),
  [switch]$SkipS3
)

$ErrorActionPreference = "Stop"
$ResolvedBackup = (Resolve-Path $BackupDir).Path
$DumpFile = Join-Path $ResolvedBackup "postgres_$PgDb.dump"
$ShaFile = "$DumpFile.sha256"

if (!(Test-Path $DumpFile)) {
  throw "Không tìm thấy tệp dump PostgreSQL tại: $DumpFile"
}

if (Test-Path $ShaFile) {
  $ExpectedHash = ((Get-Content $ShaFile -Raw).Trim() -split "\s+")[0].ToLowerInvariant()
  $ActualHash = (Get-FileHash -Path $DumpFile -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($ExpectedHash -ne $ActualHash) {
    throw "Kiểm tra toàn vẹn SHA-256 THẤT BẠI! Mong đợi: $ExpectedHash, Thực tế: $ActualHash"
  }
  Write-Host "[1/2] Xác thực chữ ký toàn vẹn SHA-256 hợp lệ ($ActualHash)."
}

Write-Host "[1/2] Đang khôi phục PostgreSQL ($PgDb) vào container '$PgContainer'..."
docker cp $DumpFile "${PgContainer}:/tmp/crewlink_restore.dump"
docker exec $PgContainer pg_restore -U $PgUser -d $PgDb --clean --if-exists --no-owner --no-privileges "/tmp/crewlink_restore.dump"
$RestoreExit = $LASTEXITCODE
docker exec $PgContainer rm -f "/tmp/crewlink_restore.dump"
if ($RestoreExit -ne 0) {
  throw "pg_restore thất bại với mã lỗi $RestoreExit"
}

$S3BackupDir = Join-Path $ResolvedBackup "s3"
if ((-not $SkipS3) -and (Test-Path $S3BackupDir)) {
  Write-Host "[2/2] Đang khôi phục dữ liệu kho S3 ($PublicBucket & $PrivateBucket)..."
  $DockerHostEndpoint = $S3Endpoint -replace "localhost|127\.0\.0\.1", "host.docker.internal"
  docker run --rm -v "${S3BackupDir}:/backup" minio/mc:latest /bin/sh -c "
    mc alias set target $DockerHostEndpoint $S3AccessKey $S3SecretKey &&
    mc mb --ignore-existing target/$PublicBucket &&
    mc mb --ignore-existing target/$PrivateBucket &&
    mc mirror --overwrite /backup/$PublicBucket target/$PublicBucket &&
    mc mirror --overwrite /backup/$PrivateBucket target/$PrivateBucket
  "
  if ($LASTEXITCODE -ne 0) {
    throw "Khôi phục kho S3 thất bại với mã lỗi $LASTEXITCODE"
  }
} else {
  Write-Host "[2/2] Bỏ qua khôi phục S3."
}

Write-Host "[CrewLink Restore] Đã khôi phục hệ thống thành công từ bản sao lưu: $ResolvedBackup"
