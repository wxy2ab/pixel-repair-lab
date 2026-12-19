// Retrospective, search-only. No unplayed alternatives are labelled.
import assert from 'node:assert/strict'
import {existsSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'
import {root,loadIndex} from './mistvale-evolution-relay-fresh-index.mjs'
import {groupOf,home} from './mistvale-evolution-relay-fresh-source.mjs'
import {features,fit,probability,brier,budget,interval,firstVisits} from './mistvale-evolution-relay-fresh-rank.mjs'

const index='a385a729e8001a9c5d7853464811c0af08afc127278bdd55cc4beab5cb8d1134'
const revision=version([import.meta.url,...['fresh-rank','fresh-index','fresh-source','learn','policy']
  .map(k=>'mistvale-evolution-relay-'+k+'.mjs')])
const settings={index,revision,split:'search',fit:[9,32],calibrate:[33,40],test:[41,53],
  penalties:[2,10,40,160],budget:'ceil(n/3) within each stage and generation'}
const strategies={old:r=>r.x.score,long:r=>r.x.offers,early:r=>-r.x.first,late:r=>r.x.first,
  few:r=>-r.x.changes}
const readEntry=path=>read(path+'.json')
const time=path=>statSync(path+'.json').mtimeMs

export function isolation(pages){
  const ids=new Set(),seeds=new Set(),terrains=new Set()
  for(const [i,p] of pages.entries()){
    assert.equal(p.stage,9+i)
    assert.equal(p.step,9)
    for(const t of p.records){
      for(const [set,k] of [[ids,t.id],[seeds,t.seed],[terrains,t.terrain]]){
        assert.ok(k&&!set.has(k),'Repeated map across archived stages')
        set.add(k)
      }
    }
  }
}
export function collect(){
  const {pages}=loadIndex(index)
  isolation(pages)
  assert.equal(pages.length,45)
  const cfg=readEntry(join(home,'../river/config'))
  assert.equal(digest(cfg),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const rows=[]
  let end=0
  for(const page of pages){
    const {stage}=page,group=groupOf(stage),dir=join(home,'focus',group)
    const jobs=schedule(cfg,stage+8192,'search')
    const proof=n=>join(home,'confirmed','focus',group,'round-'+n)
    const round=n=>join(dir,'round-'+n)
    assert.ok(time(join(dir,'plan-1'))>end,'Overlapping search stages')
    end=time(proof(9))
    const historical=new Map()
    for(const step of [3,6,9]){
      const path=join(dir,'plan-'+step)
      assert.ok(time(proof(step-1))<time(path),'Previous confirmations were unavailable')
      const plan=readEntry(path),prior=readEntry(round(step-1)),confirmed=readEntry(proof(step-1))
      assert.equal(plan.parent,digest(prior))
      assert.equal(confirmed.key,plan.parent)
      const choices=[]
      for(const [slot,g] of prior.games.entries()){
        const old=g.history[g.index],m=plan.moves[slot]
        if(!old?.win||!m?.program)continue
        const t=page.records[slot],job=jobs[t.i]
        assert.equal(t.id,g.id)
        assert.equal(job.config.seed,t.seed)
        assert.equal(job.seat,t.seat)
        assert.equal(m.parent,g.index)
        const w=t.wins.find(t=>t.link===old.link)
        assert.ok(w&&confirmed.games.some(c=>c.i===slot&&c.link===w.link&&c.hash===old.hash))
        if(!historical.has(w.link)){
          assert.match(w.path,new RegExp('^games/'+t.id+'/[a-f0-9]{64}\\.json\\.gz$'))
          const {link,data}=packed(join(home,w.path))
          assert.equal(link,w.link)
          assert.equal(data.hash,old.hash)
          assert.equal(data.terrain,t.terrain)
          assert.equal(data.events.length,old.offers)
          historical.set(link,data.events)
        }
        // Seal the predictor inputs before loading this round's results.
        const x=features(historical.get(w.link),m,job.config)
        choices.push({stage,step,id:g.id,i:t.i,slot,parent:w.link,proposal:digest(m),x})
      }
      const after=readEntry(round(step)),check=readEntry(proof(step))
      assert.equal(digest(plan),after.plan)
      assert.equal(check.key,digest(after))
      if(step===9)assert.equal(digest(check),page.proof)
      for(const t of choices){
        const g=prior.games[t.slot],old=g.history[g.index],h=after.games[t.slot]
        assert.equal(h.id,t.id)
        assert.deepEqual(h.history.slice(0,-1),g.history)
        const trial=h.history.at(-1)
        assert.deepEqual([trial.stream,trial.combat,trial.generation,trial.program],
          [0,old.combat,step,plan.moves[t.slot].program])
        const y=trial.win&&better(trial,old)
        assert.equal(y,check.games.some(c=>c.i===t.slot&&c.link===trial.link&&c.hash===trial.hash))
        rows.push({...t,trial:trial.link,y})
      }
    }
  }
  assert.equal(rows.length,1813)
  assert.equal(rows.filter(t=>t.y).length,397)
  return rows
}

export function tune(train,calibrate){
  assert.ok(Math.max(...train.map(r=>r.stage))<Math.min(...calibrate.map(r=>r.stage)))
  const candidates=settings.penalties.map(penalty=>{
    const model=fit(train,penalty)
    return {model,error:brier(calibrate,t=>probability(model,t.x))}
  }).sort((a,b)=>a.error-b.error)
  const model=candidates[0].model
  const reference=budget(calibrate,strategies).total
  const baseline=Object.keys(strategies).sort((a,b)=>reference[b]-reference[a])[0]
  const prior=train.filter(r=>r.y).length/train.length
  return {model,prior,baseline,grid:candidates.map(c=>[c.model.penalty,c.error])}
}
function metrics(rows,choice){
  const score=t=>probability(choice.model,t.x)
  const batch=budget(rows,{...strategies,model:score})
  const ci=Object.fromEntries([choice.baseline,'old','random'].map(k=>[k,interval(batch.stages,'model',k)]))
  const calibration=Array.from({length:4},(_,k)=>{
    const a=rows.filter(t=>Math.min(3,Math.floor(10*score(t)))===k)
    return a.length?{n:a.length,estimate:a.reduce((s,t)=>s+score(t),0)/a.length,
      observed:a.filter(t=>t.y).length/a.length}:null
  })
  return {...batch,ci,calibration,brier:brier(rows,score),constant:brier(rows,()=>choice.prior)}
}
export function run(verify=false){
  const rows=collect(),train=rows.filter(t=>t.stage<=32),cal=rows.filter(t=>t.stage>32&&t.stage<=40)
  const choice=tune(train,cal)
  const plan={...settings,train:digest(train),cal:digest(cal),choice:digest(choice)}
  const key=digest(plan),dir=join(root,'rank',key)
  const locked=verify||existsSync(join(dir,'report.json'))
  write(dir,'plan',plan,locked)
  const evaluation=rows.filter(t=>t.stage>=41)
  const validation=metrics(cal,choice),test=metrics(evaluation,choice),first=metrics(firstVisits(evaluation),choice)
  // An experimental score may supplement scheduling if calibration and
  // test improve on the prevalence predictor and the budget comparison.
  const use=[validation,test].every(m=>m.brier<m.constant&&m.total.model>m.total.random&&
    m.total.model>m.total[choice.baseline])
  const {model,...selection}=choice
  const report={key,all:digest(rows),fit:{n:train.length,wins:train.filter(t=>t.y).length},
    selection,validation,test,first,use,model:digest(model)}
  write(dir,'observations',rows,locked)
  write(dir,use?'model':'research-only',model,locked)
  write(dir,'report',report,locked)
  console.log(JSON.stringify({key,use,selection,fit:report.fit,cal:validation.total,test:test.total,first:first.total,
    ci:test.ci,brier:[validation.brier,validation.constant,test.brier,test.constant]}))
  return report
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
