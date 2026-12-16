#requires -Version 7.0
# Rebuild the two offline archives without removing earlier training history.
[CmdletBinding()]
param([switch]$VerifyTests)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $backup = Join-Path $root ('test-results-mistvale/v13-pack-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $backup | Out-Null
    $source = Join-Path $root 'games/mistvale'
    $files = @(
        Get-Item 'games/mistvale/SUPER-AI.md','games/mistvale/art/crest.svg','training/mistvale/README.md',
            'scripts/simulate-mistvale.mjs','scripts/package-mistvale-v13.ps1','release/Mistvale-V13.html'
        Get-ChildItem games/mistvale -File -Filter 'v13-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v131-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v132-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v133-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v134-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v135-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v136-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v137-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v138-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v139-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v1310-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v1311-*.js'
        Get-ChildItem games/mistvale -File -Filter 'v1312-*.js'
        Get-Item release/Mistvale-V13.1.html
        if (Test-Path -LiteralPath 'release/Mistvale-V13.2.html' -PathType Leaf) {
            Get-Item -LiteralPath 'release/Mistvale-V13.2.html'
        }
        if (Test-Path -LiteralPath 'release/Mistvale-V13.3.html' -PathType Leaf) {
            Get-Item -LiteralPath 'release/Mistvale-V13.3.html'
        }
        Get-Item -LiteralPath 'release/Mistvale-V13.4.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.5.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.6.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.7.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.8.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.9.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.10.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.11.html'
        Get-Item -LiteralPath 'release/Mistvale-V13.12.html'
        Get-ChildItem scripts -File -Filter '*mistvale-v13*.mjs'
        Get-ChildItem tests -File -Filter 'mistvale-v13*.test.mjs' | Where-Object Name -NotMatch 'ui\.test'
        Get-ChildItem training/mistvale/q-v13 -File -Recurse
        Get-ChildItem training/mistvale/q-v131 -File -Recurse
        Get-ChildItem training/mistvale/q-v132 -File -Recurse
        Get-ChildItem training/mistvale/q-v133 -File -Recurse
        Get-ChildItem training/mistvale/q-v134 -File -Recurse
        Get-ChildItem training/mistvale/q-v135 -File -Recurse
        Get-ChildItem training/mistvale/q-v136 -File -Recurse
        Get-ChildItem training/mistvale/q-v137 -File -Recurse
        Get-ChildItem training/mistvale/q-v138 -File -Recurse
        Get-ChildItem training/mistvale/q-v139 -File -Recurse
        Get-ChildItem training/mistvale/q-v1310 -File -Recurse
        Get-ChildItem training/mistvale/q-v1311 -File -Recurse
        Get-ChildItem training/mistvale/q-v1312 -File -Recurse
    )
    $entries = @{}
    foreach ($f in $files) {
        $key = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\','/')
        $entries.Add($key,$f.FullName)
    }
    $archive = (Get-Item release/Mistvale-Training.zip).FullName
    $candidate = Join-Path $backup 'Mistvale-Training.zip'
    $entries['README.md'] = Join-Path $backup 'README.md'
    $intro = [IO.File]::ReadAllText($entries['games/mistvale/SUPER-AI.md'])
    [IO.File]::WriteAllText($entries['README.md'],$intro.Replace('../../training/mistvale/','training/mistvale/'))
    Copy-Item -LiteralPath $archive -Destination $candidate
    $zip = [IO.Compression.ZipFile]::Open($candidate,'Update')
    try {
        foreach ($name in @('games/mistvale/v12d-policy.js','training/mistvale/q-v12d/test-multi.jsonl',
            'scripts/mistvale-free-for-all.mjs','scripts/mistvale-v12d-runtime.mjs')) {
            if (!$zip.GetEntry($name)) { throw "Missing prior dependency $name" }
        }
        foreach ($name in $entries.Keys) {
            $old = $zip.GetEntry($name)
            if ($old) { $old.Delete() }
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$entries[$name],$name)
        }
    } finally { $zip.Dispose() }
    $unpack = Join-Path $backup 'unpack'
    [IO.Compression.ZipFile]::ExtractToDirectory($candidate,$unpack)
    foreach ($name in $entries.Keys) {
        $actual = Get-FileHash -LiteralPath (Join-Path $unpack $name)
        $expected = Get-FileHash -LiteralPath $entries[$name]
        if ($actual.Hash -ne $expected.Hash) { throw "Archive mismatch $name" }
    }
    if ($VerifyTests) {
        Push-Location -LiteralPath $unpack
        try {
            $tests = @($entries.Keys | Where-Object { $_ -like 'tests/*.test.mjs' } | Sort-Object)
            node --test --test-concurrency=2 @tests
            if ($LASTEXITCODE) { throw 'Extracted tests failed' }
            node scripts/arena-mistvale-v13.mjs summary test --verify
            if ($LASTEXITCODE) { throw 'Extracted evaluation failed' }
            node scripts/audit-mistvale-v13.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted data audit failed' }
            node scripts/report-mistvale-v13.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted report failed' }
            node scripts/arena-mistvale-v131.mjs summary test --reference --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.0 reference failed' }
            node scripts/arena-mistvale-v131.mjs summary test --paired --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.1 evaluation failed' }
            node scripts/challenge-mistvale-v131.mjs summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.1 duel challenge failed' }
            node scripts/audit-mistvale-v131.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.1 data verification failed' }
            node scripts/diagnose-mistvale-v131.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.1 diagnostics failed' }
            node scripts/report-mistvale-v131.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.1 report failed' }
            node scripts/train-mistvale-v132.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.2 selector failed' }
            node scripts/arena-mistvale-v132.mjs confirm final 72 8 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.2 confirmation failed' }
            node scripts/audit-mistvale-v132.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.2 audit failed' }
            node scripts/report-mistvale-v132.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.2 report failed' }
            node scripts/diagnose-mistvale-v133.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.2 replay diagnosis failed' }
            node scripts/train-mistvale-v133-response.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 response verification failed' }
            node scripts/train-mistvale-v133.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 training verification failed' }
            node scripts/select-mistvale-v133.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 model selection failed' }
            node scripts/ablate-mistvale-v133.mjs --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 comparison failed' }
            node scripts/ablate-mistvale-v133.mjs --test-panel --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 held-out comparison failed' }
            node scripts/arena-mistvale-v133.mjs test final 72 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 evaluation failed' }
            node scripts/arena-mistvale-v133.mjs head final 36 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 direct evaluation failed' }
            node scripts/audit-mistvale-v133.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 audit failed' }
            node scripts/report-mistvale-v133.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.3 report failed' }
            node scripts/diagnose-mistvale-v134.mjs 3 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 diagnosis failed' }
            node scripts/diagnose-mistvale-v134-duel.mjs 2 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 duel diagnosis failed' }
            node scripts/train-mistvale-v134-duel.mjs cohort,academy,blend 2 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted recruitment tests failed' }
            node scripts/train-mistvale-v134-duel.mjs base,prior,academy,blend 2 --pair --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 duel trials failed' }
            node scripts/select-mistvale-v134-duel.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 duel selection failed' }
            node scripts/trial-mistvale-v134-aid.mjs --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 aid trial failed' }
            node scripts/train-mistvale-v134.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 training verification failed' }
            node scripts/trial-mistvale-v134-logistics.mjs relief 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 reinforcement trials failed' }
            node scripts/trial-mistvale-v134-logistics.mjs arsenal 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 equipment trials failed' }
            node scripts/verify-mistvale-v134-extension.mjs fund,ember 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 extension check failed' }
            node scripts/control-mistvale-v134.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'V13.4 control replays failed verification' }
            node scripts/trace-mistvale-v134.mjs --summary --verify
            if ($LASTEXITCODE) { throw 'V13.4 case study verification failed' }
            node scripts/audit-mistvale-v134.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 audit failed' }
            foreach ($panel in 'head','replay','war','confirm','transfer') {
                node scripts/arena-mistvale-v134-ember.mjs $panel 1 --summary --verify
                if ($LASTEXITCODE) { throw "V13.4 equipment replication failed for $panel" }
            }
            node scripts/audit-mistvale-v134-ember.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 equipment audit failed' }
            node scripts/report-mistvale-v134.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.4 report failed' }
            node scripts/diagnose-mistvale-v135.mjs 4 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 timeout diagnosis failed' }
            node scripts/diagnose-mistvale-v135-races.mjs 4 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction diagnosis failed' }
            node scripts/replay-mistvale-v135-races.mjs 4 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction counterfactuals failed' }
            node scripts/train-mistvale-v135-races.mjs train base,delay,supply 4 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction training failed' }
            node scripts/select-mistvale-v135-races.mjs --candidate --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction candidate failed' }
            node scripts/train-mistvale-v135-races.mjs confirm base,best 4 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction validation failed' }
            node scripts/select-mistvale-v135-races.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 faction policy failed' }
            node scripts/train-mistvale-v135-race-tide.mjs train front,magic,bow 5 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin draft failed' }
            node scripts/select-mistvale-v135-race-tide.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin selection failed' }
            node scripts/train-mistvale-v135.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 model failed' }
            node scripts/probe-mistvale-v135.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 terrain and faction controls failed' }
            foreach ($group in 'train','confirm') {
                node scripts/trial-mistvale-v135-cohort.mjs $group 1 --summary --verify
                if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin reserve trial failed' }
            }
            node scripts/select-mistvale-v135-cohort.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin reserve choice failed' }
            node scripts/verify-mistvale-v135-coast.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin reserve validation failed' }
            node scripts/assess-mistvale-v135-air.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 mobile opening validation failed' }
            node scripts/select-mistvale-v135-cohort.mjs --validate --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 coastal challenger failed' }
            node scripts/verify-mistvale-v135-coast.mjs 1 --test --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 Tidekin holdout failed' }
            node scripts/audit-mistvale-v135.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 pairings failed' }
            node scripts/outcomes-mistvale-v135.mjs 5 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 recovered games failed' }
            node scripts/report-mistvale-v135.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.5 report failed' }
            node scripts/iterate-mistvale-v136.mjs --passes 2 --archive --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 search, replays or training failed' }
            node scripts/study-mistvale-v136.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 search analysis failed' }
            foreach ($group in 'camp','league') {
                node scripts/frames-mistvale-v136.mjs $group 1 --summary --verify
                if ($LASTEXITCODE) { throw 'Extracted V13.6 observations failed' }
            }
            node scripts/select-mistvale-v136.mjs 2 --publish --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 selection failed' }
            node scripts/refine-mistvale-v136.mjs 2 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 timeout analysis failed' }
            node scripts/replay-mistvale-v136.mjs replay 2 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 timeout replays failed' }
            node scripts/direct-mistvale-v136.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 direct matches failed' }
            node scripts/window-mistvale-v136.mjs 1 --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6b training failed' }
            node scripts/select-window-mistvale-v136.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6b late intervention selection failed' }
            node scripts/confirm-mistvale-v136.mjs --summary --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6b confirmation failed' }
            node scripts/audit-mistvale-v136.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 pairings failed' }
            node scripts/report-mistvale-v136.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.6 report failed' }
            node scripts/iterate-mistvale-v137.mjs 1 --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.7 samples, fit, evaluation or report failed' }
            node scripts/iterate-mistvale-v138.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.8 data, training, evaluation or report failed' }
            node scripts/iterate-mistvale-v139.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.9 training, replay or evaluation failed' }
            node scripts/iterate-mistvale-v1310.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.10 training, drills or evaluation failed' }
            node scripts/iterate-mistvale-v1311.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.11 training or evaluation failed' }
            node scripts/iterate-mistvale-v1312.mjs --verify
            if ($LASTEXITCODE) { throw 'Extracted V13.12 training or evaluation failed' }
        } finally { Pop-Location }
    }
    $game = (Get-Item release/Mistvale.zip).FullName
    $bundle = Join-Path $backup 'Mistvale.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($source,$bundle,[IO.Compression.CompressionLevel]::Optimal,$true)
    $dir = Join-Path $backup 'game'
    [IO.Compression.ZipFile]::ExtractToDirectory($bundle,$dir)
    foreach ($f in Get-ChildItem -LiteralPath $source -File -Recurse) {
        $rel = [IO.Path]::GetRelativePath($source,$f.FullName)
        $actual = Get-FileHash -LiteralPath (Join-Path $dir 'mistvale' $rel)
        if ($actual.Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash) { throw "Game mismatch $rel" }
    }
    [IO.File]::Replace($candidate,$archive,(Join-Path $backup 'previous-training.zip'))
    [IO.File]::Replace($bundle,$game,(Join-Path $backup 'previous-game.zip'))
    foreach ($d in @('dist/games/mistvale','dist-standalone/games/mistvale')) {
        if (Test-Path -LiteralPath $d -PathType Container) {
            Copy-Item -Path 'games/mistvale/v13-*.js','games/mistvale/v131-*.js','games/mistvale/v132-*.js','games/mistvale/v133-*.js','games/mistvale/v134-*.js','games/mistvale/v135-*.js','games/mistvale/v136-*.js','games/mistvale/v137-*.js','games/mistvale/v138-*.js','games/mistvale/game.js','games/mistvale/index.html',
                'games/mistvale/v139-*.js','games/mistvale/v1310-*.js','games/mistvale/v1311-*.js','games/mistvale/v1312-*.js','games/mistvale/game.css','games/mistvale/SUPER-AI.md' -Destination $d
        }
    }
    Write-Output "Verified $($entries.Count) training entries. Backups in $backup"
} finally { Pop-Location }
