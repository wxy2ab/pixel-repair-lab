// A deliberately optimistic bound for diagnostics, not an issued move.
// Maximum over distinct firing cells under the same public lanes. Allow
// every eligible shooter to receive charge even if no such order exists.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {publicField,lanes,assign} from './mistvale-evolution-detach-lanes.mjs'

const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const dir=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const old=join(dir,'inlet/gap/3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02/432012')
const path=join(dir,'inlet-stranded')
const plan=JSON.parse(readFileSync(join(old,'plan.json')))
const {one,request,receipt,link}=JSON.parse(gunzipSync(readFileSync(join(old,'games/432012-all-base.json.gz'))))
assert.equal(plan.split,'search')
assert.equal(link,digest([request,one,receipt]))
import {place} from './mistvale-evolution-contact-field.mjs'
// Enumerate only legal, known, non-special firing cells. No battle rolls
// or future movement are consumed. Charges apply to present neighbors only.
function planFire(P,v){
  const s=P.v4Visible(v),field=publicField(P,s)
  const lord=s.units.find(t=>t.side&&t.type==='leader')
  if(!lord||s.commands[0].used||s.commands[0].points<P.commandTypes.charge.cost)return
  const candidates=board=>lanes(P,board,lord,field,board===s).filter(e=>e.loss<=.12)
  const root=candidates(s),actors=new Set(root.map(e=>e.id))
  if(actors.size<3)return
  const steps=[0,1,2].map(n=>({n,tried:0,peak:null,lethal:0}))
  function visit(board,fixed,actions,edges){
    const occupied=new Set(fixed)
    const stat=steps[actions.length]
    const pool=edges.filter(e=>!occupied.has(e.id)||e.p.hold)
    for(const commander of board.units.filter(t=>!t.side&&t.hp>0)){
      const affected=P.recipients(board,commander.id,'charge').map(t=>t.id)
      const active=affected.filter(id=>pool.some(e=>e.id===id))
      if(!active.length)continue
      const value=pool.map(e=>{
        const u=board.units.find(t=>t.id===e.id),at={...u,x:e.p.x,y:e.p.y,mp:u.mp-e.p.cost}
        if(active.includes(e.id))at.order='charge'
        const tboard=Object.create(board,{units:{value:board.units.map(t=>t.id===e.id?at:t)}})
        const w=P.stats(at).attacks[e.attack],f=P.exchangeOdds(at,lord,P.forecast(tboard,at,lord,w))
        return {id:e.id,cell:e.cell,order:at.order??null,value:f.dealt,loss:f.loss,taken:f.taken}
      })
      const shooters=assign(value)
      const expected=shooters.reduce((s,t)=>s+t.value,0)
      stat.tried++
      if(expected>=lord.hp)stat.lethal++
      if(!stat.peak||expected>stat.peak.expected)stat.peak={expected,actions,order:{kind:'order',order:'charge',id:commander.id},active,shooters}
    }
    if(actions.length===2)return
    for(const e of pool){
      const p=e.p
      if(p.hold||p.special||p.z||!p.cost||!p.path.every(field.safe)||board.units.some(u=>!P.distance(u,p)))continue
      if(occupied.has(e.id)||!actors.has(e.id))continue
      const next=place(board,e.id,p)
      const a={kind:'move',id:e.id,x:p.x,y:p.y,z:0}
      visit(next,[...fixed,e.id],[...actions,a],candidates(next))
    }
  }
  visit(s,[],[],root)
  return {lord:lord.id,hp:lord.hp,actors:[...actors],steps}
}
export function run(verify=false){
  const M=runtime(),undo=installKnownForts(M),mask=protectedView(M),P=masked(visible(M)),g=open(plan.map.config)
  let answer
  try{
    g.s.rng=g.s.rng>>>0
    for(const [offset,[seat,r,a]]of one.data.trace.entries()){
      if(!seat&&r===9&&!answer){
        const v=g.view()
        v.config.seed=0
        const fire=mask.wrap(u=>({next(){return planFire(P,u)}}))(v).next(v)
        if(fire)answer={offset,...fire}
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),one.data.result)
    assert.ok(answer)
    console.log(JSON.stringify(answer))
  }finally{g.dispose();mask.close();undo()}
  const out=join(path,'432012-readiness.json'),body=JSON.stringify({link,answer},null,2)+'\n'
  if(!verify&&!existsSync(out))writeFileSync(out,body,{flag:'wx'})
  assert.equal(readFileSync(out,'utf8'),body)
}
if(import.meta.main)run(process.argv.includes('--verify'))
