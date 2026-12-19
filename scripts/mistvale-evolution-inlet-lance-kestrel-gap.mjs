// Read-only SEARCH diagnostic. Uses the choices sealed before a page was
// scored. Hindsight access to all five terminal labels is for reporting only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {eligible,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

const eq=assert.deepEqual
const production=['caravan','foundry'],arms=[...menu,...production]
const pins={
  data:['harbor-data','f378ae973f3454fb9a0dade56ea521f748761a70588c08ea86aa8a96454e0f64'],
  harbor:['harbor-eval','d07c8f6dca9d5ee6c9da086301604fa2c52f93d199fbc79ee7d0f219e76c3dfb'],
  paired:['starling-paired','e3e70b186237e8f0b9b4ee3349933b3c63a207013d88ad1a228dfd4750d60862']
}
const seals={
  harbor:'709fb903319509530f75a58df144616ebb5ec9a7f34ecc4bc81ea522c34800de',
  paired:'d720234751bb7e29884ed1472a69cde24d83d132f1e8829d2b5d3e60cb0932c4'
}
const count=(a,f)=>a.filter(f).length
const group=(a,f,g)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,t])=>[k,g(t)]))

export function gate(v){
  if(eligible(v))return 'open'
  if(!v.c.slots)return 'unlimited'
  if(production.includes(v.incumbent))return 'production'
  if(!v.x)return 'noOpening'
  if(!v.now)return 'noWindow'
  throw Error('Unknown opening')
}

export function classify(view,outcomes,picks,harbor){
  const {c,incumbent:b}=view
  assert.ok([3,4].includes(c.n)&&arms.includes(b))
  const {keep,paid_pair:pair,paid_pool:pool,paid_agree:agree}=picks
  eq(keep,b)
  eq(agree,pair===pool?pool:b)
  const reason=gate(view),open=reason==='open'
  eq(Object.keys(outcomes).sort(),arms.slice().sort())
  for(const k of [pair,pool,agree,harbor])assert.ok(open?menu.includes(k):k===b)
  const win=a=>outcomes[a].win,original=win(b)
  const shared=!original&&menu.some(win),early=!original&&production.some(win)
  // A production player could have chosen the common opening on R1.
  // The shared R5 snapshot is not the state after executing production.
  const missed=open&&shared&&!win(agree)
  const miss=missed?(pair!==pool?'disagree':agree===b?'bothKeep':'wrongSwitch'):null
  return {b,n:c.n,goal:c.goal,slots:c.slots,fog:c.fog,first:c.first,reason,
    original,shared,early,miss,win,pair,pool,agree,harbor,
    commonSeen:view.now?view.now.enemy_n>0:null,unique:new Set(menu.map(a=>outcomes[a].hash)).size}
}

function effect(rows,choose){
  const flips=count(rows,t=>!t.original&&t.win(choose(t)))
  const lost=count(rows,t=>t.original&&!t.win(choose(t)))
  return {changes:count(rows,t=>choose(t)!==t.b),flips,lost,net:flips-lost}
}
export function summary(rows){
  const both=count(rows,t=>t.shared&&t.early)
  const sharedOnly=count(rows,t=>t.shared&&!t.early)
  const productionOnly=count(rows,t=>t.early&&!t.shared)
  const potential=sharedOnly+productionOnly+both
  const r5=count(rows,t=>t.reason==='open'&&t.shared)
  const missed=group(rows.filter(t=>t.miss),t=>t.miss,t=>t.length)
  const agree=effect(rows,t=>t.agree)
  eq(r5,agree.flips+Object.values(missed).reduce((a,b)=>a+b,0))
  return {n:rows.length,original:count(rows,t=>t.original),potential,sharedOnly,productionOnly,both,
    eligible:count(rows,t=>t.reason==='open'),r5,outsideR5:potential-r5,missed,agree,
    harbor:effect(rows,t=>t.harbor),pair:effect(rows,t=>t.pair),pool:effect(rows,t=>t.pool)}
}
export function diagnose(rows){
  const force=g=>Object.fromEntries(arms.map(k=>[k,effect(g,()=>k)]))
  const by=f=>group(rows,f,summary)
  const switched=rows.filter(t=>t.agree!==t.b)
  return {overall:summary(rows),gate:by(t=>t.reason),byGoal:by(t=>t.n+'/'+t.goal),
    byOpening:by(t=>t.b),byFog:by(t=>t.fog),bySlots:by(t=>t.slots),byFirst:by(t=>t.first),
    byGoalOpening:group(rows,t=>t.goal+'/'+t.b,g=>({...summary(g),force:force(g)})),
    transitions:group(switched,t=>t.b+'>'+t.agree,summary),
    pairOnly:summary(rows.filter(t=>t.pair!==t.b&&t.pool===t.b)),
    missingCommonWindow:count(rows,t=>t.commonSeen===null),
    noEnemyButNotFullFog:count(rows,t=>t.commonSeen===false&&t.fog!=='all'),
    enemyInFullFog:count(rows,t=>t.commonSeen===true&&t.fog==='all'),
    identicalR5Traces:count(rows,t=>t.unique<3)}
}

