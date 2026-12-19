// Independent accounting for the sanctuary branch, including the
// unaffordable direct upgrade that left the entire parent game unchanged.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home} from './mistvale-evolution-tempo-hard-games.mjs'
import {run as shrine,id} from './mistvale-evolution-tempo-hard-shrine.mjs'
import {run as oil} from './mistvale-evolution-tempo-hard-oil.mjs'
import {run as stock} from './mistvale-evolution-tempo-hard-stock.mjs'
import {alternative} from './mistvale-evolution-tempo-hard-chapel.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['tempo-hard-shrine','tempo-hard-oil',
  'tempo-hard-stock','tempo-hard-chapel','tempo-hard-phase','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const dry='8ed20bb34f3b3d9b2aa7f255185b00892c622c2e5b136ea9f4ae8122bd22995b'
function unchanged(src){
  const dir=join(home,dry)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(digest(plan),dry);assert.equal(summary.hash,digest(rows))
  assert.equal(rows[0].parent,src.link)
  const {data,link,log}=packed(join(dir,'chapel',id+'.json.gz'))
  assert.equal(rows[0].key,digest([dry,plan.targets[0]]))
  assert.equal(link,digest([rows[0].key,data,log]))
  assert.equal(rows[0].link,link)
  assert.equal(rows[0].split,null)
  assert.deepEqual(data,src.data)
  return {link,summary}
}
export function replay(M,src,data){
  const {config,seat}=src.job.proof.row,g=open(config),seen=new Set(),remnant=new Map()
  const frames=[],economy=[],items=[],blocked=[],heals=[]
  let step
  const own=()=>g.s.units.filter(u=>!u.side&&u.hp>0&&!u.guard)
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(k,g.side);assert.equal(r,g.s.round)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      const lord=own().find(u=>u.type==='leader')
      if(!lord&&remnant.get(k)!==r){remnant.set(k,r);g.remnantTurns[k]++}
      if(k!==seat){g.act(a);continue}
      if(step?.round!==r){
        const s=g.s
        step={round:r,leader:lord?.hp??0,alive:own().length,hp:own().reduce((n,u)=>n+u.hp,0),gold:s.gold[0],
          temple:s.eco.sites.find(t=>t&&!t.side&&t.type==='sanctum')?.level??0,metal:M.ecoStock(s,0).metal,
          attacks:0,recruits:0,ward:0,march:0}
        frames.push(step)
      }
      if(a.kind==='attack')step.attacks++
      if(a.kind==='recruit')step.recruits++
      if(a.kind==='order'&&['ward','march'].includes(a.order))step[a.order]++
      if(a.kind==='economy'){
        const q=M.economy.quote(g.s,a)
        assert.ok(q)
        const entry={round:r,offset,action:a,cost:q.cost,gold:q.gold}
        economy.push(entry)
        if(a.type==='sanctum'&&a.branch===1&&r===14){
          const v=g.view();v.config.seed=0
          const s=M.v4Visible(v)
          assert.equal(alternative(M,s,a),undefined)
          const E=M.economy
          assert.equal(E.quote(s,{...a,branch:2}),null)
          blocked.push({offset,round:r,stock:{...M.ecoStock(s,0)},limits:M.townLimits(s),used:M.townCounts(s),
            cost:E.rankOf({type:'sanctum',branch:2,level:2}).cost,
            buy:E.quote(s,{kind:'economy',op:'buy',type:'metal',amount:1})})
        }
      }
      if(a.kind==='use')items.push({round:r,offset,action:a})
      const heal=a.kind==='use'&&a.item==='daybreak'
      const before=heal?new Map(own().map(t=>[t.id,t.hp])):null
      g.act(a)
      if(heal){
        const changes=own().filter(t=>t.hp>before.get(t.id)).map(t=>({id:t.id,delta:t.hp-before.get(t.id)}))
        heals.push({round:r,offset,changes,hp:changes.reduce((n,t)=>n+t.delta,0)})
      }
    }
    assert.deepEqual(g.result(),data.result)
    return {frames,economy,items,blocked,heals}
  }finally{g.dispose()}
}
export function report(verify=false){
  const sets=[shrine,oil,stock].map(f=>f({verify:true}))
  const src=sets[0].db.roots[id],dryRun=unchanged(src)
  const plan={revision,dryRun,original:src.link,sets:sets.map(s=>s.summary)}
  const dir=join(home,'sanctum',digest(plan)),M=runtime(),undo=installKnownForts(M)
  const rows=[]
  try{
    rows.push({arm:'strong',link:src.link,actual:src.actual,...replay(M,src,src.data)})
    for(const set of sets)for(const [i,t]of set.all.entries()){
      const {arm,actual,split,link,parent}=set.rows[i]
      const {data}=packed(t.file)
      const n=split?.offset??data.trace.length
      assert.deepEqual(data.trace.slice(0,n),set.db.roots[id].data.trace.slice(0,n))
      rows.push({arm,actual,split,link,parent,...replay(M,src,data)})
    }
  }finally{undo()}
  const summary={key:digest(plan),hash:digest(rows),attempts:1+sets.reduce((n,s)=>n+s.rows.length,0),
    unchanged:'chapel',changed:rows.filter(t=>t.split).length,wins:rows.filter(t=>t.actual.result.win).map(t=>t.arm),
    healed:rows.filter(t=>t.heals.length).map(t=>[t.arm,t.heals])}
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify(summary))
  return {dir,summary,rows}
}
if(import.meta.main)report(process.argv.includes('--verify'))
