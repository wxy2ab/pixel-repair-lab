// Read-only outcome audit. The game state is consulted only after the
// complete list of candidates and all real matches have been sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,local,windowKey} from './mistvale-evolution-concert-hard-games.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs',
  'mistvale-evolution-concert-hard-games.mjs'])
export function check(verify=false){
  const {plan:old,rows:positions,data}=local()
  const job=hard().rows.find(t=>t.id===old.id)
  const {seat,config}=job.proof.row,g=open(config)
  const plan={revision,windowKey,link:old.link,cut:old.cut}
  const key=digest(plan),dir=join(home,'post',key),rows=[]
  write(dir,'plan',plan,verify)
  try{
    for(const [k,r,a]of data.trace.slice(0,old.cut)){
      assert.deepEqual([k,r],[g.side,g.s.round])
      assert.ok(g.act(a))
    }
    assert.equal(g.side,seat)
    const checkpoint=g.snapshot()
    for(const {pick,moves,buff,leaves}of positions)for(const [i,leaf]of leaves.entries()){
      g.restore(checkpoint)
      const get=id=>g.s.units.find(t=>t.id===id)
      for(const a of moves)assert.ok(g.act(a))
      const mp=moves.map(a=>get(a.id).mp)
      assert.ok(g.act(buff))
      const refill=moves.map((a,j)=>get(a.id).mp-mp[j])
      const hits=[]
      for(const a of leaf.line){
        if(a.kind!=='attack'){assert.ok(g.act(a));continue}
        const t=get(a.target)
        assert.equal(t.type,'leader')
        const before=t.hp
        assert.ok(g.act(a))
        hits.push({actor:a.id,target:a.target,before,after:get(a.target)?.hp??0})
      }
      const goal=hits.at(-1)?.target??data.trace.slice(old.cut).find(([k,r,a])=>k===seat&&a.kind==='attack')[2].target
      const hp=get(goal)?.hp??0
      assert.equal(hp,leaf.hp,'Visibility differs from actual hit points')
      rows.push({pick,branch:i,refill,hits,hp})
    }
  }finally{g.dispose()}
  const summary={key,n:rows.length,hash:digest(rows),down:rows.filter(t=>!t.hp).length,
    paired:rows.filter(t=>t.refill.length===2&&t.refill.every(x=>x>0)).length}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return {dir,rows,summary}
}
if(import.meta.main)check(process.argv.includes('--verify'))