// The Harbor commit authenticates the Harbor data header containing the
// ordered view and label digests. Anchor both chains to the original end of
// series-10, never an auto-discovered revision or a future set of pages.
export function readSearch(){
  const read=(name,key)=>get(join(home,'lance-'+pins[name][0],pins[name][1]),key)
  const chain={}
  for(const [name,[,rev]] of Object.entries(pins)){
    const p=read(name,'plan')
    eq([p.split,p.revision],['search',rev])
    chain[name]=digest(p)
  }
  const history=[],later=[],seen=new Set()
  const tags=[...Array.from({length:27},(_,i)=>'grid-'+(184+i)),
    ...Array.from({length:10},(_,i)=>'series-'+(i+1))]
  for(const [k,tag] of tags.entries()){
    const h=read('harbor',tag),p=read('paired',tag)
    eq([h.tag,p.tag,h.chain,p.chain],[tag,tag,chain.harbor,chain.paired])
    chain.harbor=digest(h);chain.paired=digest(p)
    if(k<21)continue
    const commit=read('harbor','commit-'+tag),data=read('data',tag)
    const views=read('data','views-'+tag),ys=read('data','labels-'+tag),rows=read('harbor','rows-'+tag)
    const dest=tag==='series-10'?later:history
    eq([data.group,commit.tag,data.tag,commit.chain],[k<27?'grid':k<36?'series':'later',tag,tag,h.chain])
    eq([h.commit,h.rows,commit.seal,data.views,data.labels],
      [digest(commit),digest(rows),digest(data),digest(views),digest(ys)])
    eq([views.length,ys.length,rows.length,p.record.length],[72,72,72,56])
    let at=0
    for(const [terrain,map] of Map.groupBy(views.map((v,j)=>({...v,j})),t=>t.terrain)){
      if(map.length===2)continue
      assert.ok([3,4].includes(map.length)&&!seen.has(terrain))
      seen.add(terrain)
      for(const [seat,{i,view,j}] of map.entries()){
        const r=rows[j],y=ys[j],t=p.record[at++]
        eq([r.i,r.seat,r.terrain,view.c.n,t.i,t.seat,r.routes.keep,map[seat].seat,map[0].i],
          [i,seat,terrain,map.length,i,seat,view.incumbent,seat,i])
        eq([r.outcomes,r.routes],[y,commit.plans[j].routes])
        for(const z of Object.values(y)){
          eq([z.win,z.timeout],[z.winner===seat,z.winner===null])
          assert.ok(z.winner===null||Number.isInteger(z.winner)&&z.winner>=0&&z.winner<map.length)
        }
        dest.push(classify(view,y,t.picks,r.routes.auto))
      }
    }
    eq(at,56)
  }
  eq([chain.harbor,chain.paired],[seals.harbor,seals.paired])
  eq([history.length,later.length,seen.size],[840,56,256])
  return {history,later}
}
if(import.meta.main){
  const {history,later}=readSearch()
  const report={split:'search',seals,history:diagnose(history),later:diagnose(later)}
  if(process.argv.includes('--json'))console.log(JSON.stringify(report))
  else for(const key of ['history','later'])console.log(key,report[key].overall)
}
