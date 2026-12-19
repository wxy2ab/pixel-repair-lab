// Offline-only fault localisation. Use the completed incumbent to identify
// turns for a new search. No damage log or hidden state enters a controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'closure-survey',revision)
export const first=200,last=204
export function inspect(map,seat,data){
  const g=open(map.config),turns=[]
  const side=u=>(g.side+u.side)%map.players
  const lord=u=>u.type==='leader'&&u.hp>0
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    let turn
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.ok(k===g.side&&g.s.round===r)
      if(k===seat&&turn?.round!==r){
        const live=g.view(),own=live.units.filter(u=>!u.side&&u.hp>0&&!u.guard&&!u.z&&!u.transport)
        const chief=own.find(lord)
        assert.ok(chief)
        const enemies=live.units.filter(u=>u.side&&u.hp>0&&!u.guard&&!u.z&&!u.transport)
        const threats=enemies.filter(u=>M.distance(u,chief)<=M.stats(u).mp+M.stats(u).reach)
        const targets=enemies.filter(lord).map(t=>{
          const fighters=own.filter(u=>!u.acted&&M.distance(u,t)<=M.stats(u).reach+u.mp)
          const near=fighters.filter(u=>M.distance(u,t)<=M.stats(u).reach)
          return {hp:t.hp,ready:fighters.length,near:near.length}
        })
        turn={round:r,offset,ours:own.length,hp:chief.hp,remaining:g.s.units.filter(lord).length-1,
          targets,threats:threats.length,attacks:0,received:0,least:null,kills:0,damage:0}
        turns.push(turn)
      }
      const victim=a.kind==='attack'?g.s.units.find(u=>u.id===a.target&&lord(u)):null
      const mine=victim&&side(victim)===seat,hp=victim?.hp
      assert.ok(g.act(a))
      if(!turn||!victim)continue
      const after=g.s.units.find(u=>u.id===a.target)?.hp??0
      if(mine){
        turn.received++
        turn.damage+=Math.max(0,hp-after)
      }else if(k===seat){
        turn.attacks++
        if(after<=0)turn.kills++
        else turn.least=Math.min(turn.least??Infinity,after)
      }
    }
    assert.deepEqual(g.result(),data.result)
    const out=data.result.outAt[seat]
    return {out,alive:out==null,turns}
  }finally{g.dispose()}
}
export function roster(inputs){
  const jobs=[]
  for(const {index,rows} of inputs)for(const [j,t] of rows.entries()){
    if(!t.group.startsWith('leaders/limited/')||Object.values(t.results).some(y=>y.win))continue
    assert.equal(Object.keys(t.results).length,5)
    jobs.push({index,j,i:t.i,seat:t.seat,players:t.players})
  }
  return jobs.sort((a,b)=>a.players-b.players||a.index-b.index)
}
export function run(verify){
  const inputs=stages(first,last),jobs=roster(inputs)
  const spec={revision,split:'search',stamps:inputs.map(t=>t.stamp),jobs}
  const done=verify?()=>{}:lock(root)
  try{
    save(root,'plan',spec,verify)
    let chain=digest(spec)
    console.log(JSON.stringify({revision,n:jobs.length}))
    for(const [z,job] of jobs.entries()){
      const {index,i,seat,j}=job,source=inputs[index-first],t=source.rows[j]
      const map=source.plan.maps.find(v=>v.i===i),key='seat-'+(z+1)
      if(verify||!existsSync(join(root,key+'.json'))){
        const seen=new Set(),studies=[]
        for(const [arm,y] of Object.entries(t.results)){
          if(seen.has(y.hash))continue
          seen.add(y.hash)
          const {one,link}=artifact(source,j,arm)
          assert.deepEqual([link,terminal(one.data,seat),one.data.repairs],[t.links[arm],y,[]])
          const survey=inspect(map,seat,one.data)
          studies.push({arm,y,link,...survey})
        }
        const entry={chain,job,studies}
        save(root,key,entry,verify)
        console.log(JSON.stringify({i,seat,z:z+1,arms:studies.map(s=>s.arm),
          min:studies.map(s=>Math.min(100,...s.turns.map(t=>t.least??100))),
          turns:studies.map(s=>s.turns.length)}))
      }
      const page=get(root,key)
      assert.deepEqual([page.chain,page.job],[chain,job])
      chain=digest(page)
    }
    save(root,'summary',{chain,n:jobs.length},verify)
  }finally{done()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
