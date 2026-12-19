// Only native V13.12 baseline actions from complete SEARCH maps. A label
// spans the end order through the next opportunity to act, not one command.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {grid,home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'

const revision=digest(['data','policy'].map(id=>readFileSync(new URL('./mistvale-evolution-inlet-early-threat-'+id+'.mjs',import.meta.url),'utf8')))
const finalRound=14
export const root=join(home,'..','inlet-early-threat',revision)
export function replay(M,mask,map,data){
  const g=open(map.config),labels=[],pending=new Map()
  let initial,previous
  function read(){
    const live=g.view()
    live.config.seed=0
    const x=mask.wrap(v=>({next:()=>observeThreat(M,v)}))(live).next(live)
    assert.ok(x&&Object.values(x).every(Number.isFinite))
    return x
  }
  function close(k){
    const row=pending.get(k)
    if(!row)return
    labels.push(row)
    pending.delete(k)
  }
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k!==previous?.seat||r!==previous?.round){
        close(k)
        if(r>finalRound&&!pending.size)break
        initial=r<=finalRound?read():null
      }
      if(initial&&a.kind==='end'){
        const end=read(),lord=g.s.units.find(u=>!u.side&&u.type==='leader')
        assert.equal(lord.hp,end.hp)
        assert.ok(!pending.has(k))
        pending.set(k,{i:map.i,seat:k,round:r,offset:j,id:lord.id,start:initial,end,
          attacked:0,damaged:0,lost:0,damage:0})
      }
      const before=new Map(g.s.units.filter(u=>u.type==='leader').map(u=>[u.id,u.hp]))
      assert.ok(g.act(a))
      for(const [seat,t] of pending){
        const hp=g.s.units.find(u=>u.id===t.id)?.hp??0
        if(k!==seat&&a.kind==='attack'&&a.target===t.id)t.attacked=1
        if(k!==seat&&a.kind!=='end'&&hp<before.get(t.id)){
          t.damaged=1
          t.damage+=before.get(t.id)-hp
        }
        if(hp<=0){
          assert.equal(data.result.outAt[seat],g.result().outAt[seat])
          t.lost=1
          close(seat)
        }
      }
      previous={seat:k,round:r}
    }
    if(g.s.phase!=='playing'){
      assert.deepEqual(g.result(),data.result)
      for(const k of pending.keys())close(k)
    }
    assert.equal(pending.size,0)
    return labels
  }finally{g.dispose()}
}
export function extract(last=210,verify=false){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set()
  try{
    const pages=[],plan={revision,split:'search',first:184,last:210,trainEnd:200,calibrateEnd:204,finalRound,
      source:grid.split(/[\\/]/).at(-1)}
    save(root,'plan',plan,verify)
    console.log(JSON.stringify(plan))
    for(const stage of stages(184,last)){
      const {index}=stage,name='batch-'+index
      const maps=stage.plan.maps.filter(m=>m.players>=3&&m.config.victory==='leaders'&&m.config.townLimits?.actions)
      assert.equal(maps.length,8)
      assert.ok(maps.every(m=>!seen.has(m.terrain)&&seen.add(m.terrain)))
      const closed=existsSync(join(root,name+'.json'))
      const rows=!verify&&closed?get(root,name).rows:maps.map(m=>{
        const j=stage.rows.findIndex(r=>r.i===m.i),{one,link}=artifact(stage,j,'base')
        for(const seat of m.seats){
          const row=stage.rows[j+seat]
          assert.deepEqual([row.i,row.seat,row.links.base,row.results.base],[m.i,seat,link,terminal(one.data,seat)])
        }
        return {i:m.i,terrain:m.terrain,players:m.players,link,observations:replay(M,mask,m,one.data)}
      })
      const source=stage.grid,page={revision,index,source,rows,hash:digest(rows)}
      save(root,name,page,closed||verify)
      pages.push(digest(page))
      const all=rows.flatMap(t=>t.observations)
      console.log(JSON.stringify({index,n:all.length,lost:all.filter(t=>t.lost).length}))
    }
    if(last===210)save(root,'complete',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)extract(Number(process.argv[2]??210),process.argv[3]==='--verify')
