// Match Node argv, not a process-name substring or a bare PID. Relative
// Windows entry points require independent trainer.pid corroboration.
import {execFileSync} from 'node:child_process'
import {join,resolve,basename,normalize} from 'node:path'
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {read} from './mistvale-evolution-watchdog-checkpoint.mjs'

export const root=fileURLToPath(new URL('../',import.meta.url))
const prefix='mistvale-evolution-'
const roles={river:'train-mistvale-evolution',relay:prefix+'relay-cycle',
  mandate:prefix+'mandate-forward',vanguard:prefix+'vanguard-forward',pressure:prefix+'pressure-forward',
  sentinel:prefix+'sentinel-forward',
  relayInventory:prefix+'relay-inventory',rankInventory:prefix+'rank-union',branchInventory:prefix+'branch-inventory'}
const scripts=new Map(Object.entries(roles).map(([k,v])=>[v+'.mjs',k]))
const normalized=p=>normalize(p.replaceAll('\\','/')).toLowerCase()
const local=(s,name)=>normalized(s)===normalized('scripts/'+name)||normalized(s)===normalized(resolve(root,'scripts',name))
export function words(line){
  const out=[]
  let token='',quoted=false,used=false
  for(let i=0;i<line.length;i++){
    if(!quoted&&/\s/.test(line[i])){
      if(used)out.push(token)
      token='';used=false
      continue
    }
    used=true
    if(line[i]==='\\'){
      let j=i
      while(line[j]==='\\')j++
      const n=j-i
      if(line[j]==='"'){
        token+='\\'.repeat(n>>1)
        if(n&1)token+='"'
        else quoted=!quoted
        i=j
      }else{token+='\\'.repeat(n);i=j-1}
    }else if(line[i]==='"')quoted=!quoted
    else token+=line[i]
  }
  if(quoted)return []
  if(used)out.push(token)
  return out
}
export function identify(row){
  const argv=row.argv??words(row.line??'')
  const [exe,...args]=argv
  if(Object.hasOwn(row,'binary')&&(!row.binary||normalized(row.binary)!==normalized(process.execPath)))return null
  if(!exe||!/^node(?:\.exe)?$/i.test(basename(normalized(exe))))return null
  let fast=false
  if(args[0]==='--import'||args[0]?.startsWith('--import=')){
    const opt=args.shift(),entry=opt==='--import'?args.shift():opt.slice(9)
    if(!entry||!local(entry,'mistvale-v13-fast.mjs'))return null
    fast=true
  }
  if(args[0]==='--')args.shift()
  const name=args.shift()
  if(!name)return null
  const file=basename(normalized(name)),role=scripts.get(file)
  if(!role||!local(name,file))return null
  const flags={}
  for(let i=0;i<args.length;i++){
    const m=/^--([a-zA-Z][\w-]*)(?:=(.*))?$/.exec(args[i])
    if(!m||Object.hasOwn(flags,m[1]))return null
    flags[m[1]]=m[2]??(args[i+1]&&!args[i+1].startsWith('--')?args[++i]:true)
  }
  if(flags.verify||flags.pause||flags.status||flags.prepare)return null
  if(role==='river'&&(flags.name??'river').toLowerCase?.()!=='river')return null
  if(role.endsWith('Inventory')&&!flags.follow)return null
  return {pid:row.pid,birth:row.birth,cpu:row.cpu,role,fast,threads:Number(flags.threads)||null,
    until:Number(flags.until)||null,producer:Number(flags.producer)||null,consumer:Number(flags.consumer)||null,
    through:Number(flags.through)||0,follow:!!flags.follow}
}
const inventory=String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$nodes=@(Get-CimInstance -ClassName Win32_Process -Filter "Name='node.exe'" | ForEach-Object {
  [pscustomobject]@{pid=[int]$_.ProcessId; birth=[DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds(); binary=$_.ExecutablePath; line=$_.CommandLine; cpu=([double]$_.UserModeTime+[double]$_.KernelModeTime)/10000}
})
[pscustomobject]@{nodes=$nodes; pids=@(Get-Process | Select-Object -ExpandProperty Id)} | ConvertTo-Json -Depth 4 -Compress`
export function processes(){
  if(process.platform!=='win32')throw Error('This local watchdog requires Windows CIM')
  const bin=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const {nodes,pids}=JSON.parse(execFileSync(bin,['-NoLogo','-NoProfile','-NonInteractive','-Command',inventory],
    {encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:4*1024*1024}))
  const seen=nodes.map(identify).filter(Boolean)
  const uncertain=nodes.filter(n=>!n.line||!identify(n)&&/train-mistvale-evolution\.mjs/i.test(n.line))
  return {pids:new Set(pids),seen,uncertain:uncertain.map(n=>n.pid)}
}
function owner(dir){
  const path=join(dir,'trainer.pid')
  if(!existsSync(path))return null
  const raw=readFileSync(path,'utf8').trim()
  const pid=/^[1-9]\d{0,9}$/.test(raw)?Number(raw):0
  return {pid,time:statSync(path).mtimeMs}
}
export function classify(table,role,lock){
  const list=table.seen.filter(r=>r.role===role)
  const job=list.length===1?list[0]:null
  let status
  if(list.length>1)status='duplicate'
  else if(lock&&!lock.pid)status='invalid-lock'
  else if(job&&!lock)status='unlocked-process'
  else if(job&&job.pid!==lock.pid)status='wrong-owner'
  else if(lock&&table.pids.has(lock.pid)&&(!job||job.birth>lock.time+2000))status='pid-reused'
  else if(job&&!table.pids.has(job.pid))status='changing'
  else if(job)status='live'
  else if(lock)status='producer-exited'
  else status='missing'
  return {role,status,owner:lock?.pid??null,job,pids:list.map(t=>t.pid)}
}
export function activity(before,after,{quiet=15*60000,confirm=60000}={}){
  const {now,flow,river}=after
  if(flow.pause||flow.phase==='paused')return 'paused'
  if(river.status!=='live')return river.status
  if(flow.phase==='error')return 'reported-error'
  if(!before||before.river?.status!=='live'||before.river.job.birth!==river.job.birth||
    before.river.job.pid!==river.job.pid)return 'sampling'
  if(now<=before.now||before.river.job.cpu>river.job.cpu)return 'sampling'
  if(before.flow.stage!==flow.stage||before.flow.phase!==flow.phase||before.flow.done!==flow.done||
    before.flow.last!==flow.last||roundsChanged(before.flow,flow))return 'progress'
  if(!flow.last)return 'no-checkpoint'
  const age=now-flow.last
  if(age<quiet)return 'recent-progress'
  if((river.job.cpu-before.river.job.cpu)/(now-before.now)>.02)
    return age>quiet*8?'busy-no-output':'long-game'
  return now-before.now>=confirm?'stalled':'suspected-stall'
}
const roundsChanged=(a,b)=>['search','program','arena'].some(k=>a.counts[k]!==b.counts[k])

function cycles(root){
  if(!existsSync(root))return []
  const names=readdirSync(root,{withFileTypes:true})
  return names.filter(x=>x.isDirectory()&&/^[a-f0-9]{64}$/.test(x.name)).map(x=>join(root,x.name))
}
function locate(home,role){
  let roots=cycles(join(home,role))
  const parents=roots
  if(role==='pressure')for(const d of ['forecast','cycle'])roots=roots.flatMap(t=>cycles(join(t,d)))
  if(role==='sentinel')for(const d of ['fit','plays','cycle'])roots=roots.flatMap(t=>cycles(join(t,d)))
  const paths=roots.flatMap(t=>cycles(join(t,'forward')))
  const live=paths.filter(p=>existsSync(join(p,'trainer.pid')))
  return {paths,live,panels:parents}
}
export function dependency(job,producer,needsInput){
  if(!needsInput)return 'published'
  if(!job?.producer)return 'unbound'
  if(producer.status==='live'&&producer.owner===job.producer)return 'waiting'
  if(producer.status==='live')return 'stale-binding'
  return 'producer-unavailable'
}
export function inspect(home,table){
  const river=classify(table,'river',owner(join(home,'river')))
  const rel=join(home,'relay','cycles'),relay=classify(table,'relay',owner(rel))
  if(existsSync(join(rel,'status.json'))){
    const q=read(join(rel,'status.json'))
    relay.queue={pid:q.pid,job:q.job,groups:q.rows.length,confirmed:q.rows.filter(t=>t.confirmed).length}
    if(relay.status==='live'&&q.pid===relay.owner&&!q.job&&relay.job.follow)
      relay.follow=river.status==='live'?'waiting':'upstream-unavailable'
  }
  const found=['mandate','vanguard','pressure','sentinel'].map(role=>({role,...locate(home,role)}))
  const forwards=found.map(({role,live,paths})=>{
    const path=live[0]??(paths.length===1?paths[0]:null)
    const info=classify(table,role,live.length?owner(live[0]):null)
    if(live.length>1)info.status='multiple-locks'
    if(!path)return info
    const pattern=role==='sentinel'?/^stage-\d+$/:/^search-\d+$/
    const groups=readdirSync(path).filter(t=>pattern.test(t))
    const open=groups.filter(t=>!existsSync(join(path,t,'summary.json')))
    info.closed=groups.filter(t=>!open.includes(t)).map(t=>Number(t.split('-')[1])).sort((a,b)=>a-b)
    if(open.length)info.pending=open
    else if(info.status==='missing')info.status='closed-or-idle'
    return info
  })
  for(const item of forwards.slice(1)){
    if(!item.job||!item.pending)continue
    const pending=item.pending.map(t=>Number(t.split('-')[1]))
    const available=pending.every(n=>existsSync(join(home,'routing/search','batch-'+n,'outcomes.json'))&&
      (item.role==='sentinel'||found[0].panels.length===1&&existsSync(join(found[0].panels[0],'search-'+n,'summary.json'))))
    item.input=dependency(item.job,forwards[0],!available)
    if(item.role==='pressure'&&item.job.consumer){
      item.earlierConsumer=pending.every(n=>n>item.job.through)?'past-handoff':
        table.pids.has(item.job.consumer)?'check-binding':'check-receipt'
    }
  }
  const observers=table.seen.filter(t=>t.role.endsWith('Inventory')).map(t=>({role:t.role,pid:t.pid,
    upstream:relay.status==='live'?'available':'relay-unavailable'}))
  return {river,relay,forwards,observers,unresolved:table.uncertain}
}
