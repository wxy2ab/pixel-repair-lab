// Offline only. Prioritize maps with no winning target seat in the catalogue.
// Schedule edits from the previous trajectory, but always play them from
// the real opening, unmodified combat stream and identical opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {inspect} from './mistvale-evolution-inlet-closure-survey.mjs'
import {offers,propose,learn} from './mistvale-evolution-inlet-closure-rank.mjs'
import {change} from './mistvale-evolution-inlet-closure-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-uncovered.mjs')])
const snapshot='c11e96d1b20ba4c90618184b758c46d29f0f0f7aa255cd8c315a275b7bd9891b'
export const root=join(home,'uncovered',revision)
export function queue(maps,records){
  const byMap=Object.groupBy(records,t=>t.i)
  return maps.filter(m=>{
    const rows=byMap[m.i]
    assert.deepEqual(rows.map(r=>r.seat),Array.from({length:m.players},(_,i)=>i))
    return m.group==='grid'&&rows.every(t=>!t.frontier.length)
  }).map(m=>{
    const page=byMap[m.i][0].attempts.find(t=>t.stream==='grid').page
    return {...m,index:Number(page.split('-')[1])}
  })
}
function choices(M,mask,stage,map,seat,arm,data,edits){
  const study=inspect(map,seat,data)
  return {arm,edits,data,build:actor(stage.rows.find(r=>r.i===map.i).group,arm,stage.plan.config),
    options:offers(M,mask,map,seat,data,study,edits)}
}
function search(M,mask,d,key,stage,map,model,verify){
  const pool=[],trials=[],counts=map.seats.map(()=>0),solved=new Set()
  for(const seat of map.seats){
    const j=stage.rows.findIndex(t=>t.i===map.i&&t.seat===seat),row=stage.rows[j]
    assert.equal(row.group,'leaders/limited/'+map.players)
    const seen=new Set()
    for(const [arm,y] of Object.entries(row.results)){
      assert.equal(y.win,false)
      if(seen.has(y.hash))continue
      seen.add(y.hash)
      const {one,link}=artifact(stage,j,arm)
      assert.deepEqual([link,terminal(one.data,seat),one.data.repairs],[row.links[arm],y,[]])
      pool.push({seat,link,y,...choices(M,mask,stage,map,seat,arm,one.data,[])})
    }
  }
  while(true){
    const ranked=[]
    for(const parent of pool){
      const {seat,y,options}=parent
      if(counts[seat]>=8||solved.has(seat)!==y.win)continue
      const tried=trials.filter(t=>t.seat===seat)
      if(y.win&&tried.filter(t=>t.before.win).length>=2)continue
      const proposal=propose(options,model,tried,y.hash)
      if(!proposal)continue
      const repetition=tried.filter(t=>t.from===parent.link).length
      const score=proposal.value-.8*repetition
      ranked.push({parent,proposal,score})
    }
    // Try every still-losing seat before improving wins. Within a wave,
    // prioritize critical contacts and avoid repeating a single opening.
    ranked.sort((a,b)=>Number(a.parent.y.win)-Number(b.parent.y.win)||
      counts[a.parent.seat]-counts[b.parent.seat]||b.score-a.score)
    if(!ranked.length)break
    const {parent,proposal:p}=ranked[0]
    const {seat,arm,y:before,data}=parent,label='try'+(trials.length+1)
    const edits=[...parent.edits,{round:p.round,step:p.step,method:p.method}].sort((a,b)=>a.round-b.round)
    const driver=change(parent.build,edits)
    console.log(JSON.stringify({i:map.i,seat,arm,label,edits,prior:p.previous}))
    const item=runOne(M,mask,map,seat,label,d,key,driver,verify,verify)
    const actual=item.one.data
    assert.equal(actual.combat,data.combat)
    assert.deepEqual(actual.trace.slice(0,p.offset),data.trace.slice(0,p.offset))
    assert.deepEqual(actual.trace[p.offset],[seat,p.round,p.action])
    assert.notDeepEqual(actual.trace[p.offset],data.trace[p.offset])
    assert.ok(item.one.orders[seat].some(t=>t.offset===p.offset))
    const after=terminal(actual,seat),accepted=improves(before,after)
    const trial={i:map.i,seat,label,arm,link:item.link,from:parent.link,prior:digest(model),
      proposal:p,before,after,accepted,edits}
    if(accepted&&!verify)runOne(M,mask,map,seat,label,d,key,driver,true,true)
    save(d,label,trial,verify)
    trials.push(trial)
    counts[seat]++
    learn(model,trial)
    if(accepted){
      solved.add(seat)
      if(before.win)parent.options=[]
      pool.push({seat,link:item.link,y:after,...choices(M,mask,stage,map,seat,arm,actual,edits)})
    }
    console.log(JSON.stringify({label,seat,accepted,win:after.win,rounds:after.rounds,losses:after.losses}))
  }
  return trials
}
export function run(verify){
  const src=join(home,'..','inlet-frontier',snapshot),summary=get(src,'summary')
  const records=get(src,'records'),maps=get(src,'maps')
  assert.deepEqual([digest(get(src,'plan')),digest(records),digest(maps)],[snapshot,summary.records,summary.maps])
  const jobs=queue(maps,records)
  const seed=get(join(home,'closure','24b84aceabe6cde361112bd74781b80ee1be94ec6d9f3c4ec319ec05c472fa59'),'visit-33')
  const spec={revision,snapshot,jobs,split:'search',prior:digest(seed)}
  const model=seed.model,M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',spec,verify)
    console.log(JSON.stringify(spec))
    let chain=digest(spec)
    for(const [n,job] of jobs.entries()){
      const {index,i}=job,[stage]=stages(index,index),map=stage.plan.maps.find(m=>m.i===i)
      assert.equal(map.terrain,job.terrain)
      const dir=join(root,String(i)),name='map-'+(n+1),closed=existsSync(join(root,name+'.json'))
      const plan={chain,map,source:stage.grid,split:'search',model:digest(model)}
      save(dir,'plan',plan,closed||verify)
      const trials=search(M,mask,dir,digest(plan),stage,map,model,verify||closed)
      const page={chain,i,key:digest(plan),hash:digest(trials),labels:trials.map(t=>t.label),
        wins:trials.filter(t=>t.accepted).map(t=>t.label),model}
      save(root,name,page,verify||closed)
      chain=digest(page)
    }
    save(root,'summary',{chain,n:jobs.length},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
