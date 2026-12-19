import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest,get,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,neutral,pack,sandbox,save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

const eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))
const revision=sha(readFileSync(new URL(import.meta.url)))
export async function review(api,weights){
  const {neutral:rule}=await import('./mistvale-evolution-inlet-harbor-pair-train.mjs')
  const {locked,root}=await import('./mistvale-evolution-inlet-harbor-pair-study.mjs')
  const {chance,select,inputs}=await import('./mistvale-evolution-inlet-harbor-pair-policy.mjs')
  const {read:boards}=await import('./mistvale-evolution-inlet-shoal-board.mjs')
  const {read:fields}=await import('./mistvale-evolution-inlet-harbor-field.mjs')
  const {scene}=await import('./mistvale-evolution-inlet-shoal-meter.mjs')
  const {pick}=await import('./mistvale-evolution-inlet-shoal-player.mjs')
  const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const all=[],rows=get(root,'rows'),summary=get(root,'summary')
  eq([neutral,summary.rows,summary.ticket],[rule,digest(rows),digest(get(root,'ticket'))])
  const value=locked().models.matrix.value
  for(let index=205;index<=210;index++){
    const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
    const plan=get(dir,'plan'),table=get(dir,'rows'),xs=boards(index),ms=fields(index)
    eq([plan.config.split,digest(plan),digest(table),table.length],['search',stamp.grid,stamp.hash,108])
    for(const [j,t] of table.entries()){
      const {i,seat}=t,x=xs[j].x,m=ms[j].x,map=plan.maps.find(v=>v.i===i),c=scene(map.config,seat)
      eq([xs[j].i,xs[j].seat,ms[j].i,ms[j].seat],[i,seat,i,seat])
      assert.ok(x&&m)
      const incumbent=pick(weights,c),scores=chance(value,c,x,m),arm=select(scores,incumbent,rule)
      const truth=rows[all.length]
      eq([truth.i,truth.seat,truth.c,truth.routes.matrix,truth.routes.shoal],[i,seat,c,arm,incumbent])
      const actual=api.infer(c,x,m)
      eq(plain(actual),{arm,incumbent,scores})
      eq(api.decide(c,x,m),arm)
      const vector=inputs(value.names,c,x,m)
      eq(vector.length,464)
      all.push({i,index,seat,arm,incumbent,c,vector,scores,map,ref:t,src:{dir,plan,grid:stamp.grid},j})
    }
  }
  eq(all.length,648)
  const cases=[]
  // Cover all player counts with natural switches. A short recorded game
  // keeps command validation quick. It is not used for strength estimates.
  for(const n of [2,3,4]){
    const eligible=all.filter(t=>t.c.n===n&&t.arm!=='base'&&t.arm!==t.incumbent)
    const t=eligible.sort((a,b)=>a.ref.results[a.arm].actions-b.ref.results[b.arm].actions)[0]
    assert.ok(t,'No different live opening for '+n)
    const {one,link,receipt}=artifact(t.src,t.j,t.arm),d=one.data
    eq([link,receipt.hash,receipt.repairs,receipt.n,terminal(d,t.seat)],
      [t.ref.links[t.arm],d.hash,0,d.trace.length,t.ref.results[t.arm]])
    cases.push({...t,one,link})
  }
  return {cases,matched:all.length,changed:all.filter(t=>t.arm!==t.incumbent).length,
    rates:all.reduce((n,t)=>n+t.scores.length,0),
    outcomes:digest(all.map(({i,seat,arm,incumbent,scores})=>({i,seat,arm,incumbent,scores}))),
    distribution:Object.fromEntries([...Map.groupBy(all,t=>t.arm)].map(([a,rs])=>[a,rs.length]))}
}
export async function replay(api,cases){
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const M=native(),undo=installKnownForts(M),matches=[]
  try{
    for(const t of cases){
      const {i,index,seat,c,arm,incumbent,map,one,link,vector}=t,d=one.data
      const g=open(map.config),votes=[],log=[],player=api.driver(M,()=>{},v=>votes.push(plain(v)))
      let turn,round,orphan=false
      try{
        eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[d.combat,map.terrain])
        for(const [offset,[k,r,a]] of d.trace.entries()){
          eq([g.side,g.s.round],[k,r])
          const alive=g.s.units.some(u=>!u.side&&u.type==='leader')
          if(!alive&&!orphan){g.remnantTurns[k]++;orphan=true}
          if(k===seat&&alive){
            const v=g.view()
            v.config.seed=0
            const keys=['mapOf','moves','wildUnits','wildAt','scenarioMap','preview','inReach','targets']
            const before=keys.map(key=>M[key])
            if(round!==r){turn=player(v);round=r}
            const action=plain(turn.next(v))
            eq(keys.map(key=>M[key]),before)
            eq(player.choice(),arm)
            eq(action,a,'Command mismatch '+i+'/'+seat+' at '+offset)
            log.push([offset,r,action])
          }
          assert.ok(g.act(a))
          if(k!==g.side||a.kind==='end')orphan=false
        }
        eq(votes.filter(v=>v.stage==='routing'),[{stage:'routing',window:'opening',round:1,arm,c,fields:vector,incumbent}])
        eq(g.result(),d.result)
        assert.ok(log.length)
        matches.push({n:c.n,index,i,seat,arm,incumbent,fog:c.fog,fields:digest(vector),link,trace:d.hash,
          commands:log.length,through:log.at(-1)[1],exact:digest(log)})
      }finally{g.dispose()}
    }
  }finally{undo()}
  return matches
}
export async function check(verify=false){
  const {key,folder,receipt,weights}=await pack(verify)
  const js=readFileSync(join(folder,'harbor-pair.js'),'utf8')
  eq(sha(js),receipt.js)
  const api=sandbox(js),{cases,...totals}=await review(api,weights)
  const matches=await replay(api,cases)
  const report={revision,bundle:key,split:'search',promotion:false,environment:'VM',forced:0,
    ...totals,commands:matches.reduce((s,r)=>s+r.commands,0),matches}
  save(folder,'vm-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  return report
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
