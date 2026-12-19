// Replay archived training actions only in Node. The browser receives one
// public view at a time, never an answer, an opponent order or a trace.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {setup,receipt as load,validate} from './mistvale-evolution-sentry-lab.mjs'
import {compare as reference} from './mistvale-evolution-sentry-browser.mjs'
import {sentry} from './mistvale-evolution-sentry-policy.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {decide} from './mistvale-evolution-tempo-signals.mjs'
import {exportTrial,pages,store} from './mistvale-evolution-tempo-port.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['tempo-port','sentry-lab','sentry-browser','sentry-policy','tempo-signals','beacon-browser',
    'council-browser','sentinel-browser','beacon-orders','runtime','known-forts','adaptive-driver']
    .map(t=>'mistvale-evolution-'+t+'.mjs')])

// The sealed harness does not accept an external native controller.
// Rebind just that factory in a local scope, keeping the original host,
// masking, checks, carry and every comparison. Count the checked orders.
function adapter(){
  const s=readFileSync(new URL('./mistvale-evolution-sentry-browser.mjs',import.meta.url),'utf8')
  const first=s.indexOf('function host(layout)'),end=s.indexOf('export async function compare(')
  assert.ok(first>0&&end>first)
  const code=reference.toString()
  assert.ok(code.includes('constrained(M,ctx,model.intent,model.rule,')&&code.includes('orders:orders.length,hash:digest(orders)'))
  const inject={assert,digest,parent,adaptiveDriver,open,checked,masked,publicFrame,publicOnly,
    constrained:(M,ctx,intent,policy,observe)=>sentry(M,ctx,intent,x=>decide(policy,'guard',x),observe),
    kinds:orders=>Object.fromEntries(Object.entries(Object.groupBy(orders,t=>t[1].kind)).map(([k,a])=>[k,a.length]))}
  const fn=compileFunction(s.slice(first,end)+'\nreturn ('+code.replace('orders:orders.length,',
    'orders:orders.length,kinds:kinds(orders),')+')',Object.keys(inject))(...Object.values(inject))
  return (page,M,model,example)=>fn(page,M,{intent:model.intent,rule:model.policy},example)
}
export const compare=adapter()

// Before opening any branch, choose the earliest decision of each
// move/attack transition under each visibility condition and chosen mode.
export function pick(model,decisions){
  const choices=new Map()
  for(const [j,{value:d}] of decisions.entries()){
    if(!d)continue
    const {x,prior,fire}=d.pick,mode=decide(model.policy,'guard',x)
    const route=[mode||'keep',prior.kind,fire.kind,x.fog].join('/')
    if(!choices.has(route)||choices.get(route).d.offset>d.offset)choices.set(route,{j,d,mode,route})
  }
  return [...choices.values()]
}
export function samples(model){
  const db=setup(10)
  assert.equal(db.plan.split,'search')
  assert.deepEqual(db.intent,model.intent)
  write(db.dir,'plan',db.plan,true)
  const decisions=db.tasks.map(t=>load(db,t,'scan'))
  write(db.dir,'windows',{key:db.key,hash:digest(decisions)},true)
  const choices=pick(model,decisions)
  const rows=read(join(db.dir,'rows.json')),summary=read(join(db.dir,'summary.json'))
  assert.equal(summary.key,db.key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,db.tasks.length)
  assert.equal(read(join(db.dir,'verified.json')).source,digest(summary))
  const empty=db.tasks.find(t=>!decisions[t.j].value&&db.load(t).proof.row.config.fog==='off')
  if(empty)choices.push({j:empty.j,mode:false,d:null,route:'none'})
  return choices.map(({j,d,mode,route})=>{
    const t=db.tasks[j],src=db.load(t),{proof,base}=src,ref=rows[j]
    assert.equal(ref.links.scan,decisions[j].hash)
    assert.deepEqual(ref.decision,d)
    assert.equal(ref.base.hash,base.hash)
    assert.equal(proof.row.split,'search')
    assert.equal(proof.row.i,t.i)
    const branch=mode?load(db,t,mode):null
    if(branch){
      assert.equal(ref.links[mode],branch.hash)
      validate(src,d,mode,branch.value)
    }
    const data=branch?.value.data??base
    assert.equal(data.hash,traceHash(data.trace))
    assert.equal(data.hash,ref[mode||'base'].hash)
    const expected=d?[{round:d.round,pick:d.pick,mode,offset:d.offset}]:[]
    const until=d?.round??5
    return {proof,policy:db.policy,data,events:data.events.filter(e=>e.round<=until),expected,
      index:10,i:t.i,seat:t.seat,route,until,link:branch?.hash??base.hash,fog:proof.row.config.fog}
  })
}
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0)
const names={move:'移动',attack:'攻击',skill:'技能',end:'结束回合',recruit:'招募',order:'军令',
  use:'使用物品',equip:'装备',promote:'晋升',bond:'羁绊',hireHero:'雇佣英雄',levelHero:'英雄升级',economy:'经济'}
