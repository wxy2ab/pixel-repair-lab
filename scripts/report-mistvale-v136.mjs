// The offline viewer consumes verified rotations. The historical panels,
// unseen panels and training trajectories never share a denominator.
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {read,path,json,reference,schedule,won,timeout,opp} from './arena-mistvale-v136.mjs'
import {panel} from './report-mistvale-v135.mjs'
import {sha,src,output} from './mistvale-parallel.mjs'
const splits=['fresh','transfer','replay','prior','head','war']

function snapshot(game){
  const {seat,result:r,stats}=game
  const rest=xs=>xs.reduce((n,x,i)=>i===seat?n:n+x,0)
  assert.equal(r.winner===null,timeout(game))
  return {
    result:won(game)?'win':timeout(game)?'timeout':'loss',round:r.rounds,out:r.outAt[seat],
    hp:r.hp[seat],enemy:rest(r.hp),lord:r.lordHP[seat],lords:rest(r.lordHP),
    lost:r.losses[seat],hires:stats.hires,builds:stats.builds,attacks:stats.attacks,items:stats.items
  }
}

export function compare(current,baseline){
  // panel() also checks configs, opening and terrain hashes per matched seat.
  const groups=panel(current,baseline)
  const games=current.map((g,i)=>{
    const {config:c,seat}=g,b=baseline[i]
    return {seed:c.seed,sides:c.sides,seat:seat+1,race:c.races[seat],fog:c.fog,
      mode:c.mode,goal:c.victory,limit:c.townLimits?.actions,
      before:snapshot(b),now:snapshot(g)}
  })
  return {groups,games}
}

function collect(){
  const data={},hashes={},seeds=new Set(),terrain=new Set(),versions=new Set()
  function checked(key,file){
    const a=read(file),m=json(file)
    hashes[file]=sha(src(path(file+'.jsonl')))
    assert.equal(m.sha,hashes[file])
    assert.equal(m.rival,opp(key))
    assert.equal(m.games,a.length)
    assert.equal(m.wins,a.filter(won).length)
    assert.equal(m.timeouts,a.filter(timeout).length)
    assert.equal(m.maps,a.filter(g=>!g.seat).length)
    return a
  }
  for(const key of splits){
    const file=key+'/final'
    const matches=checked(key,file),baseline=checked(key,reference(key))
    const digest=json(file).digest
    assert.match(digest,/^[0-9a-f]{64}$/)
    versions.add(digest)
    const expected=schedule(key)
    assert.equal(matches.length,expected.length)
    for(const [j,row] of matches.entries()){
      const {config,seat,i,openingHash,terrainHash}=row
      assert.deepEqual({config,seat,i},expected[j])
      for(const hash of [openingHash,terrainHash,row.actionsSHA256])assert.match(hash,/^[0-9a-f]{64}$/)
      if(seat){
        assert.equal(openingHash,matches[j-seat].openingHash)
        assert.equal(terrainHash,matches[j-seat].terrainHash)
      }else{
        assert.ok(!seeds.has(config.seed)&&!terrain.has(terrainHash),'Repeated map '+config.seed)
        seeds.add(config.seed)
        terrain.add(terrainHash)
      }
    }
    data[key]=compare(matches,baseline)
  }
  assert.equal(versions.size,1,'Multiple V13.6 models')
  const key='direct/versus135',direct=json(key)
  hashes[key]=sha(src(path(key+'.jsonl')))
  assert.equal(hashes[key],direct.sha)
  assert.equal(direct.rival,'v135')
  assert.ok(versions.has(direct.digest))
  data.direct=direct.report
  data.retry=loadTraining(hashes,'refine/replay-',2)
  assert.equal(data.retry.examples.length,121)
  assert.ok(data.retry.examples.every(x=>x.before.result==='timeout'))
  data.finish=confirmation(hashes)
  return {data,training:loadTraining(hashes),hashes}
}

// V13.6b has its own draw. The two fixed-rival runs are paired with each
// other. The direct run takes its reference solely from its own rotations.
function confirmation(hashes){
  const key='safety/audit'
  const {files,control,direct}=json(key)
  hashes[key]=sha(src(path(key+'.json')))
  assert.equal(control.rival,'v131')
  assert.equal(direct.rival,'v135')
  for(const [name,report] of Object.entries({base:control.base,safe:control.report,direct:direct.report})){
    const id='safety/'+name,meta=files[name]
    hashes[id]=sha(src(path(id+'.jsonl')))
    assert.deepEqual(meta,json(id))
    assert.equal(meta.sha,hashes[id])
    assert.equal(meta.challenger,name==='base'?'v135':'v136b')
    assert.equal(meta.rival,name==='direct'?'v135':'v131')
    assert.equal(meta.maps,144)
    assert.equal(meta.games,432)
    for(const field of ['maps','games','wins','timeouts'])assert.equal(meta[field],report.all[field])
  }
  assert.equal(files.safe.digest,files.direct.digest)
  assert.equal(files.base.digest,files.direct.opponentDigest)
  const groups={}
  for(const [name,pair] of Object.entries(control.paired)){
    const safe=control.report[name],base=control.base[name],head=direct.report[name]
    assert.equal(pair.games,safe.games)
    assert.equal(pair.games,head.games)
    assert.equal(pair.wins,safe.wins)
    assert.equal(pair.previousWins,base.wins)
    groups[name]={base,safe,pair,head}
  }
  return groups
}

