// Reproduce the released policy or extend the training stream. An extension
// never republishes weights, changes the held-out panels or touches V13.8.
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {path} from './mistvale-v139-data.mjs'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const args=process.argv.slice(2),mode=args.pop()
const n=args[0]&&!args[0].startsWith('--')?+args.shift():4
const valid=k=>Number.isSafeInteger(k)&&k>0
assert.ok(valid(n)&&n<=16&&['--verify','--write'].includes(mode),
  'node scripts/iterate-mistvale-v139.mjs [workers] [--extend iterations maps] --verify|--write')
function run(key,...params){
  const summarize=mode==='--verify'&&['diagnose','learn','arena','inspect','calibrate'].includes(key)
  const fast=key!=='replay'&&mode==='--write'?['--import','./scripts/mistvale-v13-fast.mjs']:[]
  const options=[...params.map(String),...summarize?['--summary']:[],key==='replay'?'--verify':mode]
  console.log('V13.9',key,...options)
  const child=spawnSync(process.execPath,[...fast,'scripts/'+key+'-mistvale-v139.mjs',...options],
    {cwd,stdio:'inherit',windowsHide:true})
  if(child.error)throw child.error
  if(child.status!==0)throw Error('Failed '+key)
}
function train(e,maps){
  run('learn',e,maps,n)
  run('fit',e)
}
if(args.length){
  const [extend,count,size]=args
  assert.ok(args.length===3&&extend==='--extend'&&valid(+count)&&valid(+size)&&mode==='--write')
  assert.ok(existsSync(path('fit/2.json')))
  let start=3
  while(existsSync(path('fit/'+start+'.json')))start++
  for(let e=start;e<start+Number(count);e++){
    assert.ok(!existsSync(path('train/'+e+'.jsonl')),'Finish fitting the interrupted epoch before resuming')
    train(e,+size)
  }
}else{
  run('diagnose')
  train(1,144)
  train(2,144)
  run('calibrate',n)
  run('inspect',n)
  for(const k of ['head','transfer'])for(const arm of ['base','greedy','final'])run('arena',k,arm,n)
  run('audit')
  run('replay')
  run('report')
}
