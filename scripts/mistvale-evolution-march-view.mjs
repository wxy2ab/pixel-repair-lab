import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {publish} from './mistvale-evolution-march-factor.mjs'

export const target=join(root,'training/mistvale/evolution/duties/职责与资源对照.html')
function show(data){
  const by=id=>document.getElementById(id),map=by('map'),view=by('view')
  let en=false,mode='tandem'
  const T=(a,b)=>en?b:a
  const add=(p,tag,text,style='')=>{
    const el=document.createElement(tag)
    if(text!==undefined)el.textContent=text
    el.className=style
    p.append(el)
    return el
  }
  for(const r of data)map.add(new Option(r.id,r.id))
  map.value='6-36'
  function draw(){
    document.documentElement.lang=en?'en':'zh'
    by('lang').textContent=T('English','中文')
    by('title').textContent=document.title=T('同一局，换一种打法','One game, different plans')
    by('label').textContent=T('训练任务','Training task')
    const r=data.find(d=>d.id===map.value)
    const name=k=>({
      control:T('原局','Original'),first:T('提前列阵','One line'),tandem:T('双组协同','Two lines'),
      precontact:T('接敌前保位','Hold until contact'),flank:T('侧翼牵制','Flank'),
      supply:T('只改资源','Budget only'),'supply-first':T('改资源＋列阵','Budget + one line'),
      'supply-tandem':T('改资源＋双组','Budget + two lines'),'supply-flank':T('改资源＋侧翼','Budget + flank')
    })[k]
    const titles=T(['方案','胜负','终局回合','己方损失','雇英雄','招兵','第二组'],['Plan','Result','Round','Losses','Heroes','Recruits','2nd pair'])
    const msg=T('首次资源调整在第 '+r.round+' 回合。表中雇佣和招募统计从此回合起的五回合。选择一行查看实际指令。',
      'The budget switch occurred in round '+r.round+'. Hires and recruits cover five rounds starting there. Select a row to inspect its orders.')
    view.replaceChildren()
    add(view,'p',T(r.players+' 方 · 席位 '+r.seat+'（从 0 起） · 对手 ',r.players+' players · seat '+r.seat+' (zero based) · opponent ')+r.rival)
    add(view,'p',msg)
    const area=add(view,'div',undefined,'scroll'),table=add(area,'table'),head=add(add(table,'thead'),'tr')
    for(const h of titles)add(head,'th',h)
    const body=add(table,'tbody')
    const seen=new Map(),instances=new Map()
    for(const g of r.games){
      const tr=add(body,'tr'),s=g.result
      if(!seen.has(s.hash))seen.set(s.hash,g.mode)
      if(mode===g.mode)tr.className='selected'
      const button=add(add(tr,'td'),'button',name(g.mode))
      button.setAttribute('aria-pressed',String(mode===g.mode))
      button.onclick=()=>{mode=g.mode;draw();by('orders').scrollIntoView({block:'nearest'})}
      add(tr,'td',s.win?T('胜','Win'):s.timeout?T('超时','Time'):T('负','Loss'),s.win?'win':'')
      const n=k=>g.orders.filter(t=>t[1]===k).length
      for(const item of [s.rounds,s.losses,n('hireHero'),n('recruit'),g.second])add(tr,'td',item)
      instances.set(g.mode,g)
    }
    const g=instances.get(mode),same=seen.get(g.result.hash)
    const header=add(view,'h2',name(mode))
    header.id='orders'
    if(same!==mode)add(view,'p',T('全局指令与「'+name(same)+'」完全相同。','The entire command trace matches '+name(same)+'.'))
    const words={build:'建造',upgrade:'升级',craft:'制作',capital:'主城',project:'项目',hireHero:'雇佣',
      recruit:'招募',bond:'结伴',levelHero:'英雄升级',promote:'进阶',train:'训练',sell:'出售',buy:'买入',
      heritage:'传承',archer:'弓手',hall:'大厅',market:'市场',quarry:'采石场',citadel:'堡垒',
      rear:'输出移动',guard:'盾兵补位',tandemRear:'第二组输出',tandemGuard:'第二组盾兵',tandemFire:'第二组进攻',
      tandemCounter:'第二组盾兵进攻',wing:'侧翼',main:'主力',regroup:'归队',wingHit:'侧翼攻击',mainHit:'主力攻击',
      fire:'后排攻击',counterpress:'前排攻击',medic:'治疗支援',harrier:'牵制'}
    const word=k=>k==null?'':en?String(k):words[k]??k
    const grid=add(view,'div',undefined,'grid')
    for(const [title,list] of [[T('原局资源指令','Original budget'),instances.get('control').orders],
      [T('所选方案资源指令','Selected budget'),g.orders],[T('职责指令 · 全局','Role orders · full game'),g.events]]){
      const col=add(grid,'section')
      add(col,'h3',title)
      if(!list.length)add(col,'p',T('无记录','None'))
      for(const [round,op,value,x,y,target] of list){
        const p=add(col,'p')
        add(p,'b',T('第 '+round+' 回合','R'+round))
        const action=list===g.events?'#'+value+(x!=null?' → ('+x+', '+y+')':target!=null?' → #'+target:''):word(value)
        add(p,'span',word(op)+' '+action)
      }
    }
    add(view,'footer',T('69 个固定历史败局 · 每行均打到终局。第二组按实际完成的盾兵补位次数计算。仅列本次对照的九种方案，其他历史分支见研究记录。','69 fixed historical losses · Each row is a finished game. Second pairs count completed guard placements. This view covers nine plans. The archive includes other branches.'))
  }
  by('lang').onclick=()=>{en=!en;draw()}
  map.onchange=draw
  draw()
}
export function render(rows){
  return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>同一局，换一种打法</title><style>
*{box-sizing:border-box}body{max-width:1060px;margin:0 auto;padding:28px 20px 60px;color:#1f342f;background:#f6f6f0;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
header,nav{display:flex;gap:16px;align-items:center;justify-content:space-between}
h1{font-size:clamp(23px,4vw,37px);letter-spacing:-.035em;line-height:1.3;margin:14px 0}
nav{justify-content:start}select,button{background:white;border:1px solid #bccbc1;color:#135b52;padding:7px 13px;border-radius:6px;font:inherit;cursor:pointer}select{min-width:118px}
.scroll{overflow:auto;background:white;border:1px solid #dfe4dc;border-radius:10px}table{border-collapse:collapse;width:100%;white-space:nowrap}
th,td{padding:6px 15px;text-align:right;border-bottom:1px solid #e0e6e2}th{background:#163d34;color:white;padding:10px 15px}
td:first-child,th:first-child{text-align:left}td button{font-weight:600;border:0;background:transparent;padding:4px 0;text-decoration:underline;text-underline-offset:4px}
.win{color:#00734f;font-weight:800}.selected{background:#f9ebc8;box-shadow:inset 4px 0 #cc8e26}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}section{border-top:3px solid #397865}
section p{display:flex;gap:11px;margin:4px 0;border-bottom:1px solid #dce4de;padding-bottom:4px;overflow-wrap:anywhere}
b{color:#6e766d;font-size:13px;white-space:nowrap}footer{margin-top:28px;color:#52675c}
@media(max-width:760px){.grid{grid-template-columns:1fr}body{padding:12px}td,th{padding:5px 10px}}
</style><header><h1 id="title"></h1><button id="lang"></button></header>
<nav><label id="label" for="map"></label><select id="map"></select></nav><main id="view"></main>
<script>(${show.toString()})(${JSON.stringify(rows).replaceAll('<','\\u003c')})</script></html>\n`
}
export function generate(verify=false){
  const {folder,rows}=publish(true)
  assert.equal(digest(rows),read(join(folder,'summary.json')).rows)
  const html=render(rows).replaceAll('\r\n','\n')
  if(!verify&&!existsSync(target))writeFileSync(target,html,{flag:'wx'})
  assert.equal(digest(readFileSync(target,'utf8').replaceAll('\r\n','\n')),digest(html))
  console.log(target,digest(html))
}
if(import.meta.main)generate(process.argv.includes('--verify'))
