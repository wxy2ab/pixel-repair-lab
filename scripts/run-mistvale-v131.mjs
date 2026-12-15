// Refit, regenerate the main training panels or replay the archived
// experimental policies. Deliberately never open the held-out arena here.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const league=[
  [54,'prior,c0,c1,c2,c3,c4,c5','limited'],
  [60,'prior,c5,s1,s3,s5','limited'],
  [108,'prior,c5,e0,e1','limited'],
  [63,'prior,c5,d0,d1','leaders'],
  [99,'prior,c5,e0,f0,f1,f2,a2','limited'],
  [72,'prior,e0,a2,x0,x1,x2,x3','elite'],
  [150,'prior,c5,e0,a2','limited'],
  [72,'prior,e0,a2,x0,x1,x2,x3','adapt'],
  [126,'prior,c5,e0,a2','weather'],
  [180,'prior,a2,x3,d0,d1,p0,p1','duel']
]
const [step='fit',workers='8',mode='--verify']=process.argv.slice(2)
assert.ok(['league','fit','explore'].includes(step)&&['--verify','--write'].includes(mode))
assert.ok(Number.isInteger(+workers)&&+workers>0&&+workers<=16)
const script=tool=>fileURLToPath(new URL(tool+'.mjs',import.meta.url))
function run(file,...args){
  const command=file.endsWith('-air')?['--import',new URL('mistvale-v13-fast.mjs',import.meta.url).href]:[]
  command.push(script(file),...args.map(String),mode)
  console.log(['node',...command].join(' '))
  const result=spawnSync(process.execPath,command,{stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  assert.equal(result.status,0)
}
if(step==='explore'){
  assert.equal(mode,'--verify','Historical trials replay their own frozen source')
  for(const [i,m] of [36,54].entries())run('explore-mistvale-v131-economy',i,m,workers)
  for(const [i,[n,arms]] of [[36,'-1,0,1'],[30,'-1,2,3'],[24,'-1,2']].entries())
    run('explore-mistvale-v131-air',i,n,arms,workers)
}else{
  if(step==='league')for(const [i,[n,strategies,distribution]] of league.entries())
    run('sample-mistvale-v131',i,n,strategies,workers,distribution)
  run('train-mistvale-v131',...league.keys())
}
