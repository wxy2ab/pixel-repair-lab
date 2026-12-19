// Sidecar for sealed river training stages. Do not inspect arena games,
// refit a head, write into river, or change the running trainer's choices.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {identity} from './mistvale-evolution-runtime.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import {windowLength} from './mistvale-evolution-fit.mjs'

const home=join(root,'training/mistvale/evolution'),river=join(home,'river')
export const dir=join(home,'river-distinct')
const revision=version([import.meta.url,'mistvale-evolution-runtime.mjs','mistvale-v13-auto-export.mjs',
  'mistvale-evolution-fit.mjs','mistvale-evolution-support.mjs','../games/mistvale/v13-auto-policy.js'])
const keys=(v,names)=>Object.fromEntries(names.map(k=>[k,v[k]]))
function program(t){
  if(!t)return null
  if(t.split)return {split:t.split,cut:t.cut,left:program(t.left),right:program(t.right)}
  return keys(t,t.wind===undefined?['mentor','hires','hall','industry','speed','draft','sale','limit']:
    ['wind','horn','armor','force','commit'])
}

// Compare the active instructions of the deployed player. Preserve tree
// and branch order, including threshold ties and floating point summation.
// Do not collapse different trees just because a sampled menu agrees.
export function structure(model){
  const v=identity(model),p={heads:{}}
  for(const kind of ['strategy','opening','assist']){
    const h=v.heads[kind]
    if(!h?.trees.length||kind==='strategy'&&v.strategyLimit===0)continue
    p.heads[kind]={trees:h.trees,margin:h.margin}
  }
  if(p.heads.strategy){
    if(v.strategyLimit!==undefined)p.strategyLimit=v.strategyLimit
    if(v.strategyTurns!==undefined)p.strategyTurns=v.strategyTurns
  }
  if(v.program)p.program=program(v.program)
  if(v.screen)p.screen={min:v.screen.min,early:!!v.screen.early}
  if(v.field){
    p.field={}
    if(v.field.command)p.field.command=keys(v.field.command,['ward','charge','heal','minimumHeal','inertia','insert'])
    if(v.field.school)p.field.school={reserve:v.field.school.reserve}
  }
  if(v.academy)p.academy=keys(v.academy,['gems','metal','force'])
  if(v.position)p.position={margin:v.position.margin}
  if(v.scout)p.scout={radius:v.scout.radius}
  return p
}
export const signature=model=>digest(structure(model))

// A duplicate of an older proposal and a consecutive run are distinct.
// A gap in stage numbers cannot extend a run.
export function distinct(models,patience=3){
  assert.ok(Number.isSafeInteger(patience)&&patience>=2)
  const groups=new Map(),rows=[]
  for(const model of models){
    const {stage}=model,key=signature(model),prev=rows.at(-1)
    assert.ok(!prev||prev.stage<stage,'Expected increasing stage numbers')
    if(!groups.has(key))groups.set(key,{key,first:stage,stages:[]})
    const group=groups.get(key),previous=group.stages.at(-1)??null
    const streak=prev?.key===key&&stage===prev.stage+1?prev.streak+1:1
    rows.push({stage,key,first:group.first,previous,duplicate:previous!==null,streak,alert:streak>=patience})
    group.stages.push(stage)
  }
  return {rows,groups:[...groups.values()],unique:groups.size,duplicates:rows.length-groups.size,
    alerts:rows.filter(t=>t.alert).map(t=>t.stage)}
}

// Only training assignments with a known baseline are admitted. Preserve
// all original winners, even those with no sampled strategic decision.
export function menus(roots,samples){
  const rows=new Map()
  for(const {seed,seat,base} of roots){
    assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Expected a training seed')
    assert.ok(Number.isSafeInteger(seat)&&seat>=0&&seat<4&&typeof base.win==='boolean')
    assert.ok(!rows.has(seed),'Repeated training map')
    rows.set(seed,{seed,seat,win:base.win,nodes:new Map()})
  }
  for(const t of samples){
    const row=rows.get(t.seed)
    assert.ok(row&&row.seat===t.seat,'Unknown training assignment')
    if(t.kind!=='strategy'||t.rooted!==true)continue
    assert.equal(t.naturalIndex,0,'Expected the original V13.12 policy')
    assert.ok(Number.isSafeInteger(t.at)&&t.at>=0)
    if(!row.nodes.has(t.at))row.nodes.set(t.at,{at:t.at,options:strategyMenu(t.b),tested:new Map()})
    const node=row.nodes.get(t.at)
    assert.deepEqual(node.options[0].x,t.b,'Mismatched natural strategy')
    assert.ok(Number.isSafeInteger(t.choice)&&t.choice>0&&node.options[t.choice])
    assert.deepEqual(node.options[t.choice].x,t.a,'Mismatched strategy alternative')
    assert.ok([-1,0,1].includes(t.swing)&&[0,1].includes(Number(row.win)+t.swing),'Impossible training label')
    if(node.tested.has(t.choice))assert.equal(node.tested.get(t.choice),t.swing)
    node.tested.set(t.choice,t.swing)
  }
  return [...rows.values()].map(r=>({...r,nodes:[...r.nodes.values()].sort((a,b)=>a.at-b.at)}))
}

