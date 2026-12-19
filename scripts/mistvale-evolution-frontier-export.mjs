// Standalone experimental pages. Keep the shipped model and release untouched.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {variants} from './mistvale-evolution-frontier-games.mjs'
import {formation,assign,allowed,restrict,frontier} from './mistvale-evolution-frontier-policy.mjs'

const revision=version([import.meta.url,...['frontier-policy','frontier-games','campaign-gate',
  'campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const incumbent='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
export const reserve=Object.freeze({from:7,span:5,radius:4,share:.5,pace:1,wait:5,scout:true})
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,mark,value){
  const i=s.indexOf(mark)
  assert.ok(i>=0&&i===s.lastIndexOf(mark),'Missing or ambiguous marker '+mark)
  return s.slice(0,i)+value+s.slice(i+mark.length)
}
export function kernel(){
  const source=['const reserveDriver=(()=>{',
    ...[formation,assign,allowed,restrict,frontier].map(f=>clean(f.toString())),'return frontier','})()'].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|trace|events|checkpoint|seed|rng)\b/i)
  return source
}
export function render(shared,policy=reserve){
  assert.equal(digest(shared),incumbent)
  assert.deepEqual(policy,reserve)
  assert.deepEqual(policy,variants.reserve)
  const model={shared,gate:true,reserve:policy}
  // build() validates the fixed {shared,gate} schema. Keep the gate at
  // true exactly as the arena control does and close over the reserve spec.
  const page=build({shared,gate:true},selectPolicy)
  const anchor='const selectPolicy=(',at=page.indexOf(anchor)
  const start=page.lastIndexOf('<script>',at)+8,end=page.indexOf('</script>',at)
  assert.ok(start>=8&&at>start&&page.lastIndexOf(anchor)===at&&end>at)
  let code=replace(clean(page.slice(start,end)),anchor,kernel()+'\n'+anchor)
  code=replace(code,'const previous=M.v1313Turn,carry=M.v1313Carry',
    'const previous=M.v1313Turn,carry=M.v1313Carry\n  model.reserve=Object.freeze('+JSON.stringify(policy)+')')
  code=replace(code,'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    ['session.fallback=v=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},session.decide)',
      'session.start??=reserveDriver(M,{fallback:v=>session.fallback(v),notify:e=>{session.change=e}},spec.reserve)',
      'session.driver=session.start(s)'].join('\n      '))
  // One-way diagnostics on this player's own command; never feed a trace
  // to a live policy. The getter does not change the ordinary next() API.
  code=replace(code,'return wrap({next(v=s){','return wrap({get frontierChange(){return session.change},next(v=s){')
  code=replace(code,'return driver.next(v)\n    }})','session.change=null\n      return driver.next(v)\n    }})')
  assert.doesNotMatch(code,/<\/script|\b(workerData|traceHash|readPanel|simulator|trained|require|process)\b/i)
  new Script(code,{filename:'mistvale-frontier.js'})
  const ui=replace(page.slice(0,start)+code+page.slice(end),
    "T('战役实验','Campaign trial')","T('预备队实验','Reserve trial')")
  const hash=digest(model)
  const common=replace(ui,'</head>','  <meta name="mistvale-frontier-model" content="'+hash+'">\n</head>')
  const script=common.lastIndexOf('<script>',common.indexOf(anchor))
  assert.ok(script>0)
  // In an ordinary campaign no FFA unit relabelling is needed. If the
  // page is given a relative-seat FFA observation, install the very same
  // published adapter before the first calculation of enemy hero stats.
  const heroes=heroAdapter(),before='if(!spec)return previous(s,m,search,running)'
  const html=replace(common,before,before+'\n    if(s.ffaId&&!M.marchFfaHeroes){\n'+heroes+'\n    }')
  const ffa=common.slice(0,script)+'<script>\n'+heroes+'\n</script>\n  '+common.slice(script)
  new Script(html.slice(script+8,html.indexOf('</script>',script)),{filename:'mistvale-frontier-campaign.js'})
  return {html,ffa,hash}
}
export const pages=['Mistvale-Frontier.html','Mistvale-Frontier-FFA.html']
export function exportTrial({verify=false}={}){
  const {shared}=core()
  const {html,ffa,hash}=render(shared)
  const receipt={revision,hash,shared:incumbent,reserve,kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/frontier-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  const entries=[[pages[0],html],[pages[1],ffa],['frontier-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  for(const [name,source] of entries){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,source,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(source)))
  }
  return {folder,receipt}
}
if(import.meta.main)console.log(JSON.stringify(exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)))
