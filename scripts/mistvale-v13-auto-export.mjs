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
function program(node,depth=0){
  if(node===null)return true
  if(!node||typeof node!=='object'||Array.isArray(node)||depth>4)return false
  if(node.split)return ['sides','actions','trade','city','eliminate'].includes(node.split)&&
    Number.isFinite(node.cut)&&program(node.left,depth+1)&&program(node.right,depth+1)
  const bounds=node.wind!==undefined?{wind:[1,4],horn:[0,1],armor:[0,1],force:[3,16],commit:[50,150]}:
    {mentor:[0,32],hires:[0,32],hall:[1,4],industry:[0,2],speed:[0,32],
    draft:[0,1],sale:[0,32],limit:[1,32]}
  return Object.entries(bounds).every(([key,[min,max]])=>
    Number.isSafeInteger(node[key])&&node[key]>=min&&node[key]<=max)
}
function evolution(name='policy',install='installEvolution',standalone=false){
  // Legacy portable trainers can still export a model without this file.
  const source=readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8')
  const start=source.indexOf('export function '+install+'(')
  const end=standalone?source.trimEnd().length:source.lastIndexOf('\n'+install+'(M)')
  if(start<0||end<=start||/<\/script/i.test(source))throw Error('Invalid Mistvale runtime')
  return ';('+source.slice(start+7,end)+')(globalThis.MV)'
}
const usesWind=t=>!!t&&(t.split?usesWind(t.left)||usesWind(t.right):!!t.wind)
// Both the Node controllers and portable browser build use this list.
// Keep the validator usable in a standalone copy of this exporter.
export function policyModules(weights){
  if(weights?.schema!==1||!Number.isSafeInteger(weights.stage)||weights.stage<0||
    !weights.heads||typeof weights.heads!=='object'||Array.isArray(weights.heads))
    throw Error('Invalid Mistvale training model')
  const known=['schema','stage','heads','program','strategyLimit','strategyTurns',
    'field','screen','academy','position','scout','note']
  for(const key of Object.keys(weights))if(!known.includes(key))
    throw Error('Unsupported Mistvale policy field '+key)
  for(const [kind,head] of Object.entries(weights.heads)){
    if(!['strategy','opening','assist'].includes(kind)||!Number.isFinite(head?.margin)||
       !Array.isArray(head.trees)||!head.trees.every(tree))throw Error('Invalid Mistvale policy head')
  }
  if(weights.program!==undefined&&!program(weights.program))throw Error('Invalid Mistvale program')
  const limit=weights.strategyLimit
  if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<0||limit>32))throw Error('Invalid strategy limit')
  const modules=[]
  if(weights.program)modules.push('policy')
  if(usesWind(weights.program))modules.push('initiative')
  if(limit!==undefined)modules.push('limit')
  if(weights.strategyTurns!==undefined){
    if(weights.strategyTurns!==1||!weights.heads.strategy?.trees.length||limit!==1)
      throw Error('Invalid strategy duration')
    modules.push('horizon')
  }
  if(weights.field!==undefined){
    const {command,school}=weights.field??{}
    const range=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi
    if(!command&&!school||command!==undefined&&(!command||
      !['ward','charge','heal'].every(k=>range(command[k],0,400))||
      !['minimumHeal','inertia','insert'].every(k=>range(command[k],0,100)))||
      school!==undefined&&!range(school?.reserve,0,200))throw Error('Invalid field policy')
    modules.push('field')
  }
  if(weights.screen!==undefined){
    const n=weights.screen?.min
    if(!Number.isSafeInteger(n)||n<1||n>6||
      ![undefined,true,false].includes(weights.screen.early))throw Error('Invalid screen policy')
    modules.push('screen')
  }
  if(weights.academy!==undefined){
    const p=weights.academy
    if(!['gems','metal','force'].every(k=>Number.isSafeInteger(p?.[k])&&p[k]>=0&&p[k]<=30))
      throw Error('Invalid academy policy')
    modules.push('academy')
  }
  if(weights.position!==undefined){
    const n=weights.position?.margin
    if(!Number.isFinite(n)||n<0)throw Error('Invalid position policy')
    modules.push('position')
  }
  if(weights.scout!==undefined){
    const radius=weights.scout?.radius
    if(!Number.isSafeInteger(radius)||radius<6||radius>12)throw Error('Invalid scout policy')
    modules.push('scout')
  }
  return modules
}
function embed(weights){
  const runtime=policyModules(weights).map(name=>{
    const install=name==='policy'?'installEvolution':'install'+name[0].toUpperCase()+name.slice(1)
    return evolution(name,install,!['policy','initiative','limit'].includes(name))
  }).join('')
  // A feature name or metadata string must never terminate the HTML script.
  const data=JSON.stringify({version:'13.auto',weights},(k,v)=>k==='__proto__'?undefined:v)
    .replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return Buffer.from('<script>globalThis.MV.v1313Model='+data+runtime+'</script>')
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
