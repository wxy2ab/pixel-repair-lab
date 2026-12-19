import assert from 'node:assert/strict'
import {join} from 'node:path'
import {chromium} from '@playwright/test'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {provision,liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {choose} from './mistvale-evolution-inlet-advance-value.mjs'
import {collect,root} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,frozen} from './mistvale-evolution-inlet-advance-web-frozen.mjs'

const eq=assert.deepEqual,json=x=>JSON.parse(JSON.stringify(x))
// Project only the public rules touched by the initial tactical command.
// Neither a preferred recipient, a model score nor an order goes to the page.
function frame(M,v){
  const s=M.v4Visible(v),board=M.mapOf(s),point=({x,y})=>({x,y})
  const {sides,mode,fog,victory,richness,townLimits}=v.config
  const xs=s.units.filter(t=>!t.z&&!t.guard&&!t.transport&&t.hp>0&&(!s.fog||M.explored(s,t)))
  const lord=xs.find(t=>!t.side&&t.type==='leader')
  const target=xs.find(t=>t.side&&t.type==='leader'),field=publicField(M,s)
  const odds={}
  if(target)for(const e of liveEdges(M,v,situation(M,v),target)){
    const {dealt,kill,loss,taken}=e
    odds[[e.id,e.p.x,e.p.y,e.attack]]={dealt,kill,loss,taken}
  }
  const units=xs.map(u=>{
    const {id,type,side,mp,hp,order,acted}=u,r=M.stats(u)
    const recipients={}
    if(!side)for(const k of ['charge','march'])recipients[k]=M.recipients(s,id,k).map(t=>({id:t.id}))
    const moves=side||acted||!mp?[]:M.moves(v,id,false).map(p=>({...point(p),cost:p.cost,z:p.z,
      path:p.path?.map(point),blocked:(!s.fog||M.explored(s,p))&&!!(M.wildAt(s,p)||M.defensePreview(s,u,p))}))
    return {...point(u),id,type,side,mp,hp,order,acted,recipients,moves,formation:M.formation(u),
      rank:{mp:r.mp,hp:r.hp,heal:r.heal,reach:r.reach,mobility:{fly:r.mobility.fly},
        attacks:r.attacks.map(({damage,strikes,reach,magic},index)=>({damage,strikes,reach,magic,index}))},
      guards:side?xs.filter(t=>!t.side&&M.distance(t,lord)===1&&M.canScreen(u,lord,t)).map(t=>t.id):[]}
  })
  const adjacent=M.neighbors(lord.x,lord.y).filter(p=>p.x>=0&&p.y>=0&&p.x<board.w&&p.y<board.h)
    .map(p=>({...point(p),known:!s.fog||M.explored(s,p)}))
  const tiles=field.tiles
  const known=tiles.map((line,y)=>Array.from(line,(_,x)=>!s.fog||M.explored(s,{x,y,z:0})))
  const types={}
  for(const k of ['charge','march'])types[k]={cost:M.commandTypes[k].cost}
  return json({seat:v.seat,round:v.round,side:0,phase:s.phase,config:{sides,mode,fog,victory,richness,townLimits},
    units,adjacent,types,odds,known,fog:!!s.fog,board:{w:board.w,h:board.h,tiles,
      spawns:board.spawns.filter(u=>u.type==='leader').map(u=>({...point(u),type:u.type,side:u.side}))},
    bag:{tailwind:s.bag.tailwind,elixir:s.bag.elixir},commands:[{points:s.commands[0].points,used:s.commands[0].used}],
    gold:[s.gold[0]],income:M.income(s,0),capital:M.capitalLevel(s,0),gem:M.ecoStock(s,0).gem,
    evade:M.evasion(s,lord),resources:provision(M,s,'tailwind')?.map(t=>t.op)??[]})
}
function samples(rows,arms){
  const {plan,jobs}=collect(),key=digest(plan),cases=[],expected=[]
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const [j,job] of jobs.entries()){
      const {m,seat,prior}=job
      for(const [kind,arm] of [['player',arms[j]],['launch',prior]]){
        if(arm==='base')continue
        const row=kind==='player'?rows[j][arm]:rows[j].control
        const item=verified(join(root,'case-'+(j+1)),key,m,seat,row.arm)
        eq(item.link,row.link)
        const {orders,observations,data}=item.one,first=orders[seat][0]
        if(!first)continue
        const mark=observations.find(t=>t.value.stage===(kind==='player'?'advance':'choice'))
        eq(first.offset,mark.offset)
        const g=open(m.config)
        try{
          eq([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0],[m.terrain,data.combat])
          for(const [k,r,a] of data.trace.slice(0,first.offset)){
            eq([g.side,g.s.round],[k,r])
            assert.ok(g.act(a))
          }
          eq([g.side,g.s.round],[seat,first.round])
          const v=g.view();v.config.seed=0
          const live=mask.wrap(w=>({next:()=>frame(M,w)}))(v).next(v)
          cases.push({kind,live})
          expected.push({i:m.i,seat,kind,arm,round:first.round,action:first.action})
        }finally{g.dispose()}
      }
    }
  }finally{mask.close();undo()}
  return {cases,expected}
}
async function browser(js,inputs,cases){
  let engine
  for(const channel of [undefined,'chrome','msedge']){
    try{engine=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(engine)
  try{
    const c=await engine.newContext({offline:true,serviceWorkers:'block'}),requests=[],errors=[]
    c.on('request',r=>requests.push(r.url()))
    await c.route('**/*',r=>r.abort())
    const p=await c.newPage()
    p.on('pageerror',e=>errors.push(e.message))
    await p.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; connect-src \'none\'">')
    await p.addScriptTag({content:js})
    const result=await p.evaluate(({inputs,cases})=>{
      const api=globalThis.MistvaleAdvanceFrozen
      const commands=cases.map(({kind,live:v})=>{
        function fail(){throw Error('Unexpected primitive or fallback')}
        const M={v4Visible:s=>s,mapOf:s=>s.board,explored:(s,p)=>s.known[p.y]?.[p.x],
          distance(a,b){
            const x=a.x-b.x,y=a.y-(a.x>>1)-b.y+(b.x>>1)
            return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))
          },
          formation:u=>u.formation,stats:u=>u.rank,neighbors:(x,y)=>{
            const ns=[]
            for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)
              if(M.distance({x,y},{x:a,y:b})===1)ns.push({x:a,y:b})
            return ns
          },
          canScreen:(u,l,t)=>u.guards.includes(t.id),income:s=>s.income,capitalLevel:s=>s.capital,
          ecoStock:s=>({gem:s.gem}),evasion:s=>s.evade,townLimits:s=>s.config.townLimits,
          recipients:(s,id,k)=>s.units.find(t=>t.id===id).recipients[k],commandTypes:v.types,
          moves:(s,id)=>s.units.find(t=>t.id===id).moves,routes:fail,
          wildAt:(s,p)=>p.blocked,
          // The host table already excludes obstructed shots.
          sight:(s,p)=>Object.keys(s.odds).some(k=>k.split(',').slice(1,3).join(',')===[p.x,p.y].join(',')),
          preview:(s,id,t,w)=>{
            const u=s.units.find(q=>q.id===id)
            return s.odds[[id,u.x,u.y,w]]
          },
          forecast:(s,u,t,w)=>s.odds[[u.id,u.x,u.y,w.index]],
          exchangeOdds:(u,t,f)=>f,
          v11Orders:{craft:(s,k)=>k==='tailwind'?{op:v.resources[s.index??0]}:fail(),
            move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})},
          ecoAct(s,a){
            s.index=(s.index??0)+1
            if(s.index===v.resources.length)s.bag.tailwind=1
            return true
          }}
        const log=[],events=[]
        const begin=api[kind](M,{notify:e=>events.push(e)},fail,e=>log.push(e))
        const action=begin(v).next(v)
        if(JSON.stringify(action)!==JSON.stringify(events[0].action))fail()
        return {action,arm:log[0].arm}
      })
      return {commands,arms:inputs.map(x=>api.choose(x)),online:navigator.onLine,
        node:['require','process','module','Buffer'].filter(t=>t in globalThis)}
    },{inputs,cases})
    eq([result.online,result.node,requests,errors],[false,[],[],[]])
    return result
  }finally{await engine.close()}
}
export async function check(verify=false){
  const {js,ticket,dist}=await frozen(true),{payload,rows}=read()
  const inputs=rows.map(t=>t.trigger.x),arms=inputs.map(x=>choose(payload.model,x))
  const {cases,expected}=samples(rows,arms)
  eq(cases.length,12)
  const result=await browser(js,inputs,cases)
  eq(result.arms,arms)
  eq(result.commands,expected.map(({action,arm})=>({action,arm})))
  const report={key:ticket.key,n:arms.length,choices:digest(arms),frames:digest(cases),
    online:false,requests:0,commands:expected}
  save(dist,'browser',report,verify)
  return report
}
if(import.meta.main)console.log(await check(process.argv.includes('--verify')))
