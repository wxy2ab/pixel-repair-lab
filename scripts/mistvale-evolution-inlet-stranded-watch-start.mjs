// Cache identical read-only .mjs source reads during the static import
// chain. Restore the filesystem API before setup, checks and play. No
// plans, archives, games, models or data files enter the cache.
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
const dir=dirname(fileURLToPath(import.meta.url)),read=fs.readFileSync,memo=new Map()
let hit=0
fs.readFileSync=function(file,encoding){
  if((typeof file==='string'||file instanceof URL)&&encoding==='utf8'){
    const name=file instanceof URL?fileURLToPath(file):resolve(file)
    if(name.endsWith('.mjs')&&dirname(name)===dir){
      if(memo.has(name)){hit++;return memo.get(name)}
      const source=read.call(this,file,encoding)
      memo.set(name,source)
      return source
    }
  }
  return read.apply(this,arguments)
}
syncBuiltinESMExports()
if(!/^[a-z-]+$/.test(process.argv[2]))throw Error('Missing suite')
let run
try{
  const suite=await import(`./mistvale-evolution-inlet-stranded-watch-${process.argv[2]}.mjs`)
  run=suite.run
}finally{
  fs.readFileSync=read
  syncBuiltinESMExports()
  console.log('Cached static source imports',memo.size,hit)
  memo.clear()
}
run(process.argv.includes('--verify'))
