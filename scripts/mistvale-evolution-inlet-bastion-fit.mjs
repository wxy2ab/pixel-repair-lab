// Train a pair of public decisions jointly from paired alternatives.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {predict,readModel} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {inputs} from './mistvale-evolution-inlet-bastion-economic.mjs'
import {encode,choose,decide,variants} from './mistvale-evolution-inlet-bastion-choices.mjs'

const fields=join(home,'bastion-see','1b6fd8522c08400d80eb58bb6dc7bcea2b433a56ab3a8554d7808433b4d8e6b1')
const revision=digest(['bastion-fit','bastion-choices','bastion-economic','pivot-policy','pivot-train','purse-policy','purse-frozen'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'bastion-fit',revision)
const eq=assert.deepEqual,score=y=>Number(y.win)-.18*Number(y.timeout)
const view=t=>({rule:t.rule,race:t.race,invest:t.invest,field:t.start})
const later=t=>t.enlist?{enlist:{x:t.enlist.x,stats:t.enlist.stats},field:t.draft.x}:null
export function panel(){
  const {train,cal,test,source}=inputs(),plan=get(fields,'plan'),end=get(fields,'summary')
  eq([end.plan,plan.split,plan.from,plan.to,plan.trainEnd,plan.selectEnd,end.pages.length],
    [digest(plan),'search',184,210,200,204,27])
  for(const [index,group] of Map.groupBy([...train,...cal,...test],t=>t.index)){
    const page=get(fields,'batch-'+index)
    eq([digest(page),page.index,page.revision,page.hash,page.rows.length],
      [end.pages[index-184],index,plan.revision,digest(page.rows),group.length])
    for(const [j,t] of group.entries()){
      const r=page.rows[j]
      eq([r.i,r.seat],[t.i,t.seat])
      if(t.enlist){
        eq([r.draft.offset,r.draft.prefix],[t.enlist.offset,t.enlist.prefix])
        assert.ok(r.draft.x)
      }
      t.start=r.start;t.draft=r.draft
    }
  }
  return {train,cal,test,source:digest([source,end])}
}
function fit(rows,arms,ref){
  const beta=ridge(rows,240,r=>arms.map(k=>score(r.t.results[k])-score(r.t.results[ref(r)])))
  return Object.fromEntries(arms.map((k,j)=>[k,beta[j]]))
}
export function trainPair(rows,kind){
  const margin=.02,early=[],late=[]
  const folds=new Map()
  for(const t of rows){
    if(!folds.has(t.i))folds.set(t.i,folds.size%4)
    const w=3/t.invest.players,x=view(t)
    const r={w,t,v:encode(kind,x),continuation:'base',fold:folds.get(t.i)}
    early.push(r)
    if(t.enlist)late.push({...r,v:encode(kind,x,later(t)),parent:r})
  }
  const recruit=xs=>fit(xs,['guild','line'],()=> 'base')
  // Never use the best observed continuation or an in-sample prediction
  // as the value of waiting. Hold all seats of the same map together.
  for(let k=0;k<4;k++){
    const head=recruit(late.filter(t=>t.fold!==k))
    for(const r of late)if(r.fold===k)r.parent.continuation=choose(head,r.v,margin)
  }
  return {kind,margin,start:fit(early,['caravan','foundry'],r=>r.continuation),draft:recruit(late)}
}
export function picks(rows,models,purse){
  return rows.map(t=>{
    const x=view(t),routes={base:'base',purse:predict(purse,t.invest,t.rule,t.race)}
    for(const [k,m] of Object.entries(models)){
      routes[k]=decide(m,x,()=>later(t))
      routes[k+'Draft']=t.enlist?choose(m.draft,encode(m.kind,x,later(t)),m.margin):'base'
    }
    return {i:t.i,seat:t.seat,routes}
  })
}
export function evaluate(rows,choices){
  eq(rows.map(t=>[t.i,t.seat]),choices.map(t=>[t.i,t.seat]))
  const output={}
  for(const name of Object.keys(choices[0].routes)){
    const r={n:rows.length,wins:0,timeouts:0,saved:0,lost:0,vsPurse:0,dropPurse:0,changed:0,
      byPlayers:{2:0,3:0,4:0},arms:{},mapScore:0}
    for(const [j,t] of rows.entries()){
      const routes=choices[j].routes,k=routes[name],b=t.results.base,p=t.results[routes.purse],y=t.results[k]
      r.wins+=+y.win;r.timeouts+=+y.timeout;r.byPlayers[t.invest.players]+=+y.win
      r.saved+=+(y.win&&!b.win);r.lost+=+(!y.win&&b.win)
      r.vsPurse+=+(y.win&&!p.win);r.dropPurse+=+(!y.win&&p.win);r.changed+=+(k!==routes.purse)
      r.arms[k]=(r.arms[k]??0)+1
      r.mapScore+=(score(y)-score(p))*3/t.invest.players
    }
    r.mapScore=+r.mapScore.toFixed(6)
    output[name]=r
  }
  return output
}
export function diagnostics(rows){
  const sum=f=>rows.reduce((s,t)=>s+Number(f(t)),0)
  return Object.fromEntries(['start','draft'].map(k=>{
    const at=t=>(k==='start'?t.start:t.draft?.x)?.role
    return [k,{n:rows.length,visible:sum(t=>at(t)?.foes>0),fights:sum(t=>at(t)?.attack>0||at(t)?.danger>0),
      exposed:sum(t=>at(t)?.damage>0),underEffect:sum(t=>at(t)?.buffs>0||at(t)?.debuffs>0),
      near:sum(t=>at(t)?.reach>0),meet:sum(t=>(k==='start'?t.start:t.draft?.x)?.terrain.meeting>0)}]
  }))
}
export function run(verify=false){
  const {train,cal,test,source}=panel(),purse=readModel()
  const plan={revision,source,split:'search',usage:'retrospective',train:train.length,cal:cal.length,test:test.length,
    purse:digest(purse),variants,lambda:240,margin:.02}
  save(root,'plan',plan,verify)
  const models=Object.fromEntries(variants.map(k=>[k,trainPair(train,k)]))
  save(root,'models',models,verify)
  const select=picks(cal,models,purse),calibration=evaluate(cal,select)
  save(root,'calibration',select,verify)
  const options=['purse',...variants].filter(k=>calibration[k].timeouts<=calibration.purse.timeouts)
  const selected=options.sort((a,b)=>calibration[b].mapScore-calibration[a].mapScore)[0]
  const ticket={plan:digest(plan),models:digest(models),calibration,select:digest(select),selected}
  save(root,'ticket',ticket,verify)
  const actions=picks(test,models,purse),replay=evaluate(test,actions)
  save(root,'choices',actions,verify)
  const summary={ticket:digest(ticket),actions:digest(actions),selected,replay,coverage:diagnostics([...train,...cal,...test])}
  save(root,'summary',summary,verify)
  console.log(root,selected,summary.coverage)
  for(const k of Object.keys(replay)){
    const a=calibration[k],b=replay[k]
    console.log(k,[a.wins,a.timeouts],[b.wins,b.timeouts,b.saved,b.lost,b.vsPurse,b.dropPurse])
  }
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
