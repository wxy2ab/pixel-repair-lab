import {around,cities,cityName,edge,hostile,level,pop,regular,tr} from './core.js'
import {payroll,willing} from './politics-shared.js'
import {objectives} from './realm.js'
import {locality,unitTitle} from './locality.js'
import {batchLimit,canTrain,draftLimit,fee,homePower,intelligence,nextSlot} from './war-camp.js'
import {estimate,unitStats} from './war-tables.js'
import {selectTroops} from './war-ai.js'

const staying=c=>regular(c)-(c.march?.n||0)
const secure=c=>c.wall>=30&&c.order>=50&&staying(c)>=60

// war-ui resets a selection when the city, month or player changes. Supply a
// complete, independent selection so revisiting Army never inherits a march.
function selection(s,c,patch){
  return {city:c.id,month:s.month,fid:s.player,from:c.id,to:around(s,c.id)[0]?.id,
    kind:'spear',proposal:'',retireKind:'reserve',retire:Math.min(10,c.reserve),
    train:Math.floor(Math.min(40,c.reserve,batchLimit(c))/10)*10,recruit:Math.min(40,draftLimit(c)),
    mission:'assault',lead:true,units:null,first:'',declare:false,...patch}
}

function fronts(s,home,focus,defense){
  const list=[],id=s.player
  for(const c of home)for(const d of around(s,c.id)){
    if(d.owner===id||s.blocked.includes(edge(c.id,d.id).edge))continue
    const war=hostile(s,id,d.owner)
    if(!war&&['truce','alliance','endorse','commerce','passage'].some(k=>willing(s,id,d.owner,k)))continue
    // Only the public troop band or a current report. Never fall back to
    // counting troops directly on an older save without an opening count.
    const scan=s.intel[id]?.[d.id]
    const fresh=scan?.owner===d.owner&&scan.month>=s.month-1
    const info=fresh||Number.isInteger(d.openingArmy)?intelligence(s,d):{label:'—',estimate:0}
    const danger=info.estimate-homePower(c)
    const rank=(war?10000:0)+(c.id===focus.id?500:0)+
      (defense||war?(c.seat?800:0)+danger:(d.seat?500:0)+(d.owner.startsWith('N')?600:0)-info.estimate)
    list.push({c,d,war,info,danger,rank})
  }
  return list.sort((a,b)=>b.rank-a.rank)[0]
}

