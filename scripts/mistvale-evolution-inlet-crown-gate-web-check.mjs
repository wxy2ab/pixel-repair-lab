// One offline Chromium session. Only the current seat's public packet is
// supplied to the tab. Its future, RNG, outcome and orders stay outside.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {packet} from './mistvale-evolution-cairn-port-browser.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {pack,load,planKey} from './mistvale-evolution-inlet-crown-gate-web.mjs'
import {home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verdict} from './mistvale-evolution-inlet-crown-gate.mjs'
import {root,schedule} from './mistvale-evolution-inlet-crown-trial.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',
  './mistvale-evolution-cairn-port-browser.mjs'].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))
export const seal='e3de98033185f3013d40375a8f3f917d40bec6112010a206d054dae691b11aca'
const guard=join(home,'crown-guard','2b03bbcc02c22c8cb68a5978afc0ab8415d9c29dcd4bffc2b3691bda4fa33379')
export function fixtures(){
  const {tickets,weights}=load(),p=get(guard,'plan'),key=digest(p)
  const {jobs,plan}=schedule(),prior=digest(plan)
  eq([p.source,p.split,p.forecast,prior],[prior,'search',planKey,digest(get(root,'plan'))])
  const examples=[],games=[]
  let chain=key
  // Fixed prefix of sealed SEARCH only. The two full reproductions have
  // dedicated native context logs, not just a label selecting a trace.
  for(let n=1;n<=39;n++){
    const stamp=get(guard,'map-'+n),src=get(root,'map-'+n)
    const {map,j,group}=jobs[n-1]
    eq([src.key,src.i,stamp.chain,stamp.source,stamp.model],
      [prior,map.i,chain,digest(src),tickets[map.players].full])
    const rows=get(guard,'rows-'+n)
    eq([digest(rows),rows.length],[stamp.rows,map.players])
    for(const [seat,row] of rows.entries()){
      eq([row.seat,row.i,row.players],[seat,map.i,map.players])
      if(!row.x)continue
      const q=verdict(weights[map.players],row.x)
      eq([row.x.players,row.choices.context,row.routes.context],[map.players,q,q.allow?'rush':'base'])
      examples.push({x:row.x,q})
      if(!(n===5&&seat===0||n===2&&seat===1))continue
      const d=join(root,String(map.i)),source=map.seats.map(k=>get(d,'seat-'+k))
      eq(digest(source),src.rows)
      const ref=artifact(group,j,'base'),r=source[seat],{launch}=r.rush
      const probe=stamp.probes.find(t=>t.seat===seat&&t.tag.startsWith('context-'))
      const item=verified(join(guard,String(map.i)),key,map,seat,'context')
      const alternative=verified(d,prior,map,seat,'rush')
      const {data,observations}=item.one,{mark,offset,round}=launch
      const expected=q.allow?alternative:ref
      for(const t of [ref,alternative,item])verifyTrace(t.one.data)
      eq([probe.link,ref.link,alternative.link],[item.link,r.source,r.rush.link])
      eq([data.hash,data.result,data.combat],[expected.one.data.hash,expected.one.data.result,ref.one.data.combat])
      eq([terminal(data,seat),terminal(ref.one.data,seat)],[row.results[row.routes.context],r.base])
      eq(data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
      eq(data.trace[offset],[seat,round,q.allow?mark.action:mark.prior])
      const votes=[{stage:'veto',round,...q,proposed:mark}]
      if(q.allow)votes.push({stage:'crown',arm:'rush',round,mark})
      eq(observations,votes.map(value=>({offset,value})))
      eq(item.one.orders[seat].map(t=>t.action),q.allow?r.rush.commands:[])
      games.push({map,seat,data,row:r,link:item.link,q,votes})
    }
    chain=digest(stamp)
  }
  eq([chain,games.map(t=>[t.map.i,t.seat,t.q.allow])],[seal,[[7320,1,false],[7335,0,true]]])
  return {examples,games}
}
function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits,v1312Turn:M.v1312Turn}
  let frame,memory,starts=0
  M.v1312Turn=(v,m,...args)=>{
    if(!m.memory||memory&&memory!==m.memory)throw Error('V13.12 memory changed')
    starts++;memory=m.memory
    return original.v1312Turn(v,m,...args)
  }
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.wildUnits=()=>frame.guards
  M.wildAt=(s,p)=>frame.guards.find(t=>!M.distance(t,p))
  M.moves=(s,id,avoid,...args)=>{
    const root=!s.side&&s.config===frame.v.config&&frame.routes?.[id]
    if(!root)return original.moves(s,id,avoid,...args)
    return root.filter(p=>!avoid||frame.avoid[id].some(q=>p.x===q.x&&p.y===q.y&&p.z===q.z))
  }
  return async data=>{
    if(!data){Object.assign(M,original);return}
    frame=JSON.parse(data)
    const {v}=frame
    if(v.side||v.seed||v.config.seed||'rng' in v)throw Error('Unexpected private input')
    const keys=[...Object.keys(original),'mapOf','inReach','preview','targets'],before=keys.map(k=>M[k])
    const t=await M.v1313Turn(v,model,true,()=>true)
    const action=t.next(v),votes=t.sentryVote
    if(before.some((f,i)=>M[keys[i]]!==f))throw Error('A decision left its mask active')
    return JSON.stringify({route:t.route,action,starts,votes,changes:t.sentryChange})
  }
}
async function replay(page,M,terrain,mask,sample){
  const {map,seat,data,row,q,votes,link}=sample,{launch}=row.rush,commands=q.allow?row.rush.commands:[]
  // Regenerate the other seat too. No trace, previous action, result or RNG
  // is ever passed to either participant.
  const g=open(map.config),trace=[],hits=[],issued=[],model={...M.v1312Model,memory:{}}
  const start=mask.wrap(v=>M.v1312Turn(v,model))
  let runner,turn,last,seen=0,starts=0,browser=0
  try{
    runner=await page.evaluateHandle(host)
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    while(g.s.phase==='playing'){
      const v=g.view(),k=g.side,r=v.round,j=trace.length
      v.config.seed=0
      assert.ok(v.units.some(u=>!u.side&&u.type==='leader'))
      let action
      if(k===seat){
        const frame=packet(M,terrain,v,k)[1]
        const t=JSON.parse(await runner.evaluate((fn,input)=>fn(input),JSON.stringify(frame)))
        browser++
        const intervene=launch&&j===launch.offset
        eq(t.route,q.allow&&j>=launch.offset?'rush':null)
        eq(t.votes,intervene?votes:[])
        seen+=Number(t.votes.length>0)
        action=t.action;starts=t.starts
        if(t.changes.length){
          eq(t.changes,[{stage:'crown',arm:'rush',action,round:r}])
          eq(j,launch.offset+issued.length)
          issued.push(action)
        }
      }else{
        if(!last||last[0]!==k||last[1]!==r||last[2].kind==='end')turn=start(v)
        action=turn.next(v)
      }
      last=[k,r,action]
      eq(last,data.trace[j],'Unexpected order at '+j+' seat '+k)
      trace.push(last)
      const track=k===seat&&action.kind==='attack'&&action.target===launch?.mark.target
      const before=track&&v.units.find(u=>u.id===action.target).hp
      assert.ok(g.act(action))
      if(track)hits.push({offset:j,id:action.id,hp:before,after:g.s.units.find(u=>u.id===action.target)?.hp??0})
    }
    eq(issued,commands);eq(seen,+!!launch)
    eq(g.result(),data.result);eq(trace,data.trace)
    verifyTrace({...data,trace})
    return {i:map.i,seat,fog:map.config.fog,players:map.players,source:row.source,link,q,
      base:row.base,actual:terminal(data,seat),starts,browser,opponent:trace.length-browser,commands:trace.length,
      seen,launch,issued,hits}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(fn=>fn(null));await runner.dispose()}
  }
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,folder,receipt}=await pack(verify)
  const {games,examples}=fixtures()
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],matches=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleGrid,typeof MistvaleShoal,
      typeof MistvaleCrownGate?.driver,typeof MV.v1311Exchange,MV.v1313Model.version]),
      [false,false,'undefined','undefined','function','function','Inlet CrownGate trial'])
    eq(await page.locator('meta[name="mistvale-crown-gate-model"]').getAttribute('content'),receipt.hash)
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    const predictions=await page.evaluate(xs=>xs.map(x=>MistvaleCrownGate.evaluate(x)),examples.map(t=>t.x))
    eq(predictions.length,examples.length)
    for(const [i,q] of predictions.entries()){
      const ref=examples[i].q
      eq(q.allow,ref.allow)
      assert.ok(Math.abs(q.retained-ref.retained)<=1e-14)
    }
    const mask=protectedView(M)
    try{
      for(const t of games){
        const m=await replay(page,M,terrain,mask,t)
        matches.push(m)
        console.log(m.i,m.seat,m.starts,m.browser,m.opponent,m.seen,m.issued.length,m.hits)
      }
    }finally{mask.close()}
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close();undo()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,split:'search',promotion:false,requests:0,
    seal,matched:examples.length,heads:[2,3,4].map(players=>{
      const cases=examples.filter(t=>t.x.players===players)
      assert.ok(cases.length)
      return {players,n:cases.length,allow:cases.filter(t=>t.q.allow).length}
    }),commands:matches.reduce((s,r)=>s+r.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands,digest(report))
  return report
}
if(import.meta.main)await check(cli())
