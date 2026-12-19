// Test each alternate on the replication's full fixed training cohort.
// One process per arm. Match the control trace only up to the first change.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {packed,compress,environment,version,unpack} from './mistvale-evolution-jobs.mjs'
import {replayMatch} from './mistvale-evolution-prefix.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {replication,compileRule} from './mistvale-evolution-replication.mjs'

const pool={champion:empty(),previous:empty()}
const source=arm=>digest([environment(),version(['evolution-alternates','evolution-replication',
  'evolution-prefix','evolution-rank-cache','v13-auto-gate',
  ...(arm==='position'?['evolution-position']:[])].map(n=>'mistvale-'+n+'.mjs'))])

export function alternative(config,arm){
  if(arm==='position')return {...empty(),stage:config.through,position:{margin:4}}
  assert.equal(arm,'second')
  const selected=config.tested.filter(t=>t.accepted)
  assert.deepEqual(selected[0]?.rule,config.rule)
  assert.ok(selected[1],'No second replicated strategy')
  return compileRule(selected[1].rule,config.through)
}
export function reference(path,config,job){
  const id=digest({source:digest(config),pool})
  const key=digest([id,'play',job,empty(),undefined])
  return unpack({key,job,file:path})
}

async function alternates({arm,through=3,maps=128,verify=false,follow=false}={}){
  assert.ok(['second','position'].includes(arm))
  const {dir:parent}=await replication({through,maps,plan:true,verify:true})
  assert.ok(parent,'Missing replication')
  const config=read(join(parent,'config.json')),model=alternative(config,arm)
  const dir=join(parent,arm)
  const jobs=schedule({seed:config.seed,maps},1,'search').map(t=>({...t,rival:'v1312'}))
  assert.equal(digest(jobs),config.schedule)
  const settings={arm,model,origin:digest(config),source:source(arm)}
  const key=digest(settings),unlock=verify?()=>{}:lock(dir)
  const pairs=[],hashes=[],terrain=new Set()
  function record(name,data){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(data),'Changed '+path)
    else save(path,data)
  }
  try{
    record('config',settings)
    record('model',model)
    const sealed=verify||existsSync(join(dir,'summary.json'))
    if(!sealed){
      if(arm==='position')(await import('./mistvale-evolution-position.mjs')).installPosition(M)
      installRankCache(M)
    }
    for(const job of jobs){
      const {i,seat,config:{seed,sides}}=job
      const path=join(parent,'games',i+'-0.json.gz')
      const started=Date.now()
      while(!existsSync(path)){
        assert.ok(!sealed&&!existsSync(join(parent,'summary.json')),'Missing reference game')
        if(!follow||!existsSync(join(parent,'trainer.pid')))return {complete:false,done:i,maps}
        assert.ok(Date.now()-started<1200000,'Reference game stalled. Resume after the replication run.')
        await wait(3000)
      }
      const base=reference(path,config,job),file=join(dir,'games',i+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!sealed,'Missing trial')
        const row=replayMatch(base,pool,model)
        compress(file,{key,base:digest(base),row,hash:digest(row)})
      }
      const trial=packed(file),t=trial.row
      assert.equal(trial.key,key)
      assert.equal(trial.base,digest(base))
      assert.equal(trial.hash,digest(t))
      assert.equal(t.terrain,base.terrain)
      assert.ok(!terrain.has(t.terrain),'Repeated terrain')
      terrain.add(t.terrain)
      for(const k of ['i','seat','config','rival','seed'])assert.deepEqual(t[k],base[k])
      for(const r of [base,t]){
        assert.equal(r.trace.length,r.result.commands.reduce((n,x)=>n+x,0))
        assert.equal(r.outcome.hash,digest(r.trace.map(a=>JSON.stringify(a)+'\n').join('')))
        assert.equal(r.outcome.win,r.result.winner===seat)
      }
      pairs.push({i,seed,sides,seat,base:base.outcome,candidate:t.outcome,reused:t.reused})
      hashes.push(trial.hash)
      if(!verify&&(i%4===3||i===maps-1))console.log(arm,(i+1)+'/'+maps)
    }
    const result={complete:true,key,games:digest(hashes),pairs:digest(pairs),
      changed:pairs.filter(p=>p.base.hash!==p.candidate.hash).length,gate:evaluate(pairs),
      bySides:[2,3,4].map(n=>evaluate(pairs.filter(p=>p.sides===n)))}
    record('pairs',pairs)
    record('summary',result)
    return result
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{arm:{type:'string'},through:{type:'string'},maps:{type:'string'},
    follow:{type:'boolean'},verify:{type:'boolean'}}})
  for(const k of ['through','maps'])if(v[k]!==undefined)v[k]=Number(v[k])
  const result=await alternates(v)
  console.log(result.gate??result)
}
