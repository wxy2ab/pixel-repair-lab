// Rebuild from deterministic sources or verify archived trials, training,
// a native replay of each phase and the offline report.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const args=process.argv.slice(2),mode=args.pop(),n=+(args[0]??6)
assert.ok(args.length<=1&&Number.isInteger(n)&&n>=1&&n<=16&&['--write','--verify'].includes(mode))
function run(name,...params){
  const simulation=['timeout','features','learn','ranks','arena'].includes(name)
  const fast=name==='contrast'||mode==='--write'&&(simulation||name==='losses')?
    ['--import','./scripts/mistvale-v13-fast.mjs']:[]
  const replay=mode==='--verify'&&simulation?['--summary']:[]
  const command=[...fast,'scripts/'+name+'-mistvale-v1312.mjs',...params.map(String),...replay,
    name==='replay'?'--verify':mode]
  console.log('node',...command)
  const result=spawnSync(process.execPath,command,{cwd:fileURLToPath(new URL('../',import.meta.url)),
    stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  assert.equal(result.status,0)
}
run('losses')
run('timeout')
for(const id of ['train','holdout'])run('features',id,n)
run('learn','train',n)
for(const id of ['original','train'])run('ranks',id,n)
run('fit','--pilot')
run('learn','exam',n)
for(const id of ['previous','exam'])run('ranks',id,n)
run('learn','extra',n)
run('fit')
run('learn','confirmation',n)
for(const key of ['head','transfer','old-head','old-transfer']){
  if(!key.startsWith('old-'))run('arena',key,'base',n)
  run('arena',key,'pilot',n)
  run('arena',key,'final',n)
}
run('contrast')
run('audit')
run('replay')
run('report')
