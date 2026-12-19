// SEARCH only. Fill a five-way, one-seat panel against frozen Shoal.
// Selection uses only the limited-map count within each player count.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statfsSync} from 'node:fs'
import {basename,join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,compress,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as market,setup as marketPlan} from './mistvale-evolution-inlet-lance-market-loop.mjs'
import {root as pair} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {source,control,setup as controls,start} from './mistvale-evolution-inlet-lance-control.mjs'
import {marketGame,auditMarket} from './mistvale-evolution-inlet-lance-market-game.mjs'
import {arms} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {runtime,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as board,first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {views} from './mistvale-evolution-inlet-shoal-window.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-fill.mjs')].sort())
export const root=join(home,'lance-harbor-fill',revision)
const range=(a,b)=>Array.from({length:b-a},(_,i)=>i+a)
const pilots=[10,21,26]
export const limit=96
export const order=Object.freeze([...range(37,55),...pilots,...range(0,37).filter(j=>!pilots.includes(j)),...range(55,limit)])
const valid=idx=>Number.isSafeInteger(idx)&&idx>=0&&idx<limit
const seal=(d,i)=>get(d,'closed-'+i)
const sealed=(d,i)=>existsSync(join(d,'closed-'+i+'.json'))
const dir=(d,j)=>join(d,'map-'+j)
const zero=()=>({2:0,3:0,4:0})
const slots=m=>!!m.config.townLimits?.actions
export function route(idx){
  assert.ok(valid(idx))
  const j=order[idx]
  return j<start?{j,d:market,i:idx-18,first:0}:{j,d:pair,i:j,first:start}
}
export function setup(){
  const old=get(market,'plan'),direct=get(pair,'plan'),engine=environment(),src=controls()
  eq(old,marketPlan(old.stamp))
  eq([start,old.order.slice(0,start),old.parent],[37,order.slice(18,55),src.legacy])
  eq([direct.revision,direct.split,direct.release,direct.engine,direct.control,direct.start],
    [basename(pair),'search',release,engine,digest(src),start])
  assert.ok(direct.limit>=limit)
  const schema=get(board,'features')
  eq(schema.length,188)
  return {revision,split:'search',engine,release,market:digest(old),pair:digest(direct),
    order,arms,schema:digest(schema),rule:'Round-robin limited SEARCH boards per player count. R5 only on the base prefix.'}
}
export function rotate(counts,m){
  const n=m.players
  assert.ok([2,3,4].includes(n)&&Number.isSafeInteger(counts[n])&&counts[n]>=0)
  eq(m.seats,range(0,n))
  if(!slots(m))return {seat:null,counts:{...counts}}
  return {seat:counts[n]%n,counts:{...counts,[n]:counts[n]+1}}
}
export function sequence(names){
  const tags=names.filter(s=>/^closed-.*\.json$/.test(s)).sort()
  assert.ok(tags.length<=limit)
  eq(tags,range(0,tags.length).map(i=>'closed-'+i+'.json').sort())
  if(names.includes('summary.json'))eq(tags.length,limit)
}
function parent(idx,p){
  const {j,d,i,first}=route(idx)
  const a=seal(d,i),chain=i===first?(d===market?p.market:p.pair):digest(seal(d,i-1))
  eq([a.j,a.chain],[j,chain])
  if(d===market)eq(a.i,i)
  return {j,d,i,a,chain}
}
// A purchase logged by a budget model is not a game. Only real log entries,
// backed by sealed native receipts, can replace a new simulation.
export function paid(direct,rows,seat,incumbent,r){
  const t=direct?rows.inputs[seat]:rows[seat]
  eq([t.seat,t.b],[seat,r.b])
  if(direct)eq(t.incumbent,incumbent)
  else eq(t.control,r.control)
  const entries=direct?rows.log.filter(e=>e.seat===seat):t.trials
  const byArm={},observed={[incumbent]:r.b}
  assert.ok(arms.includes(incumbent))
  for(const {arm,y,link,off} of entries){
    assert.ok(arms.includes(arm)&&!Object.hasOwn(observed,arm))
    observed[arm]=y
    byArm[arm]={arm,y,link,off}
  }
  if(direct)eq(observed,rows.seen[seat])
  return byArm
}
function inputs(rt,u,src,seat){
  const {j,d,i,a,chain}=u,{m}=src,file=dir(d,j)
  const t=get(file,'ticket'),rows=get(file,'rows')
  eq([digest(t),digest(rows),t.j,t.chain,t.m,t.stamp],[a.data.key,a.data.rows,j,chain,m,src.stamp])
  if(d===market)eq(t.i,i)
  const ref=control(src),r=src.rows[seat]
  eq(audit(rt,m,ref).repairs,0)
  const c=scene(m.config,seat),incumbent=pick(rt.weights,c)
  const opening=first(rt.M,rt.mask,m,ref.data).get(seat)
  eq([t.views[seat],ref.openings[seat]],[{c,incumbent,...opening},incumbent])
  const reused=paid(d===pair,rows,seat,incumbent,r)
  return {ref,r,c,incumbent,opening,reused}
}
function trial(rt,m,seat,arm,file,key,readonly){
  const dest=path(file,m,seat,arm),fresh=!existsSync(dest)
  if(fresh){
    assert.ok(!readonly,'Missing paid game '+dest)
    const disk=statfsSync(file)
    assert.ok(disk.bavail*disk.bsize>=5*1024**3,'Insufficient space for SEARCH trials')
    const one=marketGame(rt,m,seat,arm),receipt=auditMarket(rt,m,one,seat,arm)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(file,key,m,seat,arm)
  if(!fresh)eq(auditMarket(rt,m,item.one,seat,arm),item.receipt)
  eq(item.receipt.repairs,0)
  return item
}
function before(data,seat,round){
  const offset=data.trace.findIndex(([k,r])=>k===seat&&r===round)
  return offset<0?null:{offset,prefix:digest(data.trace.slice(0,offset))}
}
// All five share R1. Only the three delayed openings must also share R5.
// If the seat never acted in R5, there is no R5 label for this example.
export function common(games,seat,opening,window){
  for(const arm of arms){
    const d=games[arm]
    eq([d.terrain,d.combat,before(d,seat,1)],[games.base.terrain,games.base.combat,
      {offset:opening.offset,prefix:opening.prefix}])
  }
  const point=window?{offset:window.offset,prefix:window.prefix}:null
  for(const k of ['base','guild','line']){
    eq(before(games[k],seat,5),point)
    if(!point)eq(games[k].trace,games.base.trace)
  }
  return {point,now:window?.x??null}
}
function fill(rt,u,src,ticket,readonly,stop){
  const {j,d,a}=u,{m}=src,{seat}=ticket,file=dir(root,j)
  const {ref,r,c,incumbent,opening,reused}=inputs(rt,u,src,seat)
  const key=digest(ticket),games={},proof={},results={}
  for(const arm of arms){
    if(stop())return
    let data,link,origin
    if(arm===incumbent){
      data=ref.data;link=r.control;origin='control'
    }else{
      const old=reused[arm]
      const item=old?trial(rt,m,seat,arm,dir(d,j),a.data.key,true):trial(rt,m,seat,arm,file,key,readonly)
      eq(item.one.market,{seat,c,x:opening.x,incumbent,arm})
      data=item.one.data;link=item.link
      origin=old?'upstream':'fill'
    }
    const off=divergence(ref.data,data,seat),y=terminal(data,seat)
    if(reused[arm])eq(reused[arm],{arm,y,link,off})
    games[arm]=data;results[arm]=y;proof[arm]={origin,link,off}
  }
  const window=views(rt.M,rt.mask,m,games.base,[seat],[5]).get(seat+'/5')
  const {point,now}=common(games,seat,opening,window)
  return {view:{c,x:opening.x,incumbent,now},results,proof,point}
}
function check(panel,schema){
  const {view:{x,now,incumbent},results,proof,point}=panel
  eq([Object.keys(results),Object.keys(proof),!!now],[arms,arms,!!point])
  for(const v of now?[x,now]:[x]){
    eq(Object.keys(v),schema)
    assert.ok(Object.values(v).every(Number.isFinite))
  }
  for(const a of arms){
    eq(proof[a].origin==='control',a===incumbent)
    assert.match(proof[a].link,/^[a-f0-9]{64}$/)
    assert.match(results[a].hash,/^[a-f0-9]{64}$/)
  }
}
function header(idx,u,src,chain,counts){
  const {j,a}=u,{m,stamp}=src
  eq([a.stamp,!!a.data,m.i,m.players],[stamp,slots(m),468000+j,2+j%3])
  return {idx,j,chain,upstream:digest(a),stamp,terrain:m.terrain,...rotate(counts,m)}
}
export function read(idx){
  assert.ok(valid(idx)&&sealed(root,idx),'Missing Harbor seal '+idx)
  const p=get(root,'plan'),s=seal(root,idx),schema=get(board,'features')
  eq([p.revision,p.split,p.release,p.market,p.pair,p.order,p.schema],
    [revision,'search',release,digest(get(market,'plan')),digest(get(pair,'plan')),order,digest(schema)])
  const u=parent(idx,p),prev=idx?seal(root,idx-1):null
  const {j,terrain,seat,panel,...rest}=s
  const counts=prev?.counts??zero(),n=2+u.j%3
  const expected=rotate(counts,{players:n,seats:range(0,n),config:{townLimits:{actions:!!u.a.data}}})
  eq({j,seat,...rest},{idx,j:u.j,chain:digest(prev??p),upstream:digest(u.a),stamp:u.a.stamp,...expected})
  assert.match(terrain,/^[a-f0-9]{64}$/)
  const stamp=digest(s)
  if(seat===null){
    eq(panel,null)
    return {j,terrain,stamp}
  }
  const file=dir(root,j),ticket=get(file,'ticket'),row=get(file,'panel')
  eq({...ticket,panel:digest(row)},s)
  check(row,schema)
  return {j,terrain,seat,view:row.view,results:row.results,stamp}
}
export async function run(mode,n=limit){
  assert.ok(['follow','run','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=limit)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const verify=mode==='verify',p=setup(),unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',p,verify)
    sequence(readdirSync(root))
    const stop=()=>!verify&&existsSync(join(root,'STOP')),schema=get(board,'features')
    const seeds=new Set(),terrains=new Set()
    let counts=zero(),chain=digest(p)
    console.log(root,process.pid)
    for(let idx=0;idx<n;idx++){
      if(stop())return
      const {d,i,j}=route(idx),closed=sealed(root,idx)
      if(verify)assert.ok(closed,'Missing seal '+idx)
      while(!sealed(d,i)){
        if(closed||mode!=='follow')throw Error('Missing sealed SEARCH source '+j)
        await wait(20000)
        if(stop())return
      }
      const u=parent(idx,p),src=source(j),{m}=src,t=header(idx,u,src,chain,counts)
      assert.ok(!seeds.has(m.config.seed)&&!terrains.has(m.terrain),'Repeated SEARCH board')
      seeds.add(m.config.seed);terrains.add(m.terrain)
      let panel=null
      if(t.seat!==null){
        const file=dir(root,j)
        save(file,'ticket',t,verify||closed)
        if(closed&&!verify)panel=get(file,'panel')
        else{
          rt??=runtime()
          panel=fill(rt,u,src,t,verify,stop)
          if(!panel)return
        }
        check(panel,schema)
        save(file,'panel',panel,verify||closed)
      }
      const s={...t,panel:panel?digest(panel):null}
      save(root,'closed-'+idx,s,verify||closed)
      chain=digest(s);counts=s.counts
      if(!closed||verify)console.log(verify?'verified':'closed',idx,'j',j,'seat',s.seat,
        'new',panel?Object.values(panel.proof).filter(q=>q.origin==='fill').length:0)
    }
    if(n===limit)save(root,'summary',{chain,counts},verify)
    return {chain,counts}
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [flag,n,...extra]=process.argv.slice(2)
  assert.ok(flag?.startsWith('--')&&!extra.length)
  await run(flag.slice(2),n===undefined?limit:Number(n))
}
