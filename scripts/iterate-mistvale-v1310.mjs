// Reproduce the one-turn experiment or extend it without rewriting
// the released model or its held-out boards.
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {path} from './mistvale-v1310-data.mjs'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const args=process.argv.slice(2),mode=args.pop(),size=args[0]&&!args[0].startsWith('--')?+args.shift():4
assert.ok(['--verify','--write'].includes(mode)&&Number.isInteger(size)&&size>=1&&size<=16)
function run(tool,...params){
  const heavy=['learn','school','check','confirm','arena'].includes(tool)
  const fast=mode==='--write'&&heavy?['--import','./scripts/mistvale-v13-fast.mjs']:[]
  const flags=mode==='--verify'&&heavy?['--summary']:[]
  const options=[...params.map(String),...flags,tool==='replay'?'--verify':mode]
  console.log('V13.10',tool,...options)
  const r=spawnSync(process.execPath,[...fast,'scripts/'+tool+'-mistvale-v1310.mjs',...options],
    {cwd,windowsHide:true,stdio:'inherit'})
  if(r.error)throw r.error
  if(r.status)throw Error('Failed '+tool)
  assert.equal(r.status,0)
}
function train(epoch,count,publish=false){
  run('learn',epoch,count,size)
  run('fit',epoch,...(publish?['--publish']:[]))
}
if(args.length){
  const [action,rounds,count]=args
  assert.ok(mode==='--write'&&action==='--extend'&&args.length===3&&
    [rounds,count].every(n=>Number.isSafeInteger(+n)&&+n>0))
  let i=3
  assert.ok(existsSync(path('fit/2.json')))
  while(existsSync(path('fit/'+i+'.json')))i++
  for(let j=i;j<i+Number(rounds);j++){
    assert.ok(!existsSync(path('train/'+j+'.jsonl')))
    train(j,+count)
  }
}else{
  run('school',size)
  train(1,84)
  train(2,84,true)
  run('drills')
  run('check',size)
  for(const key of ['head','transfer'])for(const arm of ['base','final'])run('arena',key,arm,size)
  run('confirm',size)
  run('audit')
  run('replay')
  run('report')
}