const css=`
:root{color-scheme:dark;--page:#091520;--paper:#122633;--line:#314c59;--ink:#eaf5f1;--dim:#adc4cd;--gold:#f2cf8d;--win:#76dfb5;--loss:#ff9a87;--timeout:#eaca8d;--blue:#90c9ed}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse at 40% -230px,#275361,transparent 700px),var(--page);color:var(--ink);font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1100px,93%);margin:auto;padding:24px 0 48px}
h1,h2,h3,p,figure,dl,dd{margin:0}
h1,h2{font:600 clamp(21px,3vw,30px)/1.25 Georgia,"Songti SC",serif;color:#ffe6ba}
h2{font-size:21px}
h3{font-size:16px}
header,footer,.line,.pager,.legend{display:flex;align-items:center;gap:10px}
header div{flex:1}
header img{width:51px}
footer,.line,.pager{justify-content:space-between}
.line,.legend{flex-wrap:wrap}
footer{margin-top:24px;padding-top:12px;border-top:1px solid var(--line)}
section,.gap{margin-top:18px}
p{margin-top:8px}
a,summary,.gold{color:var(--gold)}
.blue{color:var(--blue)}
small,footer,.muted,dt{color:var(--dim);font-size:13px;font-weight:400}
small{display:block}
button,select{font:inherit;min-height:44px;border:1px solid #44616b;background:#122b39;color:var(--ink);border-radius:7px;padding:6px 12px;cursor:pointer}
button:hover:not(:disabled),select:hover{border-color:var(--win)}
button:disabled{opacity:.55;cursor:default}
button[aria-pressed=true]{background:#30444b;color:var(--gold);border-color:var(--gold);box-shadow:inset 0 -2px var(--gold)}
:focus-visible{outline:2px solid var(--win);outline-offset:3px}
nav,.pair,.split,.figures,.filters,.matrix,.stats,.entry{display:grid;gap:10px}
nav{grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}
#views{margin:18px 0 12px;border-bottom:1px solid var(--line);gap:0}
#views button{border-radius:0;border:none;background:none;font-size:17px;font-weight:600;padding:6px}
#views [aria-pressed=true]{background:linear-gradient(transparent,#f6ce8010)}
.filters{grid-template-columns:1fr 1.5fr;gap:20px}
label select{display:block;width:100%;margin-top:4px}
#sizes button{padding:5px}
#sizes b{margin-left:10px;white-space:nowrap}
.panel{border:1px solid var(--line);background:linear-gradient(130deg,#152e3b,var(--paper));border-radius:12px;padding:18px}
.figures{grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px;gap:16px}
.figures>div+div{padding-left:16px;border-left:1px solid var(--line)}
strong{font-size:25px;line-height:1.35}
.figures strong{font-size:clamp(24px,3vw,31px)}
.pair{grid-template-columns:1fr 1fr;gap:14px}
.split{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:14px}
.win{color:var(--win)}
.loss{color:var(--loss)}
.timeout{color:var(--timeout)}
.track{height:16px;display:flex;margin:13px 0 10px;background:#354756;border-radius:5px;overflow:hidden}
.track i{background:currentColor}
.legend{gap:6px 16px}
.legend span:before{display:inline-block;content:'';background:currentColor;width:9px;height:9px;border-radius:2px;margin-right:6px}
.matrix{grid-template-columns:.95fr repeat(3,minmax(0,1fr));gap:6px;align-items:center;margin-top:14px}
.matrix>span{text-align:center;font-size:14px}
.matrix>button{font-weight:600;font-size:19px;padding:4px;background:color-mix(in srgb,currentColor var(--share),var(--page))}
.matrix>button[aria-pressed=true]{background:#324951;color:var(--gold)}
.pager{margin:0 0 10px}
.pager button{min-width:64px}
#caseName{font-size:17px}
.stats{grid-template-columns:1.22fr .95fr .95fr;gap:5px 8px;text-align:right;margin-top:10px}
.stats>span{text-align:left;color:var(--dim)}
.stats>span,.stats>div{border-top:1px solid var(--line);padding-top:5px}
.entry{grid-template-columns:1.35fr .8fr .95fr 1.05fr 1fr;align-items:center;padding:11px 0;gap:12px}
.entry+.entry{border-top:1px solid var(--line)}
.entry>div:not(:first-child){text-align:right}
.entry b{font-size:18px}
.scale{position:relative;height:19px;display:flex;align-items:center}
.scale:before,.scale:after,.scale i,.scale em{content:'';position:absolute;background:currentColor}
.scale:before{width:100%;height:1px;opacity:.36}
.scale:after{height:100%;width:1px;left:50%;opacity:.7}
.scale i{height:4px;border-radius:3px}
.scale em{height:9px;width:9px;transform:translateX(-50%) rotate(45deg);border:1px solid var(--page);z-index:1}
.mobile{display:none}
details{margin-top:16px}
summary{cursor:pointer;min-height:44px;padding:9px 0}
details p{font-size:14px;color:var(--dim)}
@media(max-width:850px){
 .split{grid-template-columns:1fr}
 .entry{grid-template-columns:1fr .9fr 1fr 1fr}
 .entry .scale{display:none}
 .entry.head :nth-child(4){display:none}
 #sizes b{display:block;margin-left:0}
 .filters{grid-template-columns:1fr 1fr}
}
@media(max-width:620px){
 main{padding:14px 0 30px}
 header img{width:36px}
 h1{font-size:clamp(18px,5.6vw,21px)}
 header{gap:6px}
 header button{padding:5px 7px}
 #views button{font-size:15px}
 #views{grid-auto-flow:row;grid-template-columns:repeat(6,1fr)}
 #views button{grid-column:span 2;padding:4px 1px;font-size:14px}
 .panel{padding:12px}
 .pair,.filters{grid-template-columns:1fr;gap:10px}
 nav button{padding:6px 3px;font-size:14px}
 .line{gap:6px}
 .figures{grid-template-columns:1fr 1fr;gap:9px}
 .figures>div+div{padding-left:10px}
 .figures>div:last-child{grid-column:1/-1;border-left:none;padding:8px 0 0;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}
 .figures>div:last-child dd{text-align:right}
 .figures strong{font-size:23px}
 .entry{grid-template-columns:1fr 1fr;gap:6px}
 .entry .scale{display:flex}
 .entry b{font-size:16px}
 .mobile{display:block}
 .entry.head{display:none}
 .entry>div:first-child{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:6px}
 .entry>div:nth-child(2){text-align:left}
 .matrix>span,dt,.muted,small,footer{font-size:12px}
 .stats,.legend{font-size:14px}
 .stats{gap:4px}
 .pager{gap:4px}
 #groups,#lessons{grid-auto-flow:row;grid-template-columns:1fr 1fr}
}
`

