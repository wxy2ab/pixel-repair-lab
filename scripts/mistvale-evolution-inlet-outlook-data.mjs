import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as previous} from './mistvale-evolution-inlet-early-threat-duel.mjs'
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-data.mjs')])
export const root=join(home,'outlook-data',revision)
// A decision is eligible even if its own attack ends the game. Use
// successive physical activations instead of calendar round boundaries.
export function labels(trace,outcome,points){
  return points.map(({offset,seat,round,id,x},j)=>{
    const end=points.find((t,i)=>i>j&&t.seat===seat)?.offset??trace.length
    const orders=trace.slice(offset,end),over=end===trace.length&&!outcome.timeout
    const enemy=orders.filter(([k])=>k!==seat),own=orders.filter(([k])=>k===seat)
    const hits=enemy.filter(([,,a])=>a.kind==='attack'&&a.target===id)
    const wind=enemy.filter(([,,a])=>a.kind==='use'&&a.item==='tailwind')
    return {offset,seat,round,x,ended:own.at(-1)[2].kind==='end',lost:Number(over&&outcome.winner===1-seat),
      win:Number(over&&outcome.winner===seat),hits:hits.length,wind:wind.length,orders:enemy.length,
      spent:own.filter(([,,a])=>a.kind==='use'&&a.item==='tailwind').length}
  }).filter(t=>t.round<=14)
}
export function replay(M,mask,map,data){
  const g=open(map.config),points=[]
  try{
    assert.deepEqual([map.players,g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],
      [2,data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>15)break
      assert.deepEqual([g.side,g.s.round],[seat,round])
      const last=points.at(-1)
      if(last?.seat!==seat||last.round!==round){
        const live=g.view();live.config.seed=0
        const id=live.units.find(u=>!u.side&&u.type==='leader').id
        const x=mask.wrap(v=>({next:()=>scan(M,v)}))(live).next(live)
        if(round<=14)assert.ok(x&&x.round===round&&x.secondSeat===seat)
        points.push({offset,seat,round,id,x})
      }
      if(round===15&&seat===1)break
      assert.ok(g.act(a))
    }
    const base=map.seats.map(k=>terminal(data,k))
    return {i:map.i,terrain:map.terrain,index:map.index,base,points:labels(data.trace,base[0],points)}
  }finally{g.dispose()}
}
function crosscheck(t,prior){
  const closed=t.points.filter(q=>q.ended)
  assert.equal(closed.length,prior.observations.length)
  for(const r of prior.observations){
    const q=closed.find(v=>v.round===r.round&&v.seat===r.seat)
    assert.ok(q&&q.offset<=r.offset)
    assert.deepEqual([q.lost,Number(q.hits>0)],[r.lost,r.attacked])
    for(const [k,v] of Object.entries(r.start))assert.ok(Math.abs(v-q.x[k])<.00001,k)
  }
}
export function load(){
  const plan=get(root,'plan'),seal=get(root,'summary')
  assert.deepEqual([digest(plan),plan.split,seal.pages.length],[seal.plan,'search',27])
  return {seal:digest(seal),block(first,last){
    assert.ok(first>=184&&first<=last&&last<=210)
    const maps=[]
    for(let n=first;n<=last;n++){
      const page=get(root,'batch-'+n)
      assert.deepEqual([page.index,digest(page)],[n,seal.pages[n-184]])
      maps.push(...page.maps)
    }
    assert.equal(new Set(maps.map(t=>t.terrain)).size,maps.length)
    return maps
  }}
}
export function run(last,verify){
  assert.ok(last>=184&&last<=210&&Number.isInteger(last))
  const unlock=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const old=get(previous,'complete'),plan={revision,split:'search',source:digest(old),first:184,last:210}
    assert.deepEqual([get(previous,'plan').split,digest(get(previous,'plan'))],['search',old.plan])
    console.log(root)
    save(root,'plan',plan,verify)
    const pages=[]
    for(const stage of stages(184,last)){
      const {index}=stage,name='batch-'+index,prior=get(previous,name)
      assert.deepEqual([digest(prior),prior.source],[old.pages[index-184],stage.grid])
      const closed=existsSync(join(root,name+'.json'))
      const maps=!verify&&closed?get(root,name).maps:prior.rows.map(q=>{
        const m=stage.plan.maps.find(t=>t.i===q.i),j=stage.rows.findIndex(t=>t.i===q.i)
        const {one,link}=artifact(stage,j,'base')
        assert.deepEqual([link,m.terrain,m.index],[q.link,q.terrain,index])
        const t=replay(M,mask,m,one.data)
        assert.deepEqual(t.base,stage.rows.slice(j,j+2).map(r=>r.results.base))
        crosscheck(t,q)
        return t
      })
      const page={index,source:digest(prior),maps}
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      console.log(index,maps.length,maps.flatMap(t=>t.points).length)
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();unlock()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv.includes('--verify'))
