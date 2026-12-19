// Package the frozen one-intervention player in a separate release page.
// All training, replay and search code stays outside the browser kernel.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {portable as toolkit} from './mistvale-evolution-duel-portable.mjs'
import {duelVector,estimate,chooseDuel,duelTurn} from './mistvale-evolution-duel-policy.mjs'

const digest=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const library=toolkit()
const kernel=[
  'const duelTurn=(()=>{',
  'const {offer,tracker}='+library,
  ...[duelVector,estimate,chooseDuel,duelTurn].map(f=>f.toString()),
  'return duelTurn',
  '})()'
].join('\n')
function validate(model){
  const gate=model?.gate
  assert.ok(gate?.version===6&&typeof gate.replan==='boolean','Invalid duel gate')
  assert.deepEqual(Object.keys(gate).sort(),['margin','matrix','prior','replan','reset','threshold','version'],
    'Invalid duel fields')
  for(const key of ['threshold','prior','margin'])
    assert.ok(Number.isFinite(gate[key]),'Invalid duel '+key)
  for(const key of ['matrix','reset']){
    const w=gate[key]
    assert.ok(Array.isArray(w)&&w.length===102&&Array.from(w).every(Number.isFinite),
      'Invalid duel weights for '+key)
  }
}
function replaceOnce(text,token,value){
  const i=text.indexOf(token)
  assert.ok(i>=0&&i===text.lastIndexOf(token),'Unexpected campaign adapter: '+token)
  return text.slice(0,i)+value+text.slice(i+token.length)
}
function keep(){return (kind,plans,natural=0)=>natural}

export function render(model){
  validate(model)
  const page=build(model,keep),needle='const selectPolicy=(',at=page.indexOf(needle)
  const from=page.lastIndexOf('<script>',at)+8,to=page.indexOf('</script>',at)
  assert.ok(at>=0&&at===page.lastIndexOf(needle)&&from>=8&&to>at,'Missing campaign adapter')
  let js=replaceOnce(page.slice(from,to),needle,kernel+'\n'+needle)
  // Session memory survives carry() between commands and the end of a
  // turn. Clear the tracker only when a new match or model takes over.
  const start='const choose=selectPolicy(spec,shared(spec.shared))'
  js=replaceOnce(js,start,'delete memory.duel\n      '+start)
  js=replaceOnce(js,
    'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    'session.driver=duelTurn(M,(v,p)=>previous(v,p,search),s,{memory,weights},spec.gate)')
  assert.doesNotMatch(js,/<\/script/i,'Unsafe duel kernel')
  new Script(js,{filename:'mistvale-duel-player.js'})
  return replaceOnce(page.slice(0,from)+js+page.slice(to),
    "T('战役实验','Campaign trial')","T('战术矩阵实验','Tactical matrix trial')")
}

export function portable(folder,verify=false){
  const model=JSON.parse(readFileSync(join(folder,'model.json'),'utf8'))
  const html=render(model)
  const receipt={model:digest(JSON.stringify(model)),shared:digest(JSON.stringify(model.shared)),
    toolkit:digest(library),kernel:digest(kernel),duelTurn:digest(duelTurn.toString()),html:digest(html)}
  const files=[[join(folder,'Mistvale-Duel.html'),html],
    [join(folder,'portable.json'),JSON.stringify(receipt)+'\n']]
  function check(path,text){
    assert.equal(digest(readFileSync(path,'utf8')),digest(text),'Changed duel export '+path)
  }
  for(const [file,text] of files)if(verify||existsSync(file))check(file,text)
  if(!verify)for(const [file,text] of files)if(!existsSync(file)){
    writeFileSync(file,text,{encoding:'utf8',flag:'wx'})
    check(file,text)
  }
  return receipt
}

if(import.meta.main){
  const {values:v}=parseArgs({options:{folder:{type:'string'},verify:{type:'boolean'}}})
  let entry
  if(!v.folder){
    const {dir,frozen}=await import('./mistvale-evolution-duel-fit.mjs')
    frozen()
    v.folder=dir
    // The full content-addressed path exceeds the Windows file URL
    // limit in Chromium. Publish an identical short, immutable copy.
    entry=fileURLToPath(new URL('../training/mistvale/evolution/duels/Mistvale-Duel.html',import.meta.url))
  }
  const receipt=portable(v.folder,v.verify)
  if(entry){
    const bytes=readFileSync(join(v.folder,'Mistvale-Duel.html'))
    if(!v.verify&&!existsSync(entry))writeFileSync(entry,bytes,{flag:'wx'})
    assert.ok(readFileSync(entry).equals(bytes),'Changed duel entry '+entry)
  }
  console.log(JSON.stringify({folder:v.folder,entry,...receipt}))
}
