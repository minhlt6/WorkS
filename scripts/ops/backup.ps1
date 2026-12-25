<#
.SYNOPSIS
  Sao lưu toàn vẹn PostgreSQL (pg_dump custom format + SHA-256) và kho S3 MinIO cho CrewLink VN.
.PARAMETER OutputRoot
  Thư mục gốc lưu bản sao lưu (mặc định: .\backups).
#>
param(
  [string]$OutputRoot = ".\backups",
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
$Timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$TargetDir = Join-Path $OutputRoot $Timestamp
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
$ResolvedTarget = (Resolve-Path $TargetDir).Path

Write-Host "[CrewLink Backup] Bắt đầu sao lưu vào: $ResolvedTarget"

# 1. PostgreSQL pg_dump (-Fc custom format nén + hỗ trợ pg_restore linh hoạt)
$DumpFile = Join-Path $ResolvedTarget "postgres_$PgDb.dump"
Write-Host "[1/3] Đang trích xuất PostgreSQL ($PgDb) từ container '$PgContainer'..."
docker exec $PgContainer pg_dump -U $PgUser -d $PgDb -Fc -f "/tmp/crewlink_backup.dump"
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump thất bại với mã lỗi $LASTEXITCODE"
}
docker cp "${PgContainer}:/tmp/crewlink_backup.dump" $DumpFile
docker exec $PgContainer rm -f "/tmp/crewlink_backup.dump"

if (!(Test-Path $DumpFile) -or ((Get-Item $DumpFile).Length -eq 0)) {
  throw "Tệp sao lưu PostgreSQL trống hoặc không tồn tại: $DumpFile"
}

$Hash = (Get-FileHash -Path $DumpFile -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -Path "$DumpFile.sha256" -Value "$Hash  postgres_$PgDb.dump" -Encoding UTF8
Write-Host "      -> Đã lưu: $DumpFile (SHA-256: $Hash)"

# 2. MinIO / S3 Buckets mirror
if (-not $SkipS3) {
  Write-Host "[2/3] Đang đồng bộ kho lưu trữ S3 ($PublicBucket & $PrivateBucket)..."
  $S3BackupDir = Join-Path $ResolvedTarget "s3"
  New-Item -ItemType Directory -Force -Path (Join-Path $S3BackupDir $PublicBucket) | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $S3BackupDir $PrivateBucket) | Out-Null

  $DockerHostEndpoint = $S3Endpoint -replace "localhost|127\.0\.0\.1", "host.docker.internal"
  docker run --rm -v "${S3BackupDir}:/backup" minio/mc:latest /bin/sh -c "
    mc alias set target $DockerHostEndpoint $S3AccessKey $S3SecretKey &&
    mc mirror --overwrite target/$PublicBucket /backup/$PublicBucket &&
    mc mirror --overwrite target/$PrivateBucket /backup/$PrivateBucket
  "
  if ($LASTEXITCODE -ne 0) {
    throw "Sao lưu kho S3 thất bại với mã lỗi $LASTEXITCODE"
  }
} else {
  Write-Host "[2/3] Bỏ qua sao lưu S3 (-SkipS3)."
}

# 3. Ghi metadata manifest
Write-Host "[3/3] Ghi manifest sao lưu..."
$Manifest = @{
  timestampUtc = $Timestamp
  database = $PgDb
  dumpFile = "postgres_$PgDb.dump"
  dumpSha256 = $Hash
  publicBucket = $PublicBucket
  privateBucket = $PrivateBucket
  s3Included = (-not [bool]$SkipS3)
} | ConvertTo-Json -Depth 4
Set-Content -Path (Join-Path $ResolvedTarget "manifest.json") -Value $Manifest -Encoding UTF8

Write-Host "[CrewLink Backup] Hoàn tất thành công tại: $ResolvedTarget"
