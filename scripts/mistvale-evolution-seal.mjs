// Reserve a held-out panel before dispatching any games. Reusing the seed
// under another run name or for a changed policy must fail across processes.
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {closeSync,existsSync,fsyncSync,linkSync,mkdirSync,openSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function reserveFinal(registryDir,frozen,panelName,{verify=false}={}){
  const {split,seed}=frozen.settings
  if(split==='dev')return
  assert.equal(split,'final','Unknown arena split')
  assert.ok(Number.isSafeInteger(seed)&&seed>=0&&seed<=16383,'Invalid final panel seed')
  assert.ok(typeof panelName==='string'&&panelName.length,'Missing final panel name')
  const digest=createHash('sha256').update(JSON.stringify(frozen)).digest('hex')
  const entry={seed,panelName,digest}
  const path=join(registryDir,'seed-'+seed+'.json')
  function check(){
    const saved=JSON.parse(readFileSync(path,'utf8'))
    assert.deepEqual(saved,entry,'Final seed '+seed+' is already reserved for another panel or frozen configuration')
    return saved
  }
  if(verify||existsSync(path))return check()
  mkdirSync(registryDir,{recursive:true})
  // Publishing via a hard link is atomic and cannot replace a competing
  // reservation. A crash before publication can leave only a private tmp.
  const tmp=join(registryDir,'.'+randomUUID()+'.tmp')
  const fd=openSync(tmp,'wx')
  try{
    try{
      writeFileSync(fd,JSON.stringify(entry)+'\n')
      fsyncSync(fd)
    }finally{closeSync(fd)}
    try{linkSync(tmp,path)}catch(err){
      if(err.code!=='EEXIST')throw err
    }
  }finally{unlinkSync(tmp)}
  return check()
}