function app(data,training,clans,study){
  const $=id=>document.getElementById(id)
  let zh=true,view='flow',pool='fresh',size='all',tab='race',basis='direct'
  let from='timeout',to='win',index=0
  const t=(cn,en)=>zh?cn:en
  const names=()=>({win:t('胜','Win'),loss:t('负','Loss'),timeout:t('超时','Timeout')})
  const race=i=>clans[i][zh?'zh':'en']
  const sides=()=>({all:t('全部','All'),duel:t('双人','Duel'),three:t('三方','3-way'),four:t('四方','4-way')})
  const sidesN={all:0,duel:2,three:3,four:4}
  const opponent=()=>['war','transfer'].includes(pool)?'V12.4':'V13.1'
  const count=v=>t(v.maps+' 张图 · '+v.games+' 局',v.maps+' maps · '+v.games+' games')
  const pct=n=>n.toFixed(1)+'%'
  const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
  const points=n=>sign(n)+t(' 个百分点',' pp')
  const interval=(v,f=sign)=>v?'['+v.map(f).join(', ')+']':t('区间不可估','No interval')
  const tone=v=>v&&v[0]>0?'win':v&&v[1]<0?'loss':''
  const card=(dt,style,value,note)=>'<div><dt>'+dt+'</dt><dd><strong class="'+style+'">'+value+'</strong><small>'+note+'</small></dd></div>'
  const makeButtons=(values,active)=>Object.entries(values).map(([key,label])=>
    '<button value="'+key+'" aria-pressed="'+(key===active)+'">'+label+'</button>').join('')
  const menu=(id,values,selected)=>{$(id).innerHTML=makeButtons(values,selected)}
  const labels=()=>({
    race:[t('种族','Faction'),Object.fromEntries(clans.map((_,i)=>['race'+i,race(i)]))],
    seat:[t('出手座次','Seat'),Object.fromEntries([1,2,3,4].map(i=>['seat'+i,t('第 '+i+' 席','Seat '+i)]))],
    goal:[t('玩法与目标','Mode & goal'),{war:t('战略','War'),city:t('经营','City'),leaders:t('击败领主','Defeat lords'),
      eliminate:t('全歼','Eliminate'),cityEliminate:t('经营 · 全歼','City · eliminate'),warLeaders:t('战略 · 击败领主','War · lords')}],
    rules:[t('迷雾与限制','Fog & limits'),{fog:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),clear:t('无迷雾','No fog'),
      one:t('操作 1 次 · 交易 1 次','1 action · 1 trade'),fogOne:t('全雾 · 各限 1 次','Full fog · 1 action, 1 trade'),
      two:t('操作 2 次 · 交易 1 次','2 actions · 1 trade'),open:t('不限次数','Uncapped'),
      categoryCaps:t('分项限次','Category caps'),sixBuildings:t('目标 6 座建筑','Six buildings')}]
  })
  function header(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 对局复盘','Mistvale · Replay')
    $('subtitle').textContent=view==='finish'?t('V13.6b · 收尾版','V13.6b · Finisher'):t('V13.6 · 离线战报','V13.6 · Offline report')
    $('lang').textContent=t('English','中文')
    $('top').textContent=t('回到顶部 ↑','Back to top ↑')
    $('foot').textContent=t('雾河战记','Mistvale')+' · '+(view==='finish'?'V13.6b':'V13.6')
    menu('views',{flow:t('超时复盘','Timeouts'),match:t('同席对比','Matchups'),direct:t('新旧交手','Head-to-head'),
      search:t('搜索战例','Search'),retry:t('超时重试','Retry timeouts'),finish:t('收尾版','Finisher')},view)
    $('results').hidden=!['flow','match'].includes(view)
    $('training').hidden=!['search','retry'].includes(view)
    $('direct').hidden=view!=='direct'
    $('finish').hidden=view!=='finish'
    $('transitions').hidden=view!=='flow'
    $('comparison').hidden=view!=='match'
    $('views').setAttribute('aria-label',t('战报视图','Report view'))
  }
  function overview(groups){
    const n=groups[size].all,rival=opponent()
    const mapsets={fresh:t('新图 · 对战 V13.1','New · vs V13.1'),transfer:t('新图 · 对战 V12.4','New · vs V12.4'),
      replay:t('历史 · 原超时组 · V13.1','History · original set · V13.1'),
      prior:t('历史 · V13.5 新图组 · V13.1','History · V13.5 test · V13.1'),
      head:t('历史 · 交锋组 · V13.1','History · head-to-head · V13.1'),
      war:t('历史 · 迁移组 · V12.4','History · transfer · V12.4')}
    $('selectLabel').textContent=t('地图组与对手','Map set and rival')
    $('pool').innerHTML=Object.entries(mapsets).map(([key,v])=>'<option value="'+key+'">'+v+'</option>').join('')
    $('pool').value=pool
    $('countLabel').textContent=t('参赛方数 · 按钮显示 V13.6 胜率','Armies · buttons show V13.6 win rates')
    menu('sizes',Object.fromEntries(Object.entries(sides()).map(([k,label])=>[k,label+'<b>'+pct(groups[k].all.rate)+'</b>'])),size)
    $('headline').textContent=mapsets[pool]+' · '+sides()[size]
    $('sample').textContent=count(n)
    $('totals').innerHTML=card('V13.6 · '+n.wins+'/'+n.games+t(' 胜',' wins'),'gold',pct(n.rate),'95% '+interval(n.ci,pct))+
      card('V13.5 · '+n.prevWins+'/'+n.games+t(' 胜',' wins'),'blue',pct(n.previous),
        t('超时 ','Timeouts ')+n.prevTimeouts+' → '+n.timeouts)+
      card(t('相对 V13.5','vs V13.5'),tone(n.changeCI),points(n.change),'95% '+interval(n.changeCI))
    $('lead').textContent=t('每局 V13.6 控制一方，其余各方由 '+rival+' 分别指挥。V13.5 在相同开局、相同座位另打一局。',
      'V13.6 plays one seat against independent '+rival+' opponents. V13.5 plays the identical opening and seat separately.')
    $('method').textContent=t('如何看胜率和差值','How to read these results')
    $('scope').textContent=t('胜率按总局数计算，包含所有超时。多人战中，某一方可能在其余各方超时之前已经出局。新图、历史回归、训练搜索分开统计。评测只覆盖单层大地图的战略和经营模式。',
      'Rates include all timeouts. A seat may already be out when other armies run out of turns. New maps, historical replays and training searches are separate. Evaluations cover large single-layer war and city maps.')
    $('matchNote').textContent=t('对手同席胜率来自轮换后的对局。取对手在同图同座、使用相同种族时的平均胜率，再按 V13.6 场次加权。多人混战中，所有对手合计可能赢得更多。',
      'Each opponent rate averages games in which the opponent controlled the same seat and faction on the same map. Weights follow V13.6 games. In free-for-alls the combined opponents can win more games.')
    $('statsNote').textContent=t('95% 区间按参赛方数分层，以地图为单位重采样 4,000 次。同图换座一起抽取。少于 6 张地图或上下界相同时不显示区间。子组未做多重比较校正。',
      '95% intervals use 4,000 bootstrap samples stratified by army count, resampling maps with all seat rotations. Intervals with fewer than six maps or identical bounds are omitted. Subgroups have no multiple-comparison correction.')
  }
  function transitions(sample,v,reset){
    const labels=names(),old=sample.filter(x=>x.before.result==='timeout')
    const count=(rows,k)=>rows.filter(x=>x.now.result===k).length
    const bar=(items,k)=>items.length?100*count(items,k)/items.length:0
    const keys=Object.keys(labels)
    $('flowTitle').textContent=t('原有 '+old.length+' 场超时的结果','Outcomes of '+old.length+' former timeouts')
    $('strip').innerHTML=keys.map(k=>'<i class="'+k+'" style="width:'+bar(old,k)+'%"></i>').join('')
    $('legend').innerHTML=keys.map(k=>'<span class="'+k+'">'+labels[k]+' <b>'+count(old,k)+'</b> · '+
      (old.length?pct(bar(old,k)):'—')+'</span>').join('')
    const extra=source=>sample.filter(x=>x.before.result===source&&x.now.result==='timeout').length
    $('flowNotes').textContent=t(
      '新增超时 '+(extra('win')+extra('loss'))+' 场，来自原来的 '+extra('win')+' 胜、'+extra('loss')+' 负。全部对局中，新赢 '+v.gained+' 场，丢掉原来的 '+v.lost+' 场胜利。',
      (extra('win')+extra('loss'))+' new timeouts came from '+extra('win')+' wins and '+extra('loss')+' losses. Across all games, V13.6 gained '+v.gained+' wins and lost '+v.lost+' previous wins.')
    $('matrixNote').textContent=t('行是 V13.5，列是 V13.6。点按数字逐局查看。','Rows show V13.5 and columns V13.6. Select a count to inspect games.')
    if(reset||!sample.some(x=>x.before.result===from&&x.now.result===to)){
      from=old.length?'timeout':sample[0].before.result
      to=keys.find(k=>sample.some(x=>x.before.result===from&&x.now.result===k))
      index=0
    }
    const heading='<small>13.5 ↓<br>13.6 →</small>'+keys.map(k=>'<span class="'+k+'">'+labels[k]+'</span>').join('')
    $('matrix').innerHTML=heading+['timeout','win','loss'].map(a=>{
      const set=sample.filter(x=>x.before.result===a)
      return '<span>'+labels[a]+'<small>'+set.length+'</small></span>'+keys.map(b=>{
        const num=count(set,b),text=labels[a]+' → '+labels[b]+' · '+num
        return '<button class="'+b+'" value="'+a+'-'+b+'" title="'+text+'" aria-label="'+text+'" '+
          'aria-pressed="'+(a===from&&b===to)+'" style="--share:'+Math.round(4+.18*bar(set,b))+'%" '+(num?'':'disabled')+'>'+num+'</button>'
      }).join('')
    }).join('')
    inspect(sample)
  }
  function inspect(sample){
    const matches=sample.filter(x=>x.before.result===from&&x.now.result===to)
    if(index>=matches.length)index=0
    const x=matches[index],g=labels(),a=g.goal[1],b=g.rules[1]
    $('counter').textContent=(index+1)+' / '+matches.length
    $('back').disabled=index===0
    $('next').disabled=index+1===matches.length
    $('back').textContent=t('上一局','Previous')
    $('next').textContent=t('下一局','Next')
    $('caseName').textContent=race(x.race)+' · '+g.seat[1]['seat'+x.seat]
    $('seed').textContent=t('地图种子 ','Seed ')+x.seed
    $('scenario').textContent=[sides()[Object.keys(sidesN).find(k=>sidesN[k]===x.sides)],a[x.mode],a[x.goal],
      b[({off:'clear',partial:'partial',all:'fog'})[x.fog]],b[({1:'one',2:'two',3:'categoryCaps'})[x.limit]||'open']].join(' · ')
    const row=(label,f)=>'<span>'+label+'</span><div>'+f(x.before)+'</div><div>'+f(x.now)+'</div>'
    $('caseStats').innerHTML='<span></span><div>V13.5</div><div>V13.6</div>'+
      row(t('结果','Result'),r=>'<b class="'+r.result+'">'+names()[r.result]+'</b>')+
      row(t('终局回合','Last round'),r=>r.round)+row(t('出局回合','Eliminated'),r=>r.out??'—')+
      row(t('生命','Total HP'),r=>r.hp+' / '+r.enemy)+row(t('领主生命','Lord HP'),r=>r.lord+' / '+r.lords)+
      row(t('招募 / 阵亡','Hires / lost'),r=>r.hires+' / '+r.lost)+
      row(t('建设 / 普攻','Builds / attacks'),r=>r.builds+' / '+r.attacks)
    $('inspectNote').textContent=t('生命按终局的己方 / 其余各方合计显示，仅用于赛后复盘。','Final HP shows own / other armies combined. These totals are for post-game review only.')
  }
  function match(groups){
    const all=groups[size],v=all.all,table=labels(),rival=opponent()
    const direct=basis==='direct',ref=direct?rival+t(' 同席',' matched'):'V13.5'
    $('groupsTitle').textContent=t('同图同座 · 分组胜率','Matched openings · win rates')
    $('matched').innerHTML=card('V13.6','gold',pct(v.rate),count(v))+
      card(rival+t(' 同席',' matched'),'blue',pct(v.matched),t('按座位加权','Seat weighted'))+
      card(t('相对 '+rival,'vs '+rival),tone(v.gapCI),points(v.gap),'95% '+interval(v.gapCI))
    menu('basis',{direct:t('同席对手 ','Matched ')+rival,previous:t('上一版 V13.5','Prior V13.5')},basis)
    menu('groups',Object.fromEntries(Object.entries(table).map(([k,d])=>[k,d[0]])),tab)
    const titles=[table[tab][0],'V13.6',ref,'−100　0　+100',t('差值 · 95% 区间','Gap · 95% CI')]
    const metric=(name,val,style,note)=>'<div class="'+style+'"><small class="mobile">'+name+'</small><b>'+pct(val)+'</b><small>'+note+'</small></div>'
    const row=(label,x)=>{
      const delta=direct?x.gap:x.change,ci=direct?x.gapCI:x.changeCI
      const line=ci?'<i style="left:'+(50+ci[0]/2)+'%;width:'+((ci[1]-ci[0])/2)+'%"></i>':''
      return '<div class="entry"><div><b>'+label+'</b><small>'+count(x)+'</small></div>'+
        metric('V13.6',x.rate,'gold',x.wins+'/'+x.games)+
        metric(ref,direct?x.matched:x.previous,'blue',direct?t('同席加权','Seat weighted'):x.prevWins+'/'+x.games)+
        '<div class="scale '+tone(ci)+'" aria-hidden="true">'+line+'<em style="left:'+(50+delta/2)+'%"></em></div>'+
        '<div class="'+tone(ci)+'"><b>'+points(delta)+'</b><small>'+interval(ci)+'</small></div></div>'
    }
    $('chart').innerHTML='<div class="entry head muted">'+titles.map(title=>'<div>'+title+'</div>').join('')+'</div>'+
      Object.entries(table[tab][1]).filter(([k])=>all[k]).map(([k,name])=>row(name,all[k])).join('')
    $('chartNote').textContent=t('菱形显示 V13.6 相对所选参照的胜率差，横线为 95% 区间。零在中间，左右端相差各 100 个百分点。区间包含零时，不能确定哪一方更强。',
      'Diamonds show V13.6 minus the reference in percentage points. Bars show 95% intervals on a −100 to +100 scale. Intervals containing zero do not establish an advantage.')
    const focus=(name,x)=>'<div class="panel"><div class="line"><h3>'+name+'</h3><strong>'+pct(x.rate)+'</strong></div>'+
      '<p>V13.5 → V13.6 · '+x.prevWins+' → '+x.wins+' / '+x.games+t(' 胜',' wins')+'</p><small>'+
      t('超时 ','Timeouts ')+x.prevTimeouts+' → '+x.timeouts+' · '+rival+t(' 同席 ',' matched ')+pct(x.matched)+'</small>'+
      '<small>'+t('相对 V13.5 ','vs V13.5 ')+points(x.change)+' · 95% '+interval(x.changeCI)+'</small></div>'
    $('focus').innerHTML=focus(race(4)+' · '+sides().four,groups.four.race4)+focus(race(1)+' · '+sides().duel,groups.duel.race1)
    $('focusTitle').textContent=t('当前地图组 · 固定参赛方数','Selected map set · fixed army counts')
  }
  const sample=()=>data[pool].games.filter(x=>!sidesN[size]||x.sides===sidesN[size])
  const lesson=study({$,t,race,training,menu,card,makeButtons})
  const retry=study({$,t,race,training:data.retry,retry:true,card,makeButtons})
  let duelSize='all'
  function direct(){
    const v=data.direct[duelSize]
    $('direct').innerHTML='<div class="panel"><div class="line"><h2>V13.6 × V13.5</h2><small>'+count(v)+'</small></div>'+
      '<p>'+t('独立交手。V13.6 控制一席，V13.5 指挥其他各席，彼此独立。这里直接比较同图同座的胜率，不使用旧版对第三方的成绩。',
        'One V13.6 seat faces independent V13.5 opponents. Both rates come from these direct encounters on the same seats and maps.')+'</p>'+
      '<nav class="gap" id="duelSizes">'+makeButtons(sides(),duelSize)+'</nav>'+
      '<dl class="figures" id="directTotals">'+card('V13.6','gold',pct(v.rate),'95% '+interval(v.rateCI,pct))+
      card('V13.5 '+t('同席','matched'),'blue',pct(v.matchedRate),t('按座位加权','Seat weighted'))+
      card(t('胜率差','Gap'),tone(v.gapCI),points(v.gapPP),'95% '+interval(v.gapCI))+'</dl>'+
      '<div class="track">'+['win','loss','timeout'].map((k,i)=>'<i class="'+k+'" style="width:'+100*[v.wins,v.losses,v.timeouts][i]/v.games+'%"></i>').join('')+'</div>'+
      '<div class="legend" id="directResults"><span class="win">V13.6 '+t('胜','wins')+' <b>'+v.wins+'</b></span>'+
      '<span class="loss">'+t('任一对手胜','Any rival wins')+' <b>'+v.losses+'</b></span>'+
      '<span class="timeout">'+t('超时','Timeouts')+' <b>'+v.timeouts+'</b></span></div></div>'+
      '<p class="muted">'+t('轮换每个座位，先求 V13.5 在该座位的平均胜率，再按 V13.6 场次加权。胜率包含超时。95% 区间按参赛方数分层，以地图为单位重采样 4,000 次。',
        'Every seat rotates. V13.5 rates are averaged for each seat and weighted by V13.6 games. Rates include timeouts. 95% intervals resample maps 4,000 times by army count.')+'</p>'
    $('duelSizes').onclick=e=>{
      const b=e.target.closest('button')
      if(b){duelSize=b.value;direct()}
    }
  }
  let subset='all'
  function finish(){
    const {safe,base,pair,head}=data.finish[subset]
    const names=labels()
    const choices={...sides(),tide4:race(4)+' · '+sides().four,dusk2:race(1)+' · '+sides().duel,
      ...names.race[1],...names.rules[1],...names.goal[1]}
    const options=Object.entries(choices).filter(([key])=>data.finish[key]).map(([key,label])=>
      '<option value="'+key+'">'+label+'</option>').join('')
    const cardRate=(label,x,style)=>card(label,style,pct(x.rate),x.wins+'/'+x.games+t(' 胜',' wins')+' · 95% '+interval(x.rateCI,pct))
    const gap=v=>card(t('胜率差','Win rate gap'),tone(v.gapCI),points(v.gapPP),'95% '+interval(v.gapCI))
    $('finish').innerHTML='<div class="line"><h2>'+t('V13.6b 收尾版 · 独立验证','V13.6b Finisher · Independent test')+'</h2>'+
      '<small id="finishCount">'+count(safe)+'</small></div>'+
      '<p>'+t('收尾版使用新一批 144 张地图，每组轮换座位共 432 局。两项测试共用这批地图，分别计算。复盘版 V13.6 的原始成绩保留在前面各栏。',
        'V13.6b uses a new set of 144 maps with 432 seat rotations per run. Both tests use these maps and are scored separately. The V13.6 Replay results remain in their original tabs.')+'</p>'+
      '<label><small class="gap">'+t('筛选两项测试的对局','Filter both tests')+'</small><select id="finishGroup">'+options+'</select></label>'+
      '<section class="panel"><h3>'+t('固定对手 · 分别对战 V13.1','Fixed rival · separate games against V13.1')+'</h3>'+
      '<p class="muted">'+t('在相同开局与座位，分别由收尾版和围城版挑战 V13.1。每局其余各席均由 V13.1 指挥。',
        'V13.6b and V13.5 separately play the same seats and openings. V13.1 controls all remaining seats in both runs.')+'</p>'+
      '<dl class="figures" id="finishControl">'+cardRate('V13.6b',safe,'gold')+cardRate('V13.5',base,'blue')+gap(pair)+'</dl>'+
      '<p id="finishChanges">'+t('相对 V13.5，新赢 '+pair.gained+' 场，丢掉 '+pair.lost+' 场胜利。超时 '+base.timeouts+' → '+safe.timeouts+' 场。',
        'Compared with V13.5, '+pair.gained+' wins gained and '+pair.lost+' lost. Timeouts '+base.timeouts+' → '+safe.timeouts+'.')+'</p></section>'+
      '<section class="panel"><h3>'+t('直接交手 · V13.6b 对 V13.5','Direct encounter · V13.6b vs V13.5')+'</h3>'+
      '<p class="muted">'+t('V13.6b 控制一席，其余各席均由 V13.5 独立指挥。对手同席胜率来自本次交手中 V13.5 指挥相同座位、相同种族的对局。',
        'V13.6b plays one seat against independent V13.5 opponents. The matched rate uses only V13.5 games in this direct test on identical seats and factions.')+'</p>'+
      '<dl class="figures" id="finishDirect">'+cardRate('V13.6b',head,'gold')+
      card('V13.5 '+t('同席','matched'),'blue',pct(head.matchedRate),t('按出手座位加权','Seat weighted'))+gap(head)+'</dl>'+
      '<div class="legend gap" id="finishResults"><span class="win">V13.6b '+t('胜','wins')+' <b>'+head.wins+'</b></span>'+
      '<span class="loss">'+t('任一对手胜','Any rival wins')+' <b>'+head.losses+'</b></span>'+
      '<span class="timeout">'+t('超时','Timeouts')+' <b>'+head.timeouts+'</b></span></div></section>'+
      '<p class="muted">'+t('胜率分母包含超时。95% 区间按参赛方数分层，对地图重采样 4,000 次。差值区间包含零时，尚不能判断胜率高低。各分组并非独立。',
        'Rates include timeouts. Intervals use 4,000 map bootstrap samples stratified by army count. A 95% gap interval containing zero does not establish an advantage. Subgroups overlap.')+'</p>'
    $('finishGroup').value=subset
    $('finishGroup').onchange=e=>{subset=e.target.value;finish();$('finishGroup').focus({preventScroll:true})}
  }
  function paint(reset=false){
    header()
    if(view==='finish'){finish();return}
    if(view==='direct'){direct();return}
    if(view==='retry'){retry();return}
    if(view==='search'){lesson();return}
    const g=data[pool].groups
    overview(g)
    if(view==='match')match(g)
    else transitions(sample(),g[size].all,reset)
  }
  $('lang').onclick=()=>{zh=!zh;paint()}
  $('pool').onchange=e=>{pool=e.target.value;index=0;paint(true)}
  for(const id of ['groups','basis','sizes','views','matrix'])$(id).onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(id==='views')view=b.value
    if(id==='sizes')size=b.value
    if(id==='groups')tab=b.value
    if(id==='basis')basis=b.value
    if(id==='matrix'){[from,to]=b.value.split('-');index=0}
    paint(id==='sizes')
    $(id).querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  $('next').onclick=()=>{index++;inspect(sample())}
  $('back').onclick=()=>{index--;inspect(sample())}
  paint(true)
}

