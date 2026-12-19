// First visible ordinary attack window at the end of our own turn.
// No projected order at a distance. Deduplicate by attacker and target
// before ranking. Test against actual replies, including skills and misses.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup,original} from './mistvale-evolution-compass-games.mjs'
import {home,files} from './mistvale-evolution-beacon-data.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...files.map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'reply',revision)
export function opportunities(M,view,seat){
  const s=M.v4Visible(view),d=M.distance,n=s.gold.length
  const units=s.units.filter(u=>u.hp>0&&!u.z&&!u.transport&&!u.guard&&(!s.fog||M.explored(s,u)))
  const friends=units.filter(t=>!t.side),boards=new Map(),best=new Map()
  let mask
  for(const foe of units){
    if(!foe.side)continue
    const actor=(seat+foe.side)%n,side=foe.side
    const r=M.stats(foe),targets=friends.filter(t=>d(foe,t)<=r.reach+r.mp)
    if(!targets.length)continue
    const tiles=M.mapOf(s).tiles
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
    if(!boards.has(side))boards.set(side,begin(M,s,side,s.round+Number(actor<seat)))
    const board=boards.get(side)
    const id=foe.id
    for(const p of landings(M,board,id)){
      if(p.special||p.z)continue
      const victims=targets.filter(t=>d(p,t)<=r.reach&&M.sight(s,p,t,mask))
      if(!victims.length)continue
      const at=p.hold?board:place(board,id,p),u=at.units.find(t=>t.id===id)
      for(const t of victims){
        const victim=at.units.find(x=>x.id===t.id)
        for(const j of r.attacks.keys()){
          const preview=M.preview(at,id,t.id,j)
          if(!preview)continue
          const v=M.exchangeOdds(u,victim,preview)
          const score=v.dealt-v.taken+15*v.kill-17*v.loss+9*(t.type==='leader')+
            2*p.hold-.1*p.cost+.08*M.groundPower(u,tiles[p.y][p.x])
          assert.ok(Number.isFinite(score))
          const key=id+'/'+t.id
          if(!best.has(key)||score>best.get(key).score)
            best.set(key,{id,target:t.id,actor,score,x:p.x,y:p.y,attack:j})
        }
      }
    }
  }
  return [...best.values()].sort((a,b)=>a.actor===b.actor?b.score-a.score:
    (a.actor-seat+n)%n-(b.actor-seat+n)%n)
}
export function score(pairs,actual){
  assert.ok(pairs.length)
  const pair=actual?pairs.findIndex(p=>p.id===actual.id&&p.actor===actual.actor&&p.target===actual.target):-1
  const target=actual?pairs.findIndex(p=>p.target===actual.target):-1
  const exact=pair===0&&pairs[0].x===actual.x&&pairs[0].y===actual.y&&pairs[0].attack===actual.attack
  return {candidates:pairs.length,hit:!!actual,pair:pair+1,target:target+1,exact}
}
export function sample(M,proof,base){
  const {seat,config}=proof.row,g=open(config),n=config.races.length
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    let chosen=null,actual=null
    for(const [offset,[actor,round,a]] of base.trace.entries()){
      if(!chosen&&round>30||chosen&&actor===seat)break
      assert.deepEqual([g.side,g.s.round],[actor,round])
      if(chosen&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const from=g.s.units.find(t=>t.id===a.id),to=g.s.units.find(t=>t.id===a.target)
        if((actor+to.side)%n===seat){
          actual={id:a.id,target:a.target,x:from.x,y:from.y,attack:a.attack??null,actor,round,kind:a.kind}
          break
        }
      }
      if(actor===seat&&a.kind==='end'&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const pairs=opportunities(M,v,seat)
        if(pairs.length)chosen={round,offset,pairs}
      }
      g.act(a)
    }
    return chosen?{...chosen,actual,...score(chosen.pairs,actual)}:null
  }finally{g.dispose()}
}
export function stats(rows){
  const windows=rows.filter(t=>t.decision).map(t=>t.decision)
  const hits=windows.filter(t=>t.hit)
  const count=f=>hits.filter(f).length
  const top=k=>({k,pair:count(t=>t.pair>0&&t.pair<=k),target:count(t=>t.target>0&&t.target<=k),
    kept:windows.reduce((s,t)=>s+Math.min(k,t.candidates),0)})
  return {n:rows.length,windows:windows.length,hits:hits.length,exact:count(t=>t.exact),
    pair:count(t=>t.pair),target:count(t=>t.target),candidates:windows.reduce((s,t)=>s+t.candidates,0),
    options:[1,3,5].map(top)}
}
export function run(verify=false){
  const M=runtime(),get=input(),undo=installKnownForts(M)
  try{
    const all=[]
    for(const index of [10,11,13]){
      const db=setup(index),sub=join(dir,String(index))
      const plan={index,revision,source:db.key,limit:30,cut:'first end with projected reply'}
      write(sub,'plan',plan,verify)
      const rows=db.tasks.map(task=>{
        const {t,r}=task,source=get(t),base=original(task,source)
        const {i,seat,terrain,players}=r
        assert.equal(source.proof.row.split,'search')
        return {i,index,seat,terrain,players,link:r.link,decision:sample(M,source.proof,base)}
      })
      write(sub,'rows',rows,verify)
      write(sub,'summary',{plan:digest(plan),hash:digest(rows),...stats(rows)},verify)
      all.push(...rows)
      console.log(JSON.stringify({sub,...stats(rows)}))
    }
    const summary={revision,hash:digest(all),overall:stats(all),multiple:stats(all.filter(t=>t.decision?.candidates>1)),
      byPlayers:[2,3,4].map(k=>stats(all.filter(t=>t.players===k)))}
    write(dir,'summary',summary,verify)
    assert.equal(digest(read(join(dir,'summary.json'))),digest(summary))
    console.log(JSON.stringify({dir,...summary}))
    return summary
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  run(v.verify)
}
