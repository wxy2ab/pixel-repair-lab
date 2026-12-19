import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,divergence,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {store,setup,control,inspect} from './mistvale-evolution-inlet-stance-play.mjs'
import {fit} from './mistvale-evolution-inlet-stance-learn.mjs'
import {carry} from './mistvale-evolution-inlet-stance-carry.mjs'

const revision=version([...sources('mistvale-evolution-inlet-stance-factor.mjs')].sort())
export const root=join(home,'stance-factor',revision)
const eq=assert.deepEqual
export function run(mode){
  assert.ok(['run','verify','replay'].includes(mode))
  const verify=mode!=='run',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const p=setup(),dir=join(store,'map-0'),{m,ref,source}=control(0,p.source)
    const ticket=get(dir,'ticket'),events=get(dir,'events')
    eq([ticket.source,ticket.m,ticket.revision],[source,m,p.revision])
    const model=fit([],{bad:0,dry:0}).model,seat=0,e=events[seat][0]
    eq([m.i,e.offset,e.round],[468000,625,18])
    const plan={revision,split:'search',m,source,ref:ref.link,seat,model,event:e,
      scope:'Post-hoc first SEARCH case. Original weapon, target and first opportunity. Two restarts x two positions.'}
    save(root,'plan',plan,verify)
    const key=digest(plan),rows=[]
    rt=runtime()
    function record(k,item){
      const {one,receipt,link}=item
      eq(audit(rt,m,one,k==='control'?null:seat),receipt)
      const first=divergence(ref.one.data,one.data,seat)
      const y=terminal(one.data,seat)
      const {trace}=one.data
      if(['resume','restart','repeat','continue'].includes(k)){
        eq(first,e.offset)
        eq(trace[first+1],[seat,e.round,e.shot])
        const edits=one.orders[seat].filter(t=>t.stage==='command/stance')
        assert.ok(edits.length>0)
        if(k==='resume'||k==='restart')eq(edits.length,1)
        for(const t of edits){
          if(t.prior.attack!==undefined)eq(t.shot.attack,t.prior.attack)
          eq(trace[t.offset+1],[seat,t.round,t.shot])
        }
      }else eq(trace[e.offset],ref.one.data.trace[e.offset])
      const start=e.offset+1+ +['resume','restart','repeat','continue'].includes(k)
      const row={k,first,y,link,next:trace.slice(start,start+3)}
      save(root,k,row,verify)
      rows.push(row)
      console.log(k,y.win,y.rounds,y.losses,first)
      return row
    }
    record('control',ref)
    for(const limit of [1,4]){
      const t={position:0,index:0,limit}
      const item=verified(dir,digest(ticket),m,seat,'p0-c0-x'+limit)
      inspect(ref.one.data,item.one,seat,e,t)
      record(limit===1?'restart':'repeat',item)
    }
    for(const arm of ['reset','resume','continue']){
      const file=path(root,m,seat,arm)
      const opts=arm==='continue'?{mode:'resume',limit:4}:{mode:arm}
      const play=()=>game(rt,m,seat,(build,w)=>carry(build,w,opts),model)
      if(!existsSync(file)){
        assert.ok(!verify)
        const one=play(),receipt=audit(rt,m,one,seat)
        const request=digest([key,m.i,m.terrain,seat,arm])
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const item=verified(root,key,m,seat,arm)
      if(mode==='replay')eq(digest(play()),digest(item.one))
      record(arm,item)
    }
    save(root,'summary',{key,rows},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv[2]?.slice(2))
}
