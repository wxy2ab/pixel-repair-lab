// Offline SEARCH diagnostic. This loader never opens the full-data seal,
// a fit, or a page beyond batch 204. Each fold holds out whole batches.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {arms,groups,methods,fit,predict,choose,label} from './mistvale-evolution-inlet-draft-probe-model.mjs'

const revision='51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05'
const source=join(home,'pivot-data',revision),out=join(home,'..','inlet-draft-probe')
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0)
const count=(a,f)=>a.filter(f).length
const by=(keys,fn)=>Object.fromEntries(keys.map(k=>[k,fn(k)]))
const fixed=x=>Number(x.toFixed(8))
export const blocks=[[184,187],[188,190],[191,193],[194,196],[197,200]]
const inRange=(t,lo,hi)=>t.index>=lo&&t.index<=hi
const weight=t=>1/t.invest.players

export function validate(rows){
  const seen=new Set()
  for(const [i,ts] of Map.groupBy(rows,t=>t.i)){
    const {terrain,index,invest,rule,results}=ts[0]
    assert.ok(Number.isSafeInteger(i)&&terrain&&!seen.has(terrain))
    seen.add(terrain)
    assert.ok(Number.isInteger(index)&&index>=184&&index<=204&&[2,3,4].includes(invest.players))
    assert.equal(ts.length,invest.players)
    for(const [seat,t] of ts.entries()){
      assert.deepEqual([t.index,t.terrain,t.rule,t.seat,t.invest.players,t.enlist?.x.players,
        t.results.base.hash,t.results.base.winner],[index,terrain,rule,seat,ts.length,ts.length,
        results.base.hash,results.base.winner])
      for(const a of ['base',...arms]){
        const y=t.results[a]
        assert.equal(y.win,y.winner===seat)
        assert.ok(typeof y.timeout==='boolean'&&!(y.win&&y.timeout))
      }
    }
  }
  return rows
}
export function load(first,last,fetch=get){
  assert.ok(Number.isInteger(first)&&Number.isInteger(last)&&first>=184&&last<=204&&first<=last)
  const plan=fetch(source,'plan'),hashes=[],rows=[]
  assert.deepEqual([plan.split,plan.revision,plan.trainEnd,plan.selectEnd],['search',revision,200,204])
  for(let index=first;index<=last;index++){
    const p=fetch(source,'batch-'+index)
    assert.deepEqual([p.index,p.revision,p.hash,p.rows.length],[index,revision,digest(p.rows),72])
    assert.ok(p.rows.every(t=>t.index===index))
    hashes.push(digest(p))
    rows.push(...p.rows)
  }
  assert.equal(new Set(rows.map(t=>t.i)).size,24*(last-first+1))
  return {hashes,rows:validate(rows)}
}
export function folds(rows,forward){
  validate(rows)
  assert.ok(rows.every(t=>inRange(t,184,200)))
  return blocks.slice(forward?2:0).map(([lo,hi])=>{
    const held=rows.filter(t=>inRange(t,lo,hi))
    const train=rows.filter(t=>forward?t.index<lo:!inRange(t,lo,hi))
    assert.ok(held.length&&train.length)
    return {lo,hi,train,held}
  })
}
function runFit(rows){
  return by(methods,k=>fit(rows,k))
}
function forecasts(models,rows){
  return rows.map(t=>({t,y:label(t.results),scores:by(methods,k=>predict(models[k],t))}))
}
function error(items,k,target){
  const den=sum(items,({t})=>weight(t))
  const mse=j=>sum(items,({t,scores,y})=>weight(t)*(scores[k][j]-y[j])**2)/den
  return {guild:fixed(mse(target)),line:fixed(mse(target+2)),mean:fixed((mse(target)+mse(target+2))/2)}
}
function rates(items,play){
  const rows=items.map(e=>{const a=play(e);return {a,b:e.t.results.base,y:e.t.results[a],t:e.t}})
  const den=sum(rows,r=>weight(r.t))
  const delta=k=>fixed(sum(rows,r=>weight(r.t)*(Number(r.y[k])-Number(r.b[k])))/den)
  const n=f=>count(rows,f)
  return {wins:n(r=>r.y.win),rescued:n(r=>r.y.win&&!r.b.win),lost:n(r=>!r.y.win&&r.b.win),
    timeouts:n(r=>r.y.timeout),newTimeout:n(r=>r.y.timeout&&!r.b.timeout),
    avoidedTimeout:n(r=>!r.y.timeout&&r.b.timeout),mapWinDelta:delta('win'),mapTimeoutDelta:delta('timeout'),
    picks:by(['base',...arms],a=>n(r=>r.a===a))}
}
export function summarize(items){
  const references=by(['base',...arms],k=>rates(items,()=>k))
  const models=by(methods,k=>({
    win:error(items,k,0),timeout:error(items,k,1),
    policy:rates(items,e=>choose(e.scores[k])),safe:rates(items,e=>choose(e.scores[k],true))
  }))
  const terrain=new Set(items.map(x=>x.t.terrain)),batches=Map.groupBy(items,e=>e.t.index)
  const evidence=by([...groups,'combined'],k=>{
    const delta=items=>error(items,'opening',0).mean-error(items,k,0).mean
    const changes=[...batches.values()].map(delta)
    return {mseReduction:fixed(delta(items)),positiveBatches:count(changes,x=>x>0),batches:batches.size}
  })
  return {seats:items.length,maps:terrain.size,references,models,evidence}
}
function cross(rows,forward){
  const tests=folds(rows,forward)
  const outputs=tests.flatMap(({train,held})=>forecasts(runFit(train),held))
  return {blocks:tests.map(({lo,hi,train,held})=>({lo,hi,train:train.length,held:held.length})),
    ...summarize(outputs)}
}
// Select one feature family before the later pages are opened. Selection
// rewards lower paired win-difference MSE across both validation schemes.
export function select(cv,future){
  const candidates=[...groups,'combined']
  const scores=candidates.map(k=>({k,gain:fixed((cv.evidence[k].mseReduction+future.evidence[k].mseReduction)/2)}))
  scores.sort((a,b)=>b.gain-a.gain)
  return {scores,best:scores[0].k,positive:scores[0].gain>0}
}
function prevalence(rows){
  const stats=f=>count(rows,t=>f(t.enlist.stats))
  return {guildBuild:stats(s=>s.guild_build),guildHero:stats(s=>s.guild_hero),
    guildMove:stats(s=>s.guild_move),lineRecruit:stats(s=>s.line_unit),affordable:stats(s=>s.affordable),
    direct:count(rows,t=>t.enlist.x.direct>0)}
}
export function run(verify=false){
  const {hashes,rows}=load(184,200)
  const code=digest(['','-model'].map(s=>readFileSync(new URL('./mistvale-evolution-inlet-draft-probe'+s+'.mjs',import.meta.url),'utf8')))
  const spec={code,revision,hashes,split:'search',blocks,trainEnd:200,calibration:[201,204]}
  const key=digest(spec),dir=join(out,key)
  const store=(name,item)=>save(dir,name,item,verify)
  store('plan',spec)
  const cv=cross(rows,false),future=cross(rows,true),choice=select(cv,future)
  const frozen=runFit(rows)
  store('cv',cv)
  store('forward',future)
  store('selection',{choice,models:digest(frozen),prevalence:prevalence(rows)})
  store('models',frozen)
  const check=load(201,204)
  validate([...rows,...check.rows])
  const prediction=forecasts(frozen,check.rows)
  const calibration=summarize(prediction)
  const grouped=Object.fromEntries([...Map.groupBy(prediction,e=>e.t.rule+'/'+e.t.invest.players)].map(([k,xs])=>
    [k,{n:xs.length,base:rates(xs,()=> 'base'),budget:rates(xs,e=>choose(e.scores.budget)),
      selected:rates(xs,e=>choose(e.scores[choice.best])),safe:rates(xs,e=>choose(e.scores[choice.best],true))}]))
  store('calibration',{hashes:check.hashes,prevalence:prevalence(check.rows),grouped,...calibration})
  const summary={key,choice,cv:digest(cv),forward:digest(future),calibration:digest(calibration)}
  store('summary',summary)
  console.log(JSON.stringify({key,choice,base:calibration.references.base,budget:calibration.models.budget,selected:calibration.models[choice.best]}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
