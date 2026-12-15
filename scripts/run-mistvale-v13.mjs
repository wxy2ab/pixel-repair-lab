// From the repository or the extracted training kit. No dependencies outside
// Node. Fitting and sampling never open the independent arena directory.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const [step='fit',workers='6',mode='--verify']=process.argv.slice(2)
assert.ok(['fit','curriculum','auxiliary'].includes(step)&&['--write','--verify'].includes(mode))
assert.ok(Number.isInteger(+workers)&&+workers>0&&+workers<=16)
function run(tool,...args){
  const file=fileURLToPath(new URL(tool+'.mjs',import.meta.url))
  const cmd=[file,...args.map(String),mode]
  console.log(['node',...cmd].join(' '))
  const proc=spawnSync(process.execPath,cmd,{stdio:'inherit',windowsHide:true})
  if(proc.error)throw proc.error
  if(proc.status)process.exit(proc.status)
  assert.equal(proc.status,0)
}
const sample=step==='curriculum'
if(step==='auxiliary'){
  for(let i=0;i<6;i++)run('mistvale-v13-economy','duel',i,workers)
  run('mistvale-v13-economy','multi',0,workers)
  for(let i=0;i<4;i++)run('mistvale-v13-siege',i,workers)
}else{
  if(sample){
    for(const [stage,n] of [['plain',18000],['terrain',18000],['squad',12000]])
      run('sample-mistvale-v13-micro',stage,n,workers)
  }
  run('train-mistvale-v13-micro')
  if(sample){
    run('sample-mistvale-v13','duel',72,workers)
    run('sample-mistvale-v13','multi',96,workers)
  }
  run('train-mistvale-v13','bootstrap')
  if(sample)run('sample-mistvale-v13','self',360,workers)
  run('train-mistvale-v13','release')
  if(sample){
    run('sample-mistvale-v13-front',0,108,workers)
    run('sample-mistvale-v13-front',1,162,workers)
  }
  run('train-mistvale-v13-control','duel','multi','front-0','front-1')
  if(sample){
    run('sample-mistvale-v13-reserve',0,36,workers)
    run('sample-mistvale-v13-reserve',2,66,workers)
  }
  run('train-mistvale-v13-reserve',0,2)
}
