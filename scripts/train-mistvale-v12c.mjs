// Matched full-episode contextual Q estimation. Only training logs are read.
// Multiple seats and counterfactual plans always share the same map fold.
import assert from 'node:assert/strict'
import {dir,schedule,faction} from './mistvale-v12c-maps.mjs'
import {sha,output,src,rows} from './mistvale-parallel.mjs'
import {M} from './mistvale-v12b-runtime.mjs'
await import('../games/mistvale/v12-marshal.js')
await import('../games/mistvale/v12c-policy.js')

const round=x=>Math.round(x*1e6)/1e6
function reward({seat,result}){
  if(result.winner===null)return result.outAt?.[seat]!=null?-1:-.25
  if(result.winner!==seat)return -1
  const swift=Math.max(0,1-result.rounds/45)
  return round(1+.06*swift+.06/(1+result.losses[seat]/8)+.03*Math.min(1,result.lordHP[seat]/48))
}
const sets=Object.fromEntries(Object.keys(M.v12Plans).map(h=>[h,[]]))
const extraPath=new URL('train-reserves.jsonl',dir),reserves=rows(extraPath)
const dataSHA256={reserves:sha(src(extraPath))}
let extraRow=0
for(const pool of ['duel','triad','wide']){
  const path=new URL('train-'+pool+'.jsonl',dir),data=rows(path)
  const stamp=JSON.parse(src(new URL('train-'+pool+'.json',dir)))
  assert.equal(stamp.sha256,sha(src(path)))
  dataSHA256[pool]=stamp.sha256
  let row=0
  const boards=new Map()
  for(const {config,seat,i} of schedule('train').filter(t=>t.pool===pool)){
    const race=faction(config,seat)
    const head=pool==='duel'&&race===4?'tide':pool
    const count=M.v12Plans[head].length,g=data.slice(row,row+count)
    const plans=M.v12cPlans[head]
    const extra=plans.length-count
    g.push(...reserves.slice(extraRow,extraRow+extra))
    extraRow+=extra
    assert.equal(g.length,plans.length)
    const {openingHash,x}=g[0]
    assert.equal(x.length,21)
    assert.ok(x.every(Number.isFinite))
    assert.equal(x[20],race)
    if(!boards.has(i))boards.set(i,openingHash)
    for(const [j,r] of g.entries()){
      assert.deepEqual([r.config,r.seat,r.i,r.plan,r.x,r.openingHash],[config,seat,i,plans[j],x,boards.get(i)])
      assert.ok(r.turns.every(n=>n>0))
    }
    // The map number is used for splitting only.
    const fold=parseInt(sha(pool+'-fold-'+i).slice(0,8),16)%6
    sets[head].push({x,fold,wins:g.map(r=>+(r.result.winner===seat)),
      draws:g.map(r=>+(r.result.winner===null)),returns:g.map(reward)})
    row+=count
  }
  assert.equal(row,data.length)
}
assert.equal(extraRow,reserves.length)
// Second-stage matched trials retain four contenders. Refit only this
// head. Initial, extra and coast samples are all training openings.
const coastFile=new URL('coast-train.jsonl',dir)
const coast=rows(coastFile)
dataSHA256.coast=sha(src(coastFile))
const shortlist=['standard','barrage','rampart','column']
const indices=shortlist.map(p=>M.v12cPlans.tide.indexOf(p))
const subset=a=>indices.map(j=>a[j])
sets.tide=sets.tide.map(g=>({...g,returns:subset(g.returns),wins:subset(g.wins),draws:subset(g.draws)}))
assert.equal(coast.length,400)
const seen=new Set()
for(let i=0;i<coast.length;i+=shortlist.length){
  const group=coast.slice(i,i+shortlist.length)
  const {config,seat,openingHash,x}=group[0]
  assert.ok(config.seed>=210000000&&config.seed<227000000&&!seen.has(config.seed))
  seen.add(config.seed)
  assert.equal(faction(config,seat),4)
  assert.ok(x.length===21&&x[20]===4&&x.every(Number.isFinite))
  for(const [j,t] of group.entries()){
    assert.deepEqual([t.config,t.seat,t.x,t.openingHash,t.plan,t.selected],
      [config,seat,x,openingHash,shortlist[j],shortlist[j]])
  }
  const fold=parseInt(sha('coast-fold-'+config.seed).slice(0,8),16)%6
  sets.tide.push({x,fold,wins:group.map(t=>+(t.result.winner===seat)),
    draws:group.map(t=>+(t.result.winner===null)),returns:group.map(reward)})
}
const facets={
  roster:[[7,.5],[8,.4],[9,1],[10,.5],[11,.5],[12,.5]],
  gap:[[0,1],[19,.015]],
  fog:[[3,3],[4,3]],
  stock:[[2,2]],
  quota:[[5,1.2],[6,.5],[18,2]],
  race:[[20,3]],
  goals:[[13,1.5],[14,1.3],[15,1.4],[16,.6],[17,.1]],
  field:[[0,.18],[1,.12],[2,.23],[3,.44],[4,.21],[19,.004]]
}
const kernels=[[],['roster'],['roster','quota'],['gap'],['gap','goals'],['fog'],['stock'],
  ['race','goals'],['race','gap'],['race','fog'],['roster','field','quota'],
  ['quota'],['race'],['race','quota'],['goals','quota'],
  ['quota','field'],['race','field','quota'],['race','field','quota','goals']]
