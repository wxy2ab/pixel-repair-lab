// Offline SEARCH corpus. Never use coverage as a player score.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as archive,plan as panel} from './mistvale-evolution-inlet-lance-starling-open.mjs'
import {root as search} from './mistvale-evolution-inlet-lance-starling-perimeter.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-book.mjs')].sort())
export const root=join(home,'lance-starling-book',revision)
const rescue={'scout-lab':'fac5e7cc954e1d8cfff032db34769baa2ad583da3db2f77c8c588a575ab73d86',
  'scout-relay':'e3d6bc1d22dd9774147e5d67fb6555118666e20b2849dc7ea09f37e68bcf1659'}
const origin=name=>join(home,name,panel.pins[name][0])
const maps=[4,11,16,29,46,53,62,67,80,83,88,94,109,112,113]
export function compare(a,b){
  return a.y.losses-b.y.losses||a.y.rounds-b.y.rounds||a.y.actions-b.y.actions
}
function extra(j,m,seat,b){
  const wins=[]
  for(const [name,version] of Object.entries(rescue)){
    const dir=join(home,name,version),k=j<72?0:j,d=join(dir,'page-'+k)
    const seal=get(dir,'closed-'+k),ticket=get(d,'ticket'),rows=get(d,'rows')
    eq([get(dir,'plan').split,digest(ticket),digest(rows)],['search',seal.key,seal.rows])
    const index=rows.findIndex(r=>r.i===m.i&&r.seat===seat)
    if(index<0)continue
    eq([ticket.jobs[index].m,ticket.jobs[index].seat,ticket.jobs[index].b],[m,seat,b])
    for(const {name:arm,y,link} of rows[index].games)if(y.win)
      wins.push({owner:name,arm,y,link,q:verified(join(d,'map-'+j),seal.key,m,seat,arm)})
  }
  return wins
}
function perimeter(){
  const p=get(search,'plan'),s=get(search,'summary'),out=[]
  eq([p.split,p.opponent,s.n],['search',panel.opponent,p.cases.length*p.variants.length])
  let chain=digest(p)
  for(let i=0;i<s.n;i++){
    const r=get(search,'closed-'+i),d=join(search,'trial-'+i),t=get(d,'ticket')
    const {j,seat,arm,y,link,b}=r
    eq([r.chain,t.chain,r.key,t.i,t.j,t.seat,t.arm,t.b],[chain,chain,digest(t),i,j,seat,arm,b])
    if(y.win)out.push({j,seat,m:t.m,b,entry:{owner:'perimeter',arm,y,link,q:verified(d,r.key,t.m,seat,arm)}})
    chain=digest(r)
  }
  eq(chain,s.chain)
  return out
}
function resolve(j,m,seat,{owner,arm,link},y){
  const dir=origin(owner),d=join(dir,'map-'+j),key=digest(get(d,'ticket'))
  const q=verified(d,key,m,owner==='selfplay-loop'?null:seat,arm)
  return {owner,arm,link,y,q}
}
export function run(verify=false){
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    eq([get(archive,'plan'),panel.split],[panel,'search'])
    const plan={revision,split:'search',maps,panel:digest(get(archive,'summary')),rescue,
      perimeter:digest(get(search,'summary')),opponent:panel.opponent,
      rule:'All distinct panel wins. For gaps only, both rescue archives and perimeter. Lowest losses then rounds then commands per seat. Retrospective.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const trials=perimeter()
    rt=runtime()
    let source=digest(panel),chain=digest(plan),seats=0,wins=0,actions=0,first=0,changed=0
    const owners={}
    for(const j of maps){
      const d=join(archive,'map-'+j),c=get(d,'commit'),l=get(d,'labels'),r=get(d,'decisions')
      const seal=get(archive,'closed-'+j),{m}=get(join(origin('selfplay-loop'),'map-'+j),'ticket')
      eq(seal,{chain:source,j,commit:digest(c),labels:digest(l),decisions:digest(r)})
      eq([c.chain,c.j,c.terrain,c.i,c.n,m.config.victory,!!m.config.townLimits?.actions],
        [source,j,m.terrain,m.i,m.players,'leaders',false])
      source=digest(seal)
      const rows=m.seats.map(seat=>{
        const {offset,prefix,receipts,traces}=l[seat],b=r[seat].y.base
        const ref=resolve(j,m,seat,receipts.base,b),base=ref.q.one.data
        eq([ref.q.link,terminal(base,seat),digest(base.trace.slice(0,offset)),l[seat].seat],
          [ref.link,b,prefix,seat])
        const options=traces.filter(t=>t.y.win).map(({names,y})=>resolve(j,m,seat,receipts[names[0]],y))
        if(!options.length){
          options.push(...extra(j,m,seat,b))
          for(const t of trials)if(t.j===j&&t.seat===seat){
            eq([t.b,t.m],[b,m])
            options.push(t.entry)
          }
        }
        const seen=new Set(),lines=[]
        for(const {owner,arm,y,link,q} of options.sort(compare)){
          const a=q.one.data
          eq([q.link,q.receipt.repairs,a.terrain,terminal(a,seat),traceHash(a.trace),y.winner,y.win],
            [link,0,m.terrain,y,y.hash,seat,true])
          if(seen.has(y.hash))continue
          seen.add(y.hash)
          eq(digest(a.trace.slice(0,offset)),prefix)
          eq(replay(rt.M,rt.mask,m,a,()=>false),null)
          const at=divergence(base,a,seat)
          const edit=at===null?null:{at,round:a.trace[at][1],prior:base.trace[at][2],chosen:a.trace[at][2]}
          if(edit)assert.ok(at>=offset)
          else assert.ok(b.win)
          lines.push({owner,arm,link,y,edit,trace:a.trace})
          wins++;actions+=a.trace.length
        }
        assert.ok(lines.length,'No verified line '+m.i+'/'+seat)
        const top=lines[0]
        seats++;first+=+b.win;changed+=+(b.win&&top.y.hash!==b.hash)
        owners[top.owner]=(owners[top.owner]??0)+1
        return {seat,offset,prefix,base:ref.link,b,lines}
      })
      const item={chain,source,j,m,rows}
      save(root,'wins-'+j,item,verify)
      chain=digest(item)
      console.log(j,seats,wins,actions)
    }
    eq([source,seats,first],[get(archive,'summary').chain,52,15])
    const result={chain,seats,first,changed,wins,actions,owners}
    save(root,'summary',result,verify)
    console.log(result)
    return result
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
