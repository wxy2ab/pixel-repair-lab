// Optional offline player. Only the live intent forest and late deployment
// votes are embedded. No training records, match archives or observations.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {render as shell,kernel as old,reserve} from './mistvale-evolution-frontier-export.mjs'
import {kernel as staged,validate as intent} from './mistvale-evolution-maneuver-export.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'
const fields=new Set(('left n near movers foes groups sides players city fog eliminate close chief gold balance hp '+
  'delay lag load support ranged quick leaders away guard toLord weak uncovered flank cost').split(' '))
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['intent','rule'])
  intent(model.intent)
  const {rule}=model
  if(typeof rule==='string'){
    assert.ok(['march','group','keep'].includes(rule))
    return model
  }
  assert.deepEqual(Object.keys(rule).sort(),['group','march','threshold'])
  assert.ok(Number.isFinite(rule.threshold))
  function node(t){
    if(Number.isFinite(t))return
    assert.ok(Array.isArray(t)&&t.length===4&&fields.has(t[0])&&Number.isFinite(t[1]),
      'Invalid public selector node')
    node(t[2]);node(t[3])
  }
  for(const head of [rule.march,rule.group]){
    if(Number.isFinite(head))continue
    assert.deepEqual(Object.keys(head).sort(),['cut','trees'])
    assert.ok(Number.isFinite(head.cut)&&Array.isArray(head.trees)&&head.trees.length)
    for(const tree of head.trees)node(tree)
  }
  return model
}
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Unexpected adapter marker '+a.slice(0,38))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
// Preserve each module's own helpers in its lexical scope. No initiative
// routine is included. The live policy always passes attack:false. Check it
// both when constructing the driver and at the unused volley call site.
function part(name,stop){
  const src=clean(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const end=stop?src.indexOf(stop):src.length
  assert.ok(end>0)
  return src.slice(0,end).replace(/^import .*$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
export function kernel(){
  const base=staged(),end=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(end>0)
  const guard=replace(part('circuit-pursue'),'const volley=initiative(',
    'if(attack!==false)throw Error("Unexpected independent volley")\n  const volley=initiative(')
  const source=[replace(base.slice(0,end),'const startManeuver=','const startCompass='),
    'const {fronts,pursue}=(()=>{',
    'const initiative=()=>()=>{throw Error("Independent volley is disabled")}',guard,
    'return {fronts,pursue}','})()',
    'const {vulnerable,plan,step}=(()=>{',part('circuit-detachment','export function detachment('),
    'return {vulnerable,plan,step}','})()',
    'const {flank,wave}=(()=>{',part('circuit-wave'),'return {flank,wave}','})()',
    'return (()=>{',part('compass-policy'),'return compass','})()','})()'
  ].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe)\b/i)
  return source
}
export function render(shared,model){
  validate(model)
  const hash=digest({shared,gate:true,compass:model}),base=shell(shared)
  function page(s){
    // A test-only runner stops at the first shared command of each turn.
    // It can consume a partially visible layout without a second full map.
    s=replace(s,old(),kernel()+'\nM.compassPrefix=(notify,observe)=>startCompass(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.compass,observe)')
    s=replace(s,'model.reserve=Object.freeze('+JSON.stringify(reserve)+')','model.compass='+JSON.stringify(model))
    s=replace(s,'session.start??=reserveDriver(','session.start??=startCompass(')
    // Deployment observes a vote at driver construction, before next().
    // Expose it on the first order only. Keep this out of policy memory.
    s=replace(s,'spec.reserve)','spec.compass,e=>{session.pendingVote=e})')
    s=replace(s,'session.driver=session.start(s)','session.pendingVote=null\n      session.driver=session.start(s)')
    s=replace(s,'get frontierChange(){return session.change}',
      'get compassChange(){return session.change},get compassVote(){return session.vote}')
    s=replace(s,'session.change=null','session.change=null\n      session.vote=session.pendingVote??null\n      session.pendingVote=null')
    s=replace(s,"T('预备队实验','Reserve trial')","T('后援行军实验','Reinforcement routes')")
    s=replace(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-compass-model" content="'+hash+'"')
    const end=s.indexOf('</script>',s.indexOf('const startCompass='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|checkpoint|outcomes|trainingRows|readIntentFit|maneuverProbe)\b/i)
    new Script(code,{filename:'mistvale-compass.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Compass.html','Mistvale-Compass-FFA.html']
export async function exportTrial({verify=false,key}={}){
  const {frozen}=await import('./mistvale-evolution-compass-cycle.mjs')
  const {key:candidate,model}=frozen(11),{shared}=core()
  assert.match(candidate,/^[0-9a-f]{64}$/)
  if(key!==undefined)assert.equal(key,candidate)
  assert.equal(digest(model.intent),digest(stages().model.x))
  const revision=version([import.meta.url,...['compass-cycle','compass-policy','circuit-pursue','circuit-detachment','circuit-wave',
    'maneuver-export','maneuver-intent-fit','maneuver-intent','maneuver-policy','maneuver-stage',
    'rendezvous-zones','rendezvous-sight','march-field','contact-field','pressure-hold',
    'frontier-export','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,candidate,hash,shared:digest(shared),model:digest(model),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/compass-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['compass-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,body,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(body)))
  }
  return {folder,receipt,model}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},key:{type:'string'}}})
  const {folder,receipt}=await exportTrial(values)
  console.log(JSON.stringify({folder,receipt}))
}
