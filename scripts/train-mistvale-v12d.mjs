// One paired rollout per arm, board and physical seat. Never open the
// held-out test panels, historical diagnoses or any baseline log here.
import assert from 'node:assert/strict'
import {dir,schedule,faction} from './mistvale-v12d-maps.mjs'
import {M} from './mistvale-v12c-runtime.mjs'
import {src,rows,output,sha} from './mistvale-parallel.mjs'
await import('../games/mistvale/v12d-policy.js')
const hashes={}
const load=name=>{
  const f=new URL(name+'.jsonl',dir)
  hashes[name]=sha(src(f))
  return rows(f)
}
const won=r=>+(r.result.winner===r.seat)
const sum=a=>a.reduce((v,x)=>v+x,0)
const mean=a=>sum(a)/a.length
const round=x=>Math.round(x*1e6)/1e6

// A new plan needs support from enough independent openings and a
// positive lower bound for the fraction of changed games it improves.
// The one-sided 90% Wilson screen is an admission heuristic.
function fitDuel(){
  const old=['train-duel','train-reserves','coast-train'].flatMap(name=>load('../q-v12c/'+name))
  const matched=Object.values(Object.groupBy(old.filter(t=>faction(t.config,t.seat)===4&&
    ['standard','column'].includes(t.plan)),t=>t.config.seed+'/'+t.seat))
  assert.equal(matched.length,150)
  const groups={}
  for(const [a,b] of matched){
    assert.deepEqual([a.plan,b.plan],['standard','column'])
    assert.deepEqual([a.config,a.seat,a.x,a.openingHash],[b.config,b.seat,b.x,b.openingHash])
    const fog=a.config.fog==='all'?'full':'other',cap=a.config.townLimits?.actions||0
    const g=groups[fog+'/'+cap]??={fog,cap,count:0,before:0,after:0,gained:0,lost:0}
    ++g.count;g.before+=won(a);g.after+=won(b)
    g.gained+=+(won(a)<won(b));g.lost+=+(won(a)>won(b))
  }
  const model={full:[],other:[]}
  for(const g of Object.values(groups)){
    const k=g.gained+g.lost,z=1.281552,p=k?g.gained/k:0
    const lower=k?(p+z*z/(2*k)-z*Math.sqrt((p*(1-p)+z*z/(4*k))/k))/(1+z*z/k):0
    g.lower=round(lower)
    g.admit=g.count>=15&&g.after>=g.before+3&&lower>.5
    if(g.admit)model[g.fog].push(g.cap)
  }
  const all=Object.values(groups)
  const wins=sum(all.map(g=>g.admit?g.after:g.before)),before=sum(all.map(g=>g.before))
  assert.ok(wins>=before)
  console.log('duel',matched.length,before,wins,model)
  return {model,stats:{groups,before,wins}}
}
const duel=fitDuel()
if(['--write','--verify'].includes(process.argv.at(-1))){
  output(new URL('duel-fit.json',dir),JSON.stringify(duel,null,2)+'\n')
}
if(process.argv.includes('--duel-only'))process.exit(0)

function reward(r){
  const t=r.result,j=r.seat
  if(!won(r))return t.outAt[j]!==null?-1:t.winner===null?-.42:-1
  return round(1+.05*(t.lordHP[j]>0)+.05/(1+t.losses[j]/10)+.03*Math.max(0,1-t.rounds/48))
}
const sets=Object.fromEntries(Object.keys(M.v12dPlans).map(name=>[name,[]]))
function pairs(name){
  const a=load(name)
  const meta=JSON.parse(src(new URL(name+'.json',dir)))
  assert.equal(meta.sha256,hashes[name])
  assert.equal(a.length,meta.count)
  return a
}
const core=pairs('core-multi'),sea=pairs('learn-sea'),dusk=pairs('learn-dusk')
const fixtures=schedule('train')
let left=0,right=0
for(const [i,job] of fixtures.entries()){
  const seaArmy=job.group!=='dusk4'
  const k=seaArmy?left:right,extra=seaArmy?sea:dusk
  if(seaArmy)left+=2
  else right+=2
  const g=[core[i*2],core[i*2+1],extra[k],extra[k+1]]
  const {group,config,seat}=job,{x,openingHash}=g[0]
  assert.ok(x.length===21&&x[20]===faction(config,seat)&&x.every(Number.isFinite))
  for(const [j,t] of g.entries()){
    assert.deepEqual([t.group,t.config,t.seat,t.x,t.openingHash,t.plan],
      [group,config,seat,x,openingHash,M.v12dPlans[group][j]])
    assert.ok(t.turns.every(n=>n>0))
  }
  const fold=parseInt(sha('v12d-fold/'+config.seed).slice(0,8),16)%6
  sets[group].push({fold,x,wins:g.map(won),q:g.map(reward),draws:g.map(t=>+(t.result.winner===null))})
}
assert.deepEqual([core.length,sea.length,dusk.length],[fixtures.length*2,left,right])

