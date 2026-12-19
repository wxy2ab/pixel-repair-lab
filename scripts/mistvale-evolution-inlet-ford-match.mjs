// Supplementary development panel. Read only source plans on setup.
// Choices see a real prefix, each distinct combination finishes a game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as parent,root as net} from './mistvale-evolution-inlet-shoal-net-match.mjs'
import {common as mapRule} from './mistvale-evolution-inlet-shoal-study.mjs'
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {observer} from './mistvale-evolution-inlet-contact-policy.mjs'
import {driver,pick} from './mistvale-evolution-inlet-ford-policy.mjs'
import {common} from './mistvale-evolution-inlet-ford-learn.mjs'
import {encode} from './mistvale-evolution-inlet-ford-view.mjs'
import {locked} from './mistvale-evolution-inlet-ford-fit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-match.mjs')])
export const root=join(home,'ford-match',revision)
const eq=assert.deepEqual
const file=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  const prior=parent(),{heads}=locked()
  const base=prior.previous
  eq(prior.key,digest(get(net,'plan')))
  const ids=base.config.maps.flatMap((m,j)=>m.config.victory==='leaders'&&m.config.townLimits?.actions?[j]:[])
  const maps=ids.map(j=>base.config.maps[j])
  eq([maps.length,maps.flatMap(m=>m.seats).length],[120,360])
  validate(maps,'dev')
  const variants={hold:{...heads.hold,rule:common},move:{...heads.move,rule:common},ford:heads.move}
  const plan={revision,source:prior.key,split:'dev',ids,models:digest(variants),
    names:['base','hold','move','ford','map','joint'],
    primary:'Compare joint vs map and ford vs base. Additional limited leaders panel from the fixed Shoal development sample, no new maps.',
    secondary:'move vs hold, shared threshold. All opponents V13.12. No seat exclusion. Reuse identical prefixes and controllers only.'}
  return {plan,key:digest(plan),prior,base,variants}
}
// The observer runs in the same live view as the deployment. No calling
// controller receives any subsequent order or the length of the tape.
export function trigger(M,mask,m,ref,seats){
  const game=open(m.config),data=ref.one.data
  const find=new Map(seats.map(s=>[s,observer(M)])),out=new Map(),rounds=new Map()
  try{
    eq([data.combat,data.terrain,data.repairs,ref.receipt.hash],[game.s.rng>>>0,m.terrain,[],data.hash])
    for(const [j,[seat,r,a]] of data.trace.entries()){
      eq([game.side,game.s.round],[seat,r])
      if(find.has(seat)&&rounds.get(seat)!==r){
        rounds.set(seat,r)
        const v=game.view()
        v.config.seed=0
        const hit=mask.wrap(s=>({next(){
          const c=find.get(seat)(s)
          return c?{x:c.x,z:encode(M,s,c)}:null
        }}))(v).next(v)
        if(hit){
          out.set(seat,{...hit,offset:j,prefix:digest(data.trace.slice(0,j))})
          find.delete(seat)
        }
      }
      if(!find.size)break
      assert.ok(game.act(a))
    }
    return out
  }finally{game.dispose()}
}
function execute(M,mask,setup,j,verify){
  const {base:p,prior,variants,plan,key}=setup,m=p.config.maps[j],g=domain(m.config)
  const original=verified(p.dir,p.key,m,null,'base'),at=first(M,mask,m,original.one.data)
  const firstContact=trigger(M,mask,m,original,m.seats)
  const choices=get(net,'choice-'+j)
  eq([choices.j,choices.key],[j,prior.key])
  const rows=[]
  for(const seat of m.seats){
    const firstMove=at.get(seat),c=scene(m.config,seat)
    const opening=decide(predict(prior.nets.map.model,c,firstMove?.x),mapRule)
    const sel=choices.selection[seat]
    eq([sel.seat,sel.arms.map,sel.board],[seat,opening,digest(firstMove?.x??null)])
    const reused=Object.values(p.config.routes[j][seat]).includes(opening)
    const start=opening==='base'?original:verified(reused?p.dir:net,reused?p.key:prior.key,m,seat,opening)
    const u=firstContact.get(seat)
    const w=opening==='base'?u:trigger(M,mask,m,start,[seat]).get(seat)
    const selected=new Map([['base/base',original],[opening+'/base',start]])
    const results={},links={},routes={},observations={}
    for(const name of plan.names){
      const advanced=name==='map'||name==='joint',o=advanced?opening:'base'
      const h=advanced?w:u,head=variants[name==='joint'?'ford':name]
      const a=!head||!h?'base':pick(head,h.x,h.z),code=o+'/'+a
      routes[name]=code
      observations[name]=h?{j:h.offset,hash:digest(h)}:null
      if(!selected.has(code)){
        const make=actor(g,o,{player:p.config.weights.player,model:p.config.weights.selector})
        const policy=(P,ctx,base,record)=>driver(head)(P,ctx,make(P,ctx,base,record),record)
        const item=runOne(M,mask,m,seat,name,root,key,policy,verify,false)
        const mark=item.one.observations.find(t=>t.value.stage==='ford')
        eq([mark?.offset,mark?.value.arm,mark?.value.x,mark?.value.z],[h.offset,a,h.x,h.z])
        eq(digest(item.one.data.trace.slice(0,h.offset)),h.prefix)
        selected.set(code,item)
      }
      const {one,receipt,link}=selected.get(code)
      eq([one.data.combat,receipt.hash,receipt.repairs],[original.one.data.combat,one.data.hash,0])
      for(const {offset,round,action} of one.orders[seat])eq(one.data.trace[offset],[seat,round,action])
      results[name]=terminal(one.data,seat);links[name]=link
    }
    rows.push({index:m.index,i:m.i,players:m.players,seat,combat:original.one.data.combat,routes,observations,results,links})
  }
  save(root,'done-'+j,{j,key,hash:digest(rows)},verify)
  return rows
}
export async function run(mode){
  const config=setup(),{key,plan}=config
  const verify=mode==='verify',status=mode==='status'
  assert.ok(verify||status||mode==='follow')
  const count=plan.ids.filter(j=>file(root,'done-'+j)).length
  console.log(JSON.stringify({root,key,completed:count,limit:plan.ids.length}))
  if(status){
    save(root,'plan',plan,true)
    if(file(root,'summary'))console.log(JSON.stringify(get(root,'summary').all))
    return
  }
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    const M=native(),rows=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const j of plan.ids){
      if(!verify&&existsSync(join(root,'STOP')))return
      while(!file(net,'done-'+j)){
        assert.ok(!verify&&alive(net),'Check upstream network panel')
        await wait(30000)
        if(existsSync(join(root,'STOP')))return
      }
      rows.push(...execute(M,mask,config,j,verify||file(root,'done-'+j)))
      if(rows.length%18===0)console.log(JSON.stringify({seats:rows.length,limit:360}))
    }
    eq(rows.length,360)
    const summary={key,rows:digest(rows),...report(rows,plan.names)}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
