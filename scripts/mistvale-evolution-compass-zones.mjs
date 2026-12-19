// A test of the assembly point, independent of the choice to intervene.
// First estimate an area from a public snapshot. Only the scorer may
// compare it with the first allied unit struck on either continuation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {approach,routes} from './mistvale-evolution-maneuver-stage.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {home,load} from './mistvale-evolution-compass-control.mjs'
import {design} from './mistvale-evolution-compass-reference.mjs'

const source='5d5dd6a2ac6a903bd1ece43ff9cd649b81bd16cec558076ff87eb2451a12ba79'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['compass-shift','compass-reference',
  'compass-control','known-forts','maneuver-stage','march-field','rendezvous-sight','runtime']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const point=({x,y})=>({x,y})
export function predict(M,frame,teams){
  const d=M.distance,home=frame.homes.find(t=>!t.side)
  const team=teams[0],foes=frame.units.filter(u=>u.side===team.side)
  const own=frame.units.filter(u=>!u.side&&u.type!=='leader')
  const [route]=routes(frame,[team])
  const fixed=route.path[Math.min(5,route.path.length-1)]
  const goal=foes.length?foes.slice().sort((a,b)=>d(a,home)-d(b,home))[0]:team.axis
  // A small vanguard, with a second arrival weighted more heavily than
  // a single scout. Unknown terrain has a cost but cannot authorize a move.
  const pick=(units,aim)=>units.slice().sort((a,b)=>d(a,aim)-a.reach-(d(b,aim)-b.reach))
    .slice(0,5).map(u=>({u,field:travel(frame,u)}))
  const us=pick(own,goal),enemy=pick(foes,home)
  const arrival=(group,p)=>{
    const eta=group.map(({u,field})=>Math.max(0,field.at(p)-u.reach)/Math.max(1,u.mp))
      .sort((a,b)=>a-b)
    return .35*eta[0]+.65*(eta[1]??eta[0])
  }
  let meeting=fixed,best=Infinity
  if(us.length){
    const corridor=us[0].field.path(goal)
    for(const p of corridor){
      const a=arrival(us,p),b=enemy.length?arrival(enemy,p):d(p,goal)/5
      const cost=Math.max(a,b)+.45*Math.abs(a-b)+.03*d(p,home)
      if(cost<best){best=cost;meeting=p}
    }
  }
  return {main:team.actor,warning:approach(teams).length>0,seen:foes.length,
    home:point(home),fixed:point(fixed),meeting:point(meeting)}
}
function recover(M,t,env,job,proof){
  const {data}=load(env,job)
  assert.equal(t.a,data.hash)
  const want=new Map(t.rows.map(x=>[x.j,x]))
  if(!want.size)return []
  const g=open(proof.row.config),points=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(let j=0;j<t.cut;j++){
      const [s,r,a]=data.trace[j],x=want.get(j)
      if(x){
        assert.equal(s,x.s)
        assert.equal(r,x.r)
        assert.equal(g.side,s)
        const v=g.view()
        v.config.seed=0
        const prediction=predict(M,sighting(M,v),x.teams)
        points.push({i:t.i,seat:t.seat,s,r,j,lag:x.lag,near:x.near,players:t.players,...prediction})
      }
      g.act(a)
    }
    assert.equal(points.length,want.size)
    return points
  }finally{g.dispose()}
}
export function stats(rows,k){
  const active=rows.filter(t=>t.gaps[k])
  const coverage=items=>Object.fromEntries(['home','fixed','meeting'].map(name=>{
    const gaps=items.map(t=>t.gaps[k][name]).sort((a,b)=>a-b)
    return [name,{within4:gaps.filter(t=>t<=4).length,median:gaps[Math.floor(gaps.length/2)]??null}]
  }))
  const matched=active.filter(t=>t.gaps[k].correct)
  return {n:rows.length,maps:new Set(rows.map(t=>t.i)).size,hits:active.length,correct:matched.length,
    all:coverage(active),onCorrect:coverage(matched)}
}
export function run(verify=false){
  const src=join(home,'shift',source),games=read(join(src,'games.json')),summary=read(join(src,'summary.json'))
  assert.equal(digest(games),summary.hash)
  assert.equal(summary.key,source)
  const plan={revision,source,hash:summary.hash},key=digest(plan),dir=join(home,'zones',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const M=runtime(),undo=installKnownForts(M),db=design(true)
  let points
  try{
    points=db.tasks.flatMap((task,i)=>{
      const {proof,env,job}=db.get(task),g=games[i]
      assert.equal(task.i,g.i)
      assert.equal(task.seat,g.seat)
      return recover(M,g,env,job,proof)
    })
  }finally{undo()}
  write(dir,'plan',plan,locked)
  write(dir,'predictions',points,locked)
  const table=new Map(games.map(t=>[t.i+'-'+t.seat,t.rows]))
  const rows=points.map(p=>{
    const x=table.get(p.i+'-'+p.seat).find(t=>t.j===p.j)
    const gaps=x.incoming.map(t=>{
      if(!t)return null
      const dist=q=>t.to.z?999:M.distance(q,t.to)
      return {correct:p.main===t.actor,home:dist(p.home),fixed:dist(p.fixed),meeting:dist(p.meeting)}
    })
    return {...p,gaps}
  })
  const pair=r=>({shared:stats(r,0),staged:stats(r,1)})
  const far=rows.filter(t=>!t.lag&&t.players>2&&!t.near)
  const report={key,hash:digest(rows),points:digest(points),far:pair(far),
    nearby:pair(rows.filter(t=>!t.lag&&t.players>2&&t.near)),visible:pair(far.filter(t=>t.seen)),
    alerted:pair(far.filter(t=>t.warning)),earlier:pair(rows.filter(t=>t.lag&&t.players>2&&!t.near))}
  write(dir,'rows',rows,locked)
  write(dir,'summary',report,locked)
  console.log(JSON.stringify({dir,far:report.far,visible:report.visible,alerted:report.alerted}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
