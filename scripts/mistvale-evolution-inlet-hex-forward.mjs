// Freeze before each block, then join all matched SEARCH outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {predict} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as pivot,checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {capture} from './mistvale-evolution-inlet-hex-data.mjs'
import {root as choice,order} from './mistvale-evolution-inlet-hex-choice.mjs'
import {scores,opening,recruit} from './mistvale-evolution-inlet-hex-net.mjs'
import {add,pauses,pick,report} from './mistvale-evolution-inlet-hex-band.mjs'

const revision=version([...sources('mistvale-evolution-inlet-hex-forward.mjs')])
export const root=join(home,'hex-forward',revision)
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const kinds=['table','hex']
function unpack(v){
  if(v)v.board.values=new Int8Array(Buffer.from(v.board.values,'base64'))
  return v
}
function load(){
  const ticket=get(choice,'ticket'),summary=get(choice,'summary')
  eq([digest(ticket),get(choice,'plan').split],[summary.ticket,'search'])
  const heads={}
  for(const k of kinds){
    const live=get(choice,k),search=get(choice,k+'-search')
    eq([live.choice,search.choice],[ticket.selected[k].live,ticket.selected[k].offline])
    heads[k]={live,search}
  }
  eq(digest(heads.hex.live),'18abc03170da846aee7fcef33a24b03409fe0a1ae4d479aebd6396026109b3f1')
  return heads
}
export function routes(heads,start,draft,purse){
  const early={},later={},schedules={},routes={base:'base',purse}
  for(const k of kinds){
    const {live,search}=heads[k]
    early[k]=opening(live.choice,scores(live.start,start),purse)
    later[k]=recruit(live.choice,scores(live.draft,draft),purse)
    routes[k]=early[k]==='wait'?later[k]:early[k]
    schedules[k]=order(search.choice,{start:scores(search.start,start),draft:scores(search.draft,draft)})
  }
  // An early disagreement always waits, leaving both draft choices legal.
  routes.defer=later.hex
  routes.consensus=early.hex===early.table&&early.hex!=='wait'?early.hex:later.hex===later.table?later.hex:'base'
  return {routes,early,later,schedules}
}
function extract(M,mask,feed,heads,rows,ticket){
  const out=[],raw=join(home,'variety',feed.provenance.variety)
  for(const j of ticket.jobs){
    const map=feed.queue[j],dir=join(raw,String(map.i)),key=get(raw,'map-'+(j+1)).key
    const {one,link}=verified(dir,key,map,null,'base')
    const views=capture(M,mask,map,one.data)
    for(const seat of map.seats){
      const {i,terrain,rule,race,results,enlist,invest}=rows[out.length]
      const {start,draft}=views[seat]
      eq([i,terrain,start.invest,results.base,!!enlist],[map.i,map.terrain,invest,terminal(one.data,seat),!!draft])
      if(draft)eq([draft.offset,digest(one.data.trace.slice(0,draft.offset))],[enlist.offset,enlist.prefix])
      const purse=predict(heads.hex.live.purse,invest,rule,race)
      const chosen=routes(heads,unpack(start),unpack(draft),purse)
      const job=ticket.picks[out.length]
      eq([i,seat],[job.i,job.seat])
      out.push({i,seat,link,terrain,x:job.x,pick:job.pick,...chosen,results})
    }
  }
  return out
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=60&&['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    const feed=inputs(),p=get(pivot,'plan'),heads=load()
    eq([p.provenance,p.size,p.positions.length,p.split],[feed.provenance,12,720,'search'])
    const plan={split:'search',revision,heads:digest(heads),upstream:digest(p),usage:'matched-replay'}
    save(root,'plan',plan,verify);console.log(root)
    const past=[],pool={forward:[],retrospective:[]},stats={}
    let chain=digest(plan),upstream=plan.upstream
    for(let b=1;b<=limit;b++){
      const d=join(root,'block-'+b),jobs=p.positions.slice((b-1)*12,b*12)
      const name='closed-'+b,closed=exists(root,name),known=exists(d,'plan')
      const pause=pauses(past),picks=[]
      for(const j of jobs){
        const m=feed.queue[j],c=m.config
        const x={n:m.players,rule:c.victory,limited:c.townLimits.actions,fog:c.fog}
        for(const seat of m.seats)picks.push({i:m.i,seat,x,pick:pick(stats,x,pause)})
      }
      save(d,'weights',stats,verify||known)
      const tag=known?get(d,'plan').tag:jobs.some(j=>feed.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(pool,tag))
      const ticket={b,chain,upstream,tag,jobs,pause,parameters:digest(stats),picks}
      save(d,'plan',ticket,verify||known)
      if(!closed)console.log(JSON.stringify({b,tag,pause,locked:digest(ticket)}))
      while(!exists(pivot,name)){
        if(verify)throw Error('Missing input')
        if(mode!=='--follow'||!alive(pivot)||existsSync(join(root,'STOP')))return
        await sleep(20000)
      }
      const r=get(pivot,name),dir=join(pivot,'block-'+b),t=get(dir,'plan'),rows=checked(get(dir,'rows'))
      eq([t.b,t.jobs,t.chain,t.split,r.key,r.rows],[b,jobs,upstream,'search',digest(t),digest(rows)])
      const cached=exists(d,'rows')
      if((verify||!cached)&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const batch=cached&&!verify?get(d,'rows'):extract(M,mask,feed,heads,rows,ticket)
      eq(batch.map(t=>[t.i,t.seat,t.results]),rows.map(t=>[t.i,t.seat,t.results]))
      save(d,'rows',batch,verify||closed)
      const summary=report(batch)
      past.push({player:summary.live.adaptive,base:summary.live.base,search:summary.search.adaptive,table:summary.search.table})
      pool[tag].push(...batch)
      for(const e of batch)add(stats,e)
      upstream=digest(r)
      const page={b,tag,key:digest(ticket),upstream,rows:digest(batch),summary,totals:report(pool[tag])}
      save(root,name,page,verify||closed);chain=digest(page)
      if(!closed||b===limit)console.log(JSON.stringify({b,tag,chain,n:page.totals.n,live:page.totals.live,search:page.totals.search}))
    }
    if(limit===60)save(root,'summary',{chain,weights:stats,forward:report(pool.forward),retrospective:report(pool.retrospective)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??60),process.argv[3]??'--run')
