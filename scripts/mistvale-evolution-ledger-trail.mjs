// Audit an individual hero's passive on movements actually issued. Removing
// a name from the private expedition list is a local query only. Preserve
// the hero's occupancy, its stats, the real replay and the current budget.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const revision=version([import.meta.url,...['ledger-expand','council-games','runtime','fork-source']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const source='1ae7b51da8481eafa9265547b1b1865cf151fe3a80d9a48085559314000f0553'
export function audit(n,verify=false){
  const M=runtime(),fetch=input(),db=join(home,'expand',source)
  const stages=Array.from({length:n},(_,j)=>join(db,'through-'+(j+1)))
  const plan={source,revision,stages:stages.map(d=>digest(get(d,'summary')))}
  const key=digest(plan),dir=join(home,'trail',key)
  write(dir,'plan',plan,verify)
  const rows=[]
  for(const [j,stage] of stages.entries()){
    const arm='expand-'+(j+1),trials=get(stage,'trials')
    assert.equal(digest(trials),get(stage,'summary').events)
    for(const t of trials){
      const q=t.trials[arm]
      if(q.pick.order.hero!=='sira')continue
      const {game,link,request}=packed(join(db,arm,t.i+'-'+t.seat+'.json.gz'))
      assert.equal(link,q.link);assert.equal(link,digest([request,game]))
      const base={...game.data,win:t.results[arm].win},at=base.events.find(e=>e.stage==='expand')
      assert.deepEqual(at.action,q.pick.order)
      const {proof}=fetch(t),hero=[],beneficiaries=[]
      let moves=0,unmatched=0
      scan({proof,base},({offset,round,action:a,view:v})=>{
        if(offset<=at.offset)return
        const u=v.units.find(u=>u.side===0&&u.hp>0&&u.hero?.id==='sira')
        if(!u)return
        if(u.id===a.id){hero.push({round,offset,a});return}
        if(a.kind!=='move')return
        moves++
        const dest=s=>M.moves(s,a.id,false).find(d=>d.x===a.x&&d.y===a.y&&d.z===(a.z??0))
        const path=dest(v)
        if(!path){unmatched++;return}
        const without=dest({...v,hired:(v.hired??[]).filter(h=>h!=='sira')})
        if(!without||without.cost>path.cost)
          beneficiaries.push({round,id:a.id,offset,with:path.cost,without:without?.cost??null})
      },['move','attack','skill'])
      rows.push({wave:j+1,i:t.i,seat:t.seat,players:t.players,round:at.round,win:base.win,moves,unmatched,
        hero,beneficiaries})
    }
  }
  const summary={key,hash:digest(rows),groups:[true,false].map(win=>{
    const r=rows.filter(t=>t.win===win)
    return {win,n:r.length,benefited:r.filter(t=>t.beneficiaries.length).length,
      moves:r.reduce((s,t)=>s+t.moves,0),unmatched:r.reduce((s,t)=>s+t.unmatched,0),
      cheaper:r.flatMap(t=>t.beneficiaries).length,unreachable:r.flatMap(t=>t.beneficiaries).filter(t=>t.without===null).length}
  })}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)audit(Number(process.argv[2]),process.argv.includes('--verify'))
