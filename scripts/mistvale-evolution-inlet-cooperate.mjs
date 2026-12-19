import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {saveBook,coverage} from './mistvale-evolution-inlet-book.mjs'
import {original} from './mistvale-evolution-inlet-retry.mjs'
import {addWins} from './mistvale-evolution-inlet-breakthrough.mjs'

const parent='8cccc193c9680abd02f175a4b2e0ed846e3a4662e66c667dfb5feff1089fb4e4'
const priorHash='8f8df713956dff7c980bf73352d6ac3d4dce9aa6b1db4c55ac5a60c2b8c85bc0'
const inputs=[
  ['inlet-bridge-surge-run','322e9a466b7e1e6e6f5d896f50c3cdecdd4db0c278e6ba6402c00a0ce924faa3',
   'legacy','f93ae1b68d51b40b20773a483321360e6f06d66bf83ea96b907a9f2c23cf2ac9'],
  ['inlet-tandem','e5f327cecf88e169beeec23bd9d8a3d873ff60391dcfc63fbb9ea7594af9b7c5',
   'rows','fbf71f559e39ddba12968e8c8d58cc8f105213e52d76e408ffbafd44be93191a'],
  ['inlet-bridge-surge-cross','80d2af4e3acda4d700281933bdd000940cc325e46e42602990d80e3e7b79de6b',
   'legacy','6d89fdcc44a28692f6e12750a1542d23b31e44b7bc954f7920ac7d8ddef8ab70']
]
export function merge(M,tasks,rows,[source,key,name,hash]){
  const dir=join(home,'..',source,key)
  const plan=get(dir,'plan'),summary=get(dir,'summary'),wins=get(dir,name)
  assert.deepEqual([digest(plan),summary.key,digest(wins),summary[name==='legacy'?'legacyHash':'hash']],
    [key,key,hash,hash])
  assert.ok(wins.every(t=>t.result.win&&(name==='legacy'?t.same:t.sameTrace&&t.identical)))
  addWins(M,rows,tasks,source,source.slice(6),{dir,plan,summary},wins)
}
export function extend(){
  const old=join(home,'book',parent),rows=get(old,'rows')
  assert.deepEqual([digest(get(old,'plan')),digest(rows)],[parent,priorHash])
  const M=native(),{tasks}=original()
  for(const source of inputs)merge(M,tasks,rows,source)
  assert.deepEqual(coverage(rows),{maps:180,seats:540,won:534,complete:174,none:0})
  const revision=version([...sources('mistvale-evolution-inlet-cooperate.mjs')])
  return {plan:{parent,priorHash,inputs,revision,engine:environment(),split:'search'},rows}
}
if(import.meta.main)console.log(JSON.stringify(saveBook(extend(),process.argv.includes('--verify'))))
