// Post-game only. Replay receipts, never expose these labels to the driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {setPriority,constants} from 'node:os'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
const root=join(home,'tide-coast','f6565dd03cf16df77fc248b1ff6e4eda50b8c62740150811721b1b2904d90786')
const eq=assert.deepEqual
export function review(verify=false){
  const plan=get(root,'plan'),{map,i,seat}=plan,summary=get(root,'summary')
  eq([plan.split,i,seat],['search',433011,1])
  let chain=digest(plan)
  const rows=[]
  for(let j=1;j<=summary.j;j++){
    const d=join(root,'pass-'+j),ticket=get(d,'plan'),page=get(d,'done')
    const {request,receipt,one,link}=JSON.parse(gunzipSync(readFileSync(join(d,'games',i+'-'+seat+'-wing.json.gz'))))
    eq([ticket.chain,page.chain,page.link,receipt.repairs,link],[chain,chain,link,0,digest([request,one,receipt])])
    eq(request,digest([digest(ticket),i,map.terrain,seat,'wing']))
    chain=digest(page)
    const game=open(map.config),hits=[]
    try{
      for(const [k,r,a] of one.data.trace){
        const t=k===seat&&a.kind==='attack'&&game.s.units.find(t=>t.id===a.target&&t.type==='leader')
        const before=t?.hp
        assert.ok(game.act(a))
        if(t)hits.push([r,a.id,before,game.s.units.find(u=>u.id===a.target)?.hp??0])
      }
      eq(game.result(),one.data.result)
      rows.push({j,spec:page.spec,link,hash:page.y.hash,hits,low:hits.length?Math.min(...hits.map(t=>t[3])):null})
    }finally{game.dispose()}
  }
  eq(chain,summary.chain)
  const out={chain,distinct:new Set(rows.map(t=>t.hash)).size,rows}
  save(root,'review',out,verify)
  return out
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {rows,distinct}=review(process.argv.includes('--verify'))
  console.log(distinct,rows.map(t=>[t.j,t.hits.length,t.low]))
}
