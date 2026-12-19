import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {roles} from './mistvale-evolution-inlet-warden-queue.mjs'

// Hold native process handles across polls, even after a PID disappears.
// A supervisor restart loses those handles, so missing originals fail closed.
const program=String.raw`
$ErrorActionPreference='Stop'
$pins=@{}
$names=@('${roles.map(r=>r.script).join("','")}')
while ([Console]::ReadLine() -eq 'inspect') {
  $trusted=$true
  $nodes=@()
  foreach ($row in Get-CimInstance Win32_Process -Filter 'Name="node.exe"') {
    if (!$row.CommandLine) { $trusted=$false; continue }
    $matchesTarget=$false
    foreach ($name in $names) {
      if ($row.CommandLine.ToLowerInvariant().Contains($name)) { $matchesTarget=$true }
    }
    if (!$matchesTarget) { continue }
    $id=[int]$row.ProcessId
    $key=$id.ToString()
    $p=Get-Process -Id $id -ErrorAction SilentlyContinue
    if (!$p) { continue }
    $null=$p.Handle
    $birth=$p.StartTime.ToUniversalTime().Ticks
    $delta=$birth-$row.CreationDate.ToUniversalTime().Ticks
    if ($delta -lt 0 -or $delta -gt 9) { throw 'CIM and handle disagree' }
    if (!$pins.ContainsKey($key)) { $pins[$key]=$p }
    elseif ($pins[$key].StartTime.ToUniversalTime().Ticks -ne $birth) { throw 'PID reused' }
    else { $p.Dispose() }
    $nodes+=@{pid=$id;born=$birth.ToString();cmd=$row.CommandLine;exe=$row.ExecutablePath}
  }
  $exits=@()
  foreach ($p in $pins.Values) {
    if ($p.HasExited) {
      $exits+=@{pid=$p.Id;born=$p.StartTime.ToUniversalTime().Ticks.ToString();
        code=$p.ExitCode;at=([DateTimeOffset]$p.ExitTime).ToUnixTimeMilliseconds()}
    }
  }
  $ids=@((Get-Process).Id)
  $result=@{trusted=$trusted;nodes=$nodes;ids=$ids;exits=$exits}
  [Console]::WriteLine(($result|ConvertTo-Json -Depth 4 -Compress))
}
`

export function observe(){
  if(process.platform!=='win32')throw Error('Native Windows process handles are required')
  const ps=spawn(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoLogo','-NoProfile','-NonInteractive','-Command',program],
    {stdio:['pipe','pipe','inherit'],windowsHide:true})
  const lines=createInterface({input:ps.stdout})[Symbol.asyncIterator]()
  return {
    async read(){
      ps.stdin.write('inspect\n')
      const line=await lines.next()
      if(line.done)throw Error('Lost native process handles')
      return JSON.parse(line.value)
    },
    close(){ps.stdin.end()}
  }
}
