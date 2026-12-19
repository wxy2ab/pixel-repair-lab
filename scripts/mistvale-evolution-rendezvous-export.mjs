// Independent experiment. Rebuilding requires the already frozen model,
// never a development result or a sample of control orders.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {dir as archive,mode,gate} from './mistvale-evolution-rendezvous-gate.mjs'

export const dir=dirname(archive)
export const target=join(dir,'Mistvale-Rendezvous.html')
export const modelHash='4dc47a60308d67418f1eb3e2e67b54fe9331bc7200915a073daf84e7dcd8dedb'
const title={zh:'会师实验',en:'Rendezvous trial'}
const note={zh:'两种策略首次提出不同指令时，根据人数、指令类型和城镇模式选定一种，沿用到本局结束。',
  en:'At the first disagreement, player count, order type and city rules determine which strategy to follow for the rest of the game.'}
const normalized=s=>s.replaceAll('\r\n','\n')
const source=f=>normalized(Function.prototype.toString.call(f))
const at=(s,token,value)=>{
  assert.equal(s.split(token).length,2,'Expected one export slot for '+token)
  return s.replace(token,()=>value)
}
export function selector(){
  const body=['(function rendezvous(spec,choose){',
    "if(spec.gate.version!==1)throw Error('Unexpected rendezvous policy')",
    source(mode),source(gate),'return gate(choose)','})'].join('\n')
  return new Script(body,{filename:'mistvale-rendezvous-selector.js'}).runInNewContext()
}
export function render(model){
  assert.equal(digest(model),modelHash,'Changed frozen rendezvous model')
  assert.equal(source(mode),normalized(model.gate.mode))
  assert.equal(source(gate),normalized(model.gate.gate))
  assert.match(model.source,/^[a-f0-9]{64}$/)
  const html=build({shared:model.shared,gate:model.gate},selector())
  // build accepts just the two fields needed for play. Restore the source
  // fingerprint before the UI can request a turn, in original key order.
  let page=at(html,'campaign:model','campaign:{source:'+JSON.stringify(model.source)+',...model}')
  page=at(page,"T('战役实验','Campaign trial')","T('"+title.zh+"','"+title.en+"')")
  const hint='<p class="muted">${T(\'选择「均衡」「辅助培养」'
  const lead='<p class="muted">${T(\''+title.zh+' · '+note.zh+'\',\''+title.en+' · '+note.en+'\')} · '+modelHash.slice(0,12)+'</p>'
  page=at(page,hint,lead+'\n        '+hint)
  return at(page,'</head>','  <meta name="mistvale-rendezvous-model" content="'+modelHash+'">\n</head>')
}
export function portable({verify=false}={}){
  const model=JSON.parse(readFileSync(join(archive,'model.json'),'utf8'))
  const html=render(model)
  const receipt={title,note,model:modelHash,shared:digest(model.shared),revision:model.gate.revision,
    selector:digest(source(selector())),html:digest(normalized(html))}
  const files=[[target,html],[join(dir,'portable.json'),JSON.stringify(receipt,null,2)+'\n']]
  const check=([file,text])=>assert.equal(digest(normalized(readFileSync(file,'utf8'))),
    digest(normalized(text)),'Changed experiment artifact '+file)
  for(const pair of files)if(verify||existsSync(pair[0]))check(pair)
  for(const pair of files)if(!verify&&!existsSync(pair[0])){
    writeFileSync(pair[0],pair[1],{encoding:'utf8',flag:'wx'})
    check(pair)
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(portable(values)))
}
