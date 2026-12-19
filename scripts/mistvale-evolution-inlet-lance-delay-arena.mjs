// Strong-opponent SEARCH experiment. Commit Shoal, frozen and adaptive
// decisions before using any parent result for the separate optimizer.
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
import {setup as controls,source,control,has,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {views as round5} from './mistvale-evolution-inlet-shoal-window.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {readFrozen,panels,root as study} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {delayPlayer} from './mistvale-evolution-inlet-lance-delay-live.mjs'
import {init,teachSearch,lockViews,order,adapt} from './mistvale-evolution-inlet-lance-delay-optimizer.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'

const eq=assert.deepEqual
export const start=96
export const revision=version([...sources('mistvale-evolution-inlet-lance-delay-arena.mjs')].sort())
export const root=join(home,'lance-delay-arena',revision)
export function setup(){
  const {policy,report,stamp}=readFrozen(),model=get(study,'state-9')
  eq([digest(model),report.leader,report.policy],[report.state,'joint',
    '1bb21a4382d5cb04768faa26757c3ae426ad35aa15af831fafaf22fa275c171f'])
  const state=init(model.heads[report.leader]),seen=new Set()
  for(const p of panels(9)){
    const t=get(study,p.tag)
    eq([t.seal,t.windows],[p.seal,p.windows])
    const ys=p.labels()
    for(const [j,{view,terrain}] of p.views.entries()){
      seen.add(terrain)
      if(eligible(view))teachSearch(state,view,ys[j],.24/view.c.n)
    }
  }
  eq(seen.size,864)
  const plan={revision,release,engine:environment(),stamp,split:'search',start,limit,controls:digest(controls()),
    frozen:digest(policy),prior:digest(state),protocol:'Every limited seat vs Shoal. One blind rotating full triple per exposed map. Learn only after all seats finish.'}
  return {plan,state,policy,seen}
}
function prepare(rt,m,ref){
  const a=first(rt.M,rt.mask,m,ref.data)
  const b=round5(rt.M,rt.mask,m,ref.data,m.seats,[5])
  return m.seats.map(seat=>{
    const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
    eq(incumbent,ref.openings[seat])
    const v=menu.includes(incumbent)?b.get(seat+'/5'):null
    return {c,incumbent,x:a.get(seat)?.x??null,now:v?.x??null,offset:v?.offset??null,prefix:v?.prefix??null}
  })
}
export function trialPolicy(arm,routes,policy,rolling){
  if(arm===routes.frozen)return policy
  if(arm===routes.rolling)return rolling
  // Only the search lane forces an alternative. The R5 observation and
  // controller remain the same, even for a deliberately explored action.
  return {keys:[],mean:[],scale:[],margin:0,w:Object.fromEntries(menu.map(a=>[a,[+(a===arm)]]))}
}
export function compete(rt,m,seat,policy){
  const events=[]
  const adapter=(_,model)=>(M,ctx,base,record)=>delayPlayer(M,ctx,base,e=>{
    if(e.window==='delay')events.push(e)
    record(e)
  },rt.weights,model)
  const one=game(rt,m,seat,adapter,policy)
  eq(events.length,1)
  one.delay=events[0]
  return one
}
function trial(rt,dir,key,m,ref,v,seat,arm,policy,mode){
  const verify=mode==='verify'||mode==='replay'
  const play=()=>compete(rt,m,seat,policy)
  const file=path(dir,m,seat,arm),fresh=!existsSync(file)
  if(fresh){
    assert.ok(!verify)
    const fs=statfsSync(dir)
    assert.ok(fs.bavail*fs.bsize>=5*1024**3)
    const one=play(),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {one,receipt,link}=verified(dir,key,m,seat,arm)
  if(!fresh)eq(audit(rt,m,one,seat),receipt)
  if(mode==='replay')eq(digest(play()),digest(one))
  const {c,x,incumbent,now,offset,prefix}=v
  eq(one.delay,{stage:'routing',window:'delay',round:5,c,x,incumbent,now,arm})
  eq([one.data.trace[offset].slice(0,2),digest(one.data.trace.slice(0,offset)),receipt.repairs],[[seat,5],prefix,0])
  const off=divergence(ref.data,one.data,seat)
  assert.ok(off===null||off>=offset)
  const y=terminal(one.data,seat)
  if(fresh)console.log('trial',m.i,seat,incumbent,arm,+y.win,y.rounds,off)
  return {arm,y,off,link}
}
export function playMap(views,locked,parents,state,play){
  const rows=[],summary={maps:1,n:views.length,eligible:0,frozen:0,rolling:0,keep:0,
    flips:0,lost:0,changed:0,timeouts:0,probes:0,trained:0,fixed:0,live:0,best:0,trials:0,actions:0}
  for(const [seat,v] of views.entries()){
    const routes=locked.routes[seat],b=parents[seat].b,probe=locked.probe===seat
    const todo=new Set(Object.values(routes)),trials=[],results={[v.incumbent]:b}
    const search=probe?order(state,v,b):null
    if(probe)for(const a of menu)todo.add(a)
    todo.delete(v.incumbent)
    for(const arm of todo){
      assert.ok(eligible(v)&&menu.includes(arm))
      const t=play(seat,arm)
      eq(t.arm,arm);trials.push(t);results[arm]=t.y
      summary.trials++;summary.actions+=t.y.actions
    }
    for(const [k,a] of Object.entries(routes))summary[k]+=+results[a].win
    const y=results[routes.frozen]
    summary.flips+=+(!b.win&&y.win);summary.lost+=+(b.win&&!y.win)
    summary.changed+=+(routes.frozen!==routes.keep)
    summary.timeouts+=+y.timeout- +b.timeout
    summary.eligible+=+eligible(v)
    if(probe){
      summary.probes++
      for(const k of ['trained','live','fixed'])summary[k]+=+better(b,results[search[k]])
      summary.best+=+menu.some(a=>better(b,results[a]))
    }
    rows.push({seat,routes,order:search,results,trials})
  }
  eq(summary.frozen-summary.keep,summary.flips-summary.lost)
  return {summary,rows}
}
export async function run(mode,n=limit){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['follow','verify','replay','run'].includes(mode)&&Number.isInteger(n)&&n>start&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  const halt=new Error('Stopped')
  try{
    const {plan,state,policy,seen}=setup(),seeds=new Set()
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    rt=runtime()
    const total={}
    let chain=digest(plan)
    for(let j=start;j<n;j++){
      if(stop())return
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json')),readonly=closed||verify
      if(verify)assert.ok(closed,'Not sealed '+j)
      while(!has(j)){
        if(stop())return
        if(mode!=='follow')throw Error('Missing control '+j)
        await wait(20000)
      }
      const src=source(j),{m,stamp}=src
      assert.ok(!seen.has(m.terrain)&&!seeds.has(m.config.seed),'Duplicate map')
      seen.add(m.terrain);seeds.add(m.config.seed)
      let data=null
      if(m.config.townLimits?.actions){
        const ref=control(src),dir=join(root,'map-'+j)
        eq(audit(rt,m,ref).repairs,0)
        const views=prepare(rt,m,ref),locked=lockViews(state,policy,views,j)
        const ticket={j,chain,m,stamp,views,locked,prior:digest(state)}
        save(dir,'ticket',ticket,readonly)
        const key=digest(ticket)
        const q=playMap(views,locked,src.rows,state,(seat,arm)=>{
          if(stop())throw halt
          const pol=trialPolicy(arm,locked.routes[seat],policy,locked.rolling)
          return trial(rt,dir,key,m,ref,views[seat],seat,arm,pol,closed&&!verify?'verify':mode)
        })
        save(dir,'rows',q,readonly)
        if(locked.probe!==null)adapt(state,views[locked.probe],q.rows[locked.probe])
        const checkpoint={feedback:state.feedback,dry:state.dry,explorations:state.explorations,
          play:state.player.w,search:state.search.map(t=>t.w)}
        save(dir,'model',checkpoint,readonly)
        data={key,rows:digest(q),model:digest(checkpoint),summary:q.summary}
        for(const [k,v] of Object.entries(q.summary))total[k]=(total[k]??0)+v
        console.log('closed',j,JSON.stringify(q.summary))
      }
      const seal={j,stamp,chain,data,state:digest(state),total}
      save(root,tag,seal,readonly)
      chain=digest(seal)
    }
    if(n===limit)save(root,'summary',{chain,total},verify)
  }catch(e){if(e!==halt)throw e}finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
}
