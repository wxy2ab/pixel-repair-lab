// Descriptive inspection after the paired campaign has been sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {setup,load,sealed,native} from './mistvale-evolution-detach-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
const folder=join(root,'training/mistvale/evolution/detach-eval/trial/bb1a92ea8c7b9b776fdd5543a55091da23c20299d750a318f5485d35623afbc1')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-detach-eval-control.mjs'])
function inspect(map,seat,record,decision){
  const g=open(map.config),{data}=record
  try{
    const {target,round}=decision
    const enemy=g.s.units.find(t=>t.id===target).side
    assert.notEqual(seat,enemy)
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    const stats=()=>{
      const s=g.result()
      return {ours:s.lordHP[seat],target:s.lordHP[enemy],lords:s.lordHP,units:s.survivors,losses:s.losses[seat]}
    }
    let start,end,remnant=false
    const hits=[],turns=[]
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!remnant&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true;g.remnantTurns[k]++
      }
      if(k===seat&&r>=round&&turns.at(-1)?.round!==r){
        const snap={round:r,...stats()}
        turns.push(snap)
        if(r===round)start=snap
      }
      const active=start&&!end&&k===seat&&r===round
      const hit=active&&['attack','skill'].includes(a.kind)&&a.target===target
      if(active&&a.kind==='end')end=stats()
      assert.ok(g.act(a))
      if(hit)hits.push({j,shooter:a.id,remaining:stats().target})
      if(active&&!end&&(g.side!==seat||g.s.phase!=='playing'))end=stats()
      if(k!==g.side||a.kind==='end')remnant=false
    }
    assert.ok(start&&end)
    assert.deepEqual(g.result(),data.result)
    return {enemy,start,end,hits,turns,final:stats()}
  }finally{g.dispose()}
}
export function run(verify=false){
  const get=n=>read(join(folder,n+'.json'))
  const seal=get('verified'),source=get('summary'),panel=get('rows')
  assert.equal(digest(get('plan')),seal.key)
  assert.equal(digest(source),seal.summary)
  assert.equal(digest(panel),source.hash)
  const db=setup(),control=sealed(db),M=native(),undo=installKnownForts(M)
  assert.deepEqual(control.seal,seal.control)
  const rows=[]
  try{
    for(const t of panel.filter(t=>t.observations)){
      const {i,seat,terrain}=t,map=db.maps.find(m=>m.i===i)
      assert.equal(terrain,map.terrain)
      const base=load(db,map),trial=packed(join(folder,'games',i+'-'+seat+'.json.gz'))
      assert.equal(t.trial,trial.link)
      assert.equal(trial.link,digest([trial.request,trial.game]))
      assert.equal(t.control,base.link)
      const first=trial.game.observations[0].value
      const before=inspect(map,seat,base.game,first),after=inspect(map,seat,trial.game,first)
      assert.deepEqual(before.start,after.start)
      rows.push({i,seat,first,before,after,change:t.change,old:t.results.staged.win,win:t.results.detach.win})
    }
  }finally{undo()}
  const plan={revision,source:seal.key,hash:source.hash,method:'All first observed opportunities, paired from turn start'}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/detach/postmortem',key)
  const count=f=>rows.filter(f).length
  const s={key,hash:digest(rows),n:rows.length,old:count(t=>!t.before.end.target),now:count(t=>!t.after.end.target),
    extra:count(t=>t.before.end.target&&!t.after.end.target),missed:count(t=>!t.before.end.target&&t.after.end.target),
    swings:rows.filter(t=>t.old!==t.win).map(t=>({i:t.i,seat:t.seat,old:t.old,
      before:t.before.end.target,after:t.after.end.target,hits:[t.before.hits.length,t.after.hits.length]}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',s,verify)
  console.log(JSON.stringify(s))
}
if(import.meta.main)run(process.argv.includes('--verify'))
