// Search-only, chronological replay. Load the original six complete arms directly.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {choose, fit, groups, names, recipes, shared, winner} from './mistvale-evolution-delta-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {scripts} from './mistvale-evolution-delta-policy.mjs'

const evo=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const home=join(evo,'delta-grade'), panel=join(evo,'delta','panel')
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=(dir,key)=>JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'))
const range=(n,start=0)=>Array.from({length:n},(_,i)=>i+start)
const total=(rows,fn)=>rows.reduce((v,r)=>v+Number(fn(r)),0)
const revision='1cb4be4228c92c5800e1f829981a36d1f62221f792f98bdd2af6044534e5094e'
const settings={rounds:5,losses:3,weight:.12}

// Keep the original margin on all won/lost flips. Only differentiate wins
// against a winning incumbent. No transformed score enters choose or report.
export function bonus(base,other){
  if(!base.win||!other.win)return 0
  const u=k=>(base[k]-other[k])/(settings[k]+Math.abs(base[k]-other[k]))
  return settings.weight*(u('rounds')+u('losses'))
}
function labels(t){
  const results={}
  for(const [key,r] of Object.entries(t.results))
    results[key]={...r,win:Number(r.win)+bonus(t.results.base,r)}
  return {...t,results}
}
function source(){
  const plans=new Map()
  for(const key of readdirSync(panel)){
    const dir=join(panel,key)
    if(!existsSync(join(dir,'plan.json')))continue
    const p=read(dir,'plan')
    if(p.split!=='search'||p.revision!==revision||p.index<43||p.index>63)continue
    assert.equal(hash(p),key)
    assert.deepEqual(p.scripts,scripts)
    assert.ok(!plans.has(p.index))
    plans.set(p.index,{dir,key,p})
  }
  assert.equal(plans.size,21)
  const seen=new Set(),ids=new Set(),inputs=[]
  function load(index){
    const {dir,key,p}=plans.get(index), initial=plans.get(43).p
    assert.deepEqual([p.domain,p.weights],[initial.domain,initial.weights])
    const s=read(dir,'summary'), rows=read(dir,'rows')
    assert.deepEqual([s.index,s.key,s.hash,s.n,s.repairs,rows.length],[index,key,hash(rows),108,0,18])
    inputs.push([index,key,s.hash])
    const maps=Map.groupBy(rows,t=>t.i)
    assert.deepEqual([...maps.values()].map(v=>v.length).sort(),[2,2,3,3,4,4])
    for(const [i,g] of maps){
      const terrain=g[0].terrain
      assert.ok(!seen.has(terrain)&&!ids.has(i))
      seen.add(terrain)
      ids.add(i)
      assert.deepEqual(g.map(r=>r.seat),range(g.length))
      for(const t of g){
        assert.deepEqual([t.index,t.players,t.terrain],[index,g.length,terrain])
        assert.deepEqual(Object.keys(t.results),['base',...names])
        const a=t.reports[names[0]].plans[0]
        for(const k of names){
          const b=t.reports[k].plans[0]
          assert.deepEqual([b?.x,b?.prefix],[a?.x,a?.prefix])
        }
        for(const arms of groups)shared(t,arms)
        for(const r of Object.values(t.results)){
          assert.equal(r.win,r.winner===t.seat)
          assert.ok(!(r.win&&r.timeout)&&r.rounds>=0&&r.losses>=0)
        }
      }
    }
    return rows
  }
  return {inputs,load}
}