function loadTraining(hashes,prefix='search/camp-',passes){
  const cases=new Map(),rounds=[]
  for(let batch=1;passes?batch<=passes:batch===1||existsSync(path(prefix+batch+'.jsonl'));batch++){
    const key=prefix+batch
    hashes[key]=sha(src(path(key+'.jsonl')))
    const meta=json(key)
    assert.equal(hashes[key],meta.sha)
    if(prefix==='refine/replay-'){
      assert.equal(meta.training,false)
      assert.equal(meta.diagnostic,true)
      assert.equal(meta.source['../q-v135/replay/final'],hashes['../q-v135/replay/final'])
    }
    const seen=new Set()
    for(const x of read(key)){
      const id=x.config.seed+'/'+x.seat
      assert.ok(!seen.has(id))
      seen.add(id)
      const old=cases.get(id)
      if(old){
        assert.deepEqual(x.config,old.config)
        assert.deepEqual(x.initial,old.initial)
        assert.deepEqual(x.attempts.slice(0,old.attempts.length),old.attempts)
      }
      cases.set(id,x)
    }
    const values=[...cases.values()]
    assert.equal(values.length,meta.games)
    assert.equal(values.reduce((a,x)=>a+x.attempts.length,0),meta.attempts)
    assert.equal(values.filter(x=>x.best.winner===x.seat).length,meta.wins)
    rounds.push({n:batch,tries:values.reduce((a,x)=>a+x.attempts.length,0),wins:values.filter(x=>x.best.winner===x.seat).length})
  }
  return searchCases([...cases.values()],rounds)
}

