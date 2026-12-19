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
function bound(P,v){
  const s=P.v4Visible(v),field=publicField(P,s)
  const lord=s.units.find(t=>t.side&&t.type==='leader')
  if(!lord)return
  const ready=s.commands[0],charge=!ready.used&&ready.points>=P.commandTypes.charge.cost
  const edges=lanes(P,s,lord,field,true)
  const all=[]
  for(const e of edges){
    const u=s.units.find(u=>u.id===e.id),p=e.p
    const at={...u,x:p.x,y:p.y,mp:u.mp-p.cost}
    let best=e.dealt,kill=e.kill
    if(charge){
      const a={...at,order:'charge'},board=Object.create(s,{units:{value:s.units.map(t=>t.id===a.id?a:t)}})
      for(const w of P.stats(a).attacks){
        if(w.reach<P.distance(a,lord))continue
        const f=P.exchangeOdds(a,lord,P.forecast(board,a,lord,w))
        best=Math.max(best,f.dealt)
        kill=Math.max(kill,f.kill)
      }
    }
    all.push({id:e.id,cell:e.cell,prior:e.dealt,value:best,kill,loss:e.loss})
  }
  const sum=list=>list.reduce((a,b)=>a+b.value,0)
  const max=assign(all),normal=assign(all.map(t=>({...t,value:t.prior})))
  const optimistic=[...Map.groupBy(all,t=>t.id).values()].map(ts=>Math.max(...ts.map(t=>t.value)))
  return {hp:lord.hp,charge,items:{...s.bag},edges:all.length,maxKill:Math.max(0,...all.map(t=>t.kill)),
    normal:sum(normal),upper:sum(max),noConflict:optimistic.reduce((a,b)=>a+b,0),max,
    eligible:[...new Set(all.map(t=>t.id))],points:ready.points}
}
export function run(verify=false){
  const M=runtime(),undo=installKnownForts(M),mask=protectedView(M),P=masked(visible(M)),g=open(plan.map.config)
  const records=[]
  try{
    g.s.rng=g.s.rng>>>0
    for(const [offset,[seat,r,action]] of one.data.trace.entries()){
      if(!seat&&r===9){
        const v=g.view()
        v.config.seed=0
        const forecast=mask.wrap(u=>({next(){return bound(P,u)}}))(v).next(v)
        records.push({offset,action,...forecast})
        if(forecast?.edges)console.log(offset,forecast.hp,forecast.eligible,forecast.normal,forecast.upper,forecast.noConflict,forecast.maxKill)
      }
      assert.ok(g.act(action))
    }
    assert.deepEqual(g.result(),one.data.result)
  }finally{g.dispose();mask.close();undo()}
  const out=join(path,'432012-forecast.json'),body=JSON.stringify({link,records},null,2)+'\n'
  if(!verify&&!existsSync(out))writeFileSync(out,body,{flag:'wx'})
  assert.equal(readFileSync(out,'utf8'),body)
}
if(import.meta.main)run(process.argv.includes('--verify'))
