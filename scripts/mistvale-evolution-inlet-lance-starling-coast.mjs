// All seats on other fogged, unlimited leader maps, never the discovery map.
// First freeze every choice. Then run the different clocks and directions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {has,read,initial as parent} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as archive} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay as meter} from './mistvale-evolution-inlet-lance-starling-command.mjs'
import {frame,initial,arms,train,choose,queue,controller} from './mistvale-evolution-inlet-lance-starling-shore.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-coast.mjs')].sort())
export const root=join(home,'lance-starling-coast',revision)
export const allow=m=>m.i!==468109&&m.players>=3&&m.config.victory==='leaders'&&
  !m.config.townLimits?.actions&&['all','partial'].includes(m.config.fog)
function publicViews({M,mask},m,data){
  const views=m.seats.map(()=>null)
  replay(M,mask,m,data,(k,r,a,start)=>start&&r===4,(v,a,offset,k)=>{
    const f=frame(M,v)
    if(f)views[k]={f,offset,prefix:digest(data.trace.slice(0,offset))}
  })
  return views
}
export async function run(mode,n){
  const verify=mode==='verify'||mode==='replay'
  assert.ok((verify||['run','follow'].includes(mode))&&Number.isInteger(n)&&n>0&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const plan={revision,split:'search',opponent,source:parent(),arms,
      exclude:468109,prospective:146,rule:'Whole map updates, separate from training claims. Base is V13.12. Default keep. Full four-arm training cost logged; two-base replay is only a diagnostic.'}
    eq(get(archive,'plan').opponent,opponent)
    save(root,'plan',plan,verify)
    console.log(root)
    const policy=initial(),seen=new Set(),stats={prior:{},later:{}}
    const snapshot=()=>structuredClone(stats)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),up=plan.source
    rt=runtime()
    for(let j=0;j<n;j++){
      if(stop())return
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json')),check=verify||closed
      while(!has(j)){
        if(check||mode!=='follow')throw Error('Missing upstream '+j)
        if(stop())return
        await sleep(45000)
      }
      const tagDir=join(archive,'map-'+j),t=get(tagDir,'ticket'),seal=get(archive,tag),{m}=t
      eq([seal.ticket,seal.chain,seal.j,t.chain,t.j,m.i],[digest(t),up,j,up,j,j+468000])
      up=digest(seal)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      let key=null,rows=null
      if(allow(m)){
        const {ref}=read(j,t.chain),base=ref.one.data,d=join(root,'map-'+j)
        const views=publicViews(rt,m,base)
        const seats=views.map((v,seat)=>{
          const f=v?.f??null,live=choose(policy,f),b=terminal(base,seat),order=queue(policy,f,b)
          return {seat,f,offset:v?.offset??null,prefix:v?.prefix??null,live,b,order}
        })
        const ticket={chain,j,up,m,seats,policy:digest(policy)}
        key=digest(ticket)
        save(d,'ticket',ticket,check)
        rows=[]
        const statsNow=j<plan.prospective?stats.prior:stats.later
        for(const seatPlan of seats){
          const {seat,f,live,b,order,offset,prefix}=seatPlan
          const results={base:b},receipts=[]
          for(const arm of order){
            if(stop())return
            const fs=statfsSync(d)
            assert.ok(check||fs.bavail*fs.bsize>5*1024**3)
            const {one,link}=runOne(rt.M,rt.mask,m,seat,arm,d,key,controller(policy,arm),check,mode==='replay')
            const {data}=one,off=divergence(base,data,seat),y=terminal(data,seat)
            eq([one.observations,digest(data.trace.slice(0,offset))],[[{offset,value:{f,arm}}],prefix])
            const moves=one.orders[seat].filter(e=>e.stage==='command/perimeter')
            for(const e of moves)eq(data.trace[e.offset],[seat,e.round,e.action])
            if(off!==null)assert.ok(off>=offset&&moves.length>0)
            results[arm]=y
            receipts.push({arm,link,off,moves:moves.length})
            if(!check)console.log(j,seat,arm,+b.win,+y.win,y.rounds,moves.length)
          }
          if(mode==='replay'){
            const q=game(rt.M,rt.mask,m,seat,controller(policy))
            eq([q.data.hash,q.data.repairs],[results[live].hash,[]])
          }
          const fixed=meter(b,results,f?arms:[]),auto=meter(b,results,order)
          const add=(k,q)=>{statsNow[k]=(statsNow[k]??0)+Number(q)}
          add('seats',1);add('games',order.length);add('commands',order.reduce((s,k)=>s+results[k].actions,0))
          add('original',b.win);add('live',results[live].win)
          add('rescued',!b.win&&Object.values(results).some(t=>t.win))
          add('fixed',!!fixed.hits.length);add('auto',!!auto.hits.length)
          rows.push({...seatPlan,results,receipts,fixed,auto})
        }
        train(policy,rows)
        save(d,'model',policy,check)
      }
      const sealOut={chain,j,up,key,rows,policy:digest(policy),stats:snapshot()}
      save(root,tag,sealOut,check)
      chain=digest(sealOut)
      if(rows)console.log('closed',j,JSON.stringify(stats))
    }
    if(n===360)save(root,'summary',{chain,stats,policy:digest(policy)},verify)
    return stats
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??360))
}
