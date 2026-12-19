import assert from 'node:assert/strict'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {chromium} from '@playwright/test'
import {get,save,digest,home,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {schema} from './mistvale-evolution-inlet-outlook-web-client.mjs'
import {distribution,origin,pack} from './mistvale-evolution-inlet-outlook-web.mjs'

const eq=assert.deepEqual,json=x=>JSON.parse(JSON.stringify(x))
const archive='fb47a2bb448eb9a39e17a1b7cd339ff116dbda974421a305bf575f75bfe0a986'
const seal='afbbe75fc1058f6ed9b556c43a66c59e6ba8be096c913890d9ebe66bc636c2bc'
export function panel(){
  const dir=join(home,'outlook-data',archive),p=get(dir,'plan'),s=get(dir,'summary')
  eq([digest(p),p.split,digest(s)],[s.plan,'search',seal])
  const heads=get(join(home,'outlook-flow',origin.flow,'block-1'),'heads')
  assert.equal(digest(heads),origin.heads)
  const maps=[],inputs=[],expected=[],first={base:0,together:0,sprint:0}
  let alerts=0
  for(let j=201;j<=210;j++){
    const page=get(dir,'batch-'+j)
    eq([page.index,digest(page)],[j,s.pages[j-184]])
    maps.push(...page.maps)
    for(const m of page.maps)for(const seat of [0,1]){
      const xs=m.points.filter(q=>q.seat===seat).map(q=>q.x)
      let selected=null
      inputs.push(xs)
      expected.push(xs.map(x=>{
        eq(Object.keys(x),schema)
        const risk=advice(heads.hazard,x),rank=decide(heads.player,x)
        if(risk.alert){
          alerts++
          if(selected===null){selected=rank;first[rank]++}
        }
        return {risk,rank,selected,arm:risk.alert?selected:'base'}
      }))
    }
  }
  eq([inputs.length,inputs.flat().length,new Set(maps.map(t=>t.terrain)).size],[80,1005,40])
  return {inputs,expected,maps,first,alerts}
}

// Only public projections are sent to Chromium. Render the native public
// primitives as a small, frame-specific lookup table for this test.
function projection(M,v){
  const s=M.v4Visible(v),m=M.mapOf(s),{sides,victory,townLimits,mode,fog,richness}=v.config
  const xs=s.units.filter(u=>!u.z&&!u.guard&&!u.transport&&u.hp>0&&(!u.side||!s.fog||M.explored(s,u)))
  const lord=xs.find(t=>!t.side&&t.type==='leader')
  const point=({x,y})=>({x,y})
  const units=xs.map((u,j)=>{
    const {type,side,hp,order}=u,r=M.stats(u)
    return {...point(u),j,type,side,hp,order,formation:M.formation(u),
      rank:{hp:r.hp,heal:r.heal,mp:r.mp,reach:r.reach,mobility:{fly:r.mobility.fly},
        attacks:r.attacks.map(({damage,strikes,magic,reach})=>({damage,strikes,magic,reach}))},
      screens:u.side?xs.map(t=>!t.side&&M.distance(t,lord)===1&&M.canScreen(u,lord,t)):[]}
  })
  const adjacent=M.neighbors(lord.x,lord.y).filter(p=>p.x>=0&&p.y>=0&&p.x<m.w&&p.y<m.h)
    .map(p=>({...point(p),known:!s.fog||M.explored(s,p)}))
  const tiles=Array.from({length:m.h},()=>({}))
  for(const p of adjacent)if(p.known)tiles[p.y][p.x]=m.tiles[p.y][p.x]
  return {side:0,seat:v.seat,round:s.round,config:{seed:0,sides,victory,townLimits:{actions:townLimits.actions},
    mode,fog,richness},fog:!!s.fog,units,adjacent,board:{w:m.w,h:m.h,tiles,
      spawns:m.spawns.filter(t=>t.type==='leader').map(u=>({...point(u),type:u.type,side:u.side}))},
    bag:{tailwind:s.bag?.tailwind,elixir:s.bag?.elixir},commands:[{points:s.commands?.[0]?.points}],
    gold:[s.gold[0]],income:M.income(s,0),capital:M.capitalLevel(s,0),gem:M.ecoStock(s,0).gem,evade:M.evasion(s,lord)}
}
function frames(api,maps){
  const gridKey='171d2954e46382e36e4bc322023f4b24ac41785b9aaa08378e1235ee02180f80'
  const dir=join(grid,'205',gridKey),plan=get(dir,'plan')
  eq([digest(plan),plan.config.split],[gridKey,'search'])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),fixtures=[],expected=[]
  try{
    for(const i of [7404,7407,7410]){
      const map=plan.maps.find(t=>t.i===i),r=maps.find(t=>t.i===i)
      const {one}=artifact({grid:gridKey,plan,dir},plan.tasks.findIndex(t=>t.i===i),'base')
      eq([map.terrain,one.data.repairs],[r.terrain,[]])
      // Replay only the recorded prefix through the last archived scan.
      const game=open(map.config)
      try{
        eq([digest(M.mapOf(game.view()).tiles),game.s.rng>>>0],[r.terrain,one.data.combat])
        let offset=0
        for(const q of r.points){
          while(offset<q.offset){
            const [seat,round,action]=one.data.trace[offset++]
            eq([game.side,game.s.round],[seat,round])
            assert.ok(game.act(action))
          }
          eq([game.side,game.s.round],[q.seat,q.round])
          const v=game.view()
          v.config.seed=0
          mask.wrap(live=>({next(){
            eq(json(api.scan(M,live)),q.x)
            fixtures.push(projection(M,live));expected.push(q.x)
          }}))(v).next(v)
        }
      }finally{game.dispose()}
    }
  }finally{mask.close();undo()}
  assert.equal(fixtures.length,70)
  return {fixtures,expected}
}

