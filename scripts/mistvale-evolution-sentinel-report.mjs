// Offline comparison. Store whole-game outcomes and per-seat command
// totals from complete traces, never precomputed win labels as AI inputs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-pressure-data.mjs'
import {dir as live,options} from './mistvale-evolution-sentinel-plays.mjs'
import {dir as team} from './mistvale-evolution-sentinel-team.mjs'
import {dir as cycle} from './mistvale-evolution-sentinel-cycle.mjs'
import {offline} from '../tests/mistvale-browser.mjs'

export function counts(game,seat){
  const rounds={}
  for(const [k,r,a] of game.trace){
    if(k!==seat||a.kind==='end')continue
    const bank=rounds[r]??={}
    const tag=a.kind==='recruit'?'招募 '+a.type:a.kind==='move'?'移动':a.kind==='attack'?'攻击':
      a.kind==='economy'?[a.op,a.type??a.item??a.resource].filter(Boolean).join(' '):
      [a.kind,a.item??a.order??a.skill].filter(Boolean).join(' ')
    bank[tag]=(bank[tag]??0)+1
  }
  return rounds
}
export function series(){
  const result={live:[],team:[]}
  for(let n=0;n<=8;n++){
    const db=setup(n)
    for(const [group,dir,modes] of [['live',live,options],['team',team,['position','reinforce']]]){
      if(group==='team'&&n===8)continue
      const path=join(dir,'search-'+n),f=k=>read(join(path,k+'.json'))
      const rows=f('rows'),plan=f('plan'),s=f('summary')
      assert.equal(digest(plan),s.key)
      assert.equal(digest(rows),s.hash)
      const forecast=group==='live'&&n>=5?read(join(cycle,'stage-'+n,'report.json')).current.scores:[]
      for(const t of plan.targets){
        const source=db.jobs[t.j],{data,link}=packed(source.source)
        assert.equal(link,digest([source.prior,source.task,data]))
        const base=data.shared??data.base,values={}
        assert.equal(t.seat,source.seat)
        const add=(mode,actual,g)=>{
          const {win,rounds,losses,hash,timeout}=actual.result
          assert.equal(g.hash,hash)
          assert.equal(traceHash(g.trace),hash)
          assert.equal(g.combat,base.combat)
          assert.equal(g.terrain,base.terrain)
          values[mode]={win,rounds,losses,timeout,out:actual.out,counts:counts(g,t.seat)}
        }
        add('keep',t.original,base)
        const i=t.i??Number(t.id.split('-').at(-1)),id=i+'-'+t.seat
        assert.equal(Math.floor(i/36),n)
        for(const mode of modes){
          const z=rows.find(r=>r.j===t.j&&r.mode===mode)
          const {data,log,link}=packed(join(path,mode,t.j+'.json.gz'))
          const task=group==='team'?[s.key,t,mode,z.spec]:[s.key,t,mode]
          assert.equal(link,digest([digest(task),data,log]))
          assert.equal(z.link,link)
          add(mode,z.actual,data)
        }
        const pick=forecast.find(p=>p.id===id)
        if(forecast.length)assert.equal(+values[pick.live].win,pick.won)
        result[group].push({i,n,seat:t.seat+1,players:t.players,round:t.round??3,fog:t.fog,values,pick:pick?.live??null})
      }
    }
  }
  return result
}
function dashboard(data){
  const q=id=>document.getElementById(id)
  const labels={keep:'原策略',early:'提前布防',late:'稍晚布防',hold:'布防后反击',advance:'主动突进',position:'原兵布防',reinforce:'允许增兵'}
  function update(){
    const group=q('group').value,team=group==='team',modes=Object.keys(data[group][0].values)
    const selected=data[group].filter(t=>{
      if(q('seats').value&&t.players!==Number(q('seats').value))return false
      if(q('map').value&&t.i!==Number(q('map').value))return false
      if(q('phase').value==='later'&&t.n<5||q('phase').value==='fit'&&t.n>=5)return false
      const flipped=modes.some(k=>t.values[k].win!==t.values.keep.win)
      if(q('outcome').value==='saved'&&(t.values.keep.win||!flipped))return false
      if(q('outcome').value==='lost'&&(!t.values.keep.win||!flipped))return false
      if(q('outcome').value==='none'&&modes.some(k=>t.values[k].win))return false
      return true
    })
    q('caption').textContent=team?
      '复盘先定位原局领主遇袭阵亡前的己方回合，再提前三轮接管。比较同一时点、同样装备和站位规则下，是否允许招募。只收录原先失败的席位。':
      '只看以领主为胜负目标、城镇行动总数不限的训练图。第 3 回合决策，提前布防在第 3–6 回合，稍晚布防在第 5–8 回合，反击组在第 4–7 回合布防并在第 8 回合留守，突进组在第 3–7 回合推进。'
    q('count').textContent=new Set(selected.map(t=>t.i)).size+' 张图 · '+selected.length+' 个席位'
    q('totals').innerHTML=modes.map(k=>{
      const won=selected.filter(t=>t.values[k].win).length
      const saved=selected.filter(t=>t.values[k].win&&!t.values.keep.win).length
      const lost=selected.filter(t=>!t.values[k].win&&t.values.keep.win).length
      return '<div><b>'+labels[k]+'</b><strong>'+won+' 胜</strong><meter min="0" max="'+(selected.length||1)+'" value="'+won+'"></meter><small>'+(k==='keep'?'同图同席对照':'翻胜 '+saved+' · 翻负 '+lost)+'</small></div>'
    }).join('')
    q('head').innerHTML='<th>图号 · 席位</th>'+modes.map(k=>'<th>'+labels[k]+'</th>').join('')
    q('rows').replaceChildren()
    function inspect(t){
      q('title').textContent='图 '+t.i+' · 第 '+t.seat+' 席 / '+t.players+' 方 · '+({off:'无雾',all:'全雾',partial:'部分迷雾'}[t.fog]??'')+
        (team?' · 第 '+(t.round-3)+'–'+t.round+' 回合布防':t.pick?' · 当批模型选择'+labels[t.pick]:' · 拟合样本')
      q('details').replaceChildren()
      for(const k of modes){
        const z=t.values[k],box=document.createElement('section')
        const h=document.createElement('h3')
        h.textContent=labels[k]+' · '+(z.win?'胜':z.timeout?'超时':'负')+' · 全局 '+z.rounds+' 轮 · 损 '+z.losses+(z.out?' · 第 '+z.out+' 轮出局':'')
        box.append(h)
        for(const [r,a] of Object.entries(z.counts)){
          const line=document.createElement('p')
          line.textContent='第 '+r+' 轮　'+Object.entries(a).map(([name,count])=>name+' ×'+count).join('　')
          box.append(line)
        }
        q('details').append(box)
      }
    }
    for(const t of selected){
      const tr=document.createElement('tr')
      tr.innerHTML='<td><button>'+t.i+' · 第 '+t.seat+' 席</button></td>'+modes.map(k=>{
        const z=t.values[k]
        return '<td class="'+(z.win?'win':'loss')+(t.pick===k?' chosen':'')+'">'+(z.win?'胜':z.timeout?'平':'负')+' '+z.rounds+' / '+z.losses+'</td>'
      }).join('')
      tr.onclick=()=>{inspect(t);q('title').scrollIntoView({block:'nearest'})}
      q('rows').append(tr)
    }
    if(selected.length)inspect(selected[0])
    else{q('title').textContent='没有符合条件的记录';q('details').replaceChildren()}
  }
  for(const el of document.querySelectorAll('select,input'))el.addEventListener('input',update)
  update()
}
const shell=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>雾河战记 · 同局策略对照</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#f6f5ee;color:#203836;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;max-width:1200px;padding:24px}
h1,h2,h3{margin:4px 0 12px;line-height:1.35}h1{font-size:clamp(25px,3.4vw,38px)}small,header{color:#466660}header{font-weight:bold;letter-spacing:2px}
nav,#totals{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0}select,input,button{font:inherit;color:inherit;border:1px solid #9cad9f;background:white;padding:6px;border-radius:5px}
select{display:block}input{display:block;width:95px}button{cursor:pointer;padding:2px 9px}button:hover,button:focus{background:#daf0e7}
#totals>div{min-width:125px;background:#fff;flex:1;padding:13px;border-top:3px solid #528078}strong,meter{display:block;width:100%}strong{font-size:23px}
article{max-height:420px;overflow:auto;border:1px solid #c6d1c6}table{width:100%;border-collapse:collapse;text-align:center;white-space:nowrap;background:white;font-size:14px}
th{position:sticky;top:0;background:#1d4b48;color:white}td,th{padding:8px}td{border-bottom:1px solid #e0e9e1;font-variant-numeric:tabular-nums}
.win{color:#17634c;background:#e4f2e6;font-weight:650}.loss{color:#874a36}.chosen{box-shadow:inset 0 0 0 2px #a96c17}tr:hover td{background:#fff3c5}
#details{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(325px,100%),1fr));gap:12px}section{padding:14px;max-height:390px;overflow:auto;background:white}section p{margin:5px 0;font-size:14px}h3{font-size:15px}h2{font-size:20px;margin-top:22px}
</style><header>雾河战记　/　训练复盘</header><h1>同一局，换一种打法</h1>
<nav><label>对照组<select id="group"><option value="live">第 3 回合决策</option><option value="team">已知遇险时间</option></select></label>
<label>批次<select id="phase"><option value="">全部批次</option><option value="fit">前五批</option><option value="later">后续批次</option></select></label>
<label>人数<select id="seats"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select></label>
<label>结果<select id="outcome"><option value="">全部结果</option><option value="saved">有翻胜</option><option value="lost">有翻负</option><option value="none">均未胜</option></select></label>
<label>图号<input id="map" type="number" min="0" placeholder="全部"></label></nav>
<p id="caption"></p><b id="count"></b><div id="totals"></div>
<p>每格为胜负、全局回合数 / 己方战损。金框表示后续批次里滚动模型当时的选择。点击图号查看逐回合指令统计。</p>
<article><table><thead><tr id="head"></tr></thead><tbody id="rows"></tbody></table></article>
<h2 id="title"></h2><div id="details"></div><p>图号沿用训练档案，席位从 1 开始。指令统计保留引擎代号，统计次数包含尝试。各对照组可能包含同一席位，不能相加作为独立样本。超时计为未胜。</p>`
export async function report(verify=false){
  const revision=version([import.meta.url,...['sentinel-cycle','sentinel-team','sentinel-plays','pressure-data'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const data=series(),html=shell+'<script>('+dashboard.toString()+')('+JSON.stringify(data).replaceAll('<','\\u003c')+')</script></html>'
  const folder=join(root,'training/mistvale/evolution/sentinel-report',revision)
  const path=join(folder,'Mistvale-Strategies.html')
  if(!verify&&!existsSync(path)){mkdirSync(folder,{recursive:true});writeFileSync(path,html,{flag:'wx'})}
  assert.equal(digest(readFileSync(path,'utf8')),digest(html))
  const cleanup=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:msg=>{throw Error(msg)}})
    await page.goto(pathToFileURL(path).href)
    for(const mode of ['live','team']){
      await page.selectOption('#group',mode)
      assert.equal(await page.locator('#rows tr').count(),data[mode].length)
      await page.selectOption('#outcome','saved')
      await page.locator('button').last().click()
      assert.equal(await page.locator('section').count(),mode==='live'?5:3)
      await page.selectOption('#outcome','')
    }
    await page.setViewportSize({width:390,height:844})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }finally{for(const close of cleanup)await close()}
  const summary={revision,hash:digest(html),data:digest(data),live:data.live.length,team:data.team.length}
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify({path,...summary}))
}
if(import.meta.main)await report(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