export function coverage(model,boards){
  const p=structure(model)
  if(!p.heads.strategy)return null
  const stats=()=>({maps:0,withMenu:0,nodes:0,switches:0,observed:0,missing:0,gained:0,lost:0})
  const all=stats(),originalWins=stats(),originalLosses=stats(),choices=[]
  for(const {seed,seat,win,nodes} of boards){
    const group=win?originalWins:originalLosses
    group.maps++
    group.withMenu+=Number(!!nodes.length)
    group.nodes+=nodes.length
    for(const {at,options,tested} of nodes){
      const i=M.v13AutoPick('strategy',options,p)
      if(i===0)continue
      choices.push([seed,seat,at,options[i].name])
      group.switches++
      if(!tested.has(i))group.missing++
      else{
        group.observed++
        group.gained+=Number(tested.get(i)>0)
        group.lost+=Number(tested.get(i)<0)
      }
      break
    }
  }
  for(const k of Object.keys(all))all[k]=originalWins[k]+originalLosses[k]
  return {all,originalWins,originalLosses,signature:digest(choices)}
}

function stages(through){
  const file=(n,k)=>join(stagePath(river,n),k)
  if(through!==undefined)assert.ok(Number.isSafeInteger(through)&&through>=1)
  const stages=[],seen=new Set()
  let previous=null
  for(let i=1;i<=(through??Infinity);i++){
    if(!existsSync(file(i,'summary.json')))break
    const summary=read(file(i,'summary.json')),model=read(file(i,'model.json'))
    assert.equal(summary.stage,i)
    assert.equal(model.stage,i)
    if(previous)assert.equal(summary.hashes.prev,previous,'Broken river history')
    previous=digest(summary)
    assert.equal(digest(model),summary.hashes.model,'Changed candidate')
    const data=packed(file(i,'examples.json.gz'))
    assert.equal(digest(data),summary.hashes.data,'Changed training data')
    const boards=menus(data.programs[0].pairs,data.player)
    assert.equal(boards.length,summary.maps)
    assert.equal(boards.filter(t=>t.win).length,summary.originalWins)
    for(const {seed} of boards){
      assert.ok(!seen.has(seed),'Repeated training seed across stages')
      seen.add(seed)
    }
    stages.push({model,boards,source:{stage:i,commit:previous,model:summary.hashes.model,data:summary.hashes.data}})
  }
  assert.ok(stages.length&&(!through||stages.length===through),'Missing sealed stage')
  return stages
}

export function report({through,verify=false}={}){
  const history=stages(through),models=history.map(t=>t.model)
  const {patience}=read(join(river,'config.json'))
  const index=distinct(models,patience)
  // Every unique strategic head faces the same trailing river window.
  // Only the first *sampled* change is visible. Earlier unrecorded menus
  // or opening and assist overrides can make actual trajectories differ.
  const window=history.slice(-windowLength),boards=window.flatMap(t=>t.boards)
  const groups=index.groups.map(g=>{
    const model=models[g.first-1],policy=structure(model)
    return {...g,policy,heads:Object.keys(policy.heads),modules:Object.keys(policy).filter(k=>k!=='heads'),
      coverage:coverage(model,boards)}
  })
  const latest=index.rows.at(-1),group=groups.find(t=>t.key===latest.key)
  const body={revision,through:latest.stage,patience,source:history.map(t=>t.source),
    ...index,groups,window:window.map(t=>t.source.stage),maps:boards.length,
    scope:'Training only. The first changed sampled strategy menu is a coverage diagnostic. It is not a full-game replay or an unbiased win-rate estimate.',
    latest:{...latest,coverage:group.coverage,action:latest.duplicate?'reuse-existing-candidate':'new-candidate'}}
  const key=digest(body),folder=join(dir,key),file=join(folder,'summary.json')
  const summary={key,...body},text=JSON.stringify(summary,null,2)+'\n'
  if(!verify&&!existsSync(file)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(file,text,{flag:'wx'})
  }
  assert.ok(readFileSync(file,'utf8')===text,'Changed distinct report')
  return {folder,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  const {summary:s}=report({verify:v.verify,through:v.through===undefined?undefined:Number(v.through)})
  console.log(JSON.stringify({key:s.key,through:s.through,unique:s.unique,duplicates:s.duplicates,
    alerts:s.alerts,latest:s.latest}))
}
