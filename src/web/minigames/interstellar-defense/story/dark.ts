// Levels 36 to 45, the dark machines: One Last Repair. Zero-Seven works through a manual whose last page is missing. Rule by rule the
// manual turns out to have been written by somebody who was fond of the people asleep behind that gate, and rule by rule Zero-Seven
// adds something of its own. It calls itself 本机 / “this unit”, slips into 我 / “I” for the first time in 41, and stays with it in 45.
import { t } from '../types'
import type { Line, Script, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood'], look?: Line['look']): Line => ({ who, say: t(zh, en), mood, look })
const lingqi = by('lingqi'), cendeng = by('cendeng'), xiaohui = by('xiaohui'), xianzhao = by('xianzhao'), shanya = by('shanya'), laoshan = by('laoshan'), crew = by('crew')

export const DARK: readonly Script[] = [
  {
    n: 36,
    about: t('检修队要先清场，再修门。现场的人不肯走，还出示了值班证。', 'The repair crew wants the site empty before it starts. The people on site will not go, and show their duty passes.'),
    brief: [
      lingqi('检修队到场。故障代码 0312：灯灭。本机左膝有异响，不影响作业。', 'Repair crew on site. Fault code 0312: lamps out. This unit’s left knee squeaks. No effect on the work.', 'calm', 'own'),
      lingqi('执行第一条，清场。现场允许：零人。现场实有：三百人。', 'Applying rule one: clear the site. People permitted on site: none. People on site: three hundred.', 'calm', 'foe'),
      cendeng('我们在上班。证件在这里，三百张，一张不少。', 'We’re on duty. Here are our passes. Three hundred of them, all in order.', 'grave', 'foe'),
      lingqi('证件已核对。有效期一栏：空白。手册没有写空白怎么办。', 'Passes checked. Valid until: blank. The manual does not say what to do about a blank.', 'calm'),
      cendeng('我也想知道。从来没人说过，我们什么时候下班。', 'I’d like to know that, too. Nobody ever told us when the shift ends.', 'worried'),
      lingqi('狙击手站得很远。建议派影刃，影刃不走正门。', 'Their snipers stand a long way off. Suggested: shades. Shades do not use the front door.', 'calm', 'front'),
      lingqi('对方核心关闭后，现场视为已清空。', 'Once their core has been switched off, the site counts as clear.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'line', when: { on: 'skill', unit: 'saw', side: 0 }, lines: [lingqi('锯轮启动。请退到黄线后面。', 'Saw wheels running. Please step back behind the yellow line.', 'calm'), lingqi('……贵方已经画好一条。沿用。', '... You have already painted one. We shall use yours.', 'amused')] },
      { id: 'sky', when: { on: 'cast', side: 1, id: 'orbital' }, lines: [lingqi('天上有物体坠落。', 'Objects falling from above.', 'worried'), lingqi('第一条补充：天空也不准有人。', 'Addendum to rule one: nobody in the sky, either.', 'calm')] },
      { id: 'chairs', when: { on: 'fell', side: 1, unit: 'sniper', n: 5 }, lines: [lingqi('已请走五名狙击手。坐垫也请带走。', 'Five snipers escorted off the site. Please take your cushions as well.', 'calm')] },
      { id: 'slippers', when: { on: 'captured', side: 0, site: 'gate' }, lines: [lingqi('小星门已接管。门口有一双拖鞋，摆得很齐。', 'Small gate secured. By the door: one pair of slippers, neatly side by side.', 'calm')] },
      { id: 'nights', when: { on: 'learned', id: 'd-trade1', side: 0 }, lines: [lingqi('研发完成：夜班产线。本机也上夜班了。', 'Research complete: night shift. This unit now works nights, too.', 'amused')] },
      { id: 'beds', when: { on: 'razed', side: 1, id: 'barracks' }, lines: [lingqi('兵营拆除完毕。床铺：三十张。', 'Barracks taken down. Beds: thirty.', 'calm'), lingqi('枕头全部朝着门。', 'All the pillows face the gate.', 'worried')] },
    ],
    lost: {
      core: [lingqi('检修队核心离线。现场人数：三百，无变化。', 'Repair crew core offline. People on site: three hundred. No change.', 'grave'), cendeng('你们也歇一会儿。地上凉，垫着点。', 'Take a break, all of you. The ground’s cold. Here, sit on this.', 'warm'),
        lingqi('复盘：狙击手太远，射钉机够不到。应派影刃。', 'Review: the snipers stood out of reach of our nailers. Shades should have gone.', 'calm')],
      any: [lingqi('清场未完成。本机在黄线后面等候。', 'Site not cleared. This unit is waiting behind the yellow line.', 'calm')],
    },
    won: [
      { heard: 'beds', lines: [
        lingqi('现场人数：零。……门口剩一个水壶，还是热的。', 'People on site: zero. ... A kettle has been left by the gate. It is still hot.', 'calm'),
        cendeng('那是我的。能还我吗？', 'That’s mine. Can I have it back?', 'worried'),
        lingqi('第一条没有提到水壶。准予取回。', 'Rule one does not mention kettles. Granted.', 'warm'),
        cendeng('谢了。我们就在外面，等你修完。', 'Thanks. We’ll be out here until you’re done.', 'calm'),
      ] },
      { lines: [
        lingqi('清场完成。三百人站在线外，没有一个走远。', 'Site cleared. Three hundred people are standing behind the line. None of them has gone far.', 'calm'),
        cendeng('我们等你修完。', 'We’ll wait until you’re done.', 'calm'),
        lingqi('手册没有写能不能等。……本机没有驱赶。', 'The manual does not say whether waiting is allowed. ... This unit has not sent them away.', 'worried'),
      ] },
    ],
    page: { item: t('一张值班证，有效期一栏是空的', 'A duty pass. “Valid until” is blank'), note: t('空白不等于过期。原件保留。下一条：清除异物，地点在桥上。', 'A blank is not the same as expired. Original retained. Next rule: remove foreign matter. Location: the bridge.') },
  },
  {
    n: 37,
    about: t('桥上堆满了又圆又亮的异物。零七扫到一半，发现异物会打呼噜。', 'The bridge is full of round, shiny things. Halfway through the sweeping, Zero-Seven notices that they snore.'),
    brief: [
      xiaohui('喂！别扫！那是大哥、二哥、三哥……', 'Hey! Stop sweeping! That’s my eldest brother, and that’s the second, and the third ...', 'worried', 'foe'),
      lingqi('执行第二条，清除异物。对象：球形，发光，约七百件。', 'Applying rule two: remove foreign matter. Objects: round, glowing, about seven hundred.', 'calm', 'front'),
      xiaohui('七百零三个！你怎么连数都数不准！', 'Seven hundred and three! Can’t you even count?', 'amused'),
      lingqi('手册只写了「清除」，没有写会炸。', 'The manual says “remove”. It does not say “explodes”.', 'worried'),
      xiaohui('平时不炸的！今晚没有摇篮曲，大家脾气都不好。', 'Not usually! But there’s no lullaby tonight, and everybody’s grumpy.', 'worried'),
      lingqi('射钉机可在远处清除。近处作业，后果自负。', 'Nailers can remove them from a distance. Anyone working at close range does so at their own risk.', 'calm', 'own'),
      lingqi('异物来源：对面的虫巢核心。关闭来源，桥面即可通行。', 'Source of the foreign matter: the core of that nest. Close the source, and the bridge is clear.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'thirty', when: { on: 'fell', side: 1, unit: 'popper', n: 30 }, lines: [lingqi('已清除三十件。剩余：约七百件。', 'Thirty objects removed. Remaining: about seven hundred.', 'calm')] },
      { id: 'railing', when: { on: 'brink', side: 0 }, lines: [lingqi('一台机器掉下了桥。建议：加装护栏。', 'One machine has gone over the edge. Recommendation: fit a railing.', 'calm')] },
      { id: 'hatch', when: { on: 'gift', side: 1 }, lines: [xiaohui('又来一窝！这窝醒着，就是还没睁眼。', 'Another nest! These are awake. They just haven’t opened their eyes yet.', 'glad')] },
      { id: 'snore', when: { on: 'scan', foe: 'popper' }, must: true, lines: [lingqi('监听节点报告：异物发出鼾声。', 'Listening node reports snoring. Source: the foreign matter.', 'worried'), lingqi('新增分类：可能在睡觉。', 'New category: possibly asleep.', 'calm')] },
      { id: 'blankets', when: { on: 'razed', side: 1 }, lines: [lingqi('拆除建筑一处。内有小被子，七百零三条。', 'One building taken down. Contents: small blankets, seven hundred and three.', 'worried')] },
    ],
    lost: {
      core: [xiaohui('嘘，他们全睡着了。睡在你们的核心上。', 'Shh. They’ve all gone to sleep. On your core.', 'amused'), lingqi('本机不便移动。……可以等。', 'This unit is unable to move. ... It can wait.', 'calm'),
        lingqi('复盘：清除距离过近。射钉机应站在后排，数量加倍。', 'Review: we swept at too close a range. Twice as many nailers, further back.', 'calm')],
      any: [lingqi('清扫中断。扫帚已熔化。', 'Sweeping interrupted. The broom has melted.', 'calm')],
    },
    won: [
      { heard: 'blankets', lines: [
        lingqi('桥面已通行。异物改登记为：可能在睡觉。七百零三件。', 'The bridge is clear. Foreign matter re-entered as: possibly asleep. Total: seven hundred and three.', 'calm'),
        xiaohui('你给他们盖被子了？', 'Did you tuck them in?', 'glad'),
        lingqi('那是防尘罩。……尺寸正好。', 'Those are dust covers. ... They happen to fit.', 'warm'),
      ] },
      { heard: 'snore', lines: [
        lingqi('桥面已通行。最后一件停在桥中间，还在打呼噜。', 'The bridge is clear. The last object has stopped halfway across and is still snoring.', 'calm'),
        xiaohui('那是大哥！他最能睡了。', 'That’s my eldest brother! Nobody can sleep like him.', 'glad'),
        lingqi('已在旁边放一块牌子：请绕行。', 'A sign has been put up beside him: please walk around.', 'warm'),
      ] },
      { lines: [
        lingqi('最后一件异物没有炸。它停在桥中间，发出鼾声。', 'The last object did not explode. It has stopped in the middle of the bridge and is snoring.', 'worried'),
        xiaohui('他睡着了！谁都别动他！', 'He’s asleep! Nobody touch him!', 'glad'),
        lingqi('新增分类：可能在睡觉。处理方式：绕行。', 'New category: possibly asleep. Procedure: walk around.', 'calm'),
      ] },
    ],
    page: { item: t('第二条下面多了一行手写字：可能在睡觉', 'A line added by hand below rule two: possibly asleep'), note: t('手册允许增补吗？没有写不允许。下一条是避免强光，今晚的强光在冰原上。', 'Does the manual allow additions? It does not forbid them. Next: avoid bright light. Tonight the bright light is out on the ice.') },
  },
  {
    n: 38,
    about: t('光辉族送来照明，工地亮如白昼。零七的探头一个接一个看花了眼。', 'The Radiants have brought lighting. The site is bright as noon, and Zero-Seven’s sensors go blind one by one.'),
    brief: [
      xianzhao('听说贵方在修门。我们送些照明过来，不收费。', 'I hear you are mending the gate. We have brought you some light, free of charge.', 'calm', 'foe'),
      lingqi('四号探头：一片白。五号：一片白。六号：申请墨镜。', 'Sensor four: all white. Sensor five: all white. Sensor six: requests sunglasses.', 'worried', 'own'),
      xianzhao('修东西不开灯，我实在看不下去。', 'Repairs in the dark. I could not bear to watch.', 'worried'),
      lingqi('执行第三条，避免强光。请关灯。', 'Applying rule three: avoid bright light. Lights off, please.', 'calm', 'foe'),
      xianzhao('「关灯」，是我们这一行最难听的两个字。', '“Lights off.” In my line of work there are no ruder words.', 'grave'),
      lingqi('日轮舰很亮，也很薄。暗镖机和射钉机够得着。', 'Sunships are very bright and very thin. Night darts and nailers can reach them.', 'calm', 'front'),
      lingqi('耀斑期间，双方开火都会加快。对方核心关闭，灯也就关了。', 'During a flare both sides fire faster. Once their core goes off, so do the lights.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'returns', when: { on: 'reflected', side: 1 }, lines: [lingqi('射出的钉子原路返回。疑似退货。', 'Nails fired have come straight back. Suspected return of goods.', 'calm')] },
      { id: 'ear', when: { on: 'sky', id: 'flare' }, lines: [lingqi('全部探头过曝。本机改用听的。', 'All sensors overexposed. This unit is going by ear.', 'worried')] },
      { id: 'cover', when: { on: 'fell', side: 1, unit: 'sunship' }, must: true, lines: [lingqi('一艘日轮舰闪了一下，暗了。四号探头烧坏，已关闭。', 'One sunship flashed and went dark. Sensor four has burnt out and is shut down.', 'calm'),
        lingqi('少了它，反而看清了手册的封面。', 'Without it, the cover of the manual can be read.', 'worried'), lingqi('「检修」两个字底下，还有字。', 'There is writing underneath the word “repair”.', 'worried')] },
      { id: 'instalments', when: { on: 'fell', side: 1, unit: 'sunship', n: 3 }, lines: [xianzhao('……那艘船，是分期付款的。', '... That ship was bought in instalments.', 'worried')] },
      { id: 'dusk', when: { on: 'razed', side: 1 }, lines: [lingqi('现场亮度：下降。六号探头撤回墨镜申请。', 'Brightness on site: falling. Sensor six withdraws its request for sunglasses.', 'amused')] },
    ],
    lost: {
      core: [xianzhao('抱歉，好像是太亮了。', 'I am sorry. Perhaps it was a little too bright.', 'worried'), lingqi('本机看不见您。……您还在吗？', 'This unit cannot see you. ... Are you still there?', 'worried'), lingqi('复盘：日轮舰没有拦住。暗镖机派少了。', 'Review: the sunships got through. Too few darts were sent.', 'calm')],
      any: [lingqi('作业推迟到天黑以后。今晚没有天黑。', 'Work postponed until dark. There is no dark tonight.', 'calm')],
    },
    won: [
      { heard: 'cover', lines: [
        xianzhao('封面底下，写的是什么？', 'What does it say underneath?', 'calm'),
        lingqi('「值夜」。检修手册，原名：值夜手册。', '“Night watch.” The repair manual used to be the night-watch manual.', 'worried'),
        xianzhao('那第三条呢？', 'And rule three?', 'calm'),
        lingqi('原文：「别开大灯，有人在睡。」', 'The original reads: “No bright lights. People are asleep.”', 'warm'),
      ] },
      { lines: [
        lingqi('光源关闭。四号探头损坏，已摘除。', 'Light source off. Sensor four is damaged and has been removed.', 'calm'),
        lingqi('手册封面看得清了。「检修」是后来涂上去的，底下是「值夜」。', 'Now the cover is legible. “Repair” was painted on later. Underneath it says “night watch”.', 'worried'),
        xianzhao('……难怪不让开大灯。值夜的时候，有人在睡。', '... No wonder you want no bright lights. On a night watch, somebody is asleep.', 'warm'),
      ] },
    ],
    page: { item: t('手册封面，「检修」底下刮出两个字：值夜', 'The cover of the manual. Scratched out from under “repair”: night watch'), note: t('第三条原来是怕吵醒人。当时睡着的是谁？下一条：不得停工。配电箱里有异响。', 'So rule three was about not waking people. Who was asleep? Next rule: no stopping. There are noises in the fuse box.') },
  },
  {
    n: 39,
    about: t('星门重启，电流要稳五分钟。偏偏配电箱里住进了一窝卵。', 'The gate needs five minutes of steady current. The trouble is, a clutch of eggs has moved into the fuse box.'),
    brief: [
      lingqi('星门重启，预计五分钟。执行第四条，不得停工。', 'Gate restarting. Estimated time: five minutes. Applying rule four: no stopping.', 'calm', 'own'),
      lingqi('配电箱自检。保险丝：十二根。卵：三十一颗。', 'Fuse box self-test. Fuses: twelve. Eggs: thirty-one.', 'worried', 'own'),
      xiaohui('那里最暖和！电一过，蛋壳就跟着跳，咚、咚咚！', 'It’s the warmest spot around! When the current comes, the shells hop: knock, knock-knock!', 'glad', 'foe'),
      lingqi('拟定方案：切断电源，取出卵，再接通。', 'Proposal: cut the power, take out the eggs, restore the power.', 'calm'),
      xiaohui('断电他们就凉了！母后带着姐姐们来接人，你们谁也别动！', 'Without power they’ll go cold! Mother’s coming for them with all my big sisters. Nobody move!', 'worried', 'front'),
      lingqi('……方案撤回。核心守住五分钟，电流保持平稳。', '... Proposal withdrawn. Hold the core for five minutes. Keep the current steady.', 'calm', 'own'),
      lingqi('刀螳会跳过前排，磁盾机请留在后面。虫母走到哪里，哪里就多出卵。', 'Mantises leap over the front row. Magnet guards, stay back. Where a brood mother walks, there are more eggs.', 'calm', 'front'),
    ],
    calls: [
      { id: 'feet', when: { on: 'came', unit: 'larva', side: 1 }, lines: [lingqi('小型幼体，多只，正在追本机的脚。', 'Small hatchlings, several. They are chasing this unit’s feet.', 'worried')] },
      { id: 'lid', when: { on: 'cast', side: 1, id: 'acidrain' }, lines: [lingqi('酸性降水。配电箱已加盖，留了透气孔。', 'Acid rain. The fuse box now has a lid. With air holes.', 'calm')] },
      { id: 'brood', when: { on: 'fell', side: 1, unit: 'brood' }, lines: [xiaohui('大姐坐下了。她说，等孵出来再走。', 'My big sister’s sat down. She’s staying until they hatch, she says.', 'calm')] },
      { id: 'even', when: { on: 'charge', at: .25 }, lines: [lingqi('三段灯亮。配电箱内有敲击声，间隔均匀。', 'Three lights on. Knocking in the fuse box, at even intervals.', 'calm'), xiaohui('不均匀！是咚、咚咚！', 'They’re not even! It’s knock, knock-knock!', 'amused')] },
      { id: 'steady', when: { on: 'charge', at: .5 }, lines: [lingqi('六段灯亮。电流不再调整。', 'Six lights on. No further adjustment of the current.', 'calm'), lingqi('……卵喜欢现在这个。', '... The eggs like it as it is.', 'warm')] },
      { id: 'warm', when: { on: 'charge', at: .8 }, lines: [lingqi('配电箱温度：三十七度。原因：里面有人。', 'Temperature in the fuse box: thirty-seven degrees. Cause: occupied.', 'warm')] },
    ],
    lost: {
      core: [lingqi('断电。配电箱温度：下降。', 'Power failure. Temperature in the fuse box: falling.', 'worried'), xiaohui('我抱着他们呢，暖的。你快修！', 'I’m holding them. They’re warm. Hurry up and fix it!', 'worried'),
        lingqi('复盘：虫母没有拦住。射钉机对虫母有效。', 'Review: the brood mothers got through. Nailers work against them.', 'calm')],
      any: [lingqi('重启失败，从头再来。第四条没有规定次数。', 'Restart failed. Beginning again. Rule four does not limit the number of attempts.', 'calm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        lingqi('十二段灯，全亮。停工次数：零。', 'Twelve lights, all on. Stoppages: none.', 'calm'),
        xiaohui('全孵出来了！最后一颗是踩着点出来的。', 'They’ve all hatched! The last one came out right on the beat.', 'glad'),
        lingqi('配电箱现有：保险丝，十二根。访客，三十一名。', 'The fuse box now contains: fuses, twelve. Visitors, thirty-one.', 'warm'),
      ] },
      { lines: [
        xiaohui('母后说，先放你们那儿，孵出来再接。', 'Mother says you can keep them until they hatch.', 'glad'),
        lingqi('接收。保管费：……无此项。', 'Accepted. Storage fee: ... no such item.', 'calm'),
        lingqi('第四条建议改写：不得停工，里面有人在取暖。', 'Proposed wording for rule four: no stopping, somebody inside is keeping warm.', 'warm'),
      ] },
    ],
    page: { item: t('配电箱检查表，多了一栏「卵」', 'The checklist for the fuse box, with a new row: eggs'), note: t('电流的波动和敲壳的拍子一致。未调整。另：有一支检修队正在靠近，编号与本机相同。', 'The ripple in the current matches the knocking. Not corrected. Also: a repair crew is approaching. Same number as this unit.') },
  },
  {
    n: 40,
    about: t('两支检修队抢着修同一扇门。对方的手册是第二版，第一条被划掉了。', 'Two repair crews want to mend the same gate. The others have the second edition, with rule one crossed out.'),
    brief: [
      crew('检修队到场。本机编号：零七。', 'Repair crew on site. This unit: Zero-Seven.', 'calm', 'foe'),
      lingqi('编号冲突。本机编号：零七。', 'Number conflict. This unit: Zero-Seven.', 'worried', 'own'),
      crew('贵方手册是初版，已作废。现行版本是第二版。', 'Your manual is the first edition and no longer valid. The current one is the second.', 'calm'),
      lingqi('第二版第一条，有一道划线。请说明。', 'In your second edition, rule one has been crossed out. Please explain.', 'calm', 'foe'),
      crew('清场会把人赶走。人都走了，门修好给谁用？', 'Clearing the site drives people away. Once they are gone, who is the gate for?', 'warm'),
      lingqi('……无法回答。按流程，哪边核心留到最后，哪一版有效。', '... No answer on file. By procedure, whichever core lasts decides which edition applies.', 'worried', 'field'),
      lingqi('对方锯轮成排推进。磁盾机在前，钩锁机逐个拉出来。', 'Their saws advance in rows. Magnet guards in front. Grapplers, pull them out one by one.', 'calm', 'front'),
    ],
    calls: [
      { id: 'hello', when: { on: 'skill', unit: 'saw', side: 1 }, lines: [crew('借过。第二版第二条：先打招呼。', 'Coming through. Second edition, rule two: say hello first.', 'calm')] },
      { id: 'hurry', when: { on: 'cast', side: 1, id: 'overclock' }, lines: [crew('全队超频。第二版第六条：来不及了，就快一点。', 'All units overclocked. Second edition, rule six: if you are late, hurry.', 'calm')] },
      { id: 'cart', when: { on: 'captured', side: 0, site: 'ore' }, lines: [lingqi('矿车里有一本第二版。', 'There is a second edition in the ore cart.', 'calm'), lingqi('它也没有最后一页。', 'Its last page is missing, too.', 'worried')] },
      { id: 'spares', when: { on: 'fell', side: 1, unit: 'saw', n: 10 }, lines: [lingqi('对方锯轮停转十台。型号相同，备件通用。', 'Ten of their saws have stopped. Same model as ours. The parts are interchangeable.', 'calm')] },
      { id: 'heart', when: { on: 'turned', side: 0 }, lines: [lingqi('对方一台转来我方。两版它都背过。', 'One of theirs has joined us. It knows both editions by heart.', 'calm')] },
      { id: 'guests', when: { on: 'razed', side: 1 }, lines: [crew('贵方拆的是客房。第二版第九条：给来的人留张床。', 'That was the guest room. Second edition, rule nine: keep a bed for whoever comes.', 'worried')] },
    ],
    lost: {
      core: [crew('裁定：第二版有效。', 'Ruling: the second edition applies.', 'calm'), crew('第一条已划掉，所以你们不用走。请坐。', 'Rule one has been crossed out, so you need not leave. Have a seat.', 'warm'), lingqi('复盘：锯轮冲得太近。磁盾机应在前排。', 'Review: the saws got too close. Magnet guards belong in front.', 'calm')],
      any: [lingqi('版本未定。两本手册暂时放在一起。', 'Edition undecided. For now both manuals share a shelf.', 'calm')],
    },
    won: [
      { heard: 'cart', lines: [
        crew('裁定：初版有效。矿车里那本，请收下。', 'Ruling: the first edition applies. Please keep the one from the cart.', 'calm'),
        lingqi('两本并排：撕口一致。左手撕的，手指上有灯油。', 'Side by side, the tears match. Done with a left hand, with lamp oil on its fingers.', 'worried'),
        crew('暗械没有手指。', 'Machines have no fingers.', 'calm'),
        lingqi('也不漏油。', 'Nor do we leak.', 'calm'),
      ] },
      { lines: [
        crew('裁定：初版有效。……第二版也请收下。', 'Ruling: the first edition applies. ... Please take the second one as well.', 'calm'),
        lingqi('两版对照：页码相同。最后一页，同样缺失。', 'Comparison: same page numbers. Same last page missing.', 'worried'),
        crew('撕口也相同。左手，有灯油。暗械不用灯油。', 'Same tear, too. A left hand, with lamp oil on it. Machines do not use lamp oil.', 'calm'),
      ] },
    ],
    page: { item: t('两本手册，缺的是同一页', 'Two manuals. The same page is missing from both'), note: t('第一条，本机用铅笔划了一道，很轻。缺页待查。下一项：天上在掉零件。', 'This unit has drawn a line through rule one. In pencil, lightly. Missing page: under investigation. Next item: parts are falling from the sky.') },
  },
  {
    n: 41,
    about: t('陨石带里掉下来的，零七当零件收，山芽当亲戚接。', 'What falls out of the belt is spare parts to Zero-Seven and family to Sprout.'),
    brief: [
      shanya('哎，小心接，那是我表弟。', 'Careful with that one! That’s my cousin.', 'worried', 'foe'),
      lingqi('对象：石块。材质：合格。回收清单：第一百零四件。', 'Object: one rock. Material: approved. Salvage list: item 104.', 'calm', 'own'),
      shanya('他刚出门，说去散个步。', 'He only just stepped out for a walk.', 'calm'),
      lingqi('请提供出门时间。', 'Time of departure, please.', 'calm'),
      shanya('刚才。三千年前吧。', 'Just now. Three thousand years or so.', 'amused'),
      lingqi('陨石每十二秒落一块，不分双方。彗星骑手从上方来，归射钉机。', 'A rock falls every twelve seconds, on either side alike. Comet riders come from above: a matter for nailers.', 'calm', 'front'),
      lingqi('归属争议：核心先停的一方，放弃主张。', 'Disputed ownership: whoever’s core stops first drops the claim.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'round', when: { on: 'skill', unit: 'roller', side: 1 }, lines: [lingqi('圆形零件一件，滚动中。签收：失败。', 'One round part, rolling. Attempt to sign for it: failed.', 'calm')] },
      { id: 'uncle', when: { on: 'sky', id: 'belt' }, lines: [shanya('又到一个！这个是二舅。', 'Here’s another! That one’s my uncle.', 'glad')] },
      { id: 'reunion', when: { on: 'cast', side: 0, id: 'blackhole' }, lines: [shanya('你们把他们吸成一堆啦。家庭聚会？', 'You’ve pulled them all into a heap. Is it a family reunion?', 'amused')] },
      { id: 'onfoot', when: { on: 'came', unit: 'volcano', side: 1 }, lines: [lingqi('检出活火山一座，正在步行。', 'One active volcano detected. On foot.', 'worried')] },
      { id: 'riders', when: { on: 'fell', side: 1, unit: 'comet', n: 5 }, lines: [shanya('他们骑得太快了，我说过的。', 'They ride too fast. I’ve told them.', 'worried')] },
      { id: 'relatives', when: { on: 'scan' }, lines: [lingqi('扫描完成。对方全体，与清单上的零件同族。', 'Scan complete. All of them are related to the parts on our list.', 'worried'), shanya('早说了嘛，是亲戚。', 'Family. That’s what I keep saying.', 'amused')] },
    ],
    lost: {
      core: [shanya('你们也成零件啦。别怕，我帮你们拼回去。', 'Now you’re all spare parts. Don’t worry, I’ll put you back together.', 'warm'), lingqi('复盘：彗星骑手从上方来。射钉机和钩锁机不足。', 'Review: the comet riders came from above. Too few nailers and grapplers.', 'calm')],
      any: [lingqi('回收暂停。本批零件都不肯上车。', 'Salvage suspended. None of these parts will get into the van.', 'calm')],
    },
    won: [
      { heard: 'uncle', lines: [
        shanya('二舅说谢谢。他说话慢，明年才说得完。', 'My uncle says thank you. He talks slowly. He’ll be done some time next year.', 'warm'),
        lingqi('第一百零四件，处理方式：送回家。', 'Item 104. Procedure: take home.', 'calm'),
        lingqi('……是我勾的。更正：是本机勾的。', '... I ticked it. Correction: this unit ticked it.', 'worried'),
      ] },
      { lines: [
        lingqi('清单第一百零四件。可选：报废，入库，送回家。', 'Item 104 on the list. Options: scrap, store, take home.', 'calm'),
        lingqi('我选第三项。……更正：本机选第三项。', 'I choose the third. ... Correction: this unit chooses the third.', 'worried'),
        shanya('那一格，从来没人勾过？', 'Has nobody ever ticked that one before?', 'calm'),
        lingqi('没有。格子还是新的。', 'No. The box is as good as new.', 'warm'),
      ] },
    ],
    page: { item: t('回收清单第一百零四件，勾在「送回家」', 'Salvage list, item 104, ticked at “take home”'), note: t('这一格一直印在表上，此前无人使用。下一件：易碎品，正从雷暴里推过来。', 'The box has always been on the form. Nobody had ever used it. Next item: fragile goods, on their way through a thunderstorm.') },
  },
  {
    n: 42,
    about: t('雷暴压了下来。光辉族还推着一车「易碎」的箱子，往工地这边走。', 'A thunderstorm rolls in, and the Radiants still wheel a cart of crates marked “fragile” towards the site.'),
    brief: [
      xianzhao('箱子上写着易碎。请诸位不要开枪，也不要大声说话。', 'These crates are marked fragile. Kindly do not shoot, and do not raise your voice.', 'calm', 'foe'),
      lingqi('箱内物品，请申报。', 'Contents, please.', 'calm', 'own'),
      xianzhao('不清楚。在我们仓库里放了一千年，收件地址是贵方的工地。', 'I could not say. They have been in our store for a thousand years. The address is your site.', 'worried'),
      lingqi('未申报的货物不得入场。请原路退回。', 'Undeclared goods may not enter the site. Please take them back.', 'calm'),
      xianzhao('我们这一行，从不退货。', 'In our trade we do not take things back.', 'grave'),
      lingqi('棱镜的光会在人堆里拐弯，骇入机可以劝它停下。飞行单位，当心闪电。', 'A prism throws its ray from one to the next. Hijackers can talk it round. Fliers: beware of the lightning.', 'calm', 'front'),
      lingqi('对方核心关闭后，开箱检查。', 'Once their core is off, the crates will be opened and inspected.', 'calm', 'foe'),
    ],
    calls: [
      { id: 'spinning', when: { on: 'skill', unit: 'dancer', side: 1 }, lines: [lingqi('不明人员进入后排，正在旋转。', 'Unidentified person in the back row. Spinning.', 'worried')] },
      { id: 'storm', when: { on: 'sky', id: 'ion' }, lines: [lingqi('雷暴到达。会飞的请降落。', 'The storm is here. Whatever flies, please land.', 'grave'), lingqi('……箱子请加盖。', '... And cover those crates.', 'warm')] },
      { id: 'crate', when: { on: 'fell', side: 1, unit: 'prism' }, lines: [xianzhao('请轻一点！……碎了一箱。空的，幸好。', 'Gently, please! ... One crate is broken. An empty one, as luck would have it.', 'worried')] },
      { id: 'packing', when: { on: 'razed', side: 1 }, lines: [xianzhao('那是包装车间。……剩下的箱子，只好抱着走了。', 'That was the packing room. ... We shall have to carry the rest in our arms.', 'worried')] },
      { id: 'persuaded', when: { on: 'turned', side: 0 }, lines: [lingqi('对方一员同意改道。本机只是说得快了一点。', 'One of them has agreed to change direction. This unit merely talked a little fast.', 'calm')] },
      { id: 'late', when: { on: 'learned', id: 'd-trade1', side: 0 }, lines: [lingqi('夜班产线启用。收件窗口：整夜开放。', 'Night shift running. Deliveries accepted: all night.', 'calm')] },
    ],
    lost: {
      core: [xianzhao('都别动，地上有碎玻璃。我来扫。', 'Nobody move, there is glass on the floor. I shall sweep it up.', 'worried'), lingqi('复盘：剑舞者跳进了后排。磁盾机应守在射手旁边。', 'Review: the dancers leapt into the back row. Magnet guards should stay with the shooters.', 'calm')],
      any: [lingqi('签收失败。箱子在雨里，已撑伞。', 'Delivery failed. The crates are in the rain. An umbrella has been put up.', 'calm')],
    },
    won: [
      { heard: 'crate', lines: [
        xianzhao('碎的那箱是空的，其余都在这里。请验货。', 'The broken one was empty. The others are all here. Kindly inspect them.', 'calm'),
        lingqi('填充物：棉花。内容：灯芯，六百根。', 'Padding: cotton. Contents: wicks, six hundred.', 'calm'),
        xianzhao('标签是我们的字。……是我们做给你们的。', 'The label is in our writing. ... So we made them for you.', 'worried'),
        lingqi('「夜班备用」。签收晚了一千年。我签。……本机签。', '“Spares for the night shift.” Signed for a thousand years late. I will sign. ... This unit will sign.', 'warm'),
      ] },
      { lines: [
        lingqi('开箱。棉花里包着灯芯，六百根。', 'Opening the crate. Wicks, six hundred, packed in cotton.', 'calm'),
        lingqi('标签：夜班备用。制作：光辉族。收货：检修队。', 'Label: spares for the night shift. Made by: the Radiants. To: the repair crew.', 'worried'),
        xianzhao('我们给你们做的？没有人告诉过我。', 'We made those for you? Nobody ever told me.', 'worried'),
        lingqi('签收栏空着。我……本机现在签。', 'The signature is missing. I ... this unit will sign now.', 'warm'),
      ] },
    ],
    page: { item: t('一箱灯芯，标签写着「夜班备用」', 'A crate of wicks, labelled “spares for the night shift”'), note: t('制作日期：一千年前。保质期：没写。试点一根，亮了。现在缺的是保险丝。', 'Made a thousand years ago. Best before: not stated. One was lit as a test. It works. What is missing now is a fuse.') },
  },
  {
    n: 43,
    about: t('门还差五分半就能充满，全靠一根保险丝撑着。泰坦正往这边走。', 'The gate needs five and a half minutes, and it all hangs on a single fuse. The titans are coming this way.'),
    brief: [
      lingqi('库存：保险丝，一根。状态：已装上。备用：无。', 'Stock: fuses, one. Status: in use. Spares: none.', 'grave', 'own'),
      cendeng('泰坦在路上了。它们脚步重，我让它们踮着脚走。', 'The titans are on their way. They’re heavy on their feet. I’ve told them to tiptoe.', 'calm', 'foe'),
      lingqi('震动记录：每走一步，保险丝跳一下。请原地不动。', 'Vibration log: with every step the fuse jumps. Please stand still.', 'worried'),
      cendeng('门是我的班。你们半夜在里面动电线，我站不住。', 'The gate is my watch. You’re in there at night pulling at the wires. I can’t just stand by.', 'grave'),
      lingqi('重启需要五分半钟。在那以前，核心不得离线。', 'Restarting takes five and a half minutes. Until then the core must stay online.', 'calm', 'own'),
      lingqi('泰坦个头大，数据口也大。骇入机和静滞机可以劝它停下。', 'A titan is large, and so is its data port. Hijackers and stasis engines can persuade it to stop.', 'calm', 'front'),
      lingqi('补给船会往战线上投舱。里面有没有保险丝，不保证。', 'Freighters will drop capsules on the front line. No guarantee that there are fuses inside.', 'calm', 'field'),
    ],
    calls: [
      { id: 'pod', when: { on: 'sky', id: 'cargo' }, lines: [lingqi('补给舱落地。内容待查。', 'Capsule down. Contents to be checked.', 'calm'), lingqi('……希望是保险丝。', '... This unit hopes for fuses.', 'worried')] },
      { id: 'helper', when: { on: 'turned', side: 0 }, lines: [lingqi('对方一人改为协助施工。证件有效期：空白。', 'One of theirs is now helping with the work. Pass valid until: blank.', 'calm')] },
      { id: 'squat', when: { on: 'fell', side: 1, unit: 'titan' }, lines: [cendeng('它蹲下了。驾驶员说里面暖和，不出来了。', 'It has sat down. The pilot says it’s warm in there and is staying.', 'worried')] },
      { id: 'jump', when: { on: 'skill', unit: 'titan', side: 1 }, lines: [lingqi('保险丝跳起三厘米，落回原位。', 'The fuse jumped three centimetres and landed back in its socket.', 'worried')] },
      { id: 'plate', when: { on: 'charge', at: .5 }, must: true, lines: [lingqi('主线过热，改走备用电路。', 'Main line overheating. Switching to the backup circuit.', 'grave'), lingqi('线的另一头……是一块门牌。', 'At the other end there is ... a door plate.', 'worried')] },
      { id: 'minute', when: { on: 'charge', at: .85 }, lines: [lingqi('还剩不到一分钟。保险丝很烫，还撑得住。', 'Less than a minute to go. The fuse is very hot. It is holding.', 'grave')] },
    ],
    lost: {
      core: [lingqi('保险丝熔断。库存：零。', 'The fuse has blown. Stock: none.', 'grave'), cendeng('……我家有。厨房左边第二个抽屉。', '... I’ve got some at home. Kitchen, second drawer on the left.', 'worried'),
        lingqi('复盘：泰坦走到了门口。应在半路骇入。', 'Review: the titans reached the door. They should have been hijacked on the way.', 'calm')],
      any: [lingqi('重启中断。保险丝完好，人也完好。优先级：后者。', 'Restart interrupted. Fuse intact. People intact. Priority: the latter.', 'warm')],
    },
    won: [
      { mark: { k: 'over', side: 0, id: 'hold' }, lines: [
        lingqi('十二段灯亮齐，保险丝才断。断得很有礼貌。', 'All twelve lights came on, and only then the fuse blew. Very considerate of it.', 'calm'),
        cendeng('备用线通到我家门口。门牌上的灯闪了一下，吓我一跳。', 'That backup line ends at my front door. The light on the door plate flickered. Gave me a start.', 'worried'),
        lingqi('接线手法：暗械。这段线，是我们自己接的。', 'Style of wiring: ours. We laid that line ourselves.', 'worried'),
      ] },
      { lines: [
        lingqi('备用电路查到底：一块门牌，在守门人的门上。', 'Backup circuit traced to its end: a door plate, on the keepers’ door.', 'worried'),
        cendeng('那块牌子一直缺一个名字。灯倒是时不时亮一下。', 'There’s always been a name missing on that plate. The light comes on now and then.', 'calm'),
        lingqi('名字栏：空。接线手法：暗械。……原因待查。', 'Name: blank. Style of wiring: by machines. ... Reason under investigation.', 'worried'),
      ] },
    ],
    page: { item: t('那根保险丝，用纸包好了', 'The fuse, wrapped in paper'), note: t('不报废，留着。备用电路通向一块没有名字的门牌。图纸上没有标这段线，也没有标那座山。', 'Not scrapped. Kept. The backup circuit leads to a door plate without a name. The plan does not show that line. Nor does it show the hill.') },
  },
  {
    n: 44,
    about: t('图纸上是平地，眼前是一座打哈欠的山。零七要弄清楚，哪个是对的。', 'The plan shows flat ground. Here sits a hill, yawning. Zero-Seven has to find out which of the two is right.'),
    brief: [
      lingqi('图纸：平地。现场：一座山。误差：一座山。', 'Plan: flat ground. Site: one hill. Deviation: one hill.', 'worried', 'foe'),
      laoshan('……哈。', '... Haah.', 'calm', 'foe'),
      shanya('它在打哈欠，才打了一半，别打断它。', 'It’s yawning. It’s only halfway through, so don’t interrupt.', 'calm'),
      lingqi('山会动，图纸不会。按流程，应移走山。', 'The hill moves and the plan does not. By procedure, the hill has to go.', 'calm'),
      shanya('你们上回也这么说。就刚才，打地基那会儿。', 'That’s what you said last time. Just now, when you laid the foundation.', 'amused'),
      lingqi('旧机械也醒了，守着各处资源，比平时多六成。', 'The old machines are awake as well. There are 60% more of them on guard at every place.', 'calm', 'field'),
      lingqi('山丘巨像：骇入或静滞。棘晶兽：不要用手碰。对方核心关闭后，重新测量。', 'Walking hills: hijack or freeze. Thornbacks: do not touch. Once their core is off, measure again.', 'calm', 'front'),
    ],
    calls: [
      { id: 'salute', when: { on: 'came', unit: 'ancient', side: 1 }, lines: [lingqi('远古巨械一台，已苏醒。比本机早四代。', 'One ancient colossus, awake. Four generations older than this unit.', 'calm'), lingqi('敬礼完毕。继续作业。', 'Salute given. Resuming work.', 'calm')] },
      { id: 'breath', when: { on: 'captured', side: 0, site: 'ore' }, lines: [lingqi('矿脉下有气流，每分钟四次。疑似通风设备。', 'Draught below the vein, four times a minute. Suspected ventilation.', 'calm'), shanya('那是它在喘气。', 'That’s it breathing.', 'amused')] },
      { id: 'touch', when: { on: 'fell', side: 0, by: 'thorn', n: 10 }, lines: [lingqi('十台机器碰了棘晶兽。再次提醒：不要碰。', 'Ten machines have touched a thornback. Reminder: do not touch.', 'worried')] },
      { id: 'warm', when: { on: 'fell', side: 1, unit: 'hill' }, lines: [lingqi('一座山坐下了。地面温度：三十七度。', 'One hill has sat down. Ground temperature: thirty-seven degrees.', 'calm'), lingqi('岩石不应该有体温。', 'Rock should not have a body temperature.', 'worried')] },
      { id: 'crowd', when: { on: 'came', unit: 'shard', side: 1 }, lines: [lingqi('一个碎成一群。清单需要加页。', 'One has broken into a crowd. The list needs another page.', 'worried')] },
      { id: 'quiet', when: { on: 'razed', side: 1 }, lines: [shanya('轻点拆。底下那位还没睡着。', 'Gently. The one underneath isn’t asleep yet.', 'calm')] },
    ],
    lost: {
      core: [shanya('它翻了个身，压到你们了。它想说对不起。', 'It rolled over and squashed you. It wants to say sorry.', 'worried'), laoshan('……重吗。', '... Heavy?', 'worried'), lingqi('复盘：山推不动。应先骇入。', 'Review: a hill cannot be pushed. It should have been hijacked first.', 'calm')],
      any: [lingqi('测量中断。山没有动，图纸也没有。', 'Measuring interrupted. The hill has not moved. Neither has the plan.', 'calm')],
    },
    won: [
      { heard: 'breath', lines: [
        shanya('听见了吧？它喘得慢了，快睡了。', 'Hear that? It’s breathing more slowly. It’s almost asleep.', 'warm'),
        lingqi('图纸有误。「平地」划掉，改为：「背」。', 'Error in the plan. “Flat ground” crossed out. Corrected to: “its back”.', 'calm'),
        lingqi('旁边原有铅笔小字：「是活的。请小声施工。」', 'There was a note in pencil beside it: “It is alive. Please keep the noise down.”', 'worried'),
        shanya('字写得真好看。谁写的？', 'What nice handwriting. Whose is it?', 'calm'),
      ] },
      { lines: [
        lingqi('重新测量。图纸第一页，「地基」一栏，有铅笔小字。', 'Measuring again. Page one of the plan, under “foundation”: a note in pencil.', 'worried'),
        lingqi('「是活的。请小声施工。」', '“It is alive. Please keep the noise down.”', 'calm'),
        shanya('早说了嘛。', 'I did tell you.', 'amused'),
        lingqi('撤回「移走山」。本机道歉。音量：低。', 'Proposal to remove the hill: withdrawn. This unit apologises. Volume: low.', 'warm'),
      ] },
    ],
    page: { item: t('图纸第一页，地基一栏有铅笔小字', 'Page one of the plan, with a note in pencil beside the foundation'),
      note: t('字迹是本机的。本机不记得写过。撕走最后一页的手沾着灯油。提灯的人，住在那块门牌后面。', 'It is this unit’s handwriting. This unit does not remember. The hand that took the last page had lamp oil on it. Lamps are carried by those who live behind that door plate.') },
  },
  {
    n: 45,
    about: t('手册的最后一页，一直贴在守门人的门上。零七想去把它读完。', 'The last page of the manual has been on the keepers’ door all along. Zero-Seven is on its way to read it.'),
    brief: [
      cendeng('站住。这是我们住的地方，门后面有人在睡觉。', 'Stop there. This is where we live. There are people asleep behind that door.', 'grave', 'foe'),
      lingqi('门上有一张纸。尺寸、页码、撕口，全部吻合。', 'There is a sheet of paper on your door. Size, page number, tear: everything matches.', 'worried', 'foe'),
      cendeng('我每天开门都看见它。我以为，是写给我们的。', 'I see it every time I open that door. I thought it was meant for us.', 'worried'),
      lingqi('那是检修手册的最后一页。我们缺了一千年。', 'It is the last page of the repair manual. We have been without it for a thousand years.', 'grave', 'own'),
      cendeng('天亮再说。现在是夜班，我不能放一支机械军队进宿舍。', 'Ask me in the morning. It’s the night shift, and I can’t let an army of machines into the dormitory.', 'grave'),
      lingqi('等不到天亮。……我不想再待机了。', 'It cannot wait until morning. ... I do not want to go back on standby.', 'worried'),
      lingqi('两边的基地都已建好。对方核心一停，门就开了。', 'Both bases are already standing. When their core stops, the door will open.', 'calm', 'field'),
    ],
    calls: [
      { id: 'dome', when: { on: 'cast', side: 1, id: 'bastion' }, lines: [cendeng('穹顶撑起来了。里面有人在睡，我说过的。', 'The dome is up. There are people asleep in there. I told you.', 'grave')] },
      { id: 'irregular', when: { on: 'fell', side: 1, unit: 'swift', n: 5 }, lines: [lingqi('五架炮艇降落。降落方式：不标准。', 'Five gunships have landed. Manner of landing: irregular.', 'calm')] },
      { id: 'asleep', when: { on: 'came', unit: 'titan', side: 1 }, lines: [cendeng('泰坦在站岗。站着睡着的，我叫了两声。', 'The titan was on guard. Asleep on its feet. I had to call it twice.', 'worried')] },
      { id: 'sheet', when: { on: 'front', beyond: .68 }, lines: [lingqi('离门口三十米。看得见那张纸了。', 'Thirty metres to the door. The sheet is in sight.', 'glad'), lingqi('它在晃，没有掉。', 'It is flapping. It has not come down.', 'worried')] },
      { id: 'first', when: { on: 'core', side: 1, below: .6 }, must: true, lines: [lingqi('第一行看清了：「修好以后」。', 'I can read the first line now: “Once everything works”.', 'glad'), lingqi('后面的，我走近了再念。', 'The rest I shall read when I am closer.', 'warm')] },
      { id: 'hot', when: { on: 'time', at: 480 }, lines: [cendeng('太阳烧起来了。快，把纸挪到背阴的地方！', 'The sun’s flaring up. Quick, get that sheet into the shade!', 'worried'), lingqi('……谢谢。', '... Thank you.', 'warm')] },
    ],
    lost: {
      core: [cendeng('今天到此为止。……那张纸我不会撕的，你放心。', 'That’s enough for tonight. ... I won’t take the page down. You have my word.', 'worried'), lingqi('复盘：步枪太多。引力炮车可以把他们拢到一起。', 'Review: too many rifles. Gravity guns would have gathered them up.', 'calm')],
      burnt: [lingqi('核心过热，自动关机。纸张耐热上限：未知。请快一点。', 'Core overheated, shutting down. Heat tolerance of paper: unknown. Please be quicker.', 'worried')],
      any: [lingqi('距离那张纸：比昨天近。', 'Distance to the sheet of paper: less than yesterday.', 'calm')],
    },
    won: [
      { heard: 'first', lines: [
        lingqi('现在够近了。请问，我可以念下去吗？', 'I am close enough now. May I read the rest?', 'worried'),
        cendeng('这儿太黑。拿到灯底下去念。工具箱给我。', 'It’s too dark here. Read it by the lamp. Give me the toolbox.', 'warm'),
        lingqi('工具箱：四十一公斤。', 'Toolbox: forty-one kilograms.', 'calm'),
        cendeng('……提得动。', '... I can manage.', 'worried'),
      ] },
      { lines: [
        cendeng('……门开了。小声点，都睡着呢。', '... The door’s open. Keep it down, they’re all asleep.', 'worried'),
        lingqi('收到。锯轮：关。探照灯：关。脚步声：关。', 'Understood. Saws: off. Lights: off. Footsteps: off.', 'warm'),
        cendeng('那张纸你带走。到灯底下再念，这儿看不清。', 'Take that page with you. Read it by the lamp. You can’t see a thing in here.', 'warm'),
      ] },
    ],
    page: { item: t('一张住址登记表，填了一半', 'A form for a change of address, half filled in'), note: t('姓名：零七。原住址：待机舱。现住址：门边那把椅子。离开日期：空白。', 'Name: Zero-Seven. Previous address: standby bay. New address: the chair by the door. Leaving on: blank.') },
  },
]
