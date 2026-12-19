// A development-only adapter for the standalone sortie controller. Reuse
// the original map schedule, hot-seat engine, combat streams and statistics.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime,runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {battle,schedule} from './mistvale-evolution-arena.mjs'
import {summarize} from './mistvale-evolution-arena-stats.mjs'
import {drift} from './mistvale-evolution-drift.mjs'
import {sortie} from './mistvale-evolution-sortie.mjs'
import {installSortie} from './mistvale-evolution-sortie-runtime.mjs'
import {choiceAt,sortieFrame,validateSortie} from './mistvale-evolution-sortie-rules.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const tag='sortie-dev/',panels=join(root,'training/mistvale/evolution-arena')
const gameName=id=>String(id).padStart(7,'0')+'.json.gz'
const gameFile=(dir,id)=>join(dir,'games',gameName(id))
export const sortieSource=()=>digest([environment(),version([import.meta.url,...runtimeFiles,
  'mistvale-parallel.mjs','mistvale-v13-auto-jobs.mjs',
  ...['arena','arena-stats','drift','sortie','sortie-runtime','sortie-rules','known-forts']
    .map(n=>'mistvale-evolution-'+n+'.mjs')])])

function policy(input){
  const model=typeof input==='string'?read(input):input
  assert.ok(model?.sortie,'Expected a sortie candidate')
  const params=validateSortie(model.sortie)
  assert.deepEqual(model,{...empty(),sortie:params},'Expected only a sortie extension of the empty policy')
  return model
}

export function sortieBattle(job,candidate){
  const params=policy(candidate).sortie,anchor=empty()
  runtime()
  const previous=M.v1313Turn,carry=M.v1313Carry
  // All seats, including the full reference lineup, get the same fog mask.
  const uninstall=installKnownForts(M)
  try{
    let trigger=null
    installSortie(M,(live,p)=>{
      const frame=sortieFrame(M,live),mode=choiceAt(frame,p)
      if(mode){
        assert.ok(!trigger&&job.seat>=0)
        trigger={round:live.round,frame,mode}
      }
      return mode
    },sortie)
    const turn=M.v1313Turn,weights={...anchor,sortie:params}
    // battle validates the stock policy before constructing the drivers.
    // Only the candidate driver's exact anchor may select the extension.
    M.v1313Turn=(v,m,...args)=>turn(v,m?.weights===anchor?{...m,weights}:m,...args)
    const row=battle(job,{candidate:anchor,baseline:'v1312'})
    return {...row,trigger}
  }finally{
    M.v1313Turn=previous
    M.v1313Carry=carry
    uninstall()
  }
}

// Allow different candidates to use the same predeclared panel for paired
// screening. Do not silently overlap earlier development experiments.
function checkSeed(parent,frozen){
  if(!existsSync(parent))return
  for(const entry of readdirSync(parent,{withFileTypes:true})){
    if(!entry.isDirectory())continue
    const path=join(parent,entry.name,'frozen.json')
    if(!existsSync(path))continue
    const prior=read(path)
    if(prior.settings.split!=='dev'||prior.settings.seed!==frozen.settings.seed)continue
    assert.equal(prior.source,frozen.source,'Development seed already used by '+entry.name)
    assert.equal(prior.baseline,frozen.baseline,'Different frozen opponent in '+entry.name)
    assert.deepEqual(prior.settings,frozen.settings,'Overlapping development panel '+entry.name)
  }
}

function load(dir,id,job,key){
  const path=gameFile(dir,id),data=packed(path)
  assert.equal(data.key,key,'Wrong panel in '+path)
  assert.equal(data.hash,digest(data.row),'Changed game in '+path)
  const {row}=data
  assert.deepEqual(row.job,job,'Wrong assignment in '+path)
  const commands=job.config.races.map(()=>0)
  for(const [k] of row.orders){
    assert.ok(Number.isInteger(k)&&k>=0&&k<commands.length,'Invalid seat in '+path)
    commands[k]++
  }
  assert.deepEqual(commands,row.result.commands,'Wrong order counts in '+path)
  return data
}

if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const frozen=read(join(dir,'frozen.json'))
  assert.equal(digest(frozen),key)
  assert.equal(frozen.source,sortieSource(),'Changed simulation')
  assert.equal(frozen.settings.split,'dev')
  assert.equal(frozen.baseline,'v1312')
  await batch(new URL(import.meta.url),workerData,null,({id,job})=>{
    const row=sortieBattle(job,frozen.candidate),hash=digest(row)
    const path=gameFile(dir,id)
    assert.ok(!existsSync(path),'Refusing to replace '+path)
    compress(path,{key,hash,row})
    return hash
  })
}

