// Assemble a portable copy of the committed prefix while training continues.
import {registerHooks} from 'node:module'
import {fileURLToPath} from 'node:url'
import {relative,dirname,join} from 'node:path'
import {readdirSync,readFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const scripts=new Set([fileURLToPath(import.meta.url)])
const hook=registerHooks({load(url,ctx,next){
  if(url.startsWith('file:')&&url.includes('/scripts/'))scripts.add(fileURLToPath(url))
  return next(url,ctx)
}})
const {render}=await import('./mistvale-v13-auto-report.mjs')
const {runDir}=await import('./train-mistvale-v13-auto.mjs')
const {read,save,stagePath}=await import('./mistvale-v13-auto-jobs.mjs')
hook.deregister()

const [name,dir]=process.argv.slice(2)
const root=fileURLToPath(new URL('../',import.meta.url))
const run=runDir(name),status=read(join(run,'status.json'))
assert.ok(dir&&!existsSync(dir),'Choose an unused snapshot directory')
function copy(path,dest=relative(root,path)){
  assert.ok(!dest.startsWith('..'))
  const file=join(dir,dest)
  mkdirSync(dirname(file),{recursive:true})
  copyFileSync(path,file)
}
function folder(folder,filter){
  for(const item of readdirSync(folder,{withFileTypes:true})){
    const file=join(folder,item.name)
    if(item.isDirectory())continue
    if(item.isFile()&&filter(item.name))copy(file)
  }
}
const doc=join(root,'training/mistvale/q-v13-auto/README.md')
const stages=status.history.length
assert.ok(stages>0,'No completed stage')
for(const script of scripts)copy(script)
for(const file of ['mistvale-league.mjs','mistvale-v13-fast.mjs','mistvale-v13-paths.mjs',
  'mistvale-v13-auto-export.mjs','start-mistvale-v13-auto.ps1','package-mistvale-v13-auto.ps1'])
  copy(join(root,'scripts',file))
copy(doc)
save(join(dir,'README.md'),readFileSync(doc,'utf8').replaceAll('](main/','](training/mistvale/q-v13-auto/'+name+'/'))
copy(join(root,'release/Mistvale.html'))
folder(join(root,'games/mistvale'),f=>f.endsWith('.js'))
folder(join(root,'tests'),f=>/^mistvale-v13-auto.*\.test\.mjs$/.test(f)&&!f.includes('-ui.'))
copy(join(run,'config.json'))
const resets=join(run,'resets.json')
if(existsSync(resets))copy(resets)
for(let k=1;k<=stages;k++){
  const source=stagePath(run,k)
  folder(source,n=>!n.endsWith('.tmp'))
  for(const split of ['search','arena'])folder(join(source,split),n=>n.endsWith('.json.gz'))
}
const dst=join(dir,relative(root,run))
const model=status.champion?read(join(stagePath(dst,status.champion),'model.json')):{schema:1,stage:0,heads:{}}
save(join(dst,'champion.json'),model)
if(status.phase!=='stopped')Object.assign(status,{phase:'paused',reason:'stage-limit',done:0,total:0,stage:stages+1})
save(join(dst,'status.json'),status)
save(join(dst,'index.html'),render(status))
console.log('Exported',stages,'stages')
