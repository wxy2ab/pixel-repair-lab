// Recreate only the common prefix. No actor plays a new command and no
// unsealed transfer run can be substituted for the checked input series.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {names,choose,profile,example} from './mistvale-evolution-inlet-ground-transfer-learn.mjs'
import {launch,view} from './mistvale-evolution-inlet-tide-ground-view.mjs'

const eq=assert.deepEqual
const key='fee779ed84c66bb7543b36bc1ad719ca04cb05eaa6eea2d4ce9462ed9471f19d'
const source='6aa05cb6aee0fe6aac13804fb6c8672f6bc6c7d43e285a7aecb57958730ed384'
const dir=join(home,'../inlet-ground-transfer/series',key)
const revision=digest(['tide-ground-data','tide-ground-view','ground-transfer-learn','ground-transfer-policy','sight'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'../inlet-tide-ground','data',revision)

export function prefix(traces,seat,round){
  const b=traces.base,offset=b.findIndex(([k,r])=>k===seat&&r===round)
  assert.ok(offset>=0)
  const pre=digest(b.slice(0,offset))
  for(const arm of names){
    const trace=traces[arm]
    eq([digest(trace.slice(0,offset)),trace[offset].slice(0,2)],[pre,[seat,round]])
  }
  return {offset,pre}
}
function capture(M,mask,map,p){
  const {i,seat,x:a}=p,round=a.limited?5:4
  const traces={},outcomes={},links={}
  for(const r of p.rows){
    const {link,one,receipt}=verified(dir,key,map,seat,r.arm)
    const {data}=one
    eq([r.link,r.y,data.repairs,data.combat,receipt.hash,receipt.n,receipt.repairs],
      [link,terminal(data,seat),[],p.rows[0].combat,data.hash,data.trace.length,0])
    eq([r.alias,r.recomputed],[null,r.y.win])
    traces[r.arm]=data.trace;outcomes[r.arm]=r.y;links[r.arm]=link
  }
  const {offset,pre}=prefix(traces,seat,round)
  const g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[p.rows[0].combat,map.terrain])
    const first=traces.base.findIndex(t=>t[0]===seat)
    const read=fn=>{
      const v=g.view()
      v.config.seed=0
      return mask.wrap(o=>({next:()=>fn(o)}))(v).next(v)
    }
    for(let j=0;j<offset;j++){
      const [k,r,order]=traces.base[j]
      eq([g.side,g.s.round],[k,r])
      if(j===first)eq(read(o=>profile(M,o)),a)
      assert.ok(g.act(order))
    }
    eq([g.side,g.s.round],[seat,round])
    const x=read(o=>view(M,o))
    eq([x.round,x.players,x.limited],[round,map.players,a.limited])
    const commands={}
    // Supply the recorded V13.12 first command for delegated actions only.
    // This checks dispatch, timing and the decision-side proposal. It is
    // not a second execution of V13.12 or a newly scored game.
    for(const arm of names){
      let delegated=0
      const base=()=>({next:()=>{delegated++;return traces.base[offset][2]}})
      const ctx={notify(){},fallback:base}
      const v=g.view(),state=digest(g.s)
      v.config.seed=0
      const start=mask.wrap(launch(M,ctx,base,()=>{},seen=>{eq(seen,x);return arm}))
      const command=start(v).next(v)
      eq([command,digest(g.s)],[traces[arm][offset][2],state])
      commands[arm]={delegated,command}
    }
    return {n:p.n,i,seat,terrain:map.terrain,group:p.group,rep:p.rep,offset,pre,x,prior:a,
      old:{live:p.pick.live,pair:p.pick.search.slice(0,2)},commands,links,outcomes}
  }finally{g.dispose()}
}
export function run(verify=false){
  const plan=get(dir,'plan'),seal=get(dir,'summary')
  eq([digest(plan),digest(seal),plan.split,plan.names,plan.maps.length],[key,source,'search',names,48])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const rows=[],history=[]
  let chain=key
  try{
    for(let n=1;n<=48;n++){
      const sealed=get(dir,'sealed-'+n),p=sealed.page,{i,seat,group,rep}=p
      eq([p.n,p.chain,p.before,p.pick,{i,seat,group,rep},p.rows.map(r=>r.arm)],
        [n,chain,digest(history),choose(history,p.x),plan.schedule[n-1],names])
      const m=plan.maps.find(t=>t.i===i)
      eq([m.seat,m.config.victory,m.config.mode],[seat,'eliminate','city'])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      history.push(example(p.x,p.rows))
      eq(digest(history),p.after)
      rows.push(capture(M,mask,m,p))
      chain=digest(sealed)
      if(n%12===0)console.log(n,chain)
    }
    eq([chain,digest(history),new Set(rows.map(t=>t.terrain)).size],[seal.chain,seal.model,48])
    const report={revision,split:'search',key,source,chain,n:48,paths:240,rows:digest(rows)}
    save(root,'rows',rows,verify);save(root,'summary',report,verify)
    console.log(root,digest(report))
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
