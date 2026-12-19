// Paired feature audit only. Replay the archived training prefix once per
// map and stop after each of the two archived legal moves. No rollout,
// training, held-out outcomes or counterfactual branch results are needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {folder} from './mistvale-evolution-observe-fit.mjs'
import {loadFrozen,dir} from './mistvale-evolution-horizon-fit.mjs'
import {route,opening,situation} from './mistvale-evolution-horizon-policy.mjs'
import {position} from './mistvale-evolution-horizon-position.mjs'

const boardHash='3d2b22193fb0b634e071c9fb39137b9a6ee09369b5f5174595391629d4b7f68c'
const observeHash='ec937a29fd992015d25cc4e95cdedfb7ab2575da908d6c5ce168de2db3832e4e'
const saved=join(dir,'sensitivity')
const styles=['hold','support']
const group=(arr,f)=>Object.fromEntries([...Map.groupBy(arr,f)].map(([k,g])=>[k,g.length]))
const count=(arr,f)=>arr.filter(f).length
const diff=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k])

// Training's allowlist is private to the frozen module. Read the one
// literal, never evaluate source or maintain a second copy of the list.
function allowlist(){
  const text=readFileSync(new URL('./mistvale-evolution-horizon-learn.mjs',import.meta.url),'utf8')
  const match=text.match(/const groups\s*=\s*(\[[^\]]+\])/)
  assert.ok(match,'Missing training allowlist')
  const fields=JSON.parse(match[1].replaceAll("'",'"'))
  assert.equal(fields.length,new Set(fields).size)
  assert.ok(fields.every(t=>typeof t==='string'))
  return fields
}

function treeKeys(tree){
  return tree.arm?[]:[...new Set([tree.feature,...treeKeys(tree.low),...treeKeys(tree.high)])]
}

// Instrument the real route() so an unused subtree never counts as read.
export function traceRoute(gate,x){
  const used=new Set()
  const arm=route(gate.tree,new Proxy(x,{get(target,k){used.add(k);return target[k]}}))
  return {arm,read:[...used]}
}

function measure(M,db,gates,active,fields,old,prior){
  const {i,offset,seat,players,unit,round,cost,low,high}=old
  const task=db.tasks[i]
  assert.deepEqual(task,{i,seat,players})
  assert.equal(round,5)
  assert.equal(prior.i,i)
  assert.equal(prior.offset,offset)
  assert.equal(low.action.id,high.action.id)
  assert.equal(M.distance(low.action,high.action),1)
  assert.ok(low.defense<high.defense)
  const {proof:{row},base}=db.load(task),game=open(row.config)
  const view=()=>{const v=game.view();v.config.seed=0;return v}
  const results={},g=Object.keys(gates)
  try{
    assert.equal(game.s.rng>>>0,base.combat)
    assert.deepEqual(base.trace[offset].slice(0,2),[seat,round])
    assert.ok(!base.trace.slice(0,offset).some(([k,r])=>k===seat&&r===round))
    let first=null
    for(let j=0;j<offset;j++){
      const [k,r,a]=base.trace[j]
      assert.equal(game.side,k)
      assert.equal(game.s.round,r)
      if(k===seat&&!first){
        const v=view()
        if(v.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)&&opening(M,v,a))
          first={offset:j,round:r,arm:route(gates[active].tree,situation(M,v))}
      }
      game.act(a)
    }
    assert.equal(game.side,seat)
    assert.equal(game.s.round,round)
    const saved=game.snapshot()
    for(const k of ['low','high']){
      game.restore(saved)
      const {action,terrain,evade,remaining,defense}=old[k]
      assert.equal(action.kind,'move')
      const live=view(),s=M.v4Visible(live),u=s.units.find(t=>!t.side&&t.id===action.id)
      assert.ok(u&&u.type===unit&&unit!=='leader'&&!u.guard&&!u.acted&&u.mp)
      const p=M.moves(live,u.id,false).find(t=>!M.distance(t,action))
      const safe=t=>(!s.fog||M.explored(s,t))&&!M.wildAt?.(s,t)&&!M.defensePreview?.(s,u,t)
      assert.ok(p&&safe(p)&&p.path.every(safe))
      assert.equal(p.cost,cost)
      assert.equal(M.terrainInfo(s,p.x,p.y,u,p.z??0).defense,defense)
      // Tactical position() runs BEFORE movement. This is a separate
      // diagnostic on the proposed order, not a policy re-selection.
      const tactical={}
      for(const style of styles){
        const t=position(M,live,action,style)
        tactical[style]=t?{action:t.action,gain:t.features.gain}:null
      }
      const couldOpen=opening(M,live,action)
      game.act(action)
      assert.equal(game.side,seat)
      const v=view(),after=M.v4Visible(v),actor=after.units.find(t=>t.id===action.id)
      assert.equal(M.distance(actor,action),0)
      assert.equal(actor.mp,remaining)
      assert.equal(M.evasion(after,actor),evade)
      const map=M.mapOf(after)
      assert.equal((map.layers?.[action.z??0]??map).tiles[action.y][action.x],terrain)
      const raw={terrain,defense,evade,remaining,cover:M.groundEvasion(terrain),
        ground:actor.transport?0:M.groundPower(actor,terrain)}
      const x=situation(M,v)
      assert.equal(Object.keys(x).length,97)
      assert.ok(Object.values(x).every(Number.isFinite))
      assert.ok(fields.every(f=>Object.hasOwn(x,f)))
      const observed=Object.fromEntries(Object.entries(x).filter(([k])=>k.startsWith('space/')||k.startsWith('budget/')))
      assert.equal(Object.keys(observed).length,85)
      assert.deepEqual(observed,prior[k])
      const routes=Object.fromEntries(g.map(name=>[name,traceRoute(gates[name],x)]))
      results[k]={action,raw,x,routes,tactical,couldOpen}
    }
    const {low:a,high:b}=results
    assert.equal(a.raw.remaining,b.raw.remaining)
    const changed=diff(a.x,b.x)
    const used=Object.fromEntries(g.map(name=>{
      const seen=new Set([...a.routes[name].read,...b.routes[name].read])
      return [name,changed.filter(f=>seen.has(f))]
    }))
    return {i,seat,players,offset,round,unit,cost,first,...results,changed,eligible:changed.filter(k=>fields.includes(k)),used}
  }finally{game.dispose()}
}

