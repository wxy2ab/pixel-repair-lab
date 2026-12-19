// Replay the baseline once. No proposed action is applied in this pass.
// The live player sees only the first opportunity, never the registry.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {checkpoint,read,plan as school,ready} from './mistvale-evolution-inlet-lance-osprey-school.mjs'
import {trigger,propose} from './mistvale-evolution-inlet-lance-osprey-moves.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-scan.mjs')].sort())
export const root=join(home,'lance-osprey-scan',revision)
export const arms=['evade','escort','initiative']
export const plan={revision,split:'search',up:digest(school),from:school.from,step:school.step,limit:school.limit}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function check(rt,m,ref,net){
  const seats=m.seats.map(()=>({}))
  replay(rt.M,rt.mask,m,ref.data,(k,r,a)=>trigger(a)&&Object.keys(seats[k]).length<3,
    (v,a,offset,k,r)=>{
      const p=propose(rt.M,v,a,net)
      if(!p)return
      for(const arm of arms)if(p[arm]&&!seats[k][arm]){
        const choice=arms.filter(x=>p[x])
        seats[k][arm]={offset,round:r,proposed:a,ctx:p.ctx,choice,pick:p[arm]}
      }
    })
  return seats
}
export function run(mode,n){
  const verify=mode==='verify'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>plan.from&&n<=plan.limit&&ready(checkpoint(n-1)))
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    eq(school.split,'search')
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),net,total={maps:0,seats:0,any:0,evade:0,escort:0,initiative:0,early:0,focus:0}
    for(let j=plan.from;j<n;j++){
      const done=sealed(j),tag='closed-'+j
      const {m,stamp}=source(j),group=checkpoint(j)
      if(!net||j===group)net=read(group).full
      const header={chain,j,group,stamp,net:digest(net)}
      let seats
      if(done&&!verify)seats=get(root,tag).seats
      else{
        rt??=runtime()
        const ref=control(source(j))
        seats=check(rt,m,ref,net)
      }
      eq(seats.length,m.players)
      total.maps++
      for(const r of seats){
        total.seats++;total.any+=+!!r.initiative
        if(r.escort||r.evade)assert.ok(r.initiative)
        for(const arm of arms)total[arm]+=+!!r[arm]
        if(r.initiative?.proposed.kind!=='end'&&r.initiative)total.early++
        if(r.initiative?.pick.kind==='focus')total.focus++
      }
      const item={...header,seats,total}
      save(root,tag,item,verify||done)
      chain=digest(item)
      if(!done&&(j<54||(j+1)%6===0)||j+1===n)console.log(j,JSON.stringify(total))
    }
    return chain
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