function muster(s,c,budget,urgent){
  const t=(a,b)=>tr(s,a,b),name=cityName(s,c.id)
  const base={city:c.id,tab:'army'}
  if(!level(c,'barracks'))return {...base,id:'war-barracks',tab:'build',local:{building:'barracks'},
    title:t('恢复兵营','Restore the barracks'),
    why:t(name+'当前有 0 个常设编训槽，不能补充实兵。',name+' has 0 active training slots and cannot train regulars.'),
    how:t('在营造中查看兵营，先修复受损设施。','Inspect Barracks in Build and repair damage first.')}
  if(c.training.length&&(!nextSlot(c)||c.reserve<10)){
    const count=c.training.reduce((v,b)=>v+b.n,0)
    return {...base,id:'war-training',
      title:t('查验在训兵力','Check trainees'),
      why:t(name+'有 '+count+' 人在训，本月不能参战。',count+' trainees in '+name+' cannot fight this month.'),
      how:t('查看兵营的编训队列和剩余月份。若训练暂停，在营造中修复所需设施。','Check remaining months in Army → Training. Repair any missing facilities in Build.')}
  }
  const native=locality(c).unit
  // Trainees are unavailable as militia. Keep a reserve in threatened towns.
  const room=Math.floor(Math.min(40,batchLimit(c),c.reserve-(urgent?20:0))/10)*10
  if(nextSlot(c)&&!c.penalty&&room>=10){
    for(const kind of new Set([native,'spear','bow'])){
      if(!canTrain(c,kind))continue
      for(let n=room;n>=10;n-=10){
        const cost=fee(c,kind,n)
        if(cost.cash>budget||['wood','iron','horse'].some(k=>cost[k]>c[k]))continue
        const label=kind===native?unitTitle(s,c):unitStats[kind][s.lang]
        return {...base,id:'war-train',local:selection(s,c,{kind,train:n}),order:{type:'war.train',city:c.id,kind,n},
          title:t('编训'+label,'Train '+label),
          why:t(name+'有 '+c.reserve+' 名预备，花 '+cost.cash+' 文编训 '+n+' 人，需 '+cost.months+' 个月。',
            'With '+c.reserve+' reserves in '+name+', training '+n+' costs '+cost.cash+' coins and takes '+cost.months+' mo.'),
          how:t('兵营 → 编训，选'+label+' '+n+' 人。受训期间不能守城，余下 '+(c.reserve-n)+' 名预备。',
            'In Army → Training select '+n+' '+label+'. Only the remaining '+(c.reserve-n)+' reserves can defend as militia.')}
      }
    }
  }
  const n=Math.min(30,draftLimit(c),Math.floor(budget/4))
  if(c.reserve<30&&!c.recruits&&n>=10&&!c.penalty){
    return {...base,id:'war-draft',local:selection(s,c,{recruit:n}),title:t('补充预备','Replenish reserves'),
      why:t(name+'只有 '+c.reserve+' 名预备，新征 '+n+' 人下月才能编训。',name+' has '+c.reserve+' reserves. The '+n+' new recruits can train next month.'),
      how:t('兵营 → 征召与复员，先核对闲役，再考虑征 '+n+' 户。抽调农户会减产。',
        'Check free labor before drafting '+n+' in Army → Recruitment. Taking farmers reduces harvests.')}
  }
  return {...base,id:'war-hold',title:t('核对留守兵力','Review the garrison'),
    why:t(name+'按已拟军令留守 '+staying(c)+' 名实兵，预备另有 '+c.reserve+' 人。',
      name+' will retain '+staying(c)+' regulars and '+c.reserve+' reserves under current orders.'),
    how:t('查看兵营军籍和伤兵回营时间，郡治留足 60 实兵后再调人。','Check Army for available units and wounded returns. Leave 60 regulars at each county seat.')}
}

// Transfers arrive through the ordinary movement phase. Show the player a
// possible source only. Never preselect units or issue a dispatch order.
function relief(s,c,need){
  const room=[900,1200,1600,2000][level(c,'housing')]-pop(c)
  const donors=around(s,c.id).filter(d=>d.owner===s.player&&!d.march&&
    !s.blocked.includes(edge(c.id,d.id).edge)&&d.grain>=3*pop(d)&&
    !around(s,d.id).some(a=>hostile(s,s.player,a.owner)))
  const d=donors.sort((a,b)=>regular(b)-regular(a))[0]
  if(!d)return
  const n=Math.min(need,room,regular(d)-80,Math.floor(c.grain/2)-pop(c),60)
  if(n<=0)return
  const target=cityName(s,c.id),source=cityName(s,d.id)
  return {id:'war-relief',city:d.id,tab:'march',local:selection(s,d,{to:c.id}),
    title:tr(s,'从'+source+'调防','Reinforce from '+source),
    why:tr(s,target+'留守 '+staying(c)+' 名实兵，'+source+'调来 '+n+' 人后仍能留 '+(regular(d)-n)+' 人。',
      target+' will keep '+staying(c)+' regulars, and '+source+' can send '+n+' while retaining '+(regular(d)-n)+'.'),
    how:tr(s,'出征选'+target+'，点清空后手填 '+n+' 人调防。到达后由'+target+'供粮。',
      'Choose '+target+' in March. Clear the roster and select '+n+' for transfer. '+target+' supplies them on arrival.')}
}

