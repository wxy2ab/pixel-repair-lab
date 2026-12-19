// Export an outcome-free move menu separately from the human-readable replay.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {dir,load} from './mistvale-evolution-role-study.mjs'
import {moveVector} from './mistvale-evolution-role-moves.mjs'
import {render} from './mistvale-evolution-role-report.mjs'
import {fixed} from './mistvale-evolution-role-commit.mjs'

const keys=['offense','danger','ready','threats','exposed','free','mobility','terrain','support']
export function inputs(data){
  const columns=['constant','movementCost','special',...keys,...keys.map(k=>'delta.'+k)]
  const cases=data.cases.map(({id,actor,original,total,moves,more})=>{
    const baseline=moves[original].action
    // Keep neither featured status nor terminal results in model inputs.
    const options=[...moves,...more].map(t=>{
      const {action,cost,special,score,delta,features,change}=t
      const vector=moveVector(t)
      assert.equal(vector.length,columns.length)
      assert.deepEqual(Object.keys(features),keys)
      assert.deepEqual(Object.keys(change),keys)
      return {action,cost,special,score,delta,features,change,vector}
    }).sort((a,b)=>a.action.z-b.action.z||a.action.y-b.action.y||a.action.x-b.action.x)
    assert.equal(options.length,total)
    return {id,actor,baseline,options}
  })
  return {columns,cases}
}

// A forced placement does not commit a unit to attack from that tile.
// Read subsequent commands only for the annotated replay, never the model.
export function annotate(data){
  const {results}=read(join(dir,'summary.json'))
  const trials=fixed()
  for(const scene of data.cases){
    const i=Number(scene.id.split('-')[1])
    const {seat,offset,round,actor}=packed(join(dir,'tables',i+'.json.gz')).data.summary
    for(const [k,t] of scene.moves.entries()){
      const {id,link}=results.find(r=>r.i===i&&r.k===k)
      const {data:game}=packed(join(dir,'games',id+'.json.gz'))
      assert.equal(digest([id,game]),link)
      assert.deepEqual(game.trace[offset],[seat,round,t.action])
      const actions=[]
      for(const [player,n,a] of game.trace.slice(offset+1)){
        if(n!==round||player!==seat)break
        if(a.id!==actor)continue
        if(a.kind==='move')actions.push('移到 ('+a.x+', '+a.y+(a.z?', '+a.z:'')+')')
        if(a.kind==='attack')actions.push('攻击 #'+a.target)
        if(a.kind==='skill')actions.push('施放技能')
        if(a.kind==='order')actions.push('下令')
      }
      const name=t.matrix.own.find(u=>u.id===actor).name
      t.followup='本回合'+name+(actions.length?'随后'+actions.join(' → '):'未再移动、出手或下令')
      const trial=trials.find(r=>r.i===i&&r.k===k)
      if(trial){
        const {actual:x,outcome:o,point}=trial
        const id=point.options.fixed[1].target
        t.followup+='。另试落地立即攻击 #'+id+'，实际造成 '+x.dealt+'，承受 '+x.taken+
          '。续走 '+o.rounds+' 回合'+(o.win?'胜':o.timeout?'超时':'负')+'，损失 '+o.losses+' 支部队。'
      }
    }
  }
  return data
}
export function exportFiles(verify=false){
  const data=load()
  const outputs={'moves.json':JSON.stringify(inputs(data))+'\n','角色威胁矩阵.html':render(annotate(data))}
  for(const [name,body] of Object.entries(outputs)){
    const path=join(dir,name)
    if(!verify&&!existsSync(path))save(path,body)
    assert.equal(digest(readFileSync(path,'utf8')),digest(body),name)
    console.log(path,Buffer.byteLength(body),digest(body))
  }
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  exportFiles(values.verify)
}
