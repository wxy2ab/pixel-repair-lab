#requires -Version 7.0
# Extend the V12.3 training archive without overwriting past model assets.
# Run after generating the model weights, training records and offline report.
[CmdletBinding()]
param([switch]$VerifyTests)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $target = (Get-Item -LiteralPath 'release/Mistvale-Training.zip').FullName
    $required = @(
        'games/mistvale/v12-balance.js', 'games/mistvale/v12-tide.js', 'games/mistvale/v12-triad.js',
        'games/mistvale/v12-shoal.js', 'games/mistvale/v12-dusk.js', 'games/mistvale/v12d-weights.js', 'games/mistvale/v12d-policy.js',
        'scripts/mistvale-v12d-runtime.mjs', 'scripts/mistvale-v12d-maps.mjs', 'scripts/report-mistvale-v12d.mjs',
        'training/mistvale/q-v12d/test.jsonl', 'training/mistvale/q-v12d/baseline.jsonl',
        'training/mistvale/q-v12d/README.md'
    )
    foreach ($name in $required) {
        if (!(Test-Path -LiteralPath $name -PathType Leaf)) { throw "Missing input $name" }
    }

    $files = @(
        Get-Item -LiteralPath 'games/mistvale/SUPER-AI.md', 'training/mistvale/README.md',
            'scripts/simulate-mistvale.mjs', 'scripts/package-mistvale-v12d.ps1', 'release/Mistvale-V12.4.html',
            'games/mistvale/v12d-policy.js', 'games/mistvale/v12d-weights.js', 'tests/mistvale-dusk.test.mjs', 'tests/mistvale-shoal.test.mjs'
        Get-ChildItem -LiteralPath 'games/mistvale' -Filter 'v12-*.js' -File
        Get-ChildItem -LiteralPath 'scripts' -Filter '*mistvale-v12d*.mjs' -File
        Get-ChildItem -LiteralPath 'tests' -Filter 'mistvale-q-v12d*.test.mjs' -File |
            Where-Object { $_.Name -notmatch '-(ui|browser)([.-])' }
        Get-ChildItem -LiteralPath 'training/mistvale/q-v12d' -Recurse -File
    )
    $entries = @{}
    foreach ($f in $files) {
        $name = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\','/')
        $entries.Add($name, $f.FullName)
    }
    $scratch = Join-Path $root ('test-results-mistvale/pack-v12d-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $scratch | Out-Null
    $entries['README.md'] = Join-Path $scratch 'README.md'
    $readme = [IO.File]::ReadAllText($entries['games/mistvale/SUPER-AI.md'])
    [IO.File]::WriteAllText($entries['README.md'], $readme.Replace('../../training/mistvale/', 'training/mistvale/'))

    $candidate = Join-Path $scratch 'Mistvale-Training.zip'
    Copy-Item -LiteralPath $target -Destination $candidate
    $archive = [IO.Compression.ZipFile]::Open($candidate, 'Update')
    try {
        foreach ($name in @('games/mistvale/v12c-policy.js', 'training/mistvale/q-v12c/test.jsonl',
            'scripts/report-mistvale-v12c.mjs', 'release/Mistvale-V12.3.html')) {
            if (!$archive.GetEntry($name)) { throw "Missing V12.3 archive entry $name" }
        }
        foreach ($name in $entries.Keys) {
            $old = $archive.GetEntry($name)
            if ($old) { $old.Delete() }
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $archive, $entries[$name], $name, [IO.Compression.CompressionLevel]::Optimal)
        }
    } finally {
        $archive.Dispose()
    }

    $unpack = Join-Path $scratch 'unpack'
    [IO.Compression.ZipFile]::ExtractToDirectory($candidate, $unpack)
    foreach ($name in $entries.Keys) {
        $expected = (Get-FileHash -LiteralPath $entries[$name] -Algorithm SHA256).Hash
        $actual = (Get-FileHash -LiteralPath (Join-Path $unpack $name) -Algorithm SHA256).Hash
        if ($expected -ne $actual) { throw "Extracted file mismatch $name" }
    }
    Write-Output "Verified $($entries.Count) extracted files in $unpack"
    if ($VerifyTests) {
        Push-Location -LiteralPath $unpack
        try {
            $tests = @($entries.Keys | Where-Object { $_ -like 'tests/*.test.mjs' } | Sort-Object)
            node --test --test-concurrency=2 @tests
            if ($LASTEXITCODE) { throw 'Extracted test failure' }
            node scripts/report-mistvale-v12c.mjs --verify
            if ($LASTEXITCODE) { throw 'Historical V12.3 report failed verification' }
            node scripts/report-mistvale-v12d.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted report does not match test records' }
        } finally {
            Pop-Location
        }
    }

    # Keep the original archive until extraction and all checks have succeeded.
    $hash = (Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash
    [IO.File]::Replace($candidate, $target, (Join-Path $scratch 'previous.zip'))
    if ($hash -ne (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash) {
        throw "Replaced archive hash mismatch. Backup in $scratch"
    }
    Get-Item -LiteralPath $target | Select-Object FullName, Length, LastWriteTime
} finally {
    Pop-Location
}