export function searchCases(cases,rounds){
  const examples=cases.map(({config:c,seat,initial,best,attempts,plan})=>{
    const row=x=>({result:x.winner===seat?'win':x.reason==='timeout'?'timeout':'loss',
      rounds:x.rounds,hp:x.hp[seat],rivals:x.hp.reduce((a,b)=>a+b,0)-x.hp[seat]})
    const pick=({start,length,arm})=>({start,length,arm})
    return {seed:c.seed,sides:c.sides,seat:seat+1,race:c.races[seat],before:row(initial),now:row(best),
      attempts:attempts.length,accepted:attempts.filter(a=>a.accepted).map(a=>({...pick(a),pass:a.pass,outcome:row(a.result)})),plan:plan.map(pick)}
  })
  return {examples,rounds}
}

function study({$,t,race,training,card,makeButtons,retry=false}){
  const {examples,rounds}=training
  const won=examples.filter(x=>x.now.result==='win')
  const groups={
    timeout:won.filter(x=>x.before.result==='timeout'),
    loss:won.filter(x=>x.before.result==='loss'),
    hold:examples.filter(x=>x.attempts&&x.now.result!=='win'),
    all:examples
  }
  let tag=Object.keys(groups).find(k=>groups[k].length),page=0
  const count=examples.reduce((a,x)=>a+x.attempts,0)
  const old=examples.filter(x=>x.before.result==='win').length
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  function paint(){
    const labels={timeout:t('超时转胜','Timeout → win'),loss:t('转败为胜','Loss → win'),hold:t('搜索后未胜','Searched, no win'),all:t('全部','All')}
    const choices=Object.fromEntries(Object.entries(groups).filter(([,v])=>v.length).map(([k,v])=>[k,labels[k]+' · '+v.length]))
    const rows=groups[tag],x=rows[page]
    const outcome={win:t('胜','Won'),loss:t('负','Lost'),timeout:t('超时','Timeout')}
    const result=(label,r)=>'<div class="panel"><div class="line"><h3>'+label+'</h3><strong class="'+r.result+'">'+outcome[r.result]+'</strong></div>'+
      '<p>'+t('终局回合 ','Final round ')+r.rounds+'</p><small>'+t('生命 · 己方 / 对手 ','Final HP · own / rivals ')+r.hp+' / '+r.rivals+'</small></div>'
    const arms={column:t('纵队增援','Reinforce'),fund:t('筹集资金','Raise funds'),drill:t('进攻军令','Charge'),
      ward:t('防守军令','Hold fast'),burst:t('集火领主','Focus fire'),flank:t('侧翼包抄','Flank'),
      storm:t('强攻','Storm'),raid:t('突袭','Raid'),wave:t('协同推进','Advance together')}
    const steps=items=>items.map(a=>'<li>'+t('第 '+a.start+' 回合起，持续 '+a.length+' 回合','From round '+a.start+' for '+a.length+' rounds')+
      ' · <b>'+esc(arms[a.arm]??a.arm)+'</b>'+(a.outcome?'<small>'+t('第 '+a.pass+' 批','Batch '+a.pass)+' · '+
      outcome[a.outcome.result]+t(' · 终局回合 ',' · Last round ')+a.outcome.rounds+' · HP '+a.outcome.hp+' / '+a.outcome.rivals+'</small>':'')+'</li>').join('')
    const title=retry?t('超时重试 · 离线诊断','Retry timeouts · offline diagnosis'):t('离线搜索 · 训练战例','Offline search · training games')
    const note=retry?t('仅复盘 V13.5 对 V13.1 的 121 场历史超时。可以回到中途尝试多个方案并查看终局。这批重试不参与训练，也不能代表 V13.6 实战胜率。',
      'Only the 121 historical V13.5 timeouts against V13.1 are retried. Search can inspect multiple outcomes. These diagnostic retries are excluded from training and do not measure V13.6 performance.'):
      t('搜索可以反复回到同一开局或中途局面，并查看不同方案的终局。这里展示搜索过程，不能当作模型首次对局的胜率。',
        'Search can revisit positions and inspect final outcomes. These are training examples. They do not measure first-play performance.')
    $('training').innerHTML='<div class="panel"><h2>'+title+'</h2><p>'+note+'</p>'+
      '<dl class="figures" id="searchTotals">'+card(t('尝试分支','Branches tried'),'gold',count,examples.length+t(' 局',' games'))+
      card(t('超时转胜','Timeout → win'),'win',groups.timeout.length,t('原超时 ','Original timeouts ')+examples.filter(x=>x.before.result==='timeout').length)+
      (retry?card(t('仍超时','Still timed out'),'timeout',examples.filter(x=>x.now.result==='timeout').length,
        t('转负 ','Became losses ')+examples.filter(x=>x.now.result==='loss').length):
        card(t('转败为胜','Loss → win'),'win',groups.loss.length,t('原负 ','Original losses ')+examples.filter(x=>x.before.result==='loss').length))+'</dl>'+
      '<p class="muted">'+t('累计搜索 · 初始胜场 ','Cumulative search · initial wins ')+old+
      rounds.map(r=>' → '+t('第 '+r.n+' 批 ','Batch '+r.n+' · ')+r.wins+t(' 胜，尝试 ',' wins, ')+r.tries+t(' 次',' tries')).join('')+'</p></div>'+
      '<nav id="lessons" class="gap">'+makeButtons(choices,tag)+'</nav>'+
      '<div class="panel gap"><div class="pager"><button id="prevCase">'+t('上一局','Previous')+'</button><b id="which">'+(page+1)+' / '+rows.length+
      '</b><button id="nextCase">'+t('下一局','Next')+'</button></div><div class="line"><h3>'+race(x.race)+
      t(' · '+x.sides+' 方 · 第 '+x.seat+' 席',' · '+x.sides+'-way · seat '+x.seat)+'</h3><small id="lessonSeed">'+t('地图种子 ','Seed ')+x.seed+'</small></div>'+
      '<div class="pair gap">'+result(t('初始基准','Initial'),x.before)+result(t('搜索后最佳','Best found'),x.now)+'</div>'+
      '<p>'+t('尝试 '+x.attempts+' 条分支，刷新最佳结果 '+x.accepted.length+' 次。',x.attempts+' branches tried, '+x.accepted.length+' improvements.')+'</p>'+
      (x.accepted.length?'<details><summary>'+t('查看历次改进','Review improvements')+'</summary><small>'+
        t('同一批内，多个分支可以依次刷新最佳结果，最终只保留该批最优分支。','Several branches may improve a batch’s best result. Only the best branch in each batch is kept.')+
        '</small><ol>'+steps(x.accepted)+'</ol></details>':'')+
      '<h3 class="gap">'+t('最终方案','Final plan')+'</h3>'+(x.plan.length?'<ol>'+steps(x.plan)+'</ol>':'<p>'+t('保留初始方案','Original plan retained')+'</p>')+'</div>'
    $('prevCase').disabled=page===0
    $('nextCase').disabled=page+1>=rows.length
    $('prevCase').onclick=()=>{page--;paint()}
    $('nextCase').onclick=()=>{page++;paint()}
    $('lessons').onclick=e=>{
      const b=e.target.closest('button')
      if(b){tag=b.value;page=0;paint()}
    }
  }
  return paint
}