function fit(games,axes,strength){
  const prior=games[0].returns.map((_,k)=>round(games.reduce((n,r)=>n+r.returns[k],0)/games.length))
  const points=axes.length?games.map(g=>[g.x,g.returns]):[]
  return {prior,strength,axes,points}
}
function score(games,choose){
  const counts=games[0].returns.map(()=>0)
  let wins=0,draws=0,sum=0
  for(const g of games){
    const k=choose(g)
    counts[k]++
    wins+=g.wins[k];draws+=g.draws[k];sum+=g.returns[k]
  }
  return {wins,draws,mean:round(sum/games.length),counts}
}
function train(head,set){
  const plans=head==='tide'?shortlist:M.v12cPlans[head],trials=[]
  const pick=(g,model)=>plans.indexOf(M.v12MarshalPick(g.x,head,model))
  for(const parts of kernels){
    const axes=parts.flatMap(k=>facets[k])
    for(const strength of axes.length?[3,12]:[1]){
      const models=Array.from({length:6},(_,i)=>({...fit(set.filter(g=>g.fold!==i),axes,strength),arms:plans}))
      trials.push({parts,axes,strength,...score(set,g=>pick(g,models[g.fold]))})
    }
  }
  // Prefer the simplest model within one win of the leader, then return.
  const max=Math.max(...trials.map(t=>t.wins))
  const best=trials.filter(t=>t.wins>=max-1).sort((a,b)=>
    a.axes.length-b.axes.length||b.mean-a.mean||b.strength-a.strength)[0]
  const model=fit(set,best.axes,best.strength),incumbent=score(set,()=>0)
  if(head==='tide'){
    model.arms=plans
    // A two-win edge across 150 held-out training seats is too small to
    // replace the incumbent. Keep the original controller on a near tie.
    model.keepIncumbent=best.wins<=incumbent.wins+2
  }
  const stats={count:set.length,plans,incumbent,validation:best,
    training:score(set,g=>pick(g,model)),trials}
  console.log(head,stats.count,stats.incumbent.wins,best.parts.join('+'),best.wins,best.counts)
  return {model,stats}
}
const heads={},stats={}
for(const [head,set] of Object.entries(sets)){
  const fit=train(head,set)
  heads[head]=fit.model
  stats[head]=fit.stats
}
const body=JSON.stringify(heads)
output(new URL('../games/mistvale/v12-marshal-weights.js',import.meta.url),
  '// Fitted by scripts/train-mistvale-v12c.mjs\n;globalThis.MV.v12MarshalModel='+body+'\n')
output(new URL('fit.json',dir),JSON.stringify({dataSHA256,modelSHA256:sha(body),
  trainerSHA256:sha(src(new URL(import.meta.url))),stats},null,2)+'\n')