export async function runSortieArena(options){
  const {name,threads=2,verify=false,jobs:limit}=options
  assert.match(name??'',/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  if(limit!==undefined)assert.ok(!verify&&Number.isSafeInteger(limit)&&limit>0)
  assert.equal(options.split??'dev','dev','Only development maps are supported')
  const parent=resolve(options.dir??panels),dir=join(parent,name)
  const path=join(dir,'frozen.json'),summaryFile=join(dir,'summary.json'),analysis=join(dir,'drift.json')
  const prev=existsSync(path)?read(path):null
  if(verify)assert.ok(prev&&existsSync(summaryFile),'No completed development panel')
  if(prev)assert.equal(prev.settings.split,'dev','Not a development panel')
  const settings={maps:options.maps??prev?.settings.maps??6,streams:options.streams??prev?.settings.streams??1,
    split:'dev',seed:options.seed??prev?.settings.seed??101}
  const candidate=policy(options.candidate??prev?.candidate),baseline='v1312'
  const frozen={settings,candidate,baseline,source:sortieSource()},key=digest(frozen)
  if(prev)assert.equal(digest(prev),key,'Changed simulation, panel or candidate')
  checkSeed(parent,frozen)
  const jobs=schedule(settings),unlock=verify?()=>{}:lock(dir)
  try{
    // A competing invocation may have created the panel before lock().
    if(existsSync(path))assert.equal(digest(read(path)),key,'Changed development panel')
    else{
      assert.ok(!verify&&!prev&&!existsSync(summaryFile)&&!existsSync(analysis)&&
        !existsSync(join(dir,'games')),'Missing frozen configuration')
      save(path,frozen)
    }
    const folder=join(dir,'games'),sealed=verify||existsSync(summaryFile)
    const files=new Set(existsSync(folder)?readdirSync(folder).filter(f=>f.endsWith('.json.gz')):[])
    const todo=[]
    for(const [id,job] of jobs.entries())if(!files.delete(gameName(id)))todo.push({id,job})
    assert.equal(files.size,0,'Unexpected archived games')
    const fresh=new Map()
    if(todo.length){
      assert.ok(!sealed,'Missing archived games')
      // Validate every existing checkpoint before spending more simulation time.
      for(const [id,job] of jobs.entries())if(existsSync(gameFile(dir,id)))load(dir,id,job,key)
      const tasks=todo.slice(0,limit)
      const hashes=await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),tasks,null,
        Math.min(threads,tasks.length))
      assert.equal(sortieSource(),frozen.source,'Simulation changed during panel')
      tasks.forEach(({id},i)=>fresh.set(id,hashes[i]))
      if(tasks.length<todo.length){
        for(const {id,job} of tasks)assert.equal(load(dir,id,job,key).hash,fresh.get(id))
        return {complete:false,done:jobs.length-todo.length+tasks.length,total:jobs.length}
      }
    }
    const study=drift(),hashes=[]
    let reference
    const rows=jobs.map((job,id)=>{
      const {row,hash}=load(dir,id,job,key)
      if(fresh.has(id))assert.equal(hash,fresh.get(id))
      hashes.push(hash)
      if(job.seat===-1)reference=row
      else study.observe(reference,row)
      const {orders,...compact}=row
      return compact
    })
    const summary={complete:true,key,settings,candidateHash:digest(candidate),baselineHash:digest(baseline),
      records:digest(hashes),...summarize(rows,settings)}
    const changes={key,...study.result()}
    if(sealed||existsSync(analysis))assert.deepEqual(read(analysis),changes,'Changed action drift')
    else save(analysis,changes)
    if(sealed)assert.deepEqual(read(summaryFile),summary,'Changed arena summary')
    else save(summaryFile,summary)
    return summary
  }finally{unlock()}
}

if(isMainThread&&import.meta.main){
  const numbers=['seed','maps','streams','threads','jobs']
  const {values:v}=parseArgs({options:Object.fromEntries([
    ...['name','candidate',...numbers].map(k=>[k,{type:'string'}]),
    ['verify',{type:'boolean'}],['help',{type:'boolean'}]])})
  if(v.help)console.log('node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-sortie-arena.mjs --name NAME [--candidate model.json --seed 101 --maps 6 --streams 1 --threads 12] [--jobs N | --verify]')
  else{
    for(const k of numbers)if(v[k]!==undefined)v[k]=Number(v[k])
    const result=await runSortieArena(v)
    console.log(JSON.stringify(result.complete?{name:v.name,all:result.all,bySides:result.bySides}:result,null,2))
  }
}
