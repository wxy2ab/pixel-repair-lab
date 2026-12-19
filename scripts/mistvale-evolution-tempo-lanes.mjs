// First fork that produces different destinations for one and the same
// soldier. Prefix, native replay and unchanged-arm equality are checked.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {setup,original,dependencies} from './mistvale-evolution-compass-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {index as current} from './mistvale-evolution-tempo-index.mjs'
import {alternatives,reserveDriver} from './mistvale-evolution-tempo-reserve.mjs'
import {home} from './mistvale-evolution-tempo-data.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...[...dependencies,'tempo-reserve','tempo-index',
  'compass-games','compass-zones','council-games','sentry-atlas'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const order=[12,8,9,10,11,13]
const arms=['intercept','reserve']
function scanOffer(M,task,proof,base){
  const events=new Map(base.events.filter(e=>e.stage==='deploy').map(e=>[e.offset,e]))
  if(!events.size)return null
  const {log}=packed(task.t.file)
  let offer=null
  scan({proof,base:{...base,win:base.result.winner===proof.row.seat}},({view,offset,action})=>{
    if(offer||!events.has(offset))return
    const event=events.get(offset)
    assert.deepEqual(event.action,action)
    const teams=log.find(t=>t.round===view.round).teams
    const proposal=alternatives(M,view,event,teams)
    if(proposal)offer={offset,proposal}
  },['move'])
  return offer
}
function play(M,src,intent,arm){
  const decisions=[]
  const data=match(M,src.proof,ctx=>reserveDriver(M,parent(ctx,src.env.config.policy),intent,arm,t=>decisions.push(t)))
  assert.equal(decisions.length,1)
  return {data,decision:decisions[0]}
}
function one(M,src,task,base,plan,offer,arm,old,intent,dir,verify){
  const {proof,env}=src,{seat,i}=task.t,{offset,proposal:p}=offer
  const q=p.choice[arm],selected={...p.prior,x:q.x,y:q.y}
  const expected={...p,mode:arm,selected}
  if(digest(selected)===digest(p.prior))return {score:terminal(base,seat),reuse:true}
  const file=join(dir,arm,i+'-'+seat+'.json.gz')
  const request=digest([plan,i,seat,task.r.link,proof,env.config.policy,offer,arm])
  if(!existsSync(file)){
    assert.ok(!verify)
    const game=play(M,src,intent,arm)
    assert.deepEqual(game.decision,expected)
    compress(file,{request,game,link:digest([request,game])})
  }
  const {game,request:stamp,link}=packed(file),{data}=game
  assert.equal(stamp,request)
  assert.equal(digest([request,game]),link)
  assert.deepEqual(game.decision,expected)
  assert.equal(data.combat,base.combat)
  assert.deepEqual(data.trace.slice(0,offset),base.trace.slice(0,offset))
  assert.deepEqual(data.trace[offset],[seat,p.round,selected])
  const score=terminal(data,seat)
  if(!better(old.score,score)){
    scan({proof,base:{...data,win:score.win}},undefined,[])
    return {score,link}
  }
  const name='proof-'+i+'-'+seat+'-'+arm
  if(!existsSync(join(dir,name+'.json'))){
    assert.ok(!verify)
    assert.deepEqual(play(M,src,intent,arm),game)
  }
  write(dir,name,{request,link,score},verify)
  const win=evidence(old,proof,arm,file,link,data,score),newWin=!old.score.win
  Object.assign(old,win)
  return {score,link,newWin}
}
export function stats(rows){
  const count=f=>rows.filter(f).length
  const total=k=>({wins:count(t=>t[k].win),gained:count(t=>!t.base.win&&t[k].win),
    lost:count(t=>t.base.win&&!t[k].win),changed:count(t=>t.base.hash!==t[k].hash)})
  return {n:rows.length,offered:count(t=>t.offer),base:count(t=>t.base.win),
    directed:count(t=>t.offer?.proposal.mode==='intercept'),split:count(t=>t.offer?.proposal.split),
    reserve:total('reserve'),intercept:total('intercept'),intent:total('intent'),
    extra:count(t=>t.newWin),union:count(t=>t.base.win||t.reserve.win||t.intercept.win)}
}
export function run({count=1,limit=108,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=order.length)
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=108&&limit%12===0)
  const atlas=current(true),byId=new Map(atlas.rows.map(t=>[t.i+'/'+t.seat,t])),stage=frozen(),get=input()
  const spec={revision,order,arms,prior:atlas.key,model:stage.seal.key},root=join(home,'lanes',digest(spec))
  const release=verify?()=>{}:lock(root),M=runtime(),undo=installKnownForts(M)
  try{
    write(root,'plan',spec,verify)
    console.log(root)
    for(const index of order.slice(0,count)){
      const dir=join(root,String(index)),db=setup(index)
      const plan={spec:digest(spec),index,source:db.key}
      write(dir,'plan',plan,verify)
      const rows=[]
      for(const task of db.tasks.slice(0,index===order[count-1]?limit:108)){
        const {i,seat,players}=task.t,id=i+'/'+seat,src=get(task.t),old=byId.get(id)
        const base=original(task,src),before=terminal(base,seat)
        const offer=scanOffer(M,task,src.proof,base)
        const result={id,players,offer,base:before,reserve:before,intercept:before,intent:before,links:{}}
        if(offer){
          for(const arm of arms){
            const trial=one(M,src,task,base,plan,offer,arm,old,stage.model.x,dir,verify)
            result[arm]=trial.score
            result.links[arm]=trial.link??null
            if(trial.newWin)result.newWin=true
          }
          result.intent=result[offer.proposal.mode]
        }
        rows.push(result)
        if(rows.length%12===0){
          const path=join(dir,String(rows.length)),overview=summary(atlas.rows)
          const report={plan:digest(plan),hash:digest(rows),archive:digest(atlas.rows),...stats(rows),
            covered:overview.won,complete:overview.complete}
          for(const [k,v] of Object.entries({rows,archive:atlas.rows,summary:report}))write(path,k,v,verify)
          console.log(JSON.stringify({index,...stats(rows),covered:overview.won}))
        }
      }
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},limit:{type:'string'},verify:{type:'boolean'}}})
  run({verify:v.verify,count:Number(v.count??1),limit:Number(v.limit??108)})
}
