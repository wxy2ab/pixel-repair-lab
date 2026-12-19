// Reuse the tested per-command Chromium harness without changing it.
// Adapt only its model field and Node policy. Play every chosen command.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync,existsSync} from 'node:fs'
import {Script,compileFunction} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {setup,hiring} from './mistvale-evolution-toll-recruit.mjs'
import {back} from './mistvale-evolution-toll-back.mjs'
import {weights} from './mistvale-evolution-toll-driver.mjs'
import {heads} from './mistvale-evolution-toll-port-browser.mjs'
import {file,exportTrial} from './mistvale-evolution-toll-port-back.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',...['toll-port-back','toll-back',
  'toll-recruit','toll-port-browser','toll-driver','rendezvous-play','council-games','beacon-orders',
  'adaptive-driver','sentinel-browser','council-browser'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const source='28640095e9e58cbef43f48aa3a75084e758a527e0b6627e4f49506770b40cf05'
const json=value=>JSON.parse(JSON.stringify(value))
const driver=(M,ctx,{intent},record)=>back(M,ctx,intent,weights,record)
const control=(M,ctx,{intent},record,model)=>back(M,ctx,intent,model,record)
export function adapter(){
  const js=readFileSync(new URL('./mistvale-evolution-toll-port-browser.mjs',import.meta.url),'utf8')
  const start=js.indexOf('function host('),end=js.indexOf('export async function exercise(')
  assert.ok(start>0&&end>start)
  const section=js.slice(start,end)
  const code=section.replace('toll:{...cfg.toll','back:{...cfg.back')
    .replace('export async function compare','async function compare')
    .replace("events.filter(t=>t.stage==='toll')","events.filter(t=>t.stage==='toll'||t.stage==='toll-return')")
    .replace('json(ref.notes),game.log','json(ref.notes),json(game.log)')
  assert.ok(code.includes('back:{...cfg.back')&&!code.includes('cfg.toll'))
  const deps={assert,join,json,digest,parent,adaptiveDriver,checked,control,driver,weights,open,publicFrame,
    publicOnly,match,traceHash,revision,compress,packed,existsSync}
  return compileFunction(code+'\nreturn {compare,resume}',Object.keys(deps))(...Object.values(deps))
}
export function sample(shared){
  const db=setup(),load=k=>read(join(db.dir,k+'.json'))
  assert.equal(db.key,source)
  assert.equal(digest(load('plan')),db.key)
  const trial=load('trial'),summary=load('summary')
  assert.equal(summary.key,source)
  assert.equal(summary.hash,digest(trial))
  const j=db.jobs.findIndex(x=>x.t.index===42&&x.t.i===1518&&x.t.seat===1)
  assert.ok(j>=0)
  const {t,model,file:old,link:anchor}=db.jobs[j],{proof,env}=input()(t)
  const {seat,i,index}=t
  assert.equal(proof.row.config.fog,'off')
  assert.deepEqual(shared,env.config.policy)
  assert.deepEqual(model,survey().models[index-1])
  const prev=packed(old),prior=prev.game.data
  assert.equal(anchor,prev.link)
  assert.equal(anchor,digest([prev.request,prev.game,prev.point]))
  const {request,link,game}=packed(join(db.dir,'return',i+'-'+seat+'.json.gz'))
  assert.equal(request,digest([source,t,proof,shared,model,anchor]))
  assert.equal(link,digest([request,game]))
  assert.equal(trial[j].trials.return.stamp,link)
  const {data,repairs}=game
  assert.deepEqual(repairs,[])
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(prior.hash,traceHash(prior.trace))
  const event=data.events.find(t=>t.stage==='toll-return')
  assert.ok(event)
  const {offset,round}=event
  assert.deepEqual(data.trace.slice(0,offset),prior.trace.slice(0,offset))
  assert.deepEqual(data.trace[offset],[seat,round,event.action])
  assert.deepEqual([data.combat,data.terrain],[prior.combat,prior.terrain])
  const a=terminal(prior,seat),b=terminal(data,seat)
  assert.deepEqual([a.win,b.win],[false,true])
  const buys=[prior,data].map(x=>hiring(x.trace,seat,round))
  assert.deepEqual(buys,trial[j].trials.return.buys)
  return {t,proof,game,model:heads(model),link,evidence:{anchor,offset,round,action:event.action,
    baseWin:t.source.win,tollWin:a.win,backWin:b.win,buys,returns:game.log.length}}
}
export async function exercise(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const params=exportTrial(true),{folder,key,receipt}=params
  const api=new Script(readFileSync(join(folder,'back.js'),'utf8')+'\n;MistvaleTollBack').runInNewContext({})
  const {compare,resume}=adapter(),f=sample(params.shared)
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:fn=>cleanup.push(fn),skip:e=>{throw Error(e)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-toll-back-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const historical of [true,false]){
      const r=await compare(page,M,params,f,historical,api)
      rows.push(r)
      if(r.divergence!==null){
        const fresh=resume(M,params,f,r.divergence,verify)
        rows.push(await compare(page,M,params,fresh,false,api))
      }
    }
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  // Compare live return notifications with the verified trace.
  const original=f.game.data
  for(const row of rows){
    const fresh=row.fresh?packed(join(folder,'fresh-'+row.i+'-'+row.seat+'-'+row.link+'.json.gz')).game.data:original
    assert.equal(row.trace,fresh.hash)
    row.returns=row.interventions.filter(t=>t.stage==='toll-return')
    if(row.archived||row.fresh)assert.deepEqual(row.returns,fresh.events.filter(t=>t.stage==='toll-return'))
  }
  assert.equal(rows[0].returns[0].offset,f.evidence.offset)
  const result={revision,key,source,evidence:f.evidence,rows,trainingOnly:true,promotion:false,requests:requests.length}
  write(folder,'browser-'+revision,result,verify)
  console.log(folder,revision,result.evidence)
  for(const t of rows)console.log(t.trainedThrough,t.orders,t.divergence,t.returns)
  return result
}
if(import.meta.main)await exercise(process.argv.includes('--verify'))