function summary(pairs,gates,active,fields){
  const {low}=pairs[0]
  const numeric=(keys,get)=>Object.fromEntries(keys.map(k=>[k,count(pairs,t=>get(t.low)[k]!==get(t.high)[k])]))
  const trees={}
  for(const [k,gate] of Object.entries(gates)){
    const keys=treeKeys(gate.tree)
    assert.ok(keys.every(f=>fields.includes(f)))
    trees[k]={keys,tree:gate.tree,
      anySplitInputChanged:count(pairs,r=>r.changed.some(f=>keys.includes(f))),
      visitedInputChanged:count(pairs,r=>r.used[k].length),
      armChanged:count(pairs,r=>r.low.routes[k].arm!==r.high.routes[k].arm),
      low:group(pairs,t=>t.low.routes[k].arm),high:group(pairs,t=>t.high.routes[k].arm)}
  }
  const local={}
  for(const k of styles)local[k]={
    lowOffers:count(pairs,t=>t.low.tactical[k]),highOffers:count(pairs,t=>t.high.tactical[k]),
    differentOffer:count(pairs,t=>digest(t.low.tactical[k]?.action??null)!==digest(t.high.tactical[k]?.action??null))}
  return {pairs:pairs.length,situationFields:Object.keys(low.x).length,
    situationChanged:count(pairs,r=>r.changed.length),eligibleFields:fields.length,
    eligibleChanged:count(pairs,r=>r.eligible.length),active,
    visitedInputChanged:trees[active].visitedInputChanged,armChanged:trees[active].armChanged,
    prefix:{alreadySelected:count(pairs,t=>t.first),rounds:group(pairs,t=>t.first?.round??'later'),
      selected:group(pairs,t=>t.first?.arm??'later')},
    rawChanged:numeric(Object.keys(low.raw),t=>t.raw),fieldChanged:numeric(Object.keys(low.x),t=>t.x),
    trees,local}
}

function illustration(pairs,active){
  // Same example selection for each frozen gate. Prefer a crossing of
  // the alternative split, and preserve every pair in the artifact.
  const r=pairs.find(t=>t.low.routes[active].arm!==t.high.routes[active].arm)??
    pairs.find(t=>t.low.routes.split.arm!==t.high.routes.split.arm)??pairs[0]
  const section=t=>({action:t.action,...t.raw,ownCover:t.x['space/ownCover'],
    closeSupport:t.x['space/closeSupport'],gate:t.routes[active],split:t.routes.split})
  return {i:r.i,seat:r.seat,unit:r.unit,round:r.round,offset:r.offset,cost:r.cost,first:r.first,
    low:section(r.low),high:section(r.high)}
}

export function sensitivity({n=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=24)
  const {summary:fit,model,search}=loadFrozen(n)
  const {gates,selection:{policy:active}}=search
  assert.deepEqual(model.gate,gates[active])
  const board=read(join(root,'training/mistvale/evolution/board/adjacent-128.json'))
  const observe=read(join(folder(1),'sensitivity.json'))
  assert.equal(digest(board),boardHash)
  assert.equal(digest(observe),observeHash)
  const db=source('7'),M=runtime(),fields=allowlist()
  assert.equal(board.source,db.key)
  assert.equal(board.pairs.length,128)
  assert.equal(observe.pairs.length,128)
  assert.equal(new Set(board.pairs.map(t=>t.i)).size,128)
  const restore=installKnownForts(M)
  try{
    const pairs=board.pairs.map((pair,j)=>measure(M,db,gates,active,fields,pair,observe.pairs[j]))
    const total=summary(pairs,gates,active,fields),example=illustration(pairs,active)
    const report={revision:version([import.meta.url]),n,fit:digest(fit),model:fit.model,source:db.key,
      board:boardHash,observe:observeHash,fields,
      note:'原局第 5 回合等耗相邻移动。first 为原轨迹本方此前首次选路。routes 为落点后强制重读的敏感性对照，实战不重复选路。tactical 在移动前单测候选落点，未执行改动。仅训练集，未测胜率。',
      total,example,pairs}
    write(saved,'before-'+n,report,verify)
    return report
  }finally{restore()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{n:{type:'string'},verify:{type:'boolean'}}})
  const n=Number(v.n??4),{total,example}=sensitivity({n,verify:v.verify})
  const {fieldChanged,...rest}=total
  console.log(JSON.stringify({path:join(saved,'before-'+n+'.json'),...rest,
    changed:Object.fromEntries(Object.entries(fieldChanged).filter(([,n])=>n)),example}))
}
