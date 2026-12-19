// Compare the fresh all-seat public reference on 2415/0 to the same
// frozen keep-only HTML. No future actions are sent to either page.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {packet,probabilities} from './mistvale-evolution-cairn-port-browser.mjs'
import {pack} from './mistvale-evolution-cairn-port-keep.mjs'
import {source} from './mistvale-evolution-cairn-port-projection.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['cairn-port-browser','delta-parity','bay-port-browser','harbor-port-browser','sentinel-browser',
    'known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])

function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits}
  let frame
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.wildUnits=s=>frame.guards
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
    const t=await M.v1313Turn(v,model,true,()=>true)
    const action=t.next(v)
    return JSON.stringify({action,votes:t.sentryVote,changes:t.sentryChange})
  }
}


export function reference(game,seat,offset){
  const [k,,action]=game.data.trace[offset]
  assert.equal(k,seat)
  const votes=game.observations.filter(t=>t.offset===offset).map(t=>t.value)
  const changes=game.orders[seat].filter(t=>t.offset===offset).map(({offset,...order})=>{
    assert.match(order.stage,/^command\//)
    return {...order,stage:order.stage.slice(8)}
  })
  return {action,votes,changes}
}
async function compare(tabs,M,terrain,sample){
  const {map,seat,key,link,game,index}=sample
  const g=open(map.config)
  const runners=[],rows=tabs.map(()=>({matched:0,exact:0,first:null,rounding:[]})),orders=[],actions=[],votes=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),game.data.terrain)
    for(const tab of tabs)runners.push(await tab.evaluateHandle(host))
    for(const [offset,[k,round,a]] of game.data.trace.entries()){
      assert.deepEqual([k,round],[g.side,g.s.round])
      if(k===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frames=packet(M,terrain,v,seat)
        const expected=reference(game,seat,offset)
        for(const [i,runner] of runners.entries()){
          const row=rows[i]
          if(row.first)continue
          const actual=JSON.parse(await runner.evaluate((next,input)=>next(input),JSON.stringify(frames[i])))
          if(digest(expected)===digest(actual)){
            row.exact++
            row.matched++
          }else{
            const values=probabilities(expected,actual)
            if(values){row.rounding.push({round,offset,values});row.matched++}
            else row.first={round,offset,expected,actual}
          }
        }
        actions.push([offset,a])
        for(const value of expected.votes)votes.push({offset,value})
        for(const e of expected.changes)orders.push({...e,offset,stage:'command/'+e.stage})
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(votes,game.observations)
    assert.deepEqual(orders,game.orders[seat])
    assert.deepEqual(g.result(),game.data.result)
    return {source:key,link,trace:game.data.hash,seat,index,i:map.i,players:map.config.sides,fog:map.config.fog,
      decisions:votes.length,fields:digest(votes),commands:actions.length,actions:digest(actions),
      native:rows[0],neutral:rows[1]}
  }finally{
    g.dispose()
    for(const r of runners){await r.evaluate(run=>run(null));await r.dispose()}
  }
}

export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {map,dir,key}=source(),diagnosis=get(dir,'projection')
  const {one,receipt:record,link}=packed(join(dir,'public.json.gz'))
  const {folder,receipt,key:bundle}=pack(true)
  assert.deepEqual([diagnosis.key,diagnosis.link,digest([key,one,record]),diagnosis.originalBrowser],
    [key,link,link,bundle])
  assert.equal(diagnosis.first,diagnosis.offset)
  assert.deepEqual(diagnosis.fresh,one.data.trace[diagnosis.first])
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[]
  let row
  try{
    assert.deepEqual(replay(M,map,one,diagnosis.seat),record)
    const sample={map,seat:diagnosis.seat,key,link,game:one,index:map.index}
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-cairn-model"]').getAttribute('content'),receipt.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    row=await compare(tabs,M,terrain,sample)
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  assert.equal(row.commands,diagnosis.keep)
  const report={revision,bundle,requests:0,promotion:false,protocol:'All seats under cairn-public.observer versus offline browser, actual menus and no arena projection mirror',row}
  const stamp=digest([revision,link])
  write(dir,'browser-'+stamp,report,verify)
  console.log(dir,stamp,JSON.stringify(row))
  return report
}
if(import.meta.main){
  const {row}=await check(process.argv.includes('--verify'))
  if(row.native.first||row.neutral.first)process.exitCode=1
}
