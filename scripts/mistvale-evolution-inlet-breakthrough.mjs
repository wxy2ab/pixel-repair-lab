import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {record,saveBook,coverage} from './mistvale-evolution-inlet-book.mjs'
import {original} from './mistvale-evolution-inlet-retry.mjs'

const parent='9a3980835db57bea4ac740f0f7e56faadd6da59b1b61afe5f9c11003a3ab4668'
const priorHash='3716b9ddbba687dfa63add6337359740e75f8bf9e5fe5d4def15d30d80379123'
const dawn='ff451360fe53a100910efb893bd8c63249765e14945ff9865155fb1aba4d8eab'
const audit='937e19f41dd506af77ab34e2b3b8f2f2dfa1e143e3f3c4d575dccad5c95f7e68'
const finish='79bc96814b937c1d14e0af2052906895f25ffcdd1ae4cc2cffd9014c8eb72c61'

function load(source,key,hash){
  const dir=join(home,'..',source,key)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),digest(rows),summary.key,summary.hash],[key,hash,key,hash])
  return {dir,plan,rows,summary}
}
export function addWins(M,rows,tasks,source,phase,exp,wins){
  const {map,seat,combat,split}=exp.plan
  const task=tasks.find(t=>t.map.i===map.i&&t.seat===seat)
  assert.deepEqual([map,combat,split],[task.map,task.combat,'search'])
  const t=rows.find(t=>t.i===map.i&&t.seat===seat)
  assert.equal(t.won.length,0)
  for(const r of wins){
    assert.equal(r.key,exp.summary.key)
    const {one,receipt}=verified(exp.dir,r.key,map,seat,r.arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    record(t,task,r,source,phase)
  }
  assert.ok(wins.length>0)
  assert.equal(t.won.length,wins.length)
}
export function build(){
  const {rows,plan:old}=load('inlet/book',parent,priorHash)
  assert.deepEqual([old.split,old.engine,coverage(rows).won],['search',environment(),529])
  const archive=load('inlet-dawn',dawn,'be387f17d69a0e27e6b2f6d69194ff61c50db0c3c032332840edcc9936800290')
  const legacy=load('inlet-dawn/audit',audit,'3f7bf42645215e48257b787aae3d1ee27d5a0834eff2a5cc8dd87c58e9686c5d')
  const pursuit=load('inlet-finish',finish,'4f2ee84e15af99a10d2b2c5d69454840395abbd236e004fb105f408dc0b3771c')
  const wins=archive.rows[0].paid.filter(t=>t.result.win)
  assert.deepEqual([legacy.summary.series,legacy.summary.equal,legacy.summary.repairs],[dawn,2,0])
  assert.deepEqual(legacy.rows.map(t=>[t.arm,t.link,t.receipt.hash]),wins.map(t=>[t.arm,t.link,t.result.hash]))
  assert.equal(pursuit.plan.sight,'observer')
  assert.ok(pursuit.rows.every(r=>r.identical&&r.sameTrace))
  const M=native(),{tasks}=original()
  addWins(M,rows,tasks,'inlet-dawn','dawn',archive,wins)
  addWins(M,rows,tasks,'inlet-finish','finish',pursuit,pursuit.rows)
  assert.deepEqual(coverage(rows),{maps:180,seats:540,won:531,complete:171,none:0})
  const revision=version([...sources('mistvale-evolution-inlet-breakthrough.mjs')])
  const plan={parent,priorHash,dawn,audit,finish,revision,engine:old.engine,split:'search'}
  return {plan,rows}
}
if(import.meta.main)console.log(JSON.stringify(saveBook(build(),process.argv.includes('--verify'))))
