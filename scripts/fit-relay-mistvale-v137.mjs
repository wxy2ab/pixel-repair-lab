// Backward induction on two observed decision points. The first decision
// is compared with waiting *and* following the fitted second-stage policy.
// An outer map fold estimates deployment. Within its training maps, fit
// the value of waiting on separate maps from the continuation decisions.
import assert from 'node:assert/strict'
import {school,training,version} from './relay-mistvale-v137.mjs'
import {fit,endpoint} from './train-mistvale-v137.mjs'
import {M} from './mistvale-v137-runtime.mjs'
import {panel,json,summary,write,won,timeout} from './mistvale-v137-panels.mjs'
import {sha,output} from './mistvale-parallel.mjs'
await import('../games/mistvale/v137-relay.js')
const sum=(a,f)=>a.reduce((v,t)=>v+f(t),0)
const round=v=>Math.round(v*1e7)/1e7
const key=t=>t.config.seed+'/'+t.seat
const fold=t=>parseInt(sha('relay137/'+t.config.seed).slice(0,6),16)%5
// Mask all four inputs derived from V13.7's full-school critic. Its
// baseline labels contain the same maps as our outer evaluation folds.
export function mask(x){
  const copy=x.slice()
  assert.ok(x.length===M.v137Weights.critic.win.length+14&&x.every(Number.isFinite))
  for(const n of [14,13,3,2])copy[x.length-n]=0
  return copy
}
function examples(){
  const pool=school(),refs=panel('school/base')
  const rows=pool.map((t,i)=>({base:t,seed:t.config.seed,fold:fold(t),first:null,second:null,
    advance:t,supply:t,pressure:t,rounds:refs[i].frames.length}))
  for(const name of training){
    const id='relay/'+name
    assert.equal(json(id).digest,version(name))
    const data=panel(id)
    let j=0
    for(const r of rows){
      if(r.rounds<(name==='advance'?12:16))continue
      const t=r[name]=data[j++]
      assert.equal(key(t),key(r.base))
      assert.equal(t.openingHash,r.base.openingHash)
      for(const {round,x} of t.choices){
        const prop=round===12?'first':'second'
        const v=mask(x)
        if(r[prop])assert.deepEqual(r[prop],v)
        r[prop]=v
      }
      if(!t.choices.some(c=>c.choice===name))assert.equal(t.actionsSHA256,r.base.actionsSHA256)
    }
    assert.equal(j,data.length)
  }
  return rows
}
function advantage(t,b){
  if(t.actionsSHA256===b.actionsSHA256)return 0
  return endpoint(t)-endpoint(b)+.16*(timeout(b)&&won(t))-.22*(won(b)&&!won(t))-
    .055*(timeout(b)&&!timeout(t)&&!won(t))
}
function head(data,lambda){
  const mean=sum(data,t=>t.y)/data.length
  const groups=Object.values(Object.groupBy(data,t=>t.seed))
  const error=Math.sqrt(sum(groups,g=>sum(g,t=>t.y-mean)**2))/data.length
  return {n:data.length,mean:round(mean),error:round(error),w:fit(data,'y',lambda)}
}
const pick=(r,p)=>r.second?M.v137bPick(r.second,p,21):'reserveCorps'
const result=(r,k)=>k==='reserveCorps'?r.base:r[k]
function continuation(data,p){
  const heads={}
  for(const k of ['supply','pressure']){
    heads[k]=head(data.filter(r=>r.second).map(r=>({x:r.second,y:advantage(r[k],r.base),
      weight:1,seed:r.seed})),p.lambda)
  }
  return {...p,heads}
}
function learn(data,p){
  const held=new Map(),samples=[]
  for(const r of data){
    if(!r.first)continue
    if(!held.has(r.fold))held.set(r.fold,continuation(data.filter(t=>t.fold!==r.fold),p))
    const delayed=result(r,pick(r,held.get(r.fold)))
    samples.push({x:r.first,y:advantage(r.advance,delayed),seed:r.seed,weight:1})
  }
  const model=continuation(data,p)
  model.heads.advance=head(samples,p.lambda)
  return model
}
function evaluate(data,p){
  const decisions=[],models=new Map(),usage={}
  const games=data.map(r=>{
    if(!models.has(r.fold))models.set(r.fold,learn(data.filter(t=>t.fold!==r.fold),p))
    const model=models.get(r.fold)
    const choice=!r.first?'base':M.v137bPick(r.first,model,12)==='advance'?'advance':pick(r,model)
    usage[choice]=(usage[choice]??0)+1
    const t=result(r,choice)
    decisions.push({id:key(r.base),fold:r.fold,choice,actionsSHA256:t.actionsSHA256})
    return t
  })
  const lost=games.filter((t,i)=>won(data[i].base)&&!won(t)).length
  const rescued=games.filter((t,i)=>timeout(data[i].base)&&won(t)).length
  const added=games.filter((t,i)=>!timeout(data[i].base)&&timeout(t)).length
  const {wins,timeouts}=summary(games)
  return {wins,timeouts,rescued,lost,added,points:100*wins+16*rescued-16*added-22*lost,usage,decisions}
}
const settings=[
  {lambda:90,adapt:.45,penalty:.25,threshold:.014},
  {lambda:60,adapt:.68,penalty:.12,threshold:.006},
  {lambda:34,adapt:.85,penalty:.07,threshold:.002},
  {lambda:18,adapt:1,penalty:0,threshold:0}
]
function main(){
  const rows=examples(),base=summary(rows.map(t=>t.base))
  const stats=Object.fromEntries(training.map(k=>[k,summary(rows.map(t=>t[k]))]))
  const trials=settings.map(p=>evaluate(rows,p))
  const selected=trials.reduce((best,t,i)=>t.points>trials[best].points?i:best,0)
  const model=learn(rows,settings[selected])
  const sources=Object.fromEntries(['school/base','school/reserveCorps',...training.map(a=>'relay/'+a)].map(k=>[k,json(k).sha]))
  write('relay/fit',{base,stats,sources,settings,selected,trials,model})
  output(new URL('../games/mistvale/v137-relay-weights.js',import.meta.url),
    '// Generated by scripts/fit-relay-mistvale-v137.mjs\n;globalThis.MV.v137bWeights=Object.freeze('+JSON.stringify(model)+')\n')
  console.log({base,stats,selected})
  console.table(trials.map(({decisions,usage,...r})=>({...r,...usage})))
}
if(import.meta.main)main()
