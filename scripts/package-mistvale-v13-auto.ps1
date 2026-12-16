#requires -Version 7.0
[CmdletBinding()]
param([ValidatePattern('^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$')][string]$Name='main')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $snapshot=Join-Path $root ('test-results-mistvale/auto-pack-'+[Guid]::NewGuid().ToString('N'))
    $src=Join-Path $snapshot 'src'
    node scripts/snapshot-mistvale-v13-auto.mjs $Name $src
    if ($LASTEXITCODE) { throw 'Snapshot failed' }
    $dest=Join-Path $root "release/Mistvale-Auto-$Name-Training.zip"
    $temp=Join-Path $snapshot 'training.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($src,$temp)
    $unpack=Join-Path $snapshot 'unpack'
    [IO.Compression.ZipFile]::ExtractToDirectory($temp,$unpack)
    Push-Location -LiteralPath $unpack
    try{
        node scripts/train-mistvale-v13-auto.mjs --name $Name --verify
        if ($LASTEXITCODE) { throw 'Snapshot verification failed' }
    } finally { Pop-Location }
    if(Test-Path -LiteralPath $dest){
        [IO.File]::Replace($temp,$dest,(Join-Path $snapshot 'previous.zip'))
    }else{[IO.File]::Move($temp,$dest)}
    Write-Output "Verified $dest"
} finally { Pop-Location }