function explain({receipt,runs,source}){
  const rows=runs[0].rows
  const kinds={}
  for(const row of rows)for(const [k,n] of Object.entries(row.kinds))kinds[k]=(kinds[k]??0)+n
  const limited=rows.filter(t=>t.scope==='before-fallback')
  const parts=['# 首战火力与护卫实验','',
    '双击本目录的 Mistvale-Tempo.html 即可离线试用。在大地图的托管设置中开启「大地图指挥」，选择「首战火力与护卫实验」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档。按 Esc 或点「接管部队」可停止。','',
    'Mistvale-Tempo-FFA.html 使用相同参数，提前安装多人对局的相对席位适配器。两个文件都保留原游戏界面，没有新增多人模式，也不会替换正式版。','',
    '每局只评估第一次出现的可选射击与护卫配合。模型可以保持原计划、单独调整射位，或联合调整并在攻击后重新检查护卫能否合法补位。选择联合方案也可能没有补位。普通行动由原布阵、接战和 Shared 控制器继续。','',
    '只打包公开意图模型与第 5 轮的联合、单独两类统计。搜索用的局后标签、地图标识和逐局记录没有传给实战决策。','',
    '## 离线逐条核验','',
    '样本来自第 10 批训练图。按预案的动作类型、决策及有无雾分组，优先取最早机会，再加一局无机会的开局。用于检查执行一致性，不评估强度。图号和席位从零起算。','',
    '两版各验证 '+rows.length+' 个样本、'+sum(rows,'orders')+' 条实际己方指令。两版核查同一批指令，合计只计一次。无雾覆盖到选定回合末所有有领主时的己方指令。'+limited.length+' 个有雾样本使用遮蔽地形，仅核到每轮第一次交回基础控制器，覆盖 '+sum(limited,'orders')+' 条自定义指令。未验证雾中基础控制器或整局终局一致性。','',
    '验证同时核对原生控制器、训练档案和两个离线 Chromium 页面。对手指令仅由本机 Node 引擎执行，页面每步只接收当前公开局面。','',
    Object.entries(kinds).map(([k,n])=>(names[k]??k)+' '+n).join('，')+'。','',
    '图号 / 席位 | 迷雾 | 核到第几轮 | 首次机会 | 指令 | 实际补位',
    '---|---|---:|---|---:|---:']
  for(const r of rows){
    const [mode,from,to]=r.route.split('/')
    const desc=mode==='none'?'无机会':({solo:'单独',joint:'联合',keep:'沿用'})[mode]+'，'+names[from]+' → '+names[to]
    parts.push([r.i+' / '+r.seat,r.fog==='off'?'无':'有',r.until,desc,r.orders,r.stages.cover??0].join(' | '))
  }
  parts.push('','## 从仓库复核','',
    '    node scripts/mistvale-evolution-tempo-port.mjs --verify',
    '    node scripts/mistvale-evolution-tempo-port-browser.mjs --verify',
    '    node --test tests/mistvale-evolution-tempo-port.test.mjs','',
    '第 5 轮封存摘要为 '+receipt.seal+'。','',
    '页面权重摘要为 '+receipt.hash+'。逐条核验记录见 browser-'+source+'.json。','')
  return parts.join('\n')
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,model}=exportTrial({verify})
  const cases=samples(model),runs=[],cleanup=[],M=runtime(),undo=installKnownForts(M)
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    for(const name of pages){
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-tempo-model"]').getAttribute('content'),receipt.hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
      const rows=[]
      for(const f of cases){
        const r=await compare(page,M,model,f)
        assert.equal(Object.values(r.kinds).reduce((a,b)=>a+b,0),r.orders)
        assert.equal(r.votes.length,f.expected.length)
        rows.push(r)
        console.log(name,r.i,r.seat,r.route,r.orders,r.stages)
      }
      assert.ok(rows.some(r=>r.stages.cover)&&rows.some(r=>r.route.startsWith('solo/')))
      runs.push({name,rows})
    }
    assert.deepEqual(runs[0].rows,runs[1].rows)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={source,receipt,runs}
  write(folder,'browser-'+source,summary,verify)
  store(folder,'README.md',explain(summary),verify)
  console.log({folder,orders:sum(runs[0].rows,'orders'),source})
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
