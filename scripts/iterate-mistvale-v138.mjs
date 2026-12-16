// Rebuild the experiment, verify saved trajectories without simulation,
// or continue training on fresh maps without overwriting the released actor.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {path} from './mistvale-v138-maps.mjs'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const args=process.argv.slice(2),mode=args.at(-1)
const n=args[0]?.startsWith('--')?'4':args[0]
const extend=args.indexOf('--extend')
assert.ok(Number.isInteger(+n)&&+n>0&&+n<=16&&['--write','--verify'].includes(mode),
  'Usage: node scripts/iterate-mistvale-v138.mjs [workers] [--extend iterations maps [attempts]] --verify|--write')
function run(key,...args){
  const replay=mode==='--verify'&&['learn','repair','diagnose','arena','ablate','check'].includes(key)?['--summary']:[]
  console.log('V13.8',key,...args,...replay,mode)
  const task=spawnSync(process.execPath,['--import','./scripts/mistvale-v13-fast.mjs',
    'scripts/'+key+'-mistvale-v138'+(key==='check'?'-opening':'')+'.mjs',...args.map(String),...replay,mode],{cwd,stdio:'inherit',windowsHide:true})
  if(task.error)throw task.error
  if(task.status!==0)throw Error('Failed '+key+' '+args.join(' '))
}
function cycle(pass,maps,attempts,publish=false){
  run('repair',pass,maps,attempts,n)
  run('improve',pass,...(publish?['--publish']:[]))
}
if(extend>=0){
  const count=+args[extend+1],maps=+args[extend+2]
  assert.ok(mode==='--write'&&Number.isSafeInteger(count)&&count>=1&&Number.isSafeInteger(maps)&&maps>=1)
  const attempts=args[extend+3]===mode?6:Number(args[extend+3])
  assert.ok(Number.isSafeInteger(attempts)&&attempts>0)
  let first=3
  assert.ok(existsSync(path('repair/model-2.json')))
  while(existsSync(path('repair/model-'+first+'.json')))first++
  for(let e=first;e<first+count;e++){
    assert.ok(!existsSync(path('repair/'+e+'.jsonl')),'Check the interrupted epoch before resuming')
    cycle(e,maps,attempts)
  }
  run('inspect',first+count-1)
}else{
  run('diagnose')
  for(const epoch of [1,2,3]){
    run('learn',epoch,240,n)
    run('fit',epoch)
  }
  for(const pass of [1,2])cycle(pass,96,6,pass===2)
  run('inspect',2)
  for(const k of ['random','shift','tide','mirror','history']){
    if(k!=='history')run('arena',k,'base',n)
    if(!['mirror','history'].includes(k))run('arena',k,'fixed',n)
    run('arena',k,'final',n)
  }
  for(const arm of ['guard','levy','unrepaired','audit'])run('ablate',arm,n)
  run('check',n)
  run('audit')
  run('report')
}
