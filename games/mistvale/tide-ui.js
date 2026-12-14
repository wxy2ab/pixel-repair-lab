// Shared objective panel and detailed chart annotations in both languages.
;(() => {
  'use strict'
  const M=globalThis.MV
  function tideSummary(s,T,L){
    const t=s.tide,labels=T(
      ['救回幸存者','合闸','接力送信','拆除冲船','核清海图','连续守潮','点灯入台','送还真钟','三港交货','重燃航标','撤离船队','平息黑潮'],
      ['Survivors','Sluice watches','Relay','Ships dismantled','Charts verified','Dike defense','Lamp code','Return the bell','Shipments','Beacons','Evacuated','End the flood'])
    const n=s.chapter,{current,required}=M.progress(s)
    const check=i=>M.tideDone(s,i)?'✓':'○'
    const flags=ii=>ii.map(i=>['①','②','③','④'][i]+check(i)).join('  ')
    const active=s.units.find(u=>u.id===t.carrier)
    const burned=()=>s.units.filter(u=>u.hp>1&&M.tideGlare(s,u)).length
    const name=active?L(M.stats(active).name):''
    const detail=[
      ()=>t.boats.map((v,i)=>['①','②'][i]+(v<0?'✓':v?T('→ ③','→ 3'):T('待救','wait'))).join(' · '),
      ()=>flags([0,1,2])+T(' · 涨潮结算',' · High tide'),
      ()=>[T('去①取密信','Collect at 1'),name+T(' → ② 交接',' → 2 relay'),name+T(' → ③ 送达',' → 3 deliver'),T('已送达','Delivered')][t.letter],
      ()=>T('敌舰 ','Enemy ')+t.ships[1]+'/15 · '+flags([0,1,2]),
      ()=>T('证据 ','Proof ')+flags([0,1])+T(' 闸村 ',' Gates ')+flags([2,3]),
      ()=>T('主城 ','City ')+M.capitalLevel(s,0)+'/3 · '+flags([0,1,2])+T(' · 涨潮',' · High'),
      ()=>flags([0,1,2,3])+(t.lights===15?' → ⑤':''),
      ()=>T('锚地','Anchor')+check(0)+' · '+(active?name+' → ③':T('去②取钟','Recover at 2')),
      ()=>t.cargo.map((v,i)=>['①','②','③'][i]+v+'/3').join(' · '),
      ()=>burned()?T('镜灼预警 ','Burn risk ')+burned()+T(' 队 · 点此定位',' teams · Locate'):
        T('蓄光 ','Stored ')+flags([0,1])+T(' 接收 ',' Sent ')+flags([2,3]),
      ()=>{const r=Math.max(4,s.round+s.round%2)
        return T('遇险 ','Lost ')+t.missed+'/3 · '+T('第 '+r+' 轮 ','Round '+r+' ')+flags(M.tideDocks(r))},
      ()=>flags([0,1])+' · '+(M.bellDamage(s)?
        T('水面及桥上钟震 −','Water & bridge shock −')+M.bellDamage(s):
        M.tideDone(s,2)?T('乌铎已败','Udor defeated'):T('乌铎防护 ','Armor ')+M.tideArmor(s)+'%')
    ][n]()
    return `<span class="objective-stack"><strong>${labels[n]} <b>${current}/${required}</b></strong><small>${detail}</small></span>`
  }
  function tideHint(s,i,T,L){
    const t=s.tide,post=M.mapOf(s).landmarks[i],held=s.villages[M.villageKey(post)]===0
    const fort=()=>M.explored?.(s,post)===false?'?':M.fortLevel(s,post)
    const flag=held?T('我方','Ours'):T('未控制','Not held')
    switch(s.chapter){
      case 0:return i===2?(s.units.some(u=>!u.side&&M.tideCover(u)&&!M.distance(u,M.mapOf(s).landmarks[2]))?
        T('邻格可下船','Adjacent landing'):T('驻守可接应','Post an escort')):t.boats[i]===-1?T('已获救','Safe'):t.boats[i]?T('运送中','Aboard'):T('停格接人','Collect here')
      case 1:return i===2?T('需驻军','Garrison'):flag
      case 2:return i===t.letter?T('下一站','Next'):''
      case 3:return flag
      case 4:return i<2?'→ '+['③','④'][i]:flag+' · '+T('对应','Link ')+['①','②'][i-2]
      case 5:return flag+' · '+T('守备 ','Defense ')+fort()+'/2'
      case 6:return i===4?T('全亮后进入','Enter when lit'):M.tideDone(s,i)?T('已亮 · 林间伏击','Lit · Reed watch'):T('借火或合力点灯','Strike or light in pairs')
      case 7:return i===0?flag:i===1?T('停格取钟','Take bell'):T('携钟抵达','Bring bell')
      case 8:{
        const [k,n]=M.tideCargo[i]
        return flag+' · '+(i===2?T('涨潮 ','High '):T('退潮 ','Low '))+L(M.ecoResourceNames[k])+' ×'+n+' · '+t.cargo[i]+'/3'
      }
      case 9:return i<2?T('退潮 → ','Low → ')+['③','④'][i]:T('涨潮接收 ','High tide ← ')+['①','②'][i-2]
      case 10:return flag+' · '+['4/8/12','4/6/8/10/12','6/10'][i]
      case 11:return i===2?T('叛军首领','Rebel lord'):flag+' · '+(i?T('涨潮','High'):T('退潮','Low'))+' · '+T('守备 ','Defense ')+fort()
    }
  }
  function tideTrack({s,T,L,btn,icon}){
    const t=s.tide
    const ids=t.boats??[t.carrier]
    const links=ids.map((id,i)=>{
      const u=s.units.find(v=>v.id===id)
      return u?btn('dispatch:'+id,icon('target')+(t.boats?['①','②'][i]:'')+T('定位 ','Locate ')+L(M.stats(u).name)):''
    }).join('')
    const risks=s.chapter===9?s.units.filter(u=>u.hp>1&&M.tideGlare(s,u)).map(u=>
      btn('dispatch:'+u.id,icon('target')+L(M.stats(u).name)+T(' 镜灼 −',' Burn −')+Math.min(u.hp-1,M.tideGlare(s,u)))).join(''):''
    return links+risks+'<p>'+L(M.mapOf(s).goal)+'</p>'
  }
  Object.assign(M,{tideSummary,tideHint,tideTrack})
})()
