// Two retrospective illustrations, one reversal in each direction.
// Recover physical seats and unit positions from engine state, after
// freezing every choice. Full-information snapshots are for review only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {prepare} from './mistvale-evolution-beacon-arena-v2.mjs'
import {design,stored} from './mistvale-evolution-beacon-reference-v2.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['beacon-arena-v2','beacon-reference-v2','beacon-menu-v2','runtime','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function replay(M,proof,data,decision){
  const {config,seat}=proof.row,g=open(config),n=config.races.length,frames=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(traceHash(data.trace),data.hash)
    let remnant=false,hits=[]
    const frame=(kind,round)=>{
      const units=g.s.units.filter(t=>!t.z&&t.side>=0&&t.hp>0).map(t=>
        [t.id,(t.side+g.s.seat)%n,t.x,t.y,t.hp,t.type==='leader'?1:0,M.stats(t).name.zh])
      const leader=units.find(t=>t[1]===seat&&t[5])
      frames.push({round,kind,units,leader:leader?.[4]??0,loss:g.result().losses[seat],hits})
      hits=[]
    }
    for(const [j,[actor,round,a]] of data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[actor,round])
      if(!remnant&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      if(j===decision.offset)frame('prior',round)
      if(j>=decision.offset&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=g.s.units.find(q=>q.id===a.target),defender=(actor+target.side)%n
        if(defender===seat||actor===seat)hits.push([actor,a.id,defender,a.target])
      }
      g.act(a)
      if(j===decision.offset)frame('move',round)
      if(j>=decision.offset&&g.s.phase==='playing'&&g.s.round!==round)frame('round',round)
      if(a.kind==='end'||g.side!==actor)remnant=false
    }
    assert.deepEqual(g.result(),data.result)
    frame('terminal',data.result.rounds)
    return {hash:data.hash,win:data.result.winner===seat,frames}
  }finally{g.dispose()}
}
export function run(verify=false){
  const db=prepare(true),ref=design(true),M=runtime(),undo=installKnownForts(M)
  try{
    const rows=read(join(db.dir,'rows.json')),stats=read(join(db.dir,'summary.json'))
    assert.equal(stats.hash,digest(rows))
    const cases=[[1498,0],[1480,1]].map(([i,seat])=>{
      const row=rows.find(t=>t.i===i&&t.seat===seat)
      const t=ref.tasks.find(t=>t.i===i&&t.seat===seat),src=ref.get(t)
      const a=stored(t,src),b=packed(join(db.book.dir,'games',i+'-'+seat+'.json.gz'))
      assert.equal(b.link,row.link)
      assert.equal(a.link,row.parent)
      assert.equal(b.data.hash,row.results.beacon.hash)
      const d=row.decision
      const [base,alt]=[a.data,b.data].map(g=>replay(M,src.proof,g,d))
      assert.notEqual(base.win,alt.win)
      assert.deepEqual(base.frames[0],alt.frames[0])
      const move=b.moves[0]
      return {i,seat,players:row.players,id:d.action.id,role:move.role,round:d.round,zone:move.zone,
        edits:b.moves.length,base,alt}
    })
    const folder=join(db.dir,'cases',revision)
    write(folder,'frames',cases,verify)
    write(folder,'summary',{revision,source:stats.hash,hash:digest(cases)},verify)
    console.log(JSON.stringify({folder,n:cases.length}))
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  run(v.verify)
}
