// Snapshot only. The child is a short-lived read-only process enumerator.
// It has no trainer launch, signal, stop, lock or recovery functionality.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {roles,image} from './mistvale-evolution-inlet-shoal-health-pins.mjs'

const script=String.raw`
$ErrorActionPreference='Stop'
$targets=@('${roles.map(r=>r.script).join("','")}')
$trusted=$true
$seen=@()
$held=@()
try {
  foreach ($row in Get-CimInstance Win32_Process -Filter 'Name="node.exe"') {
    if (!$row.CommandLine) { $trusted=$false; continue }
    $line=$row.CommandLine.ToLowerInvariant()
    $target=$false
    foreach ($file in $targets) { if($line.Contains($file)){ $target=$true; break } }
    if (!$target) { continue }
    $id=[int]$row.ProcessId
    $p=Get-Process -Id $id -ErrorAction SilentlyContinue
    if (!$p) { $trusted=$false; continue }
    $null=$p.Handle
    $birth=$p.StartTime.ToUniversalTime().Ticks
    $delta=$birth-$row.CreationDate.ToUniversalTime().Ticks
    if ($delta -lt 0 -or $delta -gt 9 -or $p.HasExited) {
      $p.Dispose()
      $trusted=$false
      continue
    }
    $held+=@{p=$p;cpu=$p.TotalProcessorTime.Ticks;entry=@{pid=$id;born=$birth.ToString();cmd=$row.CommandLine;exe=$row.ExecutablePath}}
  }
  Start-Sleep -Milliseconds 250
  foreach ($info in $held) {
    $p=$info.p
    $p.Refresh()
    $entry=$info.entry
    $entry.exited=$p.HasExited
    if (!$p.HasExited) { $entry.cpuMs=[math]::Round(($p.TotalProcessorTime.Ticks-$info.cpu)/10000,2) }
    else { $entry.code=$p.ExitCode }
    $seen+=$entry
  }
  [Console]::WriteLine((@{trusted=$trusted;nodes=$seen} | ConvertTo-Json -Compress -Depth 4))
} finally {
  foreach ($info in $held) { $info.p.Dispose() }
}
`

export function inspect(){
  if(process.platform!=='win32')return {trusted:false,nodes:[],reason:'windows-required'}
  try{
    const shell=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
    const s=execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],
      {encoding:'utf8',windowsHide:true,timeout:20000,stdio:['ignore','pipe','ignore']})
    return JSON.parse(s)
  }catch{return {trusted:false,nodes:[],reason:'native-census-unavailable'}}
}
export function identity(role,inventory,lock){
  const {pid,born,script,command}=role
  if(!inventory.trusted)return {state:'untrusted'}
  const matches=inventory.nodes.filter(n=>n.pid===pid||n.cmd.toLowerCase().includes(script))
  if(!matches.length)return {state:lock===null?'missing-unproven':'orphan-unproven'}
  const n=matches[0]
  if(matches.length!==1||n.pid!==pid||n.born!==born||n.exe!==image||n.cmd!==command)return {state:'conflict'}
  if(n.exited)return {state:'exit-observed',code:n.code}
  if(n.exited!==false||!Number.isFinite(n.cpuMs)||n.cpuMs<0)return {state:'untrusted'}
  if(role.name!=='lessons'&&pid!==lock)return {state:'lock-conflict'}
  return {state:'live',cpuMs:n.cpuMs}
}
