// Continue the previously defeated seats only. This is an offline solver.
// The prior game chooses a turn and command, never a future combat roll.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {improves} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {root as prior,revision as survey,first,last,inspect,roster} from './mistvale-evolution-inlet-closure-survey.mjs'
import {order,offers,propose,learn} from './mistvale-evolution-inlet-closure-rank.mjs'
import {change} from './mistvale-evolution-inlet-closure-policy.mjs'
export const revision=version([...sources('mistvale-evolution-inlet-closure.mjs')])
export const root=join(home,'closure',revision)

function investigate(M,mask,source,page,model,folder,key,verify){
  const {i,j,seat}=page.job,map=source.plan.maps.find(t=>t.i===i),row=source.rows[j]
  assert.deepEqual([row.i,row.seat,row.group],[i,seat,'leaders/limited/'+map.players])
  const attempts=[],hits=[]
  let candidates,study,parent,edits=[],build
  const queue=order(page),known=new Set(Object.values(row.results).map(y=>y.hash))
  // Change opening after two failed edits. After a win reserve two more
  // attempts to improve that win, subject to a hard per-seat ceiling.
  let deadline=4,since=0
  while(attempts.length<Math.min(8,deadline)){
    if(!study||!hits.length&&since>=2){
      if(!queue.length)break
      const {arm}=queue.shift()
      study=page.studies.find(t=>t.arm===arm)
      parent=artifact(source,j,arm)
      assert.deepEqual([parent.link,terminal(parent.one.data,seat)],[study.link,study.y])
      build=actor(row.group,arm,source.plan.config)
      candidates=null
      since=0
    }
    const before=study.y,arm=study.arm,data=parent.one.data
    candidates??=offers(M,mask,map,seat,data,study,edits)
    const p=propose(candidates,model,attempts,before.hash)
    if(!p){
      if(hits.length)break
      study=null
      continue
    }
    const label='try'+(attempts.length+1)
    const edit={round:p.round,step:p.step,method:p.method}
    const next=[...edits,edit].sort((a,b)=>a.round-b.round)
    const driver=change(build,next)
    console.log(JSON.stringify({i,seat,arm,label,edit,options:candidates.length}))
    const item=runOne(M,mask,map,seat,label,folder,key,driver,verify,verify)
    const result=item.one.data
    assert.equal(result.combat,data.combat)
    assert.deepEqual(result.trace.slice(0,p.offset),data.trace.slice(0,p.offset))
    assert.deepEqual(result.trace[p.offset],[seat,p.round,p.action])
    assert.notDeepEqual(result.trace[p.offset],data.trace[p.offset])
    assert.ok(item.one.orders[seat].some(t=>t.offset===p.offset))
    const after=terminal(result,seat),accepted=improves(before,after)
    const trial={i,seat,label,arm,link:item.link,from:parent.link,prior:digest(model),proposal:p,
      before,after,accepted,novel:!known.has(after.hash),edits:next}
    if(accepted&&!verify)runOne(M,mask,map,seat,label,folder,key,driver,true,true)
    save(folder,label,trial,verify)
    known.add(after.hash)
    attempts.push(trial)
    learn(model,trial)
    since++
    console.log(JSON.stringify({i,seat,label,accepted,win:after.win,losses:after.losses,rounds:after.rounds}))
    if(accepted){
      hits.push(trial)
      parent=item
      edits=next
      study={arm,y:after,...inspect(map,seat,result)}
      candidates=null
      deadline=Math.max(deadline,attempts.length+2)
    }
  }
  return attempts
}

export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&['verify','run','follow'].includes(mode))
  const input=stages(first,last),jobs=roster(input)
  const plan=get(prior,'plan')
  assert.deepEqual(plan,{revision:survey,split:'search',stamps:input.map(t=>t.stamp),jobs})
  const spec={revision,split:'search',origin:digest(plan),window:8,size:jobs.length}
  const key=digest(spec),verify=mode==='verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    console.log(JSON.stringify({revision,key,limit,mode}))
    const model={},stats={seats:0,attempts:0,novel:0,rescued:0,improved:0,empty:0}
    let chain=key,priorHash=spec.origin
    for(let start=0;start<jobs.length;start+=spec.window){
      const window=[]
      for(let j=start;j<Math.min(jobs.length,start+spec.window);j++){
        const name='seat-'+(j+1),file=join(prior,name+'.json')
        while(mode==='follow'&&!existsSync(file)&&alive(prior))await wait(15000)
        if(mode==='follow'&&!existsSync(file))return
        const page=get(prior,name)
        assert.deepEqual([page.chain,page.job],[priorHash,jobs[j]])
        priorHash=digest(page)
        window.push(page)
      }
      window.sort((a,b)=>order(b)[0].score-order(a)[0].score)
      for(const page of window){
        const {i,index,seat}=page.job,stage=input[index-first]
        const name='visit-'+(stats.seats+1),folder=join(root,i+'-'+seat)
        const closed=existsSync(join(root,name+'.json'))
        let tests
        if(closed&&!verify){
          const old=get(root,name),map=stage.plan.maps.find(m=>m.i===i)
          assert.deepEqual([old.chain,old.source],[chain,digest(page)])
          tests=old.labels.map(label=>get(folder,label))
          for(const t of tests){
            assert.equal(t.prior,digest(model))
            const item=verified(folder,key,map,seat,t.label)
            assert.deepEqual([item.link,terminal(item.one.data,seat)],[t.link,t.after])
            learn(model,t)
          }
        }else tests=investigate(M,mask,stage,page,model,folder,key,verify)
        const accepted=tests.filter(t=>t.accepted)
        stats.seats++
        stats.attempts+=tests.length
        stats.novel+=tests.filter(t=>t.novel).length
        stats.rescued+=Number(accepted.length>0)
        stats.improved+=Math.max(0,accepted.length-1)
        stats.empty+=Number(!tests.length)
        const entry={chain,job:page.job,source:digest(page),hash:digest(tests),labels:tests.map(t=>t.label),
          hits:accepted.map(t=>t.label),stats,model}
        save(root,name,entry,verify||closed)
        chain=digest(entry)
        console.log(JSON.stringify({name,i,seat,stats}))
        if(stats.seats>=limit&&stats.seats<jobs.length)return
      }
    }
    save(root,'summary',{key,chain,stats,model},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??62),process.argv[3]?.replace(/^--/,'')??'run')
