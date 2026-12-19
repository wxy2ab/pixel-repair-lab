// Pay for one frozen Shoal control as soon as Ladder seals the board.
// Only the board goes to game(). No Rung edits, labels or model are inputs.
import assert from 'node:assert/strict'
import {existsSync,statfsSync,readdirSync} from 'node:fs'
import {basename,join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as ladder} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {root as rung} from './mistvale-evolution-inlet-rung-loop.mjs'
import {source as original,control as load} from './mistvale-evolution-inlet-lance-panel.mjs'
import {release,runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual
export const start=37,limit=360
export const revision=version([...sources('mistvale-evolution-inlet-lance-control.mjs')].sort())
export const root=join(home,'lance-control',revision)
const valid=j=>Number.isSafeInteger(j)&&j>=0&&j<limit
const sealed=(dir,j)=>existsSync(join(dir,'closed-'+j+'.json'))
const seal=(dir,j)=>get(dir,'closed-'+j)
const before=(dir,j)=>digest(j?seal(dir,j-1):get(dir,'plan'))
const folder=j=>join(root,'map-'+j)

export function setup(){
  const upstream=get(ladder,'plan'),prior=get(rung,'plan'),parent=digest(upstream),engine=environment()
  eq([upstream.revision,upstream.split,prior.revision,prior.split,prior.source,prior.engine,prior.release],
    [basename(ladder),'search',basename(rung),'search',parent,engine,release])
  assert.ok(upstream.limit>=limit&&prior.limit>=limit)
  const boundary=seal(rung,start-1)
  eq([boundary.j,boundary.source],[start-1,before(ladder,start)])
  return {revision,split:'search',release,engine,start,limit,parent,legacy:digest(prior),anchor:digest(boundary),
    protocol:'Read Rung controls through board 36. Then one native all-Shoal game per sealed Ladder board. No branch labels.'}
}
export function has(j){
  return valid(j)&&sealed(j<start?rung:root,j)
}
export function input(j,prev,s,t){
  assert.ok(valid(j))
  eq([s.j,s.chain,s.ticket,t.j,t.chain,s.source],[j,prev,digest(t),j,prev,t.source])
  assert.match(t.source,/^[a-f0-9]{64}$/)
  const {m}=t,n=2+j%3
  eq([m.i,m.index,m.players,m.config.sides,m.seats],
    [468000+j,13000+Math.floor(j/36),n,n,Array.from({length:n},(_,k)=>k)])
  eq([m.config.races.length,new Set(m.config.races).size,m.config.race],[n,n,m.config.races[0]])
  assert.match(m.terrain,/^[a-f0-9]{64}$/)
  assert.ok(Number.isSafeInteger(m.config.seed)&&m.config.seed>0&&m.config.seed<0x80000000)
  return {m,parent:digest(s)}
}
function board(j,prev=before(ladder,j)){
  return input(j,prev,seal(ladder,j),get(join(ladder,'map-'+j),'ticket'))
}
// The Rung archive also contains future intervention results. Never pass
// those fields to readers, even when the control is borrowed from Rung.
export function baseline({m,rows,file,key,stamp}){
  eq(rows.map(r=>r.seat),m.seats)
  return {m,file,key,stamp,rows:rows.map(({seat,b,control})=>({seat,b,control}))}
}
function legacy(j,{m,parent}){
  const src=baseline(original(j))
  eq([src.m,seal(rung,j).source],[m,parent])
  return src
}
export function rowsFor(m,{one,receipt,link}){
  const d=one.data
  eq([receipt.hash,receipt.n,receipt.repairs,d.repairs,d.terrain],[d.hash,d.trace.length,0,[],m.terrain])
  eq([one.orders.length,one.openings.length,d.result.commands.length,d.result.losses.length],
    [m.players,m.players,m.players,m.players])
  return m.seats.map(seat=>({seat,b:terminal(d,seat),control:link}))
}
export function sequence(names){
  const files=names.filter(f=>/^closed-.*\.json$/.test(f)).sort()
  assert.ok(files.length<=limit-start)
  eq(files,Array.from({length:files.length},(_,i)=>'closed-'+(start+i)+'.json').sort())
  if(names.includes('summary.json'))eq(files.length,limit-start)
}
function commit(ticket,rows){
  const {j,chain,parent,m}=ticket
  eq(rows.map(r=>[r.seat,r.control,r.b.hash]),m.seats.map(k=>[k,rows[0].control,rows[0].b.hash]))
  return {j,chain,parent,ticket:digest(ticket),rows:digest(rows),control:rows[0].control}
}
export function source(j){
  assert.ok(has(j),'Missing sealed SEARCH control '+j)
  const upstream=board(j)
  if(j<start)return legacy(j,upstream)
  const file=folder(j),plan=get(root,'plan'),s=seal(root,j)
  eq(plan,setup())
  const chain=j===start?digest(plan):before(root,j)
  const ticket={j,chain,...upstream},rows=get(file,'rows')
  eq(get(file,'ticket'),ticket)
  eq(s,commit(ticket,rows))
  return {m:ticket.m,file,key:s.ticket,stamp:digest(s),rows}
}
export function control(src){
  // Tie even a caller-supplied descriptor to this archive and board.
  eq(src,source(src.m.i-468000))
  return load(src)
}
export function compare(a,b){
  // Ticket and envelope digests must differ across producers. Compare the
  // entire underlying game, including orders and openings, and all outcomes.
  eq(a.m,b.m)
  eq(a.rows.map(({seat,b})=>[seat,b]),b.rows.map(({seat,b})=>[seat,b]))
  const hash=digest(load(a))
  eq(hash,digest(load(b)),'Frozen control differs from Rung')
  return hash
}

function record(rt,ticket,readonly,mode){
  const {j,m}=ticket,dir=folder(j),key=digest(ticket),file=path(dir,m,null,'control')
  save(dir,'ticket',ticket,readonly)
  const fresh=!existsSync(file)
  if(fresh){
    assert.ok(!readonly,'Missing sealed control '+j)
    const disk=statfsSync(dir)
    assert.ok(disk.bavail*disk.bsize>=5*1024**3,'Insufficient space for SEARCH controls')
    const one=game(rt,m),receipt=audit(rt,m,one)
    const request=digest([key,m.i,m.terrain,null,'control'])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,m,null,'control')
  if(!fresh)eq(audit(rt,m,item.one),item.receipt)
  if(mode==='replay')eq(digest(game(rt,m)),digest(item.one))
  const rows=rowsFor(m,item)
  save(dir,'rows',rows,readonly)
  const s=commit(ticket,rows)
  save(root,'closed-'+j,s,readonly)
  return digest(s)
}

// n is the exclusive original board number, not a count relative to start.
// Verification, deterministic replay and later Rung comparisons never write.
export async function run(mode,n=limit){
  assert.ok(['follow','run','verify','replay','compare'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>start&&n<=limit)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const plan=setup(),verify=!['follow','run'].includes(mode)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    sequence(readdirSync(root))
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const seeds=new Set(),terrains=new Set()
    let prev=plan.parent,chain=digest(plan),legacyChain=plan.legacy
    for(let j=0;j<n;j++){
      if(stop())return
      while(!sealed(ladder,j)){
        if(mode!=='follow')throw Error('Missing sealed Ladder board '+j)
        await wait(20000)
        if(stop())return
      }
      const upstream=board(j,prev),{m}=upstream
      prev=upstream.parent
      assert.ok(!seeds.has(m.config.seed)&&!terrains.has(m.terrain),'Repeated SEARCH board')
      seeds.add(m.config.seed);terrains.add(m.terrain)
      if(j<start){
        const src=legacy(j,upstream)
        eq(seal(rung,j).chain,legacyChain)
        legacyChain=src.stamp
        if(j===start-1)eq(legacyChain,plan.anchor)
        if(verify)load(src)
        continue
      }
      const closed=sealed(root,j)
      if(verify)assert.ok(closed,'Missing sealed control '+j)
      rt??=runtime()
      chain=record(rt,{j,chain,...upstream},verify||closed,mode)
      if(mode==='compare'){
        assert.ok(sealed(rung,j),'Missing Rung board '+j)
        compare(source(j),legacy(j,upstream))
      }
      if(!closed||verify)console.log(verify?mode:'closed',j,m.i)
    }
    const summary={start,limit:n,controls:n-start,chain,parent:prev}
    if(n===limit)save(root,'summary',summary,verify)
    return summary
  }finally{
    try{rt?.close()}finally{unlock()}
  }
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [flag,n,...extra]=process.argv.slice(2)
  assert.ok(flag?.startsWith('--')&&!extra.length)
  await run(flag.slice(2),n===undefined?limit:Number(n))
}
