// Compare the live HTML with the original training launcher up to and
// including the opportunity turn. No future orders are sent to either tab.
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
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {pack} from './mistvale-evolution-inlet-tide-web.mjs'
import {fixtures,view} from './mistvale-evolution-inlet-tide-web-fixtures.mjs'
import {launch} from './mistvale-evolution-inlet-tide-command.mjs'
const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['cairn-port-browser','bay-port-browser','inlet-tide-web-fixtures']
  .map(k=>'./mistvale-evolution-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))
const plain=x=>JSON.parse(JSON.stringify(x))

// Use the actual engine and the trial's asynchronous UI entry point.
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
    const action=t.next(v)
    if(before.some((f,i)=>M[keys[i]]!==f))throw Error('A decision left its mask active')
    return JSON.stringify({action,starts,votes:t.sentryVote,changes:t.sentryChange,route:t.route})
  }
}
function compareNumeric(x,y){
  if(typeof x==='number'){
    assert.ok(Number.isFinite(y)&&Math.abs(x-y)<1e-12)
    return Math.abs(x-y)
  }
  if(!x||typeof x!=='object'){eq(x,y);return 0}
  eq(Object.keys(x).sort(),Object.keys(y).sort())
  return Math.max(0,...Object.keys(x).map(k=>compareNumeric(x[k],y[k])))
}
async function playTurn(M,mask,terrain,model,tabs,sample){
  const {map,seat,index,link,trace,combat,offset,event,type}=sample,g=open(map.config)
  const changes=[],votes=[],history=[],runners=[]
  const rival={...M.v1312Model,memory:{}}
  let starts=0,turn,round,err=0
  const base=v=>{starts++;return M.v1312Turn(v,rival)}
  const ctx={fallback:base,notify:q=>changes.push(q)}
  const original=type==='charge'||type==='decline'?launch(M,ctx,base,t=>votes.push(t),model,true):base
  const begin=mask.wrap(checked(M,ctx,original,()=>assert.fail('Order repair')))
  async function step(current){
    const v=view(g),frames=packet(M,terrain,v,seat)
    changes.length=votes.length=0
    if(round!==v.round){turn=begin(v);round=v.round}
    const action=turn.next(v),expected=plain({action,changes,votes,starts,route:null})
    assert.ok(action)
    for(const [i,runner] of runners.entries()){
      const result=JSON.parse(await runner.evaluate((fn,input)=>fn(input),JSON.stringify(frames[i])))
      const {votes:actual,...rest}=result
      eq({...rest,votes:expected.votes},expected,'HTML command mismatch '+map.i+'/'+seat+' at '+current)
      err=Math.max(err,compareNumeric(expected.votes,actual))
    }
    history.push({current,round,...expected})
    return action
  }
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[combat,map.terrain])
    for(const tab of tabs)runners.push(await tab.evaluateHandle(host))
    for(let j=0;j<offset;j++){
      const [actor,r,a]=trace[j]
      eq([g.side,g.s.round],[actor,r])
      if(actor===seat){
        eq(plain(await step(j)),a)
        eq([votes,changes],[[],[]])
      }
      assert.ok(g.act(a))
    }
    eq([g.side,g.s.round],[seat,event.round])
    const before=starts,priorCommands=history.length
    let n=0
    while(g.s.phase==='playing'&&g.side===seat&&g.s.round===event.round){
      assert.ok(n<500)
      const j=offset+n,action=await step(j)
      if(type!=='charge')eq(plain(action),trace[j][2])
      if(n===0){
        eq(plain(votes),type==='charge'||type==='decline'?[plain({stage:'intent',...event})]:[])
        eq(starts,before+(type==='charge'?0:1))
        if(type==='charge'){
          eq(plain(action),event.op.action)
          eq(plain(changes),[{stage:'intent',round:event.round,step:'rally',action:event.op.action}])
        }else eq(changes,[])
      }else eq([votes,changes,starts],[[],[],before+1])
      assert.ok(g.act(action))
      n++
      if(action.kind==='end')break
    }
    assert.ok(n>=2)
    eq(starts,before+1)
    return {type,index,i:map.i,seat,players:map.players,fog:map.config.fog,link,
      prefix:digest(trace.slice(0,offset)),offset,round:event.round,score:event.score,target:event.op.target,
      rawAdmit:event.admit,priorCommands,turnCommands:n,commands:history.length,starts,first:history[priorCommands].action,
      replayFirst:trace[offset][2],inserted:history.flatMap(t=>t.changes).length,history:digest(history),error:err}
  }finally{
    g.dispose()
    for(const r of runners){await r.evaluate(fn=>fn(null));await r.dispose()}
  }
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,key,model}=await pack(verify)
  const cases=fixtures(model),M=native(),undo=installKnownForts(M)
  const terrain=installDelta(M),mask=protectedView(M),cleanup=[],requests=[],matches=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleGrid,typeof MistvaleHex,
      typeof MistvaleTide?.driver,MV.v1313Model.version]),[false,false,'undefined','undefined','function','Inlet Tide trial'])
    eq(await page.locator('meta[name="mistvale-tide-model"]').getAttribute('content'),receipt.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of cases){
      const r=await playTurn(M,mask,terrain,model,tabs,sample)
      console.log(r.type,r.i,r.seat,r.round,r.priorCommands,r.turnCommands,r.inserted,r.error)
      matches.push(r)
    }
    for(const tab of tabs)eq(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    mask.close();terrain.close();undo()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,split:'search',promotion:false,requests:0,views:2,
    commands:matches.reduce((s,r)=>s+r.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands)
  return report
}
if(import.meta.main)await check(cli())