function fit(group,set,keys,prior){
  const plans=M.v12dPlans[group]
  const avg=plans.map((_,j)=>round(mean(set.map(g=>g.q[j]))))
  const bins=Object.groupBy(set,g=>M.v12dBin(g.x,keys))
  const cells={}
  for(const [key,samples] of Object.entries(bins)){
    if(samples.length<6)continue
    cells[key]=plans.map((_,j)=>round((avg[j]*prior+sum(samples.map(g=>g.q[j])))/(prior+samples.length)))
  }
  return {plans,keys,prior,mean:avg,cells}
}
function score(set,fn){
  const idx=set.map(fn)
  const total=field=>sum(set.map((g,i)=>g[field][idx[i]]))
  return {wins:total('wins'),draws:total('draws'),return:round(total('q')/set.length),
    counts:[0,1,2,3].map(j=>idx.filter(k=>k===j).length)}
}
const models={duel:duel.model},stats={duel:duel.stats}
for(const [group,set] of Object.entries(sets)){
  const plans=M.v12dPlans[group]
  const keys=[[],...['fog','economy','income','city','goal','project','gap','close','large'].map(k=>[k]),
    ['goal','city'],['goal','economy'],['city','economy'],['close','income']]
  const trials=[]
  const pick=(g,m)=>plans.indexOf(M.v12dChoice(g.x,m))
  for(const fields of keys){
    for(const prior of fields.length?[6,20]:[0]){
      const fits=Array.from({length:6},(_,f)=>fit(group,set.filter(t=>t.fold!==f),fields,prior))
      trials.push({keys:fields,prior,...score(set,g=>pick(g,fits[g.fold]))})
    }
  }
  const fixed=plans.map((plan,j)=>({plan,...score(set,()=>j)}))
  const best=Math.max(...trials.map(t=>t.wins))
  const selected=trials.filter(t=>t.wins>=best-1).sort((a,b)=>
    a.keys.length-b.keys.length||b.wins-a.wins||b.return-a.return||b.prior-a.prior)[0]
  const model=fit(group,set,selected.keys,selected.prior)
  // If a fitted split fails to outperform the existing controller, leave
  // that faction on its own incumbent. No transfer between distinct heads.
  model.fallback=selected.wins<=fixed[0].wins&&selected.return<=fixed[0].return
  let training=score(set,g=>pick(g,model))
  if(training.wins<fixed[0].wins||selected.wins<fixed[0].wins){
    model.fallback=true
    training=fixed[0]
  }
  models[group]=model
  stats[group]={count:set.length,fixed,validation:selected,training,trials}
  console.log(group,set.length,fixed.map(t=>t.wins),selected.keys,selected.wins,training.counts,model.fallback)
}
const body=JSON.stringify({version:'12.4',...models})
output(new URL('../games/mistvale/v12d-weights.js',import.meta.url),
  '// Generated by scripts/train-mistvale-v12d.mjs\n;globalThis.MV.v12dWeights='+body+'\n')
output(new URL('fit.json',dir),JSON.stringify({hashes,modelSHA256:sha(body),trainerSHA256:sha(src(new URL(import.meta.url))),stats},null,2)+'\n')
