// The model slot is after the policy but before the UI registers controllers.
import {mkdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const template=fileURLToPath(new URL('../release/Mistvale.html',import.meta.url))
const slot='<!-- mistvale-v13-auto-model -->'

function tree(node){
  return Number.isFinite(node)||Array.isArray(node)&&node.length===4&&
    typeof node[0]==='string'&&Number.isFinite(node[1])&&tree(node[2])&&tree(node[3])
}
function embed(weights){
  if(weights?.schema!==1||!Number.isSafeInteger(weights.stage)||weights.stage<0||
    !weights.heads||typeof weights.heads!=='object'||Array.isArray(weights.heads))
    throw Error('Invalid Mistvale training model')
  for(const [kind,head] of Object.entries(weights.heads)){
    if(!['strategy','opening','assist'].includes(kind)||!Number.isFinite(head?.margin)||
       !Array.isArray(head.trees)||!head.trees.every(tree))throw Error('Invalid Mistvale policy head')
  }
  // A feature name or metadata string must never terminate the HTML script.
  const data=JSON.stringify({version:'13.auto',weights},(k,v)=>k==='__proto__'?undefined:v)
    .replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return Buffer.from('<script>globalThis.MV.v1313Model='+data+'</script>')
}

export function exportOffline(model,destination){
  const source=statSync(template,{throwIfNoEntry:false})
  if(!source)return false
  const target=destination instanceof URL?fileURLToPath(destination):resolve(destination)
  if(!/\.html?$/i.test(target))throw Error('Choose an HTML output file')
  const existing=statSync(target,{throwIfNoEntry:false})
  if(existing&&existing.dev===source.dev&&existing.ino===source.ino)
    throw Error('Choose a separate HTML file to preserve release/Mistvale.html')
  const html=readFileSync(template),offset=html.indexOf(slot)
  if(offset<0)return false
  const script=embed(model)
  mkdirSync(dirname(target),{recursive:true})
  const tmp=target+'.'+randomUUID()+'.tmp'
  try{
    writeFileSync(tmp,Buffer.concat([html.subarray(0,offset),script,html.subarray(offset+slot.length)]),{flag:'wx'})
    renameSync(tmp,target)
  }finally{rmSync(tmp,{force:true})}
  return true
}

if(import.meta.main){
  const args=process.argv.slice(2)
  if(args.length!==2){
    console.error('node scripts/mistvale-v13-auto-export.mjs <model.json> <output.html>')
    process.exitCode=1
  }else{
    const [input,output]=args
    if(exportOffline(JSON.parse(readFileSync(input,'utf8')),output))console.log(resolve(output))
    else{
      console.error('An offline release/Mistvale.html with the training model slot is required.')
      process.exitCode=1
    }
  }
}