export function warAdvice(s,city,mode='military'){
  if(s.phase!=='plan')return []
  const home=cities(s,s.player).filter(c=>pop(c)>0)
  if(!home.length)return []
  const focus=home.find(c=>c.id===city?.id)||home[0], defense=mode==='defense'
  const t=(a,b)=>tr(s,a,b),name=c=>cityName(s,c.id),out=[]
  const goal=objectives(s).find(v=>v.id==='military')
  const cash=s.factions[s.player].cash,pay=payroll(s,s.player)
  const hungry=home.filter(c=>c.grain<2*pop(c)).sort((a,b)=>a.grain/pop(a)-b.grain/pop(b))[0]
  const seats=home.filter(c=>c.seat),weak=seats.find(c=>!secure(c))
  const front=fronts(s,home,focus,defense)
  const c=weak||front?.c||focus
  let budget=hungry?0:Math.max(0,cash-2*pay)
  if(cash<2*pay)out.push({id:'war-pay',city:c.id,tab:'plan',title:t('先保粮饷','Reserve payroll'),
    why:t('国库 '+cash+' 文，军饷与官俸每月 '+pay+' 文，现钱不足两个月。',
      'The treasury holds '+cash+' coins against '+pay+' monthly payroll, less than two months.'),
    how:t('在核签政令中核对支出，必要时撤回新征或工程。留足粮饷再扩军。','Review Orders and undo drafts or projects if needed. Cover payroll before expanding.')})
  if(hungry)out.push({id:'war-grain',city:hungry.id,tab:'city',title:t('先补军粮','Secure supplies'),
    why:t(name(hungry)+'存粮 '+hungry.grain+'，军民每月足食需 '+pop(hungry)+'，出兵还要带行粮。',
      name(hungry)+' stores '+hungry.grain+' grain against '+pop(hungry)+' monthly needs, before march rations.'),
    how:t('在民政查看十二月粮账，点商路调粮。补足两个月存粮前暂缓出兵。','Check the 12-month outlook in City and use Ship grain. Wait for two months of food before marching.')})
  if(weak?.march&&staying(weak)<60)out.push({id:'war-recall',city:c.id,tab:'plan',title:t('收回过量调兵','Reduce the dispatch'),
    why:t(name(c)+'出动 '+c.march.n+' 人后仅留 '+staying(c)+' 实兵，郡治要有 60 人才能稳固。',
      name(c)+' would have '+staying(c)+' regulars after sending '+c.march.n+'. A secure seat needs 60.'),
    how:t('在核签政令撤回该军令。重排出征时点「留 60 人」。','Undo the dispatch in Orders. Use Keep 60 in March when replanning.')})
  else if(weak?.wall<30)out.push({id:'war-wall',city:c.id,tab:'build',local:{building:'wall'},title:t('整修城防','Fortify the seat'),
    why:t(name(c)+'城防 '+c.wall+'，距稳固郡治还差 '+(30-c.wall)+' 点。',name(c)+' has '+c.wall+' integrity, '+(30-c.wall)+' short of a secure seat.'),
    how:t('营造 → 整修城防，每次完工恢复 20 点。已有工程时先看工期。','Choose Fortify in Build. Each completion restores 20. Check the current project first.')})
  else if(weak?.order<50)out.push({id:'war-order',city:c.id,tab:'city',title:t('恢复郡治治安','Restore public order'),
    why:t(name(c)+'治安 '+c.order+'，低于稳固郡治所需的 50。',name(c)+' has '+c.order+' order. A secure seat needs 50.'),
    how:t('民政中核对治安目标。粮饷允许时选轻税和足食，下月复查。','Check the order target in City. If affordable, choose Low Tax and Full rations, then review next month.')})
  const urgent=defense||front?.war
  if(!hungry&&cash>=2*pay&&(!weak||!c.march)&&(urgent||weak)&&out.length<2){
    const help=relief(s,c,(urgent?160:60)-staying(c))
    if(help)out.push(help)
  }
  if(front&&out.length<3){
    const {c:from,d,war,info,danger}=front
    const local=selection(s,from,{to:d.id})
    const pending=from.scout===d.id
    const scout=!info.month&&!from.scout&&budget>=20
    const n=Math.min(300,regular(from)-60)
    const force=war&&!defense&&info.month&&!pending&&!from.march&&!weak&&!hungry&&cash>=2*pay&&
      n>=20&&from.grain>=2*pop(from)+n?selectTroops(from,d,n):null
    const attack=force&&estimate(force,true)
    const ready=force&&attack>=info.estimate*1.2&&(!d.wall||Object.keys(force).some(k=>force[k]&&unitStats[k].breach))
    const reason=ready?t(name(from)+'留守 60 人后，出征军力 '+attack+'，'+name(d)+'上次侦得守备军力 '+info.estimate+'。',
      'Keeping 60 at '+name(from)+' leaves '+attack+' attack power against '+name(d)+'’s last reported defense of '+info.estimate+'.'):
      t((war?'正在交战，':'')+name(from)+'守城军力 '+homePower(from)+'，'+name(d)+(info.month?'上次侦得':'估计')+'守备军力 '+(info.label==='—'?'未知':info.estimate)+'。',
        (war?'At war. ':'')+name(from)+' defense is '+homePower(from)+' against '+name(d)+'’s '+(info.month?'reported':'estimated')+' defense of '+(info.label==='—'?'unknown':info.estimate)+'.')
    let how
    if(pending)how=t('斥候已派往'+name(d)+'。下月在出征页查看报告，先别重复调兵。','A scout is headed to '+name(d)+'. Check March next month before sending troops.')
    else if(scout)how=t('出征 → 目的地选'+name(d)+'，点侦察，花 20 文。下月再看驻兵，侦察无需宣战。',
      'In March choose '+name(d)+' and Scout for 20 coins. Review next month. Scouting needs no declaration.')
    else if(ready)how=t('出征选'+name(d)+'，点「留 60 人」，核对 '+n+' 行粮和破门兵种。军报可能已变，是否攻城由你决定。',
      'Choose '+name(d)+' in March, use Keep 60 and check '+n+' rations and breach troops. Decide whether to attack after reviewing the report.')
    else if(urgent||danger>0||hungry||cash<2*pay)how=t('核对出兵后守城军力，保留守军。必要时从相邻直辖城调防，敌方守备不等于来袭兵力。',
      'Check remaining defense before marching. Transfer troops from a friendly neighbor if needed. Enemy defense is not an incoming army.')
    else how=t('在出征页对照出征军力和军报。有城门要带枪兵或器械，先核对外交关系，勿贸然宣战。',
      'Compare attack power with the report in March. Bring spears or engines for gates. Check pacts before considering war.')
    const note={id:scout?'war-scout':ready?'war-target':'war-front',city:from.id,tab:'march',local,why:reason,how,
      title:scout?t('侦察'+name(d),'Scout '+name(d)):ready?t('评估进攻'+name(d),'Assess '+name(d)):t('复核'+name(from)+'边防','Review '+name(from)+' border')}
    if(scout){note.order={type:'war.scout',city:from.id,to:d.id};budget-=20}
    if(weak&&staying(c)<60&&!out.length&&cash>=2*pay&&!hungry)out.push(muster(s,c,budget,true))
    out.push(note)
  }
  if(out.length<3&&!hungry&&cash>=2*pay&&!out.some(x=>x.tab==='army')&&
    (staying(c)<(defense?160:240)||weak||!out.length))out.push(muster(s,c,budget,!!weak||urgent))
  if(out.length<2)out.push({id:'war-goal',city:c.id,tab:'goal',title:t('核对军事进度','Check military progress'),
    why:t('现有 '+home.length+' 城，按留守兵力有 '+seats.filter(secure).length+' 座稳固郡治。',
      'You control '+home.length+' cities, with '+seats.filter(secure).length+' seats secure under planned garrisons.'),
    how:t('霸业中核对'+goal.target_b+'城和'+goal.target_c+'座稳固郡治，需连续保持'+goal.streak+'个月。',
      'Check Goals. Hold '+goal.target_b+' cities and '+goal.target_c+' secure seats for '+goal.streak+' consecutive months.')})
  return out
}
