import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {arms,policy} from './mistvale-evolution-inlet-advance-cover.mjs'
import {compact} from './mistvale-evolution-inlet-bastion-web-score.mjs'
import {pack,sample,latest} from './mistvale-evolution-inlet-bastion-web-pack.mjs'
const eq=assert.deepEqual
// As in outlook-web-check, project the primitive rules for one public
// frame. No upcoming action or score is sent to the browser.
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

function fields(M,mask,job){
  const {m,t}=job,{one}=sample(job,arms[0])
  const g=open(m.config)
  try{
    eq([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0],[m.terrain,one.data.combat])
    const prior=one.observations.find(t=>t.value.stage==='cover')
    for(const [seat,r,action] of one.data.trace.slice(0,prior.offset)){
      eq([g.side,g.s.round],[seat,r])
      assert.ok(g.act(action))
    }
    eq([g.side,g.s.round],[t.seat,4])
    const live=g.view();live.config.seed=0
    return mask.wrap(v=>({next:()=>projection(M,v)}))(live).next(live)
  }finally{g.dispose()}
}
async function browser(js,inputs){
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
    const result=await page.evaluate(inputs=>{
      const api=globalThis.MistvaleBastion
      const rows=inputs.map(({vectors,centres,frames})=>{
        const prev=api.bind(centres)
        const choices=vectors.map(x=>[prev.policy(x),api.policy(x)])
        const checks=frames.map(v=>{
          const fail=()=>{throw Error('Unexpected order or later turn')}
          const M={
            v4Visible:s=>s,mapOf:s=>s.board,explored:(s,p)=>p.j!==undefined||p.known,
            distance(a,b){
              const x=a.x-b.x,y=a.y-(a.x>>1)-b.y+(b.x>>1)
              return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))
            },
            formation:u=>u.formation,stats:u=>u.rank,neighbors:()=>v.adjacent,
            canScreen:(u,l,t)=>u.screens[t.j],income:s=>s.income,capitalLevel:s=>s.capital,
            ecoStock:s=>({gem:s.gem}),evasion:s=>s.evade,moves:fail,routes:fail
          }
          return [prev,api].map(controller=>{
            const logs=[]
            const base=()=>({next:()=>null})
            const run=controller.actor(M,{fallback:base,notify:fail},base,e=>logs.push(e))
            if(run(v).next(v)!==null||logs.length!==1)fail()
            return logs[0]
          })
        })
        return {choices,checks}
      })
      return {rows,online:navigator.onLine,node:['process','Buffer','require','module'].filter(k=>k in globalThis)}
    },inputs)
    eq([result.online,result.node,requests,errors],[false,[],[],[]])
    return JSON.parse(JSON.stringify(result.rows))
  }finally{await engine.close()}
}
export async function run(n=latest(),verify=false){
  const {source,js,manifest,dir}=await pack(n,true)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),inputs=[],expected=[]
  try{
    for(const {model,jobs} of source.batches){
      const selected=jobs.slice(0,2),vectors=jobs.map(({t})=>t.x)
      const choices=jobs.map(({t})=>[t.picks.live,policy(source.model,t.x)])
      inputs.push({vectors,centres:compact(model),frames:selected.map(job=>fields(M,mask,job))})
      expected.push({choices,checks:selected.map(({t},j)=>choices[j].map(arm=>({stage:'cover',arm,x:t.x})))})
    }
  }finally{mask.close();undo()}
  eq(await browser(js,inputs),expected)
  const receipt={key:manifest.key,through:n,online:false,requests:0,pairedDecisions:16*n,
    pairedFrames:2*n,expected:digest(expected)}
  save(dir,'browser',receipt,verify)
  return receipt
}
if(import.meta.main)console.log(await run(process.argv[2]?Number(process.argv[2]):latest(),process.argv.includes('--verify')))
