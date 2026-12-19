// Did a legal public rescue remain available after detach's intervention?
// Inspect the stored prefix only. No hypothetical attack, roll or turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-detach-eval-control.mjs'
import {design} from './mistvale-evolution-detach-eval-trial.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {archive} from './mistvale-evolution-pivot-audit-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

function rescue(M,s){
  const actor=s.units.find(t=>t.id===101)
  const target=s.units.find(t=>t.id===132)
  const attack=M.preview(s,101,132,0)
  const odds=attack&&M.exchangeOdds(actor,target,attack)
  const sites=landings(M,s,112,{root:true}).filter(p=>!p.special&&!p.z&&
    M.skillTargets(p.hold?s:place(s,112,p),112,'bloom').includes(101))
  return {actorHP:actor.hp,loss:odds?.loss??null,kill:odds?.kill??null,
    projectedHealFrom:sites.map(({x,y,cost,hold})=>({x,y,cost,hold}))}
}
function exposure(M,s){
  const u=s.units.find(t=>t.id===111)
  const nearby=s.units.filter(t=>t.id!==111&&!t.side&&t.hp>0&&M.distance(u,t)<=4).map(t=>t.id)
  const foe=s.units.find(t=>t.side&&t.id===83&&(!s.fog||M.explored(s,t)))
  return {p:[u.x,u.y],hp:u.hp,nearby,visible83:foe?{distance:M.distance(u,foe),mp:M.stats(foe).mp,reach:M.stats(foe).reach}:null}
}
export function auditWindow(verify=false){
  const {dir,evidence,index}=archive({readOnly:true}),env=design()
  const M=native(),undo=installKnownForts(M)
  const findings=[]
  try{
    for(const {i,seat,detach} of evidence){
      const job=env.tasks.find(t=>t.i===i&&t.seat===seat),map=env.db.maps[job.j]
      const record=packed(join(env.dir,'games',i+'-'+seat+'.json.gz'))
      const trace=record.game.data.trace
      assert.equal(detach.trace,traceHash(trace))
      const offsets=i===1825?[1357,1361,1362,1373]:[1575,1592,1593,1598]
      const g=open(map.config)
      try{
        assert.equal(g.s.rng=g.s.rng>>>0,record.game.data.combat)
        for(let j=0;j<=offsets.at(-1);j++){
          const [k,r,a]=trace[j]
          assert.deepEqual([g.side,g.s.round],[k,r])
          if(offsets.includes(j)){
            assert.equal(k,seat)
            const v=g.view()
            v.config.seed=0
            const s=M.v4Visible(v)
            findings.push({i,seat,j,r,command:a,public:i===1825?rescue(M,s):exposure(M,s)})
          }
          assert.ok(g.act(a))
        }
      }finally{g.dispose()}
    }
  }finally{undo()}
  const source=version([import.meta.url,'mistvale-evolution-contact-field.mjs'])
  const proof={index,source,findings}
  write(dir,'windows',proof,verify)
  return {dir,findings,digest:digest(proof)}
}
if(import.meta.main)console.log(JSON.stringify(auditWindow(process.argv.includes('--verify'))))