export function page({data,training,hashes}){
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  const payload=JSON.stringify([data,training,globalThis.MV.clans.map(c=>c.name)]).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="data-sha256" content="${sha(JSON.stringify(hashes))}">
<title>雾河战记 · 对局复盘</title><style>${css}</style></head>
<body><main id="start">
<header><img alt="" src="data:image/svg+xml;base64,${crest}"><div><h1 id="title"></h1><small id="subtitle"></small></div><button id="lang"></button></header>
<nav id="views"></nav>
<div id="results">
<div class="filters"><label><small id="selectLabel"></small><select id="pool"></select></label>
 <div><small id="countLabel"></small><nav id="sizes"></nav></div></div>
<section class="panel">
 <div class="line"><h2 id="headline"></h2><small id="sample"></small></div>
 <dl class="figures" id="totals"></dl><p class="muted" id="lead"></p>
</section>
<section id="transitions"><div class="split">
 <div class="panel"><h2 id="flowTitle"></h2><div id="strip" class="track"></div><div id="legend" class="legend"></div>
  <p id="flowNotes"></p><div class="matrix" id="matrix"></div><p class="muted" id="matrixNote"></p></div>
 <div class="panel"><div class="pager"><button id="back"></button><b id="counter"></b><button id="next"></button></div>
  <div class="line"><h3 id="caseName"></h3><small id="seed"></small></div><small id="scenario"></small>
  <div id="caseStats" class="stats" aria-live="polite"></div><p class="muted" id="inspectNote"></p></div>
</div></section>
<section id="comparison" hidden>
 <div class="panel"><h2 id="groupsTitle"></h2><dl id="matched" class="figures"></dl></div>
 <nav id="basis" class="gap"></nav><nav id="groups" class="gap"></nav>
 <div id="chart" class="panel gap"></div><p id="chartNote" class="muted"></p>
 <h3 id="focusTitle" class="gap"></h3><div id="focus" class="pair gap"></div>
</section>
<details><summary id="method"></summary><p id="scope"></p><p id="matchNote"></p><p id="statsNote"></p></details>
</div>
<section id="direct" hidden></section>
<section id="finish" hidden></section>
<section id="training" hidden></section>
<footer><span id="foot"></span><a id="top" href="#start"></a></footer>
</main><script>(${app.toString()})(...${payload},${study.toString()})</script></body></html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...extra]=process.argv.slice(2)
  assert.ok(['--write','--verify'].includes(mode)&&!extra.length,'Use --write or --verify')
  const html=page(collect())
  output(new URL('../release/Mistvale-V13.6.html',import.meta.url),html)
  console.log('Mistvale-V13.6.html',sha(html))
}
