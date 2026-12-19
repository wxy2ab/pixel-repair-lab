// Keep roles, legal menus, rollout and RNG fixed when removing predicted
// contact. The control points at the public starting midpoint on every turn.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {inputs} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {root as reserve} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {root as scout,loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
import {deploy} from './mistvale-evolution-inlet-tide-march.mjs'
import {point} from './mistvale-evolution-inlet-tide-field.mjs'
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {zones} from './mistvale-evolution-inlet-tide-zone.mjs'
import {distance} from './mistvale-evolution-inlet-tide-field.mjs'
import {early} from './mistvale-evolution-inlet-tide-strike-early-policy.mjs'
import {drive} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'


const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-contrast.mjs')])
export const root=join(home,'tide-contrast',revision)
export function midpoint(b){
  const [a,t]=b.groups.map(g=>point(g.home,b.w))
  const at=[(a[0]+t[0])/2,(a[1]+t[1])/2]
  return {sides:[{at,index:-1,mass:0,inbound:.5,cells:new Float64Array(b.w*b.h).fill(1/(b.w*b.h))}]}
}
export function adjust(model,q,mode,flat,rally){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const post=drive(q)(M,ctx,base,record)
    let memory
    return view=>{
      if(view.round>q.at+3)return post(view)
      const board=inspect(M,view)
      if(!board||board.groups.length!==2)return post(view)
      const z=flat?midpoint(board):zones(model,board,memory)
      memory=z.memory
      const moved=new Set()
      const until=mode==='guard'?q.at-1:q.start-1
      const count=mode==='scout'?1:mode==='raid'?3:2
      let staged=0,turn
      return {next(v=view){
        if(!turn){
          if(rally&&v.round>=q.start){
            const e=early(M,v,'approach')
            if(e){ctx.notify({stage:'tide',round:v.round,step:'rally',...e});return e.action}
          }
          if(v.round<=until&&staged<count){
            const b=situation(P,v)
            const e=b&&deploy(P,v,b,board,z,mode,moved)
            if(e){
              ctx.notify({stage:'tide',round:v.round,...e})
              staged++;return e.action
            }
          }
          turn=post(v)
        }
        return turn.next(v)
      }}
    }
  }
}
export function run(verify=false){
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {plan:p,queue}=inputs(),snapshot=get(scout,'summary'),model=loadZone()
    eq(snapshot.solved,93)
    const jobs=queue.map(t=>[t.i,t.seat,1]).concat([[432936,1,5]])
    const plan={revision,split:'search',snapshot:digest(snapshot),source:digest(p),jobs,
      usage:'paired same parent, eight original openings plus a post hoc win check'}
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan)
    const all=[]
    console.log(root)
    for(const [i,seat,pass] of jobs){
      const {map,choices,keep}=queue.find(t=>t.i===i&&t.seat===seat)
      const parent=choices[0],q=parent.q,tag=i+'-'+seat
      const ref=verified(join(reserve,'pass-'+parent.pass,tag),parent.key,map,seat,parent.arm)
      const from=join(scout,'pass-'+pass,tag),z=get(from,'done'),old=get(from,'plan')
      const key=digest(old),full=verified(from,key,map,seat,z.arm)
      eq([ref.link,old.parent,z.link],[parent.link,parent.link,full.link])
      // The duplicate control code must reproduce the original treatment
      // from the actual public prefix, including its observation record.
      const same=rollout(M,mask,map,seat,z.arm,from,key,adjust(model,q,z.arm,false,true),ref,null,true)
      eq([same.link,same.y],[full.link,z.y])
      const row={i,seat,pass,keep,mode:z.arm,original:parent.y,full:z.y}
      for(const [arm,flat,rally] of [['flat',true,true],['zoneOnly',false,false],['flatOnly',true,false]]){
        const d=join(root,tag+'-'+pass,arm),done=existsSync(join(d,'done.json'))
        if(verify)assert.ok(done)
        if(!verify&&existsSync(join(root,'STOP')))return
        const t={chain,arm,flat,rally,i,seat,pass,mode:z.arm,parent:parent.link}
        save(d,'plan',t,verify||done)
        const result=rollout(M,mask,map,seat,arm,d,digest(t),adjust(model,q,z.arm,flat,rally),ref,null,verify,done)
        save(d,'done',result,verify||done)
        row[arm]=result.y;chain=digest(result)
      }
      all.push(row)
      console.log(JSON.stringify({i,pass,wins:Object.keys(row).filter(a=>row[a]?.win)}))
    }
    save(root,'summary',{chain,all},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