// A predictor has no reference to a terminal, command trace or contact report.
function decide(t,model){
  const reports={}
  for(const k of names)reports[k]={plans:t.reports[k].plans.slice(0,2).map(({x})=>({x}))}
  return choose({reports},model)
}
function evaluate(t,models){
  const choices=Object.fromEntries(Object.entries(models).map(([key,m])=>[key,decide(t,m)]))
  const {i,index,players,seat,terrain}=t, results={base:t.results.base}
  for(const [k,q] of Object.entries(choices))results[k]=t.results[q.final]
  return {i,index,players,seat,terrain,choices,results}
}
const modes=['old','grade','openOld','openGrade']
function describe(rows){
  const baseWins=total(rows,t=>t.results.base.win),n=rows.length
  const scores={}
  for(const key of modes){
    const rs=rows.map(t=>[t.results.base,t.results[key]])
    const keep=rs.filter(([a,b])=>a.win&&b.win)
    const pareto=([a,b])=>a.rounds>=b.rounds&&a.losses>=b.losses&&(a.rounds>b.rounds||a.losses>b.losses)
    scores[key]={wins:total(rs,([,b])=>b.win),timeouts:total(rs,([,b])=>b.timeout),
      changed:total(rs,([a,b])=>a.hash!==b.hash),rescued:total(rs,([a,b])=>!a.win&&b.win),
      lost:baseWins-keep.length,kept:keep.length,better:total(keep,pareto),
      worse:total(keep,([a,b])=>pareto([b,a])),
      savedRounds:total(keep,([a,b])=>a.rounds-b.rounds),
      savedLosses:total(keep,([a,b])=>a.losses-b.losses),
      quality:+total(keep,([a,b])=>bonus(a,b)).toFixed(6)}
  }
  return {n,baseWins,...scores}
}
function breakdown(rows){
  const split=k=>Object.fromEntries([...Map.groupBy(rows,t=>t[k])].map(([n,v])=>[n,describe(v)]))
  return {all:describe(rows),players:split('players'),batches:split('index')}
}

export function run(verify){
  const {inputs,load}=source()
  const before=[],held=[],blocks=[],models=[],notes=[]
  for(const index of range(21,43)){
    if(index<49){before.push(...load(index));continue}
    // Use the original win-target recipe selector on prior complete triples.
    // Fit all versions before reading this batch. Refit every single batch.
    const train=recipes.map(r=>fit(before,r,index))
    const closed=blocks.filter(b=>b.n===3)
    let pair
    if(index>=55){
      const recipe=winner(closed),old=train[recipes.indexOf(recipe)]
      const grade=fit(before.map(labels),recipe,index)
      const force=m=>({...m,floor:-10,threshold:0})
      pair={old,grade,openOld:force(old),openGrade:force(grade)}
      models.push({index,recipe,train:hash(inputs),n:before.length,old,grade})
    }
    const after=load(index)
    if(pair)held.push(...after.map(t=>evaluate(t,pair)))
    if((index-49)%3===0)blocks.push({start:index,n:0,results:Object.fromEntries(recipes.map(r=>
      [r.name,{net:0,active:0,changed:0,base:0,fixed:0,dynamic:0}]))})
    const block=blocks.at(-1)
    for(const [j,r] of recipes.entries()){
      const res=block.results[r.name]
      for(const t of after){
        const {first,final}=decide(t,train[j]),b=t.results.base,v=t.results[final]
        res.base+=+b.win
        res.fixed+=+t.results[first].win
        res.dynamic+=+v.win
        res.net+=Number(v.win)-Number(b.win)-.6*(Number(v.timeout)-Number(b.timeout))
        res.active+=Number(final!=='base')
        res.changed+=Number(first!==final)
      }
      res.net=+res.net.toFixed(7)
    }
    block.n++
    notes.push({index,trained:before.length,recipe:models.at(-1)?.recipe.name??null})
    before.push(...after)
  }
  assert.deepEqual([held.length,before.length,models.length],[162,378,9])
  const code=Object.fromEntries(['delta-grade-roll','delta-fit','delta-policy','delta-select','campaign-stats']
    .map(k=>[k,hash(readFileSync(new URL('./mistvale-evolution-'+k+'.mjs',import.meta.url),'utf8'))]))
  const plan={code,inputs,settings,recipes,notes,split:'search',diagnostic:{floor:-10,threshold:0}}
  const key=hash(plan),dir=join(home,key)
  const summary={key,...breakdown(held),paired:report(held,['base',...modes]),
    models:hash(models),blocks:hash(blocks),held:hash(held)}
  if(!verify)mkdirSync(dir,{recursive:true})
  for(const [name,v] of Object.entries({plan,models,blocks,held,summary})){
    const path=join(dir,name+'.json'),data=JSON.stringify(v)+'\n'
    if(verify||existsSync(path))assert.equal(hash(readFileSync(path,'utf8')),hash(data))
    else writeFileSync(path,data,{flag:'wx'})
  }
  console.log(JSON.stringify({key,verify,all:summary.all,selected:models.map(m=>m.recipe.name)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
