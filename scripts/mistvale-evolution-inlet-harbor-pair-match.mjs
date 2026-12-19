// Frozen comparison on the published development panel. All strategies
// are chosen from the same pre-command view, before consulting any result.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {first as board} from './mistvale-evolution-inlet-shoal-board.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {setup as source,root as neural} from './mistvale-evolution-inlet-shoal-net-match.mjs'
import {first as field} from './mistvale-evolution-inlet-harbor-field.mjs'
import {root as study,has,locked} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
import {select,chance} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {neutral} from './mistvale-evolution-inlet-harbor-pair-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-match.mjs')])
export const root=join(home,'harbor-pair-match',revision)
const eq=assert.deepEqual
function choices(M,mask,map,base,ticket,fit){
  const a=board(M,mask,map,base.one.data),b=field(M,mask,map,base.one.data)
  return map.seats.map(seat=>{
    const {arms,board:hash,prefix,offset}=ticket.selection[seat],v=a.get(seat),u=b.get(seat)
    eq([digest(v?.x??null),v?.offset??null,v?.prefix??null],[hash,offset,prefix])
    eq([u?.offset??null,u?.prefix??null],[offset,prefix])
    const c=scene(map.config,seat)
    const forecast=k=>v?.x&&u?.x?chance(fit.models[k].value,c,v.x,u.x):[]
    const pick=k=>select(forecast(k),arms.shoal,neutral)
    return {seat,offset,prefix,matrix:digest(u?.x??null),board:hash,
      routes:{...arms,pairBoard:pick('board'),pairRole:pick('matrix')}}
  })
}
function execute(M,mask,m,archive,fit,plan,key,j,verify){
  const p=archive.previous,{weights:w}=p.config
  const base=verified(p.dir,p.key,m,null,'base')
  const ticket=get(neural,'choice-'+j)
  eq([ticket.key,ticket.j],[archive.key,j])
  const selection=choices(M,mask,m,base,ticket,fit)
  save(root,'choice-'+j,{key,j,selection},verify)
  const previous=[],rows=[],group=domain(m.config),combat=base.one.data.combat
  for(const {seat,routes,offset,prefix,board,matrix} of selection){
    const used=new Map([['base',base]]),links={},results={}
    const info={i:m.i,index:m.index,seat,group,players:m.players,combat}
    const arms=ticket.selection[seat].arms
    for(const [index,k] of plan.names.entries()){
      const a=routes[k]
      if(!used.has(a)){
        const item=index<3?verified(p.dir,p.key,m,seat,a):index<archive.plan.names.length?
          verified(neural,archive.key,m,seat,a):runOne(M,mask,m,seat,a,root,key,
            actor(group,a,{player:w.player,model:w.selector}),verify,false)
        used.set(a,item)
      }
      const {one,link,receipt}=used.get(a)
      eq([one.data.combat,one.data.repairs,one.data.hash],[combat,[],receipt.hash])
      if(offset===null)eq(a,'base')
      else eq(digest(one.data.trace.slice(0,offset)),prefix)
      links[k]=link
      results[k]=terminal(one.data,seat)
      if(index===archive.plan.names.length-1)previous.push({...info,offset,prefix,board,
        routes:arms,links:{...links},results:{...results}})
    }
    rows.push({...info,offset,prefix,board,matrix,routes,links,results})
  }
  eq(get(neural,'done-'+j),{j,key:archive.key,hash:digest(previous)})
  save(root,'done-'+j,{j,key,hash:digest(rows)},verify)
  return {rows,previous}
}
export async function run(mode){
  assert.ok(['follow','verify','run'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const archive=source(),fit=locked(),maps=archive.previous.config.maps
    validate(maps,'dev')
    eq([maps.length,digest(get(neural,'plan'))],[360,archive.key])
    const plan={revision,split:'dev',source:archive.key,model:digest(fit),neutral,
      names:archive.plan.names.concat('pairBoard','pairRole'),
      primary:'pairRole vs pairBoard, 360 reused development maps, all seats. Full commitment before results.',
      secondary:'pairRole vs shoal and vs base. Same opponents. No training or promotion.'}
    eq(plan.model,get(study,'ticket').model)
    const key=digest(plan)
    save(root,'plan',plan,verify)
    console.log(root,key)
    const M=native(),rows=[],old=[]
    undo=installKnownForts(M);mask=protectedView(M)
    const stopped=()=>!verify&&existsSync(join(root,'STOP'))
    async function wait(label){
      while(!has(neural,label)){
        if(stopped()||mode==='run')return false
        assert.ok(!verify&&alive(neural),'Resume shoal-net-match')
        await sleep(10000)
      }
      return !stopped()
    }
    for(const [j,m] of maps.entries()){
      if(!await wait('done-'+j))return
      const r=execute(M,mask,m,archive,fit,plan,key,j,verify||has(root,'done-'+j))
      rows.push(...r.rows);old.push(...r.previous)
      console.log('completed',j+1)
    }
    if(!await wait('summary'))return
    const prior=get(neural,'summary')
    eq([prior.key,prior.hash,rows.length],[archive.key,digest(old),1080])
    const summary={key,rows:digest(rows),...report(rows,plan.names)}
    save(root,'rows',rows,verify)
    save(root,'summary',summary,verify)
    console.log('complete')
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
