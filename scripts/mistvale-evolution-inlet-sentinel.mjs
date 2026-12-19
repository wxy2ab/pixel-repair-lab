// Read-only progress monitor. A published batch is not a complete match.
// Never open a development panel's scores until the entire panel closes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const get=(d,k)=>JSON.parse(readFileSync(join(d,k+'.json'),'utf8'))
const list=p=>existsSync(p)?readdirSync(p):[]
const dirs=d=>list(d).filter(n=>/^[0-9a-f]{64}$/.test(n)).map(n=>join(d,n))
const range=(n,start=0)=>Array.from({length:n},(_,i)=>start+i)
const matches={
  ray:{key:'bf5200d3e17541c0104b92439f8428008395a647ef4f04bb80187f8937f5628c',first:14957,count:3168},
  grid:{key:'25a19a736a36e3bb7216a0e8053da9b71726c97a9a78bb04ef66c9ba83f2a9e2',first:14981,count:4080}
}
const tracks={
  resume:'resume',grid:'grid',paired:'grid-evolve',online:'grid-online',families:'grid-families',
  film:'film',horizon:'horizon',launch:'horizon-live',sensitivity:'grid-diagnose',confluence:'confluence',
  bourse:'bourse',reinvest:'reinvest',breach:'breach',factor:'factor',portico:'portico',
  rescue:'rescue',switch:'switch',variety:'variety',gap:'gap','gap-retry':'gap-retry',polish:'polish'
}
function inventory(){
  // Return only Inlet script names and PID. No signals, cleanup or restart.
  if(process.platform==='win32'){
    const command="Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { if ($_.CommandLine -match 'mistvale-evolution-inlet-([a-z0-9-]+)\\.mjs\\b') { Write-Output ($_.ProcessId.ToString()+' '+$Matches[1]) } }"
    const out=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],
      {windowsHide:true,encoding:'utf8',timeout:60000})
    return new Map(out.trim().split(/\r?\n/).filter(Boolean).map(t=>{
      const [pid,name]=t.split(' ')
      return [Number(pid),name]
    }))
  }
  const out=execFileSync('ps',['-A','-o','pid=,args='],{encoding:'utf8'})
  return new Map([...out.matchAll(/^\s*(\d+)\s+.*?\bnode\b.*?mistvale-evolution-inlet-([a-z0-9-]+)\.mjs\b/gm)]
    .map(m=>[Number(m[1]),m[2]]))
}
function lock(dir){
  try{return Number(readFileSync(join(dir,'trainer.pid'),'utf8').trim())}
  catch(e){if(e.code==='ENOENT')return null;throw e}
}
export function owner(pid,script,processes){
  const candidates=[...processes].filter(([,s])=>s===script).map(([k])=>k)
  const state=pid===null?candidates.length?'no-lock':'idle':
    processes.get(pid)!==script?'stale-or-mismatch':candidates.length>1?'multiple':'active'
  return {pid,state,candidates}
}
export function sequence(names,prefix){
  const re=new RegExp('^'+prefix+'-(\\d+)\\.json$')
  const ids=names.map(n=>re.exec(n)).filter(Boolean).map(m=>Number(m[1])).sort((a,b)=>a-b)
  const holes=ids.filter((id,j)=>j>0&&id!==ids[j-1]+1)
  return {count:ids.length,first:ids[0]??null,last:ids.at(-1)??null,holes}
}
function domain(c){return [c.victory,c.townLimits?.actions?'limited':'open',c.sides].join('/')}
function baseRay(group){
  return !group.startsWith('leaders/open/')&&group!=='eliminate/open/4'
}
export function paths(m){
  const arms=m.arms?[...new Set(Object.values(m.arms))].filter(k=>k!=='base'):
    baseRay(domain(m.config))?['grid']:['ray','grid']
  return [m.i+'-all-base.json.gz',...m.seats.flatMap(s=>arms.map(a=>[m.i,s,a].join('-')+'.json.gz'))]
}
export function gated(state,read){
  if(state.writer.state!=='idle'||!state.hasSummary||state.holes.length||
      !state.completeRange||state.missing||state.extra)return null
  return read()
}
export function completed(dir,plan,bank,indices,read=get){
  const summary=read(dir,'summary'),key=digest(plan),rows=[],links=new Set()
  assert.equal(summary.key,key)
  for(const index of indices){
    const b=read(dir,'batch-'+index)
    assert.deepEqual([b.key,b.index,b.rows.length,digest(b.rows)],[key,index,108,b.summary.hash])
    rows.push(...b.rows)
  }
  assert.equal(digest(rows),summary.hash)
  const expected=bank.maps.flatMap(m=>m.seats.map(seat=>[m.i,seat,m.players,domain(m.config)]))
  assert.deepEqual(rows.map(t=>[t.i,t.seat,t.players,t.group]),expected)
  const normalized=[]
  for(const [i,group] of Map.groupBy(rows,t=>t.i)){
    for(const t of group){
      assert.deepEqual([t.links.base,t.combat],[group[0].links.base,group[0].combat])
      const arms=plan.maps[i-bank.maps[0].i].arms
      if(arms)assert.deepEqual(t.arms,arms)
      else if(baseRay(t.group))assert.deepEqual([t.links.ray,t.results.ray],[t.links.base,t.results.base])
      const unique=arms?[...new Set(Object.values(arms))]:plan.names.filter(k=>k!=='ray'||!baseRay(t.group))
      assert.deepEqual(Object.keys(t.results).sort(),Object.keys(t.links).sort())
      for(const k of unique){
        if(k==='base'&&t.seat)continue
        const link=t.links[k]
        assert.ok(link&&!links.has(link))
        links.add(link)
      }
      const results=Object.fromEntries(plan.names.map(k=>[k,t.results[arms?.[k]??k]]))
      normalized.push({...t,results})
    }
  }
  assert.equal(links.size,summary.physicalGames)
  const stats=report(normalized,plan.names)
  for(const k of ['method','all','byPlayers'])assert.deepEqual(stats[k],summary[k])
  return {hash:summary.hash,method:stats.method,byPlayers:stats.byPlayers}
}
export function pending(name,dir,next){
  if(!['online','grid','resume','launch'].includes(name))return null
  const runs=dirs(join(dir,String(next)))
  if(runs.length!==1)return null
  const games=join(runs[0],'games'),files=list(games).filter(f=>f.endsWith('.json.gz'))
  const last=files.reduce((ts,n)=>Math.max(ts,statSync(join(games,n)).mtimeMs),0)
  return {index:next,files:files.length,latest:last?new Date(last).toISOString():null}
}
function panel(name,processes){
  const {key,first,count}=matches[name],dir=join(home,'inlet-'+name+'-match',key)
  const bank=get(join(home,'inlet-'+name+'-bank'),'manifest'),plan=get(dir,'plan')
  const bundle=get(join(home,name==='grid'?'inlet-grid-web':'inlet-ray',plan.bundle),'manifest')
  const indices=range(24,first)
  assert.deepEqual([digest(plan),plan.split,plan.panel,plan.engine,bank.indices,bank.rival,bank.split],
    [key,'dev',digest(bank),bank.engine,indices,'v1312','dev'])
  assert.deepEqual([digest(bundle),bundle.hash],[plan.bundle,digest(plan.weights)])
  assert.deepEqual(plan.maps.map(({group,arms,...m})=>m),bank.maps)
  for(const [j,m] of bank.maps.entries()){
    assert.deepEqual([m.index,m.i,m.players,m.seats],[first+Math.floor(j/36),first*36+j,j%3+2,range(m.players)])
  }
  const scheduled=new Set(plan.maps.flatMap(paths))
  assert.equal(scheduled.size,count)
  const items=list(dir),games=list(join(dir,'games')).filter(f=>f.endsWith('.json.gz'))
  const extra=games.filter(n=>!scheduled.has(n)).length,batches=sequence(items,'batch')
  const status={name,key,writer:owner(lock(dir),name+'-match',processes),...batches,
    completeRange:batches.first===first&&batches.last===indices.at(-1)&&batches.count===24,
    hasSummary:items.includes('summary.json'),games:games.length,total:count,missing:count-games.length+extra,extra}
  return {plan,status:{...status,sealed:gated(status,()=>completed(dir,plan,bank,indices))}}
}
export function scan(){
  const processes=inventory(),ray=panel('ray',processes),grid=panel('grid',processes)
  assert.deepEqual([ray.plan.engine,ray.plan.opponent,ray.plan.bundle,ray.plan.weights.player,ray.plan.weights.selector],
    [grid.plan.engine,grid.plan.opponent,grid.plan.ray,grid.plan.weights.player,grid.plan.weights.selector])
  const maps=[...ray.plan.maps,...grid.plan.maps]
  assert.equal(new Set(maps.map(m=>m.terrain)).size,1728)
  assert.equal(new Set(maps.map(m=>m.config.seed)).size,1728)
  const root=join(home,'inlet'),training=[]
  for(const [name,script] of Object.entries(tracks)){
    for(const dir of dirs(join(root,name))){
      const names=list(dir),pid=lock(dir)
      const prefix=name==='polish'?'visit':['gap','gap-retry','variety'].includes(name)?'map':'batch'
      const done=sequence(names,prefix)
      if(!done.count&&pid===null)continue
      const last=done.last?join(dir,prefix+'-'+done.last+'.json'):null
      training.push({name,revision:basename(dir),...owner(pid,script,processes),...done,
        pending:pending(name,dir,(done.last??183)+1),
        latest:last?statSync(last).mtime.toISOString():null})
    }
  }
  const errors=list(root).filter(s=>s.endsWith('.err')&&statSync(join(root,s)).size>0)
  return {sampled:new Date().toISOString(),training,nonemptyErrorFiles:errors,panels:[ray.status,grid.status]}
}
if(import.meta.main)console.log(JSON.stringify(scan(),null,2))
