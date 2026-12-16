// One command for a reproducible rebuild. Use --verify for a replay of the
// recorded labels/decisions without running thousands of matches again.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {interventions} from './learn-mistvale-v137.mjs'
import {profiles} from './train-mistvale-v137.mjs'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const [n='4',mode]=process.argv.slice(2)
assert.ok(Number.isInteger(+n)&&+n>=1&&+n<=16&&['--write','--verify'].includes(mode),
  'Usage: node scripts/iterate-mistvale-v137.mjs <workers 1-16> --write|--verify')
function run(script,...args){
  const simulate=['base','learn','arena','dissect','relay'].includes(script)
  const summary=simulate&&mode==='--verify'?['--summary']:[]
  console.log('V13.7',script,...args,...summary,mode)
  const result=spawnSync(process.execPath,['--import','./scripts/mistvale-v13-fast.mjs',
    'scripts/'+script+'-mistvale-v137.mjs',...args,...summary,mode],{cwd,stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  if(result.status!==0)throw Error('Failed to run '+script+' '+args.join(' '))
}

run('diagnose')
for(const key of ['school','extra']){
  run('base',key,n)
  for(const {start,options} of Object.values(interventions)){
    if(key==='extra'&&start<29)continue
    for(const option of options)run('learn',key,option,n)
  }
}
for(const arm of ['noHire','noBond'])run('dissect',arm,n)
run('train')
run('base','dev',n)
for(const profile of Object.keys(profiles))run('arena','dev',profile,n)
run('select')
for(const key of ['final','stress','transfer','replay']){
  if(key!=='replay')run('base',key,n)
  run('arena',key,'final',n)
}
for(const arm of ['rethink','fixed'])run('arena','final',arm,n)
run('audit')
for(const arm of ['advance','supply','pressure'])run('relay',arm,n)
run('fit-relay')
for(const arm of ['base','old','reserveCorps','final'])run('relay',arm,n)
run('audit-relay')
run('report')
