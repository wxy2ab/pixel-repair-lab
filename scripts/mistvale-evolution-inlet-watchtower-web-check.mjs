import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {closeProject} from './mistvale-evolution-inlet-watchtower-project.mjs'
import {pack,sandbox,original} from './mistvale-evolution-inlet-watchtower-web.mjs'

const revision=sha(readFileSync(new URL(import.meta.url)))
const eq=assert.deepEqual
const plain=x=>JSON.parse(JSON.stringify(x))

// Test fixture only. Play every command from the opening with the real
// engine. No inventory edits, hidden enemy removal or city-state injection.
export function fixture(M,round=32,project='trade',fog='all'){
  const initial=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,
    project,buildings:2,difficulty:2,length:1,fog,victory:'leaders',
    townLimits:{actions:1,trade:1,build:1,train:1,craft:1,project:1}})
  const state=structuredClone(initial)
  const act=a=>{if(!M.act(state,a))throw Error('Invalid fixture order '+JSON.stringify(a))}
  while(state.round<round){
    if(!state.side&&state.round<=4){
      const type=['market','mill','quarry','forge'][state.round-1]
      act({kind:'economy',op:'build',type})
    }
    act({kind:'end'})
  }
  if(state.side||state.phase!=='playing'||!M.valid(state))throw Error('Invalid fixture state')
  return {initial,state}
}

// V13.13 is only the host's opt-in research slot. Test the published
// installer with board replacement after every command, as in the page.
function local(M,api,base,project,fog,round){
  let {state}=fixture(M,round,project,fog)
  const log=[],events=[]
  const original=base.driver(M)
  const controlled=M.v1313Turn(state)
  let held
  for(let step=0;step<160;step++){
    const live=M.v1313Turn(state)
    const action=live.next(state)
    assert.ok(action)
    const changes=live.sentryChange.filter(t=>t.stage==='watchtower-project')
    if(changes.length){
      eq([step,changes.length,changes[0].mode,plain(changes[0].action)],[0,1,'finish',plain(action)])
      events.push(...plain(changes))
      assert.ok(M.economy.quote(state,action))
    }else{
      held??=original(state)
      eq(plain(action),plain(held.next(state)))
    }
    log.push(plain(action))
    const next=structuredClone(state)
    assert.ok(M.act(next,action))
    M.v1313Carry(state,next)
    state=next
    if(state.phase!=='playing'||state.side!==0||action.kind==='end')break
  }
  eq(log.at(-1).kind,'end')
  eq(controlled.next(state),null)
  eq(M.valid(state),true)
  const expected=round===32&&fog==='all'&&project!=='off'
  eq(events.length,Number(expected))
  if(expected)eq(log[0],{kind:'economy',op:'project',type:project==='beacon'?'beacon':'trade'})
  return {round,project,fog,events,commands:log.length,first:log[0],hash:digest(log)}
}

// Simulated noncompetitive hot-seat scenario. Both armies wait apart.
// Compare the embedded module with the native closeProject on the SAME
// public views. After each intervention also probe the original follow-up.
function rotated(M,open,api,base,project){
  const config=fixture(M,1,project).initial.config
  const g=open({...config,races:[3,0],victory:'eliminate'})
  const events=[],nativeEvents=[],log=[],routes=[],nativeRoutes=[]
  const driver=api.driver(M,v=>events.push(plain(v)),v=>routes.push(plain(v)))
  const build=(M,ctx,_,record)=>base.driver(M,ctx.notify,record)
  const native=closeProject(build,'finish')(M,{notify:v=>nativeEvents.push(plain(v))},null,v=>nativeRoutes.push(plain(v)))
  function view(){
    const v=g.view()
    v.config.seed=0
    return v
  }
  try{
    const limit=M.mapOf(view()).limit,from=limit-9
    while(g.s.phase==='playing'&&g.s.round<=limit){
      const r=g.s.round
      if(g.side===0){
        if(r===1||r>=from){
          const before=events.length,v=view()
          const t=driver(v),expected=native(v)
          const action=t.next(v)
          eq(plain(action),plain(expected.next(v)))
          eq(events,nativeEvents)
          eq(routes,nativeRoutes)
          log.push([r,plain(action)])
          if(events.slice(before).some(t=>t.stage==='watchtower-project')){
            assert.ok(M.economy.quote(v,action))
            assert.ok(g.act(action))
            if(g.s.phase==='playing'&&!g.side){
              const current=view(),follow=t.next(current)
              eq(plain(follow),plain(expected.next(current)))
              eq(events,nativeEvents)
              log.push([r,plain(follow)])
            }
          }
        }
        if(r<=4)assert.ok(g.act({kind:'economy',op:'build',type:['market','mill','quarry','forge'][r-1]}))
      }
      if(g.s.phase==='playing')assert.ok(g.act({kind:'end'}))
    }
    const orders=events.filter(t=>t.stage==='watchtower-project')
    eq(new Set(orders.map(t=>t.round)).size,orders.length)
    eq(orders.filter(t=>t.action.op==='project').map(t=>t.before),[0,1,2])
    eq(orders.every(t=>t.mode==='finish'&&t.round>=from),true)
    if(project==='trade')assert.ok(orders.some(t=>t.action.op==='buy'))
    eq(driver.choice(),'caravan')
    return {project,from,limit,arm:driver.choice(),orders,probes:log.length,hash:digest(log)}
  }finally{g.dispose()}
}

export async function check(verify){
  const {key,folder,js,manifest}=pack(true)
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const M=native(),base=sandbox(original().kernel,'MistvaleShoal'),api=sandbox(js)
  api.install(M)
  eq(digest(M.v1313Model.weights.campaign),manifest.shoal)
  const localTurns=[
    ['trade','all',32],['beacon','all',32],['either','all',32],
    ['trade','all',31],['trade','off',32],['off','all',32]
  ].map(([p,f,r])=>local(M,api,base,p,f,r))
  const hotseat=['trade','beacon'].map(p=>rotated(M,open,api,base,p))
  const report={key,revision,scope:'Legal synthetic states only. Exercise controller integration, no strength claim.',
    localTurns,hotseat,commands:localTurns.reduce((a,b)=>a+b.commands,0),probes:hotseat.reduce((a,b)=>a+b.probes,0)}
  save(folder,'vm-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(JSON.stringify({key,commands:report.commands,probes:report.probes,
    hotseat:hotseat.map(t=>[t.project,t.orders.map(x=>[x.round,x.action.op])])}))
  return report
}
if(import.meta.main)await check(cli())
