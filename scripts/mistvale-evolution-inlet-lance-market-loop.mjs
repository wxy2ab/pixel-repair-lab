// Paired limited-town experiments on sealed all-Shoal SEARCH controls.
// The offline budget can react to completed rollouts. Neither the candidate
// nor the frozen policy may consult the original outcome to choose an arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,compress,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as teacher} from './mistvale-evolution-inlet-rung-loop.mjs'
import {runtime,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-panel.mjs'
import {warm} from './mistvale-evolution-inlet-lance-market-warm.mjs'
import {player} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {commit,schedule,retry,closeMap} from './mistvale-evolution-inlet-lance-market-schedule.mjs'
import {marketGame,auditMarket} from './mistvale-evolution-inlet-lance-market-game.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-market-loop.mjs')].sort())
export const root=join(home,'lance-market-loop',revision)
export function setup(stamp){
  const parent=get(teacher,'plan')
  eq([parent.split,parent.release],['search',release])
  const pilot=[10,21,26]
  const order=[...pilot,...Array.from({length:360},(_,j)=>j).filter(j=>!pilot.includes(j))]
  return {revision,split:'search',parent:digest(parent),engine:environment(),stamp,order,release,
    boundary:36,protocol:'Each limited seat vs Shoal. Lock choices before labels. Score fixed and live separately. Search best-of is excluded from both.'}
}
function trial(rt,dir,key,m,ref,views,seat,arm,mode){
  const verify=mode==='verify'||mode==='replay'
  const play=()=>marketGame(rt,m,seat,arm)
  const file=path(dir,m,seat,arm),fresh=!existsSync(file)
  if(fresh){
    assert.ok(!verify)
    const fs=statfsSync(dir)
    assert.ok(fs.bavail*fs.bsize>=5*1024**3)
    const one=play(),receipt=auditMarket(rt,m,one,seat,arm)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {one,receipt,link}=verified(dir,key,m,seat,arm)
  if(!fresh)eq(auditMarket(rt,m,one,seat,arm),receipt)
  if(mode==='replay')eq(digest(play()),digest(one))
  const {c,x,incumbent}=views[seat]
  eq(one.market,{seat,c,x,arm,incumbent})
  eq(receipt.repairs,0)
  const off=divergence(ref.data,one.data,seat)
  const y=terminal(one.data,seat)
  if(fresh)console.log('trial',m.i,seat,incumbent,arm,+y.win,y.rounds,off)
  return {arm,y,off,link}
}
function evaluate(rt,src,dir,key,ref,views,state,choices,mode,stop,readonly){
  const {m}=src,rows=[]
  const play=(seat,arm)=>trial(rt,dir,key,m,ref,views,seat,arm,mode)
  for(const seat of m.seats){
    const {b,control}=src.rows[seat],q=schedule(state,choices[seat],b.win)
    const trials=[]
    for(const arm of q.trials){
      if(stop())return
      trials.push(play(seat,arm))
    }
    rows.push({seat,control,b,ranking:q.ranking,trials})
  }
  const next=retry(state,rows)
  save(dir,'retry',{key,rows:digest(rows),next},readonly)
  for(const {seat,arm} of next){
    if(stop())return
    rows[seat].trials.push(play(seat,arm))
  }
  return rows
}
export async function run(mode,n=360){
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const verify=mode==='verify'||mode==='replay'
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {stamp,network,terrains,state}=warm(),plan=setup(stamp)
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const totals={pilot:{},forward:{}},seeds=new Set()
    let chain=digest(plan)
    for(let i=0;i<n;i++){
      const j=plan.order[i],tag='closed-'+i,closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!existsSync(join(teacher,'closed-'+j+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing SEARCH source '+j)
        await wait(30000)
      }
      if(stop())return
      const src=source(j),{m}=src,dir=join(root,'map-'+j)
      assert.ok(!terrains.has(m.terrain)&&!seeds.has(m.config.seed),'Repeated board')
      terrains.add(m.terrain);seeds.add(m.config.seed)
      let data=null
      if(m.config.townLimits?.actions){
        const ref=control(src),readonly=verify||closed
        eq(audit(rt,m,ref).repairs,0)
        const bySeat=first(rt.M,rt.mask,m,ref.data)
        const views=m.seats.map(seat=>{
          const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
          eq(incumbent,ref.openings[seat])
          return {c,incumbent,...bySeat.get(seat)}
        })
        const choices=commit(network,state,views)
        const ticket={i,j,m,chain,stamp:src.stamp,weights:player(state),prior:digest(state),views,choices}
        save(dir,'ticket',ticket,readonly)
        const key=digest(ticket)
        const rows=evaluate(rt,src,dir,key,ref,views,state,choices,closed&&!verify?'verify':mode,stop,readonly)
        if(!rows)return
        const summary=closeMap(state,choices,rows)
        const total=totals[j<plan.boundary?'pilot':'forward']
        for(const [k,v] of Object.entries(summary))total[k]=(total[k]??0)+v
        save(dir,'rows',rows,readonly)
        save(dir,'player',player(state),readonly)
        save(dir,'state',state,readonly)
        data={key,rows:digest(rows),player:digest(player(state)),summary}
        console.log('closed',j,JSON.stringify(summary))
      }
      const seal={i,j,chain,stamp:src.stamp,data,totals,state:digest(state),dry:state.dry,epochs:state.epochs}
      save(root,tag,seal,verify||closed)
      chain=digest(seal)
    }
    if(n===360)save(root,'summary',{chain,totals},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??360))
}
