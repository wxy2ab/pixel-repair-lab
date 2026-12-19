// Focus a second search on the best pre-promotion approach.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as archive} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-coast.mjs')])
export const root=join(home,'tide-coast',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-salvo.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {setPriority,constants} from 'node:os'
import {wing} from './mistvale-evolution-inlet-tide-volley.mjs'

export function coast(model,q,spec){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),play=wing(model,{...q,at:spec.at,charge:true,flank:0},spec)(M,ctx,base,record)
    return view=>{
      const engine=play(view)
      let staged=false,pending,after=false
      const moved=new Set()
      return {next(v=view){
        const emit=(step,action)=>{
          ctx.notify({stage:'coast',step,round:v.round,action})
          return action
        }
        if(v.round>=spec.at&&v.round<=9&&spec.fire){
          const b=situation(P,v),target=b?.foes.find(t=>t.u.type==='leader')?.u
          if(target&&b.s.commands[0].used){
            const edges=liveEdges(P,v,b,target)
            const rank=e=>{
              const u=b.friends.find(t=>t.id===e.id),r=P.stats(u)
              const side=P.distance(e.p,target)
              const fire=spec.fire
              return e.kill*65+e.dealt-.1*e.taken+
                (fire===1?-e.p.x:fire===2?e.p.x:fire===3?-e.p.y:fire===4?e.p.y:fire===5?u.id:-u.id)*2+
                (fire===5?side:fire===6?r.mp:0)
            }
            const best=edges.filter(e=>!staged||e.p.hold).sort((a,b)=>rank(b)-rank(a))[0]
            if(best){
              staged=!best.p.hold
              if(staged)return emit('aim',P.v11Orders.move(b.friends.find(t=>t.id===best.id),best.p))
              return emit('shoot',{kind:'attack',id:best.id,target:target.id,attack:best.attack})
            }
            staged=false
          }
        }
        if(!after){
          const a=engine.next(v)
          if(v.round<spec.stage||v.round>4||a?.kind!=='end')return a
          pending=a;after=true
        }
        const b=situation(P,v)
        if(b){
          const goal=P.mapOf(v).spawns.find(t=>t.side&&t.type==='leader')
          const units=b.friends.filter(t=>!t.acted&&t.mp&&!moved.has(t.id)&&P.stats(t).reach>1)
          for(const u of units){
            moved.add(u.id)
            const value=p=>P.distance(p,goal)+.025*p.cost+spec.bias*p.x
            const candidates=P.moves(v,u.id,false).filter(p=>!p.z&&p.path?.length&&p.cost<=u.mp&&
              P.distance(p,goal)<P.distance(u,goal)&&
              (v.fog&&!P.explored(v,p)||!P.wildAt?.(b.s,p)&&!P.defensePreview?.(b.s,u,p)))
            const p=candidates.sort((a,b)=>value(a)-value(b))[0]
            if(p)return emit('marshal',P.v11Orders.move(u,p))
          }
        }
        return pending
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[5,4,3].flatMap(stage=>[9,8].flatMap(at=>[1,2,3,4,5,6].map(fire=>({
    mode:'escort',cap:2,start:5,at,stage,fire,bias:stage===3?-.15:.2
  }))))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=variants.length)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {queue}=get(archive,'plan'),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i}=queue.find(t=>t.i===433011)
    eq([seat,map.players,get(parent,'plan').split],[1,2,'search'])
    const p=join(parent,'pass-1')
    const ref=verified(p,digest(get(p,'plan')),map,seat,'wing')
    eq(get(p,'done').link,ref.link)
    const q=get(parent,'plan').q,plan={revision,map,split:'search',i,seat,q,ref:ref.link,variants,model:digest(model)}
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan)
    for(let j=1;j<=limit;j++){
      const d=join(root,'pass-'+j),done=existsSync(join(d,'done.json'))
      if(verify)assert.ok(done)
      if(!verify&&existsSync(join(root,'STOP')))return
      const spec=variants[j-1],arm='wing',ticket={chain,j,spec,i,seat},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      const raw=rollout(M,mask,map,seat,arm,d,key,coast(model,q,spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/coast').map(t=>[t.round,t.step])}
      save(d,'done',page,verify||done);chain=digest(page)
      console.log(j,spec.at,spec.stage,spec.fire,page.foe,raw.y.win,page.changes.length)
      if(raw.y.win||j===variants.length){
        save(root,'summary',{i,seat,j,chain,link,y:raw.y},verify);break
      }
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}


