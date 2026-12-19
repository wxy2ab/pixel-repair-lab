// Public openings for full, independently substituted training panels only.
// index is a learning clock. An input map's batch number is NOT its time.
import assert from 'node:assert/strict'
import {domain,family,reference} from './mistvale-evolution-inlet-flow.mjs'
import {context as scene,learn} from './mistvale-evolution-inlet-variety-learn.mjs'
import {terms,predict} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {routes} from './mistvale-evolution-inlet-purse-policy.mjs'
import {head} from './mistvale-evolution-inlet-purse-fit.mjs'
import {fitExtra,schedule,context} from './mistvale-evolution-inlet-purse-pool.mjs'

export function menu(group){
  const arms=new Set(['base',reference(group),...family(group)])
  if(group==='leaders/open/3'||group==='leaders/open/4')for(const a of ['early','reserve'])arms.add(a)
  return [...arms]
}
export function validateMaps(maps){
  for(const m of maps){
    assert.ok(Number.isSafeInteger(m.i)&&m.i>=0&&Number.isSafeInteger(m.config.seed)&&
      m.config.seed>0&&m.config.seed<0x80000000&&m.terrain)
    assert.ok([2,3,4].includes(m.players)&&['eliminate','leaders'].includes(m.config.victory))
    assert.deepEqual([m.players,m.seats,m.config.races.length],
      [m.config.sides,Array.from({length:m.players},(_,i)=>i),m.players])
  }
  for(const get of [m=>m.i,m=>m.config.seed,m=>m.terrain])assert.equal(new Set(maps.map(get)).size,maps.length)
}
export function observe(m,rows,index,active){
  const group=domain(m.config),arms=menu(group).sort()
  assert.deepEqual(rows.map(t=>t.seat),m.seats)
  assert.equal(active.length,m.seats.length)
  const shared=y=>[y.hash,y.winner,y.timeout,y.rounds,y.actions]
  for(const {seat,results} of rows){
    assert.deepEqual(Object.keys(results).sort(),arms)
    assert.deepEqual(shared(results.base),shared(rows[0].results.base))
    assert.ok(arms.includes(active[seat])||
      (index<=210&&!m.config.townLimits?.actions&&active[seat]===null))
    for(const y of Object.values(results)){
      assert.ok(/^[a-f0-9]{64}$/.test(y.hash)&&typeof y.timeout==='boolean'&&
        [y.actions,y.losses,y.rounds].every(n=>Number.isSafeInteger(n)&&n>=0))
      assert.equal(y.win,y.winner===seat)
    }
  }
  // Store the compact all-arm evidence only in training state, not in weights.
  return {index,i:m.i,source:m.index,seed:m.config.seed,terrain:m.terrain,group,x:scene(m.config),
    invest:terms(m.config),rule:m.config.victory,races:m.config.races,active,results:rows.map(t=>t.results)}
}
function limited(history){
  return history.filter(t=>t.invest.actions).flatMap(({index,i,rule,races,invest,results,active})=>
    results.map((y,seat)=>({index,i,rule,seat,invest,race:races[seat],results:y,a:{mixed:active[seat]}})))
}
const key=x=>JSON.stringify(x)
function openGroup(history,group){
  const arms=menu(group)
  const score=x=>{
    const {player,order}=learn(history,x,arms)
    return {player,order}
  }
  // Only public scene classes observed in past batches. A new combination
  // uses the group prior, with equal weight on all its historical maps.
  const scenes=new Map(history.map(t=>[key(t.x),t.x]))
  return {prior:score([null,null,null,null,0]),
    table:Object.fromEntries([...scenes].map(([k,x])=>[k,score(x)]))}
}
export function train(history,index){
  assert.ok(history.every(t=>Number.isInteger(t.index)&&t.index<index),'Future result')
  assert.equal(new Set(history.map(t=>t.i)).size,history.length)
  const rows=limited(history),heads={},open={}
  for(const k of ['quota','army']){
    heads[k]={open:head(rows,'invest',k,routes.slice(1),()=> 'base'),defer:false,margin:.012}
  }
  for(const [group,maps] of Map.groupBy(history.filter(t=>!t.invest.actions),t=>t.group)){
    open[group]=openGroup(maps,group)
  }
  return {index,maps:history.length,seats:history.reduce((n,t)=>n+t.results.length,0),
    limited:rows.length,heads,open,search:fitExtra(rows,index)}
}
// Deploy with public rules and own race. No bank, terrain, seed, seat ID,
// opponent factions or observed outcome is required for a prediction.
export function choose(model,c,race){
  const x=terms(c)
  if(x.actions){
    const player=predict(model.heads,x,c.victory,race)
    return {player}
  }
  const g=model.open[domain(c)]
  if(!g)return {player:'base',order:menu(domain(c))}
  return g.table[key(scene(c))]??g.prior
}
export function commit(model,m){
  return {i:m.i,source:m.index,choices:m.seats.map(s=>choose(model,m.config,m.config.races[s]))}
}
export function budget(history,model){
  const rows=limited(history)
  if(!rows.length)return {}
  const outcomes=new Map(rows.map(t=>[t.i+'/'+t.seat,t.results]))
  const play=(i,s,a)=>outcomes.get(i+'/'+s)[a]
  return Object.fromEntries(['balanced','rotate'].map(style=>[style,
    schedule(rows.map(context),model.search,style,(i,seats)=>seats.map(s=>play(i,s,'base')),play)]))
}
export function stats(pages){
  const out={maps:pages.length,seats:0,base:0,original:0,player:0,gain:0,lost:0,changed:0,timeout:0,any:0}
  for(const {sample,original} of pages)for(const [s,results] of sample.results.entries()){
    const y=results[sample.active[s]],b=results[original]
    out.seats++
    out.base+=Number(results.base.win)
    out.original+=Number(b.win)
    out.player+=Number(y.win)
    out.gain+=Number(y.win&&!b.win)
    out.lost+=Number(!y.win&&b.win)
    out.changed+=Number(y.hash!==b.hash)
    out.timeout+=Number(y.timeout)
    out.any+=Number(Object.values(results).some(t=>t.win))
  }
  return out
}
