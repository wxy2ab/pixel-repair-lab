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
import {setup as controls,source,control,has,start,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {readWarm} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {root as pool} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {root as legacy} from './mistvale-evolution-inlet-lance-market-loop.mjs'
import {base} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {lockDecisions,learn,advance,allocate,compact} from './mistvale-evolution-inlet-lance-pair-allocate.mjs'
import {marketGame,auditMarket} from './mistvale-evolution-inlet-lance-market-game.mjs'


const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-pair-direct.mjs')].sort())
export const root=join(home,'lance-pair-direct',revision)
export function setup(){
  const {state,stamp,seen}=readWarm(),{model}=freeze(),summary=get(pool,'summary')
  eq(get(pool,'plan').parent,stamp)
  const allocation=get(pool,'weights')
  eq(digest(allocation),summary.model)
  // Only the small live and ordering models are used here.
  const current={pair:state.pair,market:state.market,cal:state.cal,allocation}
  let chain=digest(get(legacy,'plan'))
  const seeds=new Set()
  for(let i=0;i<8;i++){
    const seal=get(legacy,'closed-'+i),{j,data}=seal
    assert.ok(j<start)
    const src=source(j)
    eq([seal.i,seal.chain,seal.stamp],[i,chain,src.stamp])
    chain=digest(seal)
    if(!data)continue
    const dir=join(legacy,'map-'+j),t=get(dir,'ticket'),rows=get(dir,'rows')
    eq([digest(t),digest(rows),t.m],[data.key,data.rows,src.m])
    assert.ok(!seen.has(t.m.terrain)&&!seeds.has(t.m.config.seed))
    seen.add(t.m.terrain);seeds.add(t.m.config.seed)
    for(const {seat,b,trials} of rows){
      const view=t.views[seat],results={[view.incumbent]:b}
      eq(b,src.rows[seat].b)
      for(const {arm,y} of trials)results[arm]=y
      learn(current,view,results,base(model,view))
    }
  }
  const plan={revision,split:'search',start,limit,release,engine:environment(),control:digest(controls()),
    source:stamp,pool:digest(summary),early:chain,warm:digest(current),rule:'Every limited seat vs Shoal. Frozen auto and old decisions. Same per-map cap. Full additional games recorded separately.'}
  return {plan,current,network:model,seeds,seen}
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

export async function run(mode,n=limit){
  const verify=mode==='verify'||mode==='replay'
  assert.ok(['follow','verify','replay','run'].includes(mode)&&Number.isInteger(n)&&n>start&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  const halt=new Error('Stopped')
  try{
    const {plan,current,network,seeds,seen}=setup()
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
        const bySeat=first(rt.M,rt.mask,m,ref.data)
        const views=m.seats.map(seat=>{
          const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
          eq(incumbent,ref.openings[seat])
          return {c,incumbent,...bySeat.get(seat)}
        })
        const locked=lockDecisions(current,network,views)
        const ticket={j,chain,m,stamp,views,locked,player:compact(current),prior:digest(current)}
        save(dir,'ticket',ticket,readonly)
        const key=digest(ticket)
        const q=allocate(current,views,locked,src.rows,(seat,arm)=>{
          if(stop())throw halt
          return trial(rt,dir,key,m,ref,views,seat,arm,closed&&!verify?'verify':mode)
        })
        save(dir,'rows',q,readonly)
        advance(current,views,locked,q)
        const model=compact(current)
        save(dir,'model',model,readonly)
        data={key,rows:digest(q),model:digest(model),summary:q.summary}
        for(const [k,v] of Object.entries(q.summary))total[k]=(total[k]??0)+v
        console.log('closed',j,JSON.stringify(q.summary))
      }
      const seal={j,stamp,chain,data,state:digest(current),total}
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
