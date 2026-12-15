#requires -Version 7.0
# Update a complete training archive without replacing the historical corpora.
# Run after generating the model weights, training records and offline report.
[CmdletBinding()]
param([switch]$VerifyTests)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $target = (Get-Item -LiteralPath 'release/Mistvale-Training.zip').FullName
    $required = @(
        'games/mistvale/v12-fortress.js', 'games/mistvale/v12-league.js',
        'games/mistvale/v12-fronts.js', 'games/mistvale/v12-league-weights.js', 'games/mistvale/v12b-policy.js',
        'scripts/mistvale-v12b-runtime.mjs', 'scripts/report-mistvale-v12b.mjs',
        'training/mistvale/q-v12b/duel-test.jsonl', 'training/mistvale/q-v12b/melee-test.jsonl',
        'training/mistvale/q-v12b/README.md'
    )
    foreach ($name in $required) {
        if (!(Test-Path -LiteralPath $name -PathType Leaf)) { throw "Missing input $name" }
    }

    $files = @(
        Get-Item -LiteralPath 'games/mistvale/SUPER-AI.md', 'training/mistvale/README.md',
            'training/mistvale/q-v12/README.md', 'training/mistvale/q-v12x/README.md',
            'scripts/mistvale-free-for-all.mjs', 'scripts/simulate-mistvale.mjs', 'scripts/package-mistvale-v12b.ps1',
            'tests/mistvale-ffa.test.mjs', 'tests/mistvale-fortress.test.mjs', 'release/Mistvale-V12.2.html'
        Get-ChildItem -LiteralPath 'games/mistvale' -Filter 'v12*.js' -File
        Get-ChildItem -LiteralPath 'scripts' -Filter '*mistvale-v12*.mjs' -File
        Get-ChildItem -LiteralPath 'tests' -Filter 'mistvale-q-v12*.test.mjs' -File |
            Where-Object { $_.Name -notmatch '-(ui|browser)([.-])' }
        Get-ChildItem -LiteralPath 'training/mistvale/q-v12b' -Recurse -File
    )
    $entries = @{}
    foreach ($f in $files) {
        $name = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\','/')
        $entries.Add($name, $f.FullName)
    }
    $scratch = Join-Path $root ('test-results-mistvale/pack-v12b-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $scratch | Out-Null
    $entries['README.md'] = Join-Path $scratch 'README.md'
    $readme = [IO.File]::ReadAllText($entries['games/mistvale/SUPER-AI.md'])
    [IO.File]::WriteAllText($entries['README.md'], $readme.Replace('../../training/mistvale/', 'training/mistvale/'))

    $candidate = Join-Path $scratch 'Mistvale-Training.zip'
    Copy-Item -LiteralPath $target -Destination $candidate
    $archive = [IO.Compression.ZipFile]::Open($candidate, 'Update')
    try {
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
            node scripts/replay-mistvale-v12b.mjs 111100000 1
            if ($LASTEXITCODE) { throw 'Extracted replay failed' }
            node scripts/report-mistvale-v12b.mjs --verify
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
