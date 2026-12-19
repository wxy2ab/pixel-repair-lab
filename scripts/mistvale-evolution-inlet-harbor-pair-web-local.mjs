// Build a separate offline page from the signed Harbor shell. Local
// expeditions play from side zero and have no FFA physical seat field.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {home,neutral,parent,sha,sandbox,project,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

export const original='9d4bbf7cdd785cc56c20a76385c7755df8f4a85518bba9bce3d877ed38c73163'
export const file='Mistvale-Harbor-Pair-Local.html'
const base=join(home,original),eq=assert.deepEqual
const read=p=>readFileSync(p,'utf8')
const revision=sha(readFileSync(new URL(import.meta.url)))
const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c')
const once=(s,from,to)=>{
  eq(s.split(from).length,2,'Missing or duplicate shell marker')
  return s.replace(from,()=>to)
}
export function adapt(js){
  return once(js,'let{config:o,seat:n}=e;if(e.round!==1||e.side!==0||!o||o.stages)return null;',
    'let{config:o,seat:n}=e;if(e.round!==1||e.side!==0||!o||o.stages)return null;if(!e.ffaId&&n===undefined)n=0;')
}
export function frozen(){
  const m=get(base,'manifest'),live=get(base,'live')
  eq([digest(m),m.parent,m.rule,m.live,m.split],[original,parent,neutral,digest(live),'search'])
  return live
}
// Require the same field vocabulary and supported dispatch arms. An
// independently fitted forest may change feature order, tree counts,
// depths, splits and values. Strip any additional offline model fields.
export function validate(model){
  const src=frozen(),live=project(model)
  const sorted=x=>[...x].sort()
  for(const key of ['board','matrix'])eq(sorted(live.names[key]),sorted(src.names[key]))
  const head=(t,width)=>{
    eq(sorted(Object.keys(t)),['bias','nx','trees'])
    eq([t.nx,t.bias.length],[464,width])
    assert.ok(t.bias.every(Number.isFinite)&&Array.isArray(t.trees))
    for(const tree of t.trees){
      eq(sorted(Object.keys(tree)),['splits','values'])
      const {splits,values}=tree
      assert.ok(Array.isArray(splits)&&splits.length<=16)
      assert.ok(Array.isArray(values)&&values.length===2**splits.length*width&&values.every(Number.isFinite))
      for(const pair of splits)assert.ok(Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&
        pair[0]>=0&&pair[0]<464&&Number.isFinite(pair[1]))
    }
  }
  head(live.baseline,2)
  for(const [key,g] of Object.entries(live.groups)){
    eq(sorted(g.arms),sorted(src.groups[key].arms))
    for(const h of g.live)head(h,2*g.arms.length)
  }
  return live
}
export function pack(model=frozen(),verify=false){
  const live=validate(model),m=get(base,'manifest')
  const js0=read(join(base,'harbor-pair.js')),page=read(join(base,m.file))
  const weights=get(join(home,'..','inlet-shoal-web',parent),'weights')
  eq([sha(js0),sha(page),digest(weights)],[m.js,m.html,m.incumbent])
  const joined={...weights,pair:live},hash=digest(joined)
  const js=once(adapt(js0),'const shoalWeights='+literal({...weights,pair:frozen()})+';',
    'const shoalWeights='+literal(joined)+';')
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(page,js0,js)
  html=once(html,'<meta name="mistvale-harbor-pair-model" content="'+m.hash+'">',
    '<meta name="mistvale-harbor-pair-model" content="'+hash+'">')
  const data=JSON.stringify(live)+'\n'
  const receipt={revision,file,original,rule:neutral,incumbent:m.incumbent,hash,fields:live.baseline.nx,
    live:digest(live),parameters:sha(data),js:sha(js),html:sha(html),promotion:false,
    bytes:Buffer.byteLength(js),modelBytes:Buffer.byteLength(data),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'harbor-pair.js':js,'live.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,receipt,live,weights,js}
}
if(import.meta.main){
  const verify=cli()
  console.log(pack(frozen(),verify).key)
}