async function browser(js,inputs,fixtures){
  let engine
  for(const channel of [undefined,'chrome','msedge']){
    try{engine=await chromium.launch({channel,headless:true,args:['--disable-background-networking']});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(engine,'Local Chromium required')
  try{
    const context=await engine.newContext({offline:true,serviceWorkers:'block'})
    const requests=[],errors=[]
    context.on('request',r=>requests.push(r.url()))
    await context.route('**/*',r=>r.abort())
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; connect-src \'none\'">')
    await page.addScriptTag({content:js})
    const result=await page.evaluate(({inputs,fixtures})=>{
      const api=globalThis.MistvaleOutlook
      const scans=fixtures.map(v=>api.scan({
        v4Visible:s=>s,mapOf:s=>s.board,explored:(s,p)=>p.j!==undefined||p.known,
        distance(a,b){
          const x=a.x-b.x,y=a.y-(a.x>>1)-b.y+(b.x>>1)
          return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))
        },
        formation:u=>u.formation,stats:u=>u.rank,neighbors:()=>v.adjacent,
        canScreen:(u,l,t)=>u.screens[t.j],income:s=>s.income,capitalLevel:s=>s.capital,
        ecoStock:s=>({gem:s.gem}),evasion:s=>s.evade
      },v))
      const rows=inputs.map(xs=>{
        const step=api.session()
        return xs.map(x=>{
          const {risk,selected,arm}=step(x)
          if(JSON.stringify(api.advice(x))!==JSON.stringify(risk))throw Error('Risk mismatch')
          return {risk,rank:api.decide(x),selected,arm}
        })
      })
      return {rows,scans,online:navigator.onLine,node:['process','Buffer','module','require'].filter(k=>k in globalThis)}
    },{inputs,fixtures})
    eq([result.online,result.node,requests,errors],[false,[],[],[]])
    return json(result)
  }finally{await engine.close()}
}
export async function run(verify=false){
  const {js,hash,bytes,sources}=await pack(verify)
  const api=new Script(js+'\n;globalThis.MistvaleOutlook').runInNewContext(Object.create(null),
    {contextCodeGeneration:{strings:false,wasm:false}})
  const {inputs,expected,maps,first,alerts}=panel()
  const data=frames(api,maps),test=await browser(js,inputs,data.fixtures)
  for(const [i,x] of data.expected.entries())eq(test.scans[i],x,'Browser scan '+i)
  let maxScoreError=0
  eq(test.rows.length,expected.length)
  for(const [i,x] of expected.entries()){
    const actual=test.rows[i]
    eq(actual.length,x.length)
    for(const [j,t] of x.entries()){
      const a=actual[j]
      eq([a.risk.alert,a.rank,a.selected,a.arm],[t.risk.alert,t.rank,t.selected,t.arm])
      eq(Object.keys(a.risk.scores),Object.keys(t.risk.scores))
      for(const [k,y] of Object.entries(t.risk.scores))
        maxScoreError=Math.max(maxScoreError,Math.abs(a.risk.scores[k]-y))
    }
  }
  // Node and Chromium may differ by a few ulps on Math.exp.
  assert.ok(maxScoreError<1e-14)
  const summary={hash,bytes,sources,origin,archive,seal,automatic:false,split:'search',range:[201,210],
    maps:maps.length,seats:inputs.length,positions:inputs.flat().length,alerts,first,
    inputHash:digest(inputs),outputHash:digest(expected),scans:data.expected.length,scanHash:digest(data.expected),
    maxScoreError,offline:true,nodeGlobals:0,requests:0,errors:0}
  save(distribution,'outlook-web-verification',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(await run(process.argv.includes('--verify'))))
