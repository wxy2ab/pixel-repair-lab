// Replay the common all-Shoal controls, extract public forecasts before
// settlement and measurements after settlement. Never touch a DEV game.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control,has} from './mistvale-evolution-inlet-lance-control.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {vector} from './mistvale-rl-impact-value.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-rl-impact-data.mjs')].sort())
export const root=join(home,'../rl','impact-data-'+revision)
const standing=u=>u&&!u.z&&!u.guard&&!u.transport&&u.hp>0
const lord=u=>u.type==='leader'
export function describe(M,v,a){
  const s=M.v4Visible(v),u=s.units.find(t=>t.id===a.id),t=s.units.find(t=>t.id===a.target)
  if(!standing(u)||!standing(t)||u.side||!t.side||t.side<0||u.acted)return
  if(u.gear==='phoenix'||t.gear==='phoenix')return
  const field=publicField(M,s)
  if(!field.safe(u)||!field.safe(t)||!M.sight(s,u,t,field.tiles))return
  const duel=M.preview(s,u.id,t.id,a.attack)
  if(!duel)return
  const rank=M.stats(t)
  let threat=0,pressure=0
  for(const f of s.units){
    if(f.side||!standing(f)||!field.safe(f))continue
    const d=M.distance(f,t)
    if(d>rank.reach||!M.sight(s,t,f,field.tiles))continue
    for(const w of rank.attacks){
      if(w.reach<d)continue
      const shot=M.forecast(s,t,f,w)
      if(!shot)continue
      const prob=M.exchangeOdds(t,f,shot)
      threat=Math.max(threat,prob.dealt+12*prob.kill-.35*prob.taken)
      if(lord(f))pressure=1
    }
  }
  const allies=s.units.filter(t=>!t.side&&standing(t)),foes=s.units.filter(t=>t.side&&standing(t))
  const hp=rows=>rows.reduce((n,a)=>n+a.hp,0)
  const x={lord:+lord(t),healer:+(rank.heal>0),ranged:+(rank.reach>1),hero:+!!t.hero,ownLord:+lord(u),
    role:M.formation(t),pressure,threat,...M.exchangeOdds(u,t,duel)}
  const context=[allies.length,foes.length,hp(allies),hp(foes),allies.find(lord)?.hp??0,s.gold[0],
    allies.filter(a=>!a.acted).length,foes.filter(lord).length,u.hp,t.hp,+!!s.fog]
  if(!context.every(Number.isFinite))throw Error('Missing public context')
  return {x,context}
}
export function outcome(events,a){
  const strikes=events.filter(e=>e.kind==='strike'&&
    (e.id===a.id&&e.target===a.target||e.id===a.target&&e.target===a.id))
  assert.ok(strikes.length)
  const damage=id=>strikes.filter(t=>t.target===id).reduce((n,t)=>n+t.damage,0)
  const dies=id=>+strikes.some(t=>t.target===id&&t.hp===0)
  return {dealt:damage(a.target),taken:damage(a.id),kill:dies(a.target),loss:dies(a.id)}
}
export function scan(rt,m,data){
  const {M,mask}=rt,n=m.players,g=open(m.config),leaders=m.config.victory==='leaders'
  const rows=[],kills=[]
  let total=0,last,orphan
  try{
    g.s.rng=g.s.rng>>>0
    eq([data.combat,data.repairs,digest(M.mapOf(g.view()).tiles)],[g.s.rng,[],m.terrain])
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.s.phase,g.side,g.s.round],['playing',k,r])
      const tick=r*n+k
      if(tick!==last){orphan=false;last=tick}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){g.remnantTurns[k]++;orphan=true}
      let desc
      if(!orphan&&a.kind==='attack'&&a.target>0&&a.id>0){
        total++
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat],[0,k])
        desc=mask.wrap(s=>({next:()=>describe(M,s,a)}))(v).next(v)
      }
      const events=g.act(a)
      assert.ok(events)
      if(a.kind==='attack'){
        for(const e of events)if(e.kind==='strike'&&e.hp===0&&(e.target===a.id||e.target===a.target)){
          kills.push({i,k,tick,actor:e.target===a.id,target:e.target})
        }
      }
      if(!desc)continue
      const {x,context}=desc,y=outcome(events,a)
      const expected=vector(x,r,n,leaders),actual=vector(x,r,n,leaders,y)
      assert.ok([...expected,...actual].every(Number.isFinite))
      rows.push({i,k,r,tick,a,context,x,y})
    }
    eq(g.result(),data.result)
    // A player's credited kills and counter-deaths in actual attacks
    // within one rotation, including this exchange. No hidden labels in x.
    let cursor=0
    for(const t of rows){
      while(cursor<kills.length&&kills[cursor].i<t.i)cursor++
      let net=0
      for(let j=cursor;j<kills.length&&kills[j].tick<t.tick+n;j++){
        if(kills[j].k===t.k)net+=kills[j].actor?-1:1
      }
      t.net=net
    }
    return {terrain:m.terrain,n,leaders,winner:data.result.winner,total,rows}
  }finally{g.dispose()}
}
export function run(limit,verify=false){
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=360&&has(limit-1))
  const unlock=lock(root)
  let rt
  try{
    const spec={split:'search',revision,release,engine:environment(),protocol:'Native masked all-Shoal attacks. Non-remnant, no Phoenix. Conditional on recorded state, publicly previewable duel.'}
    save(root,'plan',spec,verify)
    console.log(root)
    rt=runtime()
    let chain=digest(spec),attacks=0,used=0
    for(let j=0;j<limit;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const src=source(j),{m}=src,{data}=control(src)
      const t=scan(rt,m,data)
      const row={chain,j,source:src.stamp,trace:data.hash,...t}
      save(root,'case-'+j,row,verify)
      chain=digest(row)
      attacks+=t.total;used+=t.rows.length
      if((j+1)%12===0||j+1===limit){
        const summary={chain,through:j+1,attacks,used}
        save(root,'through-'+(j+1),summary,verify)
        console.log(JSON.stringify(summary))
      }
    }
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
