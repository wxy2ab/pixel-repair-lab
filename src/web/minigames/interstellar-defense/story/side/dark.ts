// What is said in the two errands and the two trials of this people.
import { t } from '../../types'
import type { Script } from '../types'

export const DARK_SIDE: readonly Script[] = [
  // ---- 62: lost property ---------------------------------------------------------------------------
  { n: 62, about: t('两台旧设备被登记成废料，陨岩族说它们早就是山的一部分。', 'Two old machines are listed as scrap, and the Meteor Kin say they have long been part of the mountain.'),
    brief: [
      { who: 'lingqi', say: t('返工单二号。地点：回收场。设备两台，状态：停机。', 'Rework order two. Place: salvage yard. Two machines. Status: idle.'), look: { spot: 'yard' } },
      { who: 'lingqi', say: t('分类一栏写着「废料」。字迹比这张单子新。', 'Under “category” it says “scrap”. The writing is newer than the form.'), look: { spot: 'machine0' } },
      { who: 'shanya', say: t('它们刚才还会走路。后来坐下不动了，就算我们这边的石头。', 'They were still walking just now. Then they sat down and kept still, so they count as stones of ours.'), look: 'foe' },
      { who: 'lingqi', say: t('占住回收场才能接通工具，每台四十秒。中断时进度保留。', 'Tools need the yard. Forty seconds each. If interrupted, progress is kept.'), look: { spot: 'yard' } },
      { who: 'lingqi', say: t('全部修好后叫拖车，十五秒到场。损毁任何一台，工单作废。', 'Once both are done, call the carrier. It takes fifteen seconds. If either machine is lost, the order is void.'), look: { spot: 'machine1' } },
      { who: 'shanya', say: t('我们会派人来接。它们坐久了，怕冷。', 'We are sending somebody to fetch them. They have been sitting for so long, they feel the cold.'), mood: 'warm' },
    ],
    calls: [
      { id: 'yard', when: { on: 'task', id: 'yard' }, lines: [{ who: 'lingqi', say: t('回收场已接通。开始维修。', 'Yard connected. Repairs begin.'), look: { spot: 'yard' } }] },
      { id: 'claim', when: { on: 'task', id: 'claim' }, lines: [{ who: 'shanya', say: t('接亲戚的人出发了，还带了毯子。', 'The ones who fetch our cousins have set out. They are bringing blankets.'), look: 'foe' }] },
      { id: 'cut', when: { on: 'task', id: 'cut' }, lines: [{ who: 'lingqi', say: t('供电中断。进度已保存。', 'Power lost. Progress saved.'), mood: 'worried', look: { spot: 'yard' } }] },
      { id: 'fixed', when: { on: 'task', id: 'fixed' }, must: true, lines: [{ who: 'lingqi', say: t('一台恢复运转。它的第一句话是问几点了。', 'One machine is running. The first thing it asked was the time.'), mood: 'warm' }] },
      { id: 'rumble', when: { on: 'task', id: 'rumble' }, must: true, lines: [{ who: 'lingqi', say: t('地面震动，幅度上升。来源：滚过来的。', 'Ground vibration, rising. Source: rolling this way.'), mood: 'worried', look: 'foe' }] },
      { id: 'loading', when: { on: 'task', id: 'loading' }, must: true, lines: [{ who: 'lingqi', say: t('拖车已出发。装车期间，请勿触碰设备。', 'The carrier is on its way. Please do not touch the equipment while it is loaded.'), look: { spot: 'machine0' } }] },
      { id: 'hit', when: { on: 'task', id: 'hit' }, lines: [{ who: 'lingqi', say: t('设备受损。它说不疼。没有可以登记的栏目。', 'Equipment damaged. It says it does not hurt. There is no column for that.'), mood: 'worried' }] },
    ],
    lost: {
      core: [{ who: 'lingqi', say: t('核心停机。两台设备还在回收场等。', 'Core offline. Two machines are still waiting in the yard.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：派往回收场的人数，不要超过留守的人数。', 'Suggestion: send no more to the yard than stay behind.') }],
      machine: [{ who: 'lingqi', say: t('损毁一台，工单作废。残骸还是温的。', 'One machine lost. The order is void. The wreck is still warm.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：早点占住回收场并加固。先修外壳更薄的那台。', 'Suggestion: take the yard early and strengthen it. Repair the one with the thinner hull first.') }],
      late: [{ who: 'lingqi', say: t('剩余时间少于所需工时。工单未完成。', 'Less time left than the work takes. The order is not finished.'), mood: 'grave' }, { who: 'lingqi', say: t('回收场每晚一分钟到手，工期就晚一分钟。', 'Every minute the yard comes later, the work is done a minute later.') }],
      any: [{ who: 'lingqi', say: t('工单未完成。单子暂不归档。', 'The order is not finished. It will not be filed yet.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'lingqi', say: t('两台设备已装车，漆面完好。其中一台坚持坐副驾。', 'Both machines are loaded, paint intact. One of them insists on the front seat.'), mood: 'glad' }, { who: 'shanya', say: t('那我们刚才坐在旁边的那些年，算谁的？', 'And the years we just spent sitting next to them, whose are those?') }] },
      { mark: { k: 'task', id: 'cut' }, lines: [{ who: 'lingqi', say: t('维修中断过，工单仍然完成。两台设备已装车。', 'Repairs were interrupted. The order is complete all the same. Both machines are loaded.'), mood: 'glad' }, { who: 'shanya', say: t('毯子送给它们吧，路上风大。', 'Let them keep the blankets. It is windy on the road.'), mood: 'warm' }] },
      { lines: [{ who: 'lingqi', say: t('两台设备已装车。工单完成。', 'Both machines are loaded. The order is complete.'), mood: 'glad' }, { who: 'shanya', say: t('毯子送给它们吧，路上风大。', 'Let them keep the blankets. It is windy on the road.'), mood: 'warm' }] },
    ],
    page: { item: t('一张返工单，「废料」被人改成了「遗失物」', 'A rework order on which somebody has changed “scrap” to “lost property”'), note: t('改动人：不明。笔迹：不属于检修队。手册规定，涂改过的单子一律作废。本机把它归了档。遗失物要等人来认领，等待期间，现场不得断电。', 'Changed by: unknown. Handwriting: not from the repair crew. According to the manual, an altered form is void. This unit has filed it. Lost property waits for somebody to claim it. While it waits, the power must stay on.') } },

  // ---- 63: equipment in use ------------------------------------------------------------------------
  { n: 63, about: t('光辉族要收回一座旧灯塔，零七把它登记成了在用设备。', 'The Radiants want an old lighthouse back, and Zero-Seven has entered it as equipment in use.'),
    brief: [
      { who: 'xianzhao', say: t('这座灯塔是当年借出去的，拆了抵账，手续很清楚。', 'This lighthouse was on loan. We take it apart and settle the account. The papers are in order.'), look: 'foe' },
      { who: 'lingqi', say: t('灯泡温度四十一度，设备在用。禁止拆除。', 'Bulb temperature forty-one degrees. Equipment in use. Do not dismantle.'), look: { spot: 'tower' } },
      { who: 'lingqi', say: t('要登记在用设备，需附两份雷达检测报告。监听节点可以出具。', 'Equipment in use needs two radar reports. A listening node can issue them.') },
      { who: 'lingqi', say: t('报告只能一份接一份做，灯塔在三分三十秒内必须站着。', 'The reports are done one after the other. The lighthouse has to stand for three minutes and thirty seconds.'), look: { spot: 'tower' } },
      { who: 'xianzhao', say: t('梯子和扳手都带来了。你们忙，我们自己拆。', 'We have brought ladders and spanners. Do not get up, we will do it ourselves.'), mood: 'amused' },
      { who: 'lingqi', say: t('备注：手册里没有「保护」这个项目。正在绘制表格。', 'Remark: the manual has no entry for “protection”. A form is being drawn up.') },
    ],
    calls: [
      { id: 'wave', when: { on: 'task', id: 'wave' }, lines: [{ who: 'xianzhao', say: t('收账队到了。请让一让，别碰着梯子。', 'The collectors are here. Please step aside, and mind the ladder.'), look: 'foe' }] },
      { id: 'study', when: { on: 'task', id: 'study' }, must: true, lines: [{ who: 'lingqi', say: t('第一份报告：灯塔每六秒转一圈，一千年没有误差。', 'First report: the light goes round every six seconds. No deviation in a thousand years.'), look: { spot: 'tower' } }] },
      { id: 'second', when: { on: 'task', id: 'study', n: 2 }, must: true, lines: [{ who: 'lingqi', say: t('第二份报告：灯泡是新换的。有人一直在换。', 'Second report: the bulb is new. Somebody has been changing it all along.'), mood: 'warm' }] },
      { id: 'half', when: { on: 'task', id: 'half' }, must: true, lines: [{ who: 'lingqi', say: t('外壁剩余不足一半。灯正常。', 'Less than half of the outer wall is left. Lamp: normal.'), mood: 'worried', look: { spot: 'tower' } }] },
    ],
    lost: {
      core: [{ who: 'lingqi', say: t('核心停机。灯塔仍在用，已无人登记。', 'Core offline. The lighthouse is in use, and nobody is left to register it.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：报告可以分开做，中间留些晶矿给兵营。', 'Suggestion: the reports need not follow at once. Leave some crystals for the camps in between.') }],
      lighthouse: [{ who: 'lingqi', say: t('灯塔已拆除。它转完了最后一圈。', 'The lighthouse has been dismantled. It finished its last round.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：战线推到灯塔前面，梯子就够不着它。', 'Suggestion: once the front is ahead of the lighthouse, no ladder reaches it.') }],
      studies: [{ who: 'lingqi', say: t('灯塔还在，两份报告来不及做完。登记失败。', 'The lighthouse is standing, but there is no time left for two reports. Registration failed.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：两分钟以内建好监听节点。报告合计三十四秒起。', 'Suggestion: have a listening node within two minutes. Two reports take thirty-four seconds at least.') }],
      any: [{ who: 'lingqi', say: t('登记失败。表格保留，格子还空着。', 'Registration failed. The form will be kept. Its boxes are still empty.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'lingqi', say: t('登记完成。灯塔一座，在用，外观良好。', 'Registration complete. One lighthouse, in use, in good condition.'), mood: 'glad' }, { who: 'xianzhao', say: t('在用的东西不能收。这一条我们也有，梯子我带回去。', 'What is in use cannot be collected. We have that rule as well. I am taking the ladders home.'), mood: 'amused' }] },
      { mark: { k: 'task', id: 'half' }, lines: [{ who: 'lingqi', say: t('登记完成。灯塔半座，在用。', 'Registration complete. Half a lighthouse, in use.'), mood: 'glad' }, { who: 'xianzhao', say: t('在用的东西不能收。拆下来的砖，我们给你砌回去。', 'What is in use cannot be collected. We will put the bricks back where they were.'), mood: 'warm' }] },
      { lines: [{ who: 'lingqi', say: t('登记完成。灯塔一座，在用。', 'Registration complete. One lighthouse, in use.'), mood: 'glad' }, { who: 'xianzhao', say: t('在用的东西不能收。这一条我们也有。', 'What is in use cannot be collected. We have that rule as well.') }] },
    ],
    page: { item: t('第一份设备保护单，零七签字', 'The first equipment protection form, signed by Zero-Seven'), note: t('保护对象：旧灯塔一座。保护理由：手册没有这一栏，填的是「它还亮着」。检测时发现塔底有一根旧电线，一路通到守门人的门牌后面。用途待查。', 'Protected item: one old lighthouse. Reason: the manual has no such box. Entered: “it is still burning”. The tests found an old wire under the tower that runs all the way to the back of the keepers’ door plate. Purpose to be determined.') } },

  // ---- 72: a loan form -----------------------------------------------------------------------------
  { n: 72, about: t('零七第一次借人干活，决定照光辉族的规矩填单子。', 'Zero-Seven borrows workers for the first time and decides to fill in a form, as the Radiants do.'),
    brief: [
      { who: 'xianzhao', say: t('借东西要写借条。这个道理，我讲了一千年。', 'Whoever borrows something signs for it. I have been saying so for a thousand years.'), look: 'foe' },
      { who: 'lingqi', say: t('收到。借用单已印好，存放在路边的监听节点。', 'Understood. Loan forms are printed and kept in the listening node by the road.'), look: { spot: 'radar' } },
      { who: 'lingqi', say: t('计划：借两种不同的人员，每次几秒，用毕归还。', 'Plan: borrow two different kinds of staff, a few seconds each, and return them after use.') },
      { who: 'lingqi', say: t('骇入机在夜行车库换班。没练过的，只借得动轻装的。', 'Hijackers come from the night garage. Without a drill they only manage light troops.') },
      { who: 'xianzhao', say: t('我们先来的都是剑舞者。棱镜辇在后面，很贵。', 'Those of us who come first are all blade dancers. The prism chariots follow. They are expensive.'), mood: 'amused', look: 'foe' },
      { who: 'lingqi', say: t('时限三分三十秒。监听节点如果倒塌，单据全部作废。', 'Time limit three minutes and thirty seconds. If the listening node falls, all forms are void.'), look: { spot: 'radar' } },
    ],
    calls: [
      { id: 'loan', when: { on: 'task', id: 'loan' }, must: true, lines: [{ who: 'lingqi', say: t('借用一名。归还时间：几秒后。', 'One borrowed. To be returned in some seconds.') }, { who: 'xianzhao', say: t('字写工整一点。', 'Write a little more neatly.'), mood: 'amused' }] },
      { id: 'helped', when: { on: 'task', id: 'helped' }, lines: [{ who: 'lingqi', say: t('借来的人帮了忙。单子上没有「谢谢」，已手写补上。', 'The borrowed one was a help. The form has no “thank you”. It has been added by hand.'), mood: 'warm' }] },
      { id: 'drill', when: { on: 'learned', id: 'drill-hacker-2' }, lines: [{ who: 'lingqi', say: t('训练完成。现在连棱镜辇也借得动。', 'Drill complete. Prism chariots can be borrowed now as well.'), mood: 'glad' }] },
      { id: 'chariots', when: { on: 'task', id: 'wave', n: 3 }, lines: [{ who: 'xianzhao', say: t('棱镜辇上路了。要借的话，记得关窗。', 'The prism chariots are on the road. If you borrow one, remember to shut the window.'), mood: 'amused', look: 'foe' }] },
      { id: 'archers', when: { on: 'task', id: 'wave', n: 4 }, lines: [{ who: 'xianzhao', say: t('晶弓手也来了。都是轻装，看你们的单子够不够。', 'The archers are coming too, all of them light. Let us see if you have enough forms.'), look: 'foe' }] },
      { id: 'second', when: { on: 'task', id: 'kind', n: 2 }, must: true, lines: [{ who: 'lingqi', say: t('第二种登记完毕。两份单子，格式一致。', 'The second kind is registered. Two forms, same format.'), mood: 'glad' }] },
    ],
    lost: {
      core: [{ who: 'lingqi', say: t('核心停机。借用窗口已关闭。', 'Core offline. The loan counter is closed.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：骇入机不擅长守门，请配射钉机。', 'Suggestion: hijackers are poor doorkeepers. Give them nailers.') }],
      radar: [{ who: 'lingqi', say: t('监听节点没有了。借用单无法核对，全部作废。', 'The listening node is gone. The loan forms cannot be checked and are void.'), mood: 'grave' }, { who: 'lingqi', say: t('它就在路边，战线退到那里之前要有人挡住。', 'It stands by the road. Somebody has to stop them before the front gets back to it.') }],
      late: [{ who: 'lingqi', say: t('时限已到，借到的不足两种。', 'Time is up. Fewer than two kinds were borrowed.'), mood: 'grave' }, { who: 'lingqi', say: t('同一种人借几次，也只算一种。练两级，就借得动棱镜辇。', 'The same kind counts only once, however often. With two drills, prism chariots can be borrowed.') }],
      any: [{ who: 'lingqi', say: t('借用未完成。空白单子还有很多。', 'The loan was not completed. There are plenty of blank forms.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'lingqi', say: t('两份单子填完。借来的那位帮忙打倒了一个同事，双方都很尴尬。', 'Both forms are complete. The borrowed one helped to knock down a colleague. It was awkward for both.'), mood: 'warm' }, { who: 'xianzhao', say: t('我看过单子。格式正确，连标点都对。', 'I have looked at the forms. Correct, down to the punctuation.'), mood: 'amused' }] },
      { lines: [{ who: 'lingqi', say: t('两种人员登记完毕，到时间自动归还。单据齐全。', 'Two kinds are registered and go home when their time is up. The forms are complete.'), mood: 'glad' }, { who: 'xianzhao', say: t('我看过单子。格式正确。', 'I have looked at the forms. They are correct.') }] },
    ],
    page: { item: t('一张借用单，归还时间已经填好', 'A loan form with the time of return filled in'), note: t('借用：两种人员。归还：当场。弦照核对后，在角上画了一个小小的太阳，手册里查不到它的意思。空白单子多印了一百份，有几份被风吹到陨石带里去了。', 'Borrowed: two kinds of staff. Returned: on the spot. Xianzhao checked it and drew a small sun in the corner. The manual does not say what that means. A hundred blank forms have been printed. The wind has carried a few of them into the meteor belt.') } },

  // ---- 73: set down gently -------------------------------------------------------------------------
  { n: 73, about: t('三个大块头闭着眼睛往家走，检修区的地基撑不住它们。', 'Three big ones are walking home with their eyes shut, and the floor of the service area will not bear them.'),
    brief: [
      { who: 'shanya', say: t('有三个大个子还没睡醒，正闭着眼睛往家走。', 'Three of the big ones are not awake yet. They are walking home with their eyes shut.'), look: 'foe' },
      { who: 'lingqi', say: t('路线穿过检修区。地基承重不足，警戒线以内不得进入。', 'Their route crosses the service area. The floor will not bear them. No entry beyond the warning line.'), mood: 'worried', look: { spot: 'line' } },
      { who: 'shanya', say: t('喊没用，它们听不见。陪着它们走的那些，倒是会还手。', 'No use shouting, they do not hear. The ones who walk with them do hit back, though.') },
      { who: 'lingqi', say: t('作业顺序：先停稳，再抬走。静滞场可以让巨像停下。', 'Procedure: stop first, then lift. A stasis field can hold even a giant.') },
      { who: 'lingqi', say: t('作业时长四分钟。三个里至少接住两个。', 'Working time four minutes. At least two of the three have to be caught.'), look: { spot: 'line' } },
      { who: 'shanya', say: t('轻一点。最大的那个怕痒。', 'Be gentle. The biggest one is ticklish.'), mood: 'warm' },
    ],
    calls: [
      { id: 'first', when: { on: 'task', id: 'heavy' }, must: true, lines: [{ who: 'shanya', say: t('第一个来了，棘晶兽。背上的刺别摸。', 'Here is the first one, a thornback. Do not touch the spikes.'), look: 'foe' }] },
      { id: 'second', when: { on: 'task', id: 'heavy', n: 2 }, lines: [{ who: 'shanya', say: t('第二个是火山兽，睡着了还在冒烟。', 'The second one is a volcano beast. It smokes in its sleep.'), look: 'foe' }] },
      { id: 'third', when: { on: 'task', id: 'heavy', n: 3 }, must: true, lines: [{ who: 'shanya', say: t('最大的也起来了。它梦见自己在散步。', 'The biggest one is up as well. It is dreaming of a walk.'), mood: 'worried', look: 'foe' }] },
      { id: 'held', when: { on: 'task', id: 'held' }, lines: [{ who: 'lingqi', say: t('目标已停稳。第一步完成。', 'Target at rest. Step one complete.'), mood: 'glad' }] },
      { id: 'beaten', when: { on: 'task', id: 'beaten' }, lines: [{ who: 'lingqi', say: t('放倒一个，底下垫了三层缓冲垫。', 'One is down. There are three layers of padding under it.') }, { who: 'shanya', say: t('它翻了个身，接着睡了。', 'It turned over and went on sleeping.'), mood: 'warm' }] },
      { id: 'over', when: { on: 'task', id: 'over' }, must: true, lines: [{ who: 'lingqi', say: t('一个越过警戒线。地面下沉四厘米。', 'One has crossed the line. The floor has sunk by four centimetres.'), mood: 'grave', look: { spot: 'line' } }] },
    ],
    lost: {
      core: [{ who: 'lingqi', say: t('核心停机。陪它们走的那些，一个也没睡着。', 'Core offline. The ones who walk with them were all wide awake.'), mood: 'grave' }, { who: 'lingqi', say: t('建议：重装不还手，先处理跟着它们的人。', 'Suggestion: the heavies do not hit back. See to whoever walks with them first.') }],
      line: [{ who: 'lingqi', say: t('两个越过警戒线。检修区塌了一角。', 'Two have crossed the line. A corner of the service area has caved in.'), mood: 'grave' }, { who: 'lingqi', say: t('它们不会停。战线越靠前，留给作业的时间越多。', 'They do not stop. The further ahead the front, the more time there is for the work.') }],
      heavy: [{ who: 'lingqi', say: t('四分钟到了，接住的不足两个。作业不合格。', 'Four minutes are over, and fewer than two were caught. The work is not acceptable.'), mood: 'grave' }, { who: 'shanya', say: t('它们很结实，得好多人一起使劲。', 'They are solid. It takes many hands at once.') }],
      any: [{ who: 'lingqi', say: t('作业中止。它们还在走。', 'Work suspended. They are still walking.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'lingqi', say: t('三个全部接住。先停，再抬，没有惊醒任何一个。', 'All three caught. Stopped first, then lifted, and nobody woke up.'), mood: 'glad' }, { who: 'shanya', say: t('老山说谢谢。它刚才哼的那一声就是。', 'Old Mountain says thank you. That hum just now was it.'), mood: 'warm' }] },
      { mark: { k: 'task', id: 'over' }, lines: [{ who: 'lingqi', say: t('接住两个，走过去一个。那一处地基，本机会加固。', 'Two caught, one got through. This unit will reinforce the floor there.') }, { who: 'shanya', say: t('走过去的那个到家了，躺下就睡。', 'The one that got through is home. It lay down and slept on.'), mood: 'warm' }] },
      { lines: [{ who: 'lingqi', say: t('作业合格。没有人越过警戒线。', 'The work is acceptable. Nobody has crossed the line.'), mood: 'glad' }, { who: 'shanya', say: t('它们明早会以为自己做了个梦。', 'In the morning they will think it was a dream.'), mood: 'warm' }] },
    ],
    page: { item: t('一页检修记录，末尾加了「请轻放」', 'A page of the service record. Somebody has added “set down gently”'), note: t('三位均已送回原处。记录员建议在作业顺序后面加一行「请轻放」，已加。记录员：本机。山芽问，修完以后检修队去哪里。手册最后一页缺失，答案待查。', 'All three are back where they belong. The clerk suggested one more line for the procedure: “set down gently”. It has been added. The clerk: this unit. Sprout asks where the repair crew goes once everything is repaired. The last page of the manual is missing. Answer pending.') } },
]
