import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {saveBook,coverage} from './mistvale-evolution-inlet-book.mjs'
import {original} from './mistvale-evolution-inlet-retry.mjs'
import {addWins} from './mistvale-evolution-inlet-breakthrough.mjs'

const parent='6c8313f8db78c2d6ffd34dac8eb0d3b630ae0f345a062c29f5c00aa440e77967'
const priorHash='bdb7446e7bfe1718f3ffe3ff499499ab314768b265ae71e0b73eeb28bddec467'
const key='d082271cd89d41d2c0d58721806970df89a40f2350bf0ca8ce2c91b1ff6d4ef0'
const hash='106a976e1ae841c44f0d404c2959a232c6efc78920ba324b5181f2f1baa4dd8e'
export function update(){
  const prev=join(home,'book',parent),rows=get(prev,'rows'),old=get(prev,'plan')
  assert.deepEqual([digest(old),digest(rows),old.engine,old.split],[parent,priorHash,environment(),'search'])
  const source='inlet-tandem-fog',dir=join(home,'..',source,key)
  const plan=get(dir,'plan'),trials=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),digest(trials),summary.key,summary.hash],[key,hash,key,hash])
  const wins=trials.filter(t=>t.result.win)
  // The benchmark reruns both observers and checks the entire game object.
  // Several settings can induce one identical trace. Keep its first source.
  assert.equal(wins.length,3)
  assert.ok(wins.every(t=>t.legacyIdentical))
  const distinct=wins.filter((r,j)=>wins.findIndex(t=>t.result.hash===r.result.hash)===j)
  assert.equal(distinct.length,2)
  const {tasks}=original()
  addWins(native(),rows,tasks,source,'haven',{dir,plan,summary},distinct)
  assert.deepEqual(coverage(rows),{maps:180,seats:540,won:537,complete:177,none:0})
  const revision=version([...sources('mistvale-evolution-inlet-haven-book.mjs')])
  return {plan:{parent,priorHash,key,hash,revision,engine:environment(),split:'search'},rows}
}
if(import.meta.main)console.log(JSON.stringify(saveBook(update(),process.argv.includes('--verify'))))
