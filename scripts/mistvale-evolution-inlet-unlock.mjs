import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {saveBook,coverage} from './mistvale-evolution-inlet-book.mjs'
import {original} from './mistvale-evolution-inlet-retry.mjs'
import {merge} from './mistvale-evolution-inlet-cooperate.mjs'

const parent='d632157b1a0e1b100f0a6a2e8bf23fd7187ad13ff12eeb18a594338b7cf48a80'
const priorHash='a5cf14436269193dd50073e53740ba4a8f8a2bf5f7193260fc0b125e16900833'
const sourcesUsed=[['inlet-tandem-trio','4391450b8cec6a9539fcd2707376cf6cc2bd2d43fce9cd9d51baf42afda2b660',
  'rows','a1e284b072cefd5696883c7833bd26380f5001715d95bd87f9c8dfb1a26a01ea']]
export function extend(parent,priorHash,inputs,revision){
  const old=join(home,'book',parent),rows=get(old,'rows')
  const plan=get(old,'plan'),before=coverage(rows)
  assert.deepEqual([digest(plan),digest(rows),plan.split,plan.engine],[parent,priorHash,'search',environment()])
  const M=native(),{tasks}=original()
  for(const source of inputs)merge(M,tasks,rows,source)
  assert.equal(coverage(rows).won,before.won+inputs.length)
  return {plan:{parent,priorHash,inputs,revision,engine:environment(),split:'search'},rows}
}
if(import.meta.main){
  const revision=version([...sources('mistvale-evolution-inlet-unlock.mjs')])
  const book=extend(parent,priorHash,sourcesUsed,revision)
  console.log(JSON.stringify(saveBook(book,process.argv.includes('--verify'))))
}
