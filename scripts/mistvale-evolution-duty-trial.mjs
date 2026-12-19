// One immutable book for any live duty controller. Search, hard recovery,
// and development retain separate populations and control policies.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {dir as prior} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'

export function experiment(module,files,modes,start){
  const revision=version([import.meta.url,module.href,'mistvale-evolution-duty-hard.mjs',
    ...files.map(t=>'mistvale-evolution-'+t+'.mjs')])
  const tag='role-trial/'+revision+'/'
  const dir=join(prior,'trials',revision)
  function setup(group,mode){
    assert.ok(modes.includes(mode))
    assert.match(group,/^(hard|search-[0-9]+|dev-[0-9]+)$/)
    const recovery=group==='hard'
    let records,source,policy=null
    if(recovery){
      const book=hard()
      records=book.rows
      source=book.key
    }else{
      const [split,n]=group.split('-'),index=Number(n)
      assert.ok(split!=='dev'||index>=14)
      const {env,book}=readPanel(split,index)
      const used=new Set(frozen().plan.terrains)
      policy=env.config.policy
      assert.equal(digest(policy),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
      source=book.hash
      records=env.input.tasks.map((task,j)=>{
        const {row,data}=load(env,task)
        assert.equal(row.link,book.rows[j].link)
        if(split==='dev'||index>=3)assert.ok(!used.has(row.terrain))
        return {proof:env.input.load(task),base:data.shared??data.base,id:row.id}
      })
      assert.equal(records.length,108)
      assert.equal(new Set(records.map(t=>t.base.terrain)).size,36)
    }
    const plan={group,mode,revision,base:basename(prior),source,policy:policy&&digest(policy),
      model:teamModel().seal,tasks:records.map(t=>[t.id,t.base.hash,digest(t.proof)])}
    const folder=join(dir,mode,group),key=digest(plan)
    const jobs=records.map(({id,base,proof},j)=>({j,id,proof,base,key:digest([key,j,proof]),
      file:join(folder,'games',j+'.json.gz')}))
    return {plan,key,folder,jobs,policy,recovery}
  }
  if(workerData?.startsWith?.(tag)){
    const repeat=workerData.endsWith('/repeat'),{model}=teamModel(),M=runtime()
    installKnownForts(M)
    if(!repeat)installRankCache(M)
    batch(module,workerData,null,({mode,proof,policy,file,key})=>{
      const choose=policy?shared(policy):()=>0
      const data=match(M,proof,ctx=>start(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model,mode))
      const link=digest([key,data])
      if(repeat)assert.equal(packed(file).link,link)
      else{
        assert.ok(!existsSync(file))
        compress(file,{link,data})
      }
      return link
    })
  }
  function unpack(job){
    const {id,j,key,file,proof,base}=job,{data,link}=packed(file)
    assert.equal(link,digest([key,data]))
    const {i,seat,config,terrain}=proof.row
    const control=check({proof,base},{...base,events:[]})
    const trial=check({proof,base},data)
    const e=data.events[0]
    if(e){
      assert.ok(e.opening)
      assert.equal(data.events.filter(t=>t.opening).length,1)
      assert.ok(data.events.every(t=>t.stage&&t.action))
    }
    const row={id,j,i,seat,players:config.races.length,terrain,link,
      x:e?.x??null,round:e?.round??null,stages:data.events.map(t=>t.stage),results:{control,trial}}
    return {row,data}
  }
  function summary(db,rows){
    const stages=Object.fromEntries(Object.entries(Object.groupBy(rows.flatMap(t=>t.stages),s=>s))
      .map(([name,items])=>[name,items.length]))
    return {plan:db.key,hash:digest(rows),count:rows.length,stages,
      changed:rows.filter(t=>t.results.control.hash!==t.results.trial.hash).length,
      won:rows.filter(r=>r.results.trial.win&&!r.results.control.win).map(t=>t.id),
      lost:rows.filter(r=>!r.results.trial.win&&r.results.control.win).map(t=>t.id),
      stats:db.recovery?null:report(rows,['control','trial'])}
  }
  async function run({group,mode,threads=3,verify=false,repeat=false}){
    if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
    const db=setup(group,mode),{plan,folder,jobs,policy}=db
    const locked=verify||repeat||existsSync(join(folder,'summary.json'))
    const release=locked?()=>{}:lock(folder)
    try{
      write(folder,'plan',plan,locked)
      const todo=jobs.filter(t=>{
        if(locked)assert.ok(existsSync(t.file))
        if(!existsSync(t.file))return true
        if(!repeat)return false
        const {results}=unpack(t).row
        return results.trial.win&&!results.control.win
      }).map(({proof,file,key})=>({mode,proof,file,key,policy}))
      console.log(JSON.stringify({folder,todo:todo.length}))
      if(todo.length)await batch(module,tag+db.key+(repeat?'/repeat':'/run'),todo,null,threads)
      const rows=jobs.map(t=>unpack(t).row),s=summary(db,rows)
      write(folder,'rows',rows,locked)
      write(folder,'summary',s,locked)
      console.log(JSON.stringify({...s,stats:s.stats?.all}))
      return {rows,summary:s}
    }finally{release()}
  }
  function readTrial(group,mode){
    const db=setup(group,mode)
    const rows=read(join(db.folder,'rows.json'))
    assert.deepEqual(db.plan,read(join(db.folder,'plan.json')))
    const s=summary(db,rows)
    assert.equal(rows.length,db.jobs.length)
    assert.deepEqual(s,read(join(db.folder,'summary.json')))
    return {...db,rows,summary:s}
  }
  async function cli(){
    if(!isMainThread)return
    const {values:v}=parseArgs({options:{group:{type:'string',default:'hard'},mode:{type:'string',default:modes[0]},
      threads:{type:'string',default:'3'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
    for(const mode of v.mode.split(','))for(const group of v.group.split(','))await run({...v,group,mode,threads:Number(v.threads)})
  }
  return {dir,setup,unpack,readTrial,run,cli}
}
