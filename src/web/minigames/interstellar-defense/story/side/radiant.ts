// What is said in the two errands and the two trials of this people.
import { t } from '../../types'
import type { Script } from '../types'

export const RADIANT_SIDE: readonly Script[] = [
  // ---- 60: a ticket for the inspector --------------------------------------------------------------
  { n: 60, about: t('一艘载着病人的慢船要过两段断桥，沿途的航标被暗械关了。', 'A slow ship full of patients has to cross two broken spans, and the machines have switched off the buoys.'),
    brief: [
      { who: 'xianzhao', say: t('医疗船停在码头，十九位病人，票都买过了。', 'The hospital ship is at the pier. Nineteen patients, all fares paid.'), look: { spot: 'pier' } },
      { who: 'lingqi', say: t('通告：检修期间停航。航标已全部关闭。', 'Notice: no traffic during maintenance. All buoys are off.'), mood: 'calm', look: 'foe' },
      { who: 'xianzhao', say: t('桥断了两段，航标亮着，船才看得见边。', 'The bridge is broken in two places. The ship can only see the edge while the light burns.'), mood: 'worried', look: { spot: 'span0' } },
      { who: 'xianzhao', say: t('一处开关在前线传送门，另一处在回收场。占住哪里，哪里就亮。', 'One switch is at the front gate, the other at the salvage yard. The light burns wherever we hold the place.'), look: { spot: 'buoy0' } },
      { who: 'crew', say: t('一分钟后离港。灯不亮，我们就停着等，船上的人睡得浅。', 'We leave in a minute. Without a light we stop and wait. The people on board sleep lightly.'), look: { spot: 'ship' } },
      { who: 'xianzhao', say: t('四分半钟内要到彼岸。账我路上再算。', 'Four and a half minutes to the far shore. I will do the sums on the way.'), look: { spot: 'shore' } },
    ],
    calls: [
      { id: 'sail', when: { on: 'task', id: 'sail' }, must: true, lines: [{ who: 'crew', say: t('缆绳解开了。我们慢，但是不掉头。', 'Lines are off. We are slow, but we do not turn back.'), look: { spot: 'ship' } }] },
      { id: 'lit', when: { on: 'task', id: 'lit' }, lines: [{ who: 'xianzhao', say: t('航标亮了一盏。光刚好够一条船。', 'One buoy is lit. Just enough light for one ship.'), mood: 'glad' }] },
      { id: 'moor', when: { on: 'task', id: 'moor' }, lines: [{ who: 'crew', say: t('前面没有灯，我们先停着。', 'No light ahead. We are stopping here.'), look: { spot: 'ship' } }, { who: 'crew', say: t('不急，病人刚睡着。', 'No hurry, they have just fallen asleep.'), mood: 'warm' }] },
      { id: 'dark', when: { on: 'task', id: 'dark' }, lines: [{ who: 'lingqi', say: t('航标已恢复关闭。请乘客耐心等候。', 'The buoy is off again. Passengers are asked to be patient.'), look: 'foe' }] },
      { id: 'passed', when: { on: 'task', id: 'passed' }, lines: [{ who: 'crew', say: t('过了一段。底下什么也没有，别告诉病人。', 'One span is behind us. There is nothing below. Do not tell the patients.'), look: { spot: 'ship' } }] },
      { id: 'second', when: { on: 'task', id: 'passed', n: 2 }, lines: [{ who: 'crew', say: t('两段都过了。前面的桥是整的。', 'Both spans are behind us. The rest of the bridge is whole.'), mood: 'glad', look: { spot: 'shore' } }] },
      { id: 'hurt', when: { on: 'task', id: 'hurt' }, lines: [{ who: 'xianzhao', say: t('船身漏光了。先护船，账可以晚点算。', 'The hull is leaking light. The ship first, the books can wait.'), mood: 'worried', look: { spot: 'ship' } }] },
      { id: 'tight', when: { on: 'task', id: 'tight' }, must: true, lines: [{ who: 'crew', say: t('再等下去，天亮前就靠不了岸了。', 'If we wait much longer, we will not make the shore by dawn.'), mood: 'worried', look: { spot: 'ship' } }] },
    ],
    lost: {
      core: [{ who: 'xianzhao', say: t('大本营先倒了，船还在桥上，回头也没有码头了。', 'Our base fell first. The ship is out on the bridge with no pier to go back to.'), mood: 'grave' }, { who: 'xianzhao', say: t('派去点灯的人太多，家里就空了。', 'Send too many out to light the way, and nobody is left at home.') }],
      ship: [{ who: 'crew', say: t('病人都接上来了，船没了。', 'We got the patients out. The ship is gone.'), mood: 'grave' }, { who: 'xianzhao', say: t('它走得慢，谁都追得上。前面的路要先清出来。', 'It is slow, and anybody can catch it. The road ahead has to be clear first.') }],
      late: [{ who: 'crew', say: t('天亮前到不了了，我们掉头回码头。', 'We cannot make it by dawn. We are going back to the pier.'), mood: 'grave' }, { who: 'xianzhao', say: t('航标早一点亮，它就少等一会儿。', 'Every minute a buoy is lit sooner is a minute less it has to wait.') }],
      any: [{ who: 'xianzhao', say: t('船没有靠岸。票钱我退，船我再借一条。', 'The ship did not land. I will refund the fares and borrow another ship.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'crew', say: t('靠岸了。船壳几乎没掉漆，病人问怎么这么快。', 'We are in. Hardly a scratch on the paint, and the patients ask why it was so quick.'), mood: 'glad' }, { who: 'xianzhao', say: t('船长要付我护航费。我翻遍账本，没有这一栏。', 'The captain wants to pay me for the escort. I went through the whole ledger. There is no such column.'), mood: 'amused' }] },
      { mark: { k: 'task', id: 'dark' }, lines: [{ who: 'crew', say: t('靠岸了。灯灭过一回，又亮了，夜航就是这样。', 'We are in. The light went out once and came back. That is what sailing at night is like.'), mood: 'warm' }, { who: 'xianzhao', say: t('十九位，一位不少。', 'Nineteen, and nobody is missing.') }] },
      { lines: [{ who: 'crew', say: t('靠岸了。有人想再坐一趟。', 'We are in. Somebody would like to go again.'), mood: 'warm' }, { who: 'xianzhao', say: t('十九位，一位不少。票根我都收好了。', 'Nineteen, and nobody is missing. I have kept all the stubs.') }] },
    ],
    page: { item: t('一张旧船票，旅客栏写着「检修员」', 'An old ticket. Under “passenger” it says “inspector”'), note: t('从船舱坐垫底下找到的，一千年前的全价客票。那时候的检修员坐在客舱里，有人还给它留了靠窗的位子。票根缺了一角，像是被谁留作纪念。', 'Found under a cushion on board: full fare, a thousand years old. In those days the inspector sat in the cabin, and somebody had kept it a seat by the window. One corner is torn off, as if to remember it by.') } },

  // ---- 61: no interest -----------------------------------------------------------------------------
  { n: 61, about: t('三座避难站等着一束光，井却在守门人手里。', 'Three shelters are waiting for a little light, and the well is in the hands of the keepers.'),
    brief: [
      { who: 'xianzhao', say: t('长堤上有三座避难站，停电以后窗子一直是黑的。', 'There are three shelters along the causeway. Their windows have been dark since the power went.'), look: { spot: 'shelter0' } },
      { who: 'cendeng', say: t('星能井归我们管。手续没齐，今晚一度电也不能放。', 'The star well is ours to look after. The papers are incomplete. Nothing flows tonight.'), mood: 'grave', look: 'foe' },
      { who: 'xianzhao', say: t('手续要办四十天。站里的人等不了四十天。', 'The papers take forty days. The people in there do not have forty days.'), mood: 'worried' },
      { who: 'xianzhao', say: t('井在我们手里，二十秒就能攒满一份光。一份够亮一座站。', 'While the well is ours, it fills one load of light every twenty seconds. One load is enough for one shelter.'), look: { spot: 'well' } },
      { who: 'xianzhao', say: t('三座都要在四分钟内亮起来。先送哪座，听你的。', 'All three have to be lit within four minutes. Which one comes first is up to you.'), look: 'field' },
      { who: 'xianzhao', say: t('利息那一栏，我先空着。', 'I am leaving the column for interest empty for now.') },
    ],
    calls: [
      { id: 'well', when: { on: 'task', id: 'well' }, lines: [{ who: 'xianzhao', say: t('井是我们的了。光流出来，声音像倒茶。', 'The well is ours. The light runs out with a sound like tea into a cup.'), mood: 'glad', look: { spot: 'well' } }] },
      { id: 'load', when: { on: 'task', id: 'load' }, lines: [{ who: 'xianzhao', say: t('第一份光攒满了。三扇黑窗子都看着我们。', 'The first load is full. Three dark windows are looking at us.') }] },
      { id: 'first', when: { on: 'task', id: 'light' }, must: true, lines: [{ who: 'xianzhao', say: t('第一座亮了，窗子里有人挥手。', 'The first one is lit. Somebody is waving from the window.'), mood: 'warm' }, { who: 'cendeng', say: t('那里有人？我的名单上写着「空」。', 'There are people in there? My list says “empty”.'), mood: 'worried' }] },
      { id: 'second', when: { on: 'task', id: 'light', n: 2 }, lines: [{ who: 'cendeng', say: t('第二座也有人。这份名单是我签的字。', 'People in the second one as well. I signed that list.'), mood: 'worried' }] },
      { id: 'cut', when: { on: 'task', id: 'cut' }, lines: [{ who: 'xianzhao', say: t('井又被拿回去了。已经攒下的都算数。', 'They have taken the well back. Whatever we have gathered still counts.'), look: { spot: 'well' } }] },
    ],
    lost: {
      core: [{ who: 'xianzhao', say: t('家先没了，光也就没有地方出发。', 'Our own house fell first, and the light had nowhere to set out from.'), mood: 'grave' }, { who: 'xianzhao', say: t('井边站着的人，也得够一半守在家门口。', 'For everybody at the well there should be somebody at our own door.') }],
      late: [{ who: 'xianzhao', say: t('还有窗子黑着，时间已经不够了。', 'There are still dark windows, and not enough time left.'), mood: 'grave' }, { who: 'xianzhao', say: t('井要占满六十秒。早点去，丢了马上拿回来，中间断开也不要紧。', 'The well has to be ours for sixty seconds in all. Go early, and take it back at once. Breaks do no harm.') }],
      unsent: [{ who: 'xianzhao', say: t('光攒够了，时间却没了。还有窗子黑着。', 'There was enough light, but no time left. There are still dark windows.'), mood: 'grave' }, { who: 'xianzhao', say: t('满一份就送一份。光留在手里，谁也照不亮。', 'Send every load as soon as it is full. Light that stays in our hands shines for nobody.') }],
      any: [{ who: 'xianzhao', say: t('今晚没送成。我把路线重新画了一遍。', 'We did not get it there tonight. I have drawn the route again.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'cendeng', say: t('三座都亮了，用了不到三分钟。我们的手续要四十天。', 'All three are lit, in under three minutes. Our papers take forty days.'), mood: 'warm' }, { who: 'cendeng', say: t('章在我这里。你把借条拿来。', 'The stamp is with me. Bring me the IOU.') }] },
      { mark: { k: 'task', id: 'cut' }, lines: [{ who: 'cendeng', say: t('我们抢回来过一次，你们又拿走了。幸好。', 'We took it back once, and you took it again. Just as well.'), mood: 'warm' }, { who: 'cendeng', say: t('章在我这里。你把借条拿来。', 'The stamp is with me. Bring me the IOU.') }] },
      { lines: [{ who: 'cendeng', say: t('三座站，四十七个人。名单上写的是零。', 'Three shelters, forty-seven people. My list said zero.'), mood: 'worried' }, { who: 'cendeng', say: t('章在我这里。你把借条拿来。', 'The stamp is with me. Bring me the IOU.'), mood: 'warm' }] },
    ],
    missed: { first: [{ who: 'xianzhao', say: t('灯亮的时候，每扇窗子后面都有人。', 'When the lamps came on, there was somebody behind every window.'), mood: 'warm' }] },
    page: { item: t('盖着「零利息」章的借条', 'The IOU, stamped “zero interest”'), note: t('章是岑灯盖的，用力太大，纸背都透了红。翻过来看印子的时候，我发现背面原来有字，墨很淡，灯下看不清。等天亮再看。', 'Cen Deng put the stamp on it, so hard that the red shows through. When I turned the paper over to look, there was writing on the back, too faint for lamplight. I will try again when it gets light.') } },

  // ---- 70: the second watch ------------------------------------------------------------------------
  { n: 70, about: t('旧灯塔的正面有人站岗，背面一千年没人想起过。', 'Somebody has always watched the front of the old lighthouse. For a thousand years nobody thought of its back.'),
    brief: [
      { who: 'xianzhao', say: t('这座灯塔比借条还老。镜盾卫一直站在它前面。', 'This lighthouse is older than the IOU. Mirror guards have always stood in front of it.'), look: { spot: 'tower' } },
      { who: 'lingqi', say: t('编号缺失，检修记录缺失。处理意见：拆除。', 'Number missing. Service record missing. Recommended action: removal.'), look: 'foe' },
      { who: 'xianzhao', say: t('射钉机从桥上来，影刃从桥边来，两拨轮着上。', 'The nailers take the bridge, the shades take the brink, and they come in turns.'), mood: 'worried', look: 'front' },
      { who: 'xianzhao', say: t('影刃落地以前，桥边会闪几秒。', 'The brink flickers for some seconds before the shades land.') },
      { who: 'xianzhao', say: t('守三分半钟。钉子用镜子还回去，至少十发，我来数。', 'Three and a half minutes. Send the nails back with the mirrors, ten at least. I will count.'), look: { spot: 'tower' } },
    ],
    calls: [
      { id: 'nails', when: { on: 'task', id: 'nails' }, lines: [{ who: 'xianzhao', say: t('钉子到了。收据不用开。', 'Here come the nails. No receipt needed.'), mood: 'amused', look: 'front' }] },
      { id: 'mirror', when: { on: 'task', id: 'mirror' }, lines: [{ who: 'xianzhao', say: t('还回去一发。', 'One of them has gone back.'), mood: 'glad' }] },
      { id: 'even', when: { on: 'task', id: 'mirror', n: 10 }, lines: [{ who: 'xianzhao', say: t('十发，账平了。再多的算赠品。', 'Ten. We are even. Any more are on the house.'), mood: 'amused' }] },
      { id: 'flicker', when: { on: 'task', id: 'flicker' }, must: true, lines: [{ who: 'xianzhao', say: t('桥边在闪。那一侧从来没人站岗。', 'The brink flickers. Nobody has ever stood guard on that side.'), mood: 'worried', look: { spot: 'flank' } }] },
      { id: 'touched', when: { on: 'task', id: 'touched' }, lines: [{ who: 'xianzhao', say: t('灯塔挨了一刀。它一声没吭。', 'The lighthouse has taken a cut. It did not make a sound.'), mood: 'worried', look: { spot: 'tower' } }] },
      { id: 'half', when: { on: 'task', id: 'half' }, must: true, lines: [{ who: 'xianzhao', say: t('塔身裂了一半，灯还亮着。', 'Half of the walls are cracked. The lamp still burns.'), mood: 'grave', look: { spot: 'tower' } }] },
    ],
    lost: {
      core: [{ who: 'xianzhao', say: t('灯塔还亮着，家里却黑了。', 'The lighthouse still burned, but our own house went dark.'), mood: 'grave' }, { who: 'xianzhao', say: t('它们也从另一座桥上来，那边也得有人。', 'They use the other bridge as well. It needs somebody too.') }],
      lighthouse: [{ who: 'xianzhao', say: t('塔倒了。灯灭之前，它朝我们这边闪了一下。', 'The tower fell. Before the lamp went out, it blinked in our direction.'), mood: 'grave' }, { who: 'xianzhao', say: t('桥边一闪，就把最重的一下留给那里。', 'Whenever the brink flickers, save your heaviest blow for that spot.') }],
      mirrors: [{ who: 'xianzhao', say: t('塔守住了，钉子却没还够十发，账对不上。', 'The tower stands, but fewer than ten nails went back. The books do not balance.'), mood: 'grave' }, { who: 'xianzhao', say: t('带镜盾卫的编队多派几队，还得站在射钉机前面。', 'It takes more squads with mirror guards, and they have to face the nailers.') }],
      any: [{ who: 'xianzhao', say: t('没守住。我去把砖一块块捡回来。', 'We did not hold it. I will go and pick up the bricks one by one.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'xianzhao', say: t('三分半钟，没有一把刀碰到它。', 'Three and a half minutes, and not one blade touched it.'), mood: 'glad' }, { who: 'lingqi', say: t('更正：该设备有两班岗。拆除意见撤回。', 'Correction: this equipment is guarded by two shifts. Removal is withdrawn.') }] },
      { mark: { k: 'task', id: 'half' }, lines: [{ who: 'xianzhao', say: t('裂了一半，还站着。灯一次也没眨。', 'Half of it is cracked, and it stands. The lamp has not blinked once.'), mood: 'warm' }, { who: 'lingqi', say: t('更正：该设备有人看护。拆除意见撤回。', 'Correction: this equipment is being looked after. Removal is withdrawn.') }] },
      { lines: [{ who: 'xianzhao', say: t('守住了。钉子也还清了，一发没留。', 'It stands. And the nails have been paid back.'), mood: 'glad' }, { who: 'lingqi', say: t('更正：该设备有人看护。拆除意见撤回。', 'Correction: this equipment is being looked after. Removal is withdrawn.') }] },
    ],
    page: { item: t('一张排班表，灯塔背后多了第二班岗', 'A duty roster with a second watch behind the lighthouse'), note: t('背面空了一千年，今晚添了一行字。零七派了一台影刃来站岗，理由写的是「防止未经登记的拆除」。它的第一条记录：远处有很多翅膀的声音，正往灯这边来。', 'The back stood empty for a thousand years. Tonight there is a new line. Zero-Seven has sent a shade to stand there, “to prevent unregistered removal”. Its first entry: the sound of many wings, far off, coming towards the lamp.') } },

  // ---- 71: a paper ship ----------------------------------------------------------------------------
  { n: 71, about: t('两艘日轮舰要回家，守门人把它们当成了入侵。', 'Two sunships want to come home, and the keepers take them for an invasion.'),
    brief: [
      { who: 'xianzhao', say: t('两艘日轮舰巡航回来，航线从长堤正上方过。', 'Two sunships are back from patrol. Their course leads right over the causeway.'), look: { spot: 'harbour' } },
      { who: 'cendeng', say: t('天上来了两盏大灯，没有报过班次。防空架推出去。', 'Two big lights in the sky, on no schedule of mine. Roll out the missile racks.'), mood: 'worried', look: 'foe' },
      { who: 'xianzhao', say: t('一座已经架好了，另一座还在路上，会架在更远的地方。', 'One rack is up already. The other one is still on its way and will stand further off.'), look: { spot: 'rack0' } },
      { who: 'xianzhao', say: t('船很旧，也很薄。两座都要拆掉，天上才算有路。', 'The ships are old and thin. There is no way through the sky until both racks are gone.') },
      { who: 'crew', say: t('我们等你一句话。等不到，到点我们也得走，舱里的光不多了。', 'We are waiting for your word. Without it we have to leave anyway. There is not much light left on board.'), look: { spot: 'harbour' } },
      { who: 'xianzhao', say: t('四分钟后宵禁，过了归港线才算到家。', 'Curfew is in four minutes. Home is on the other side of the harbour line.'), look: { spot: 'home' } },
    ],
    calls: [
      { id: 'crews', when: { on: 'task', id: 'crews' }, lines: [{ who: 'cendeng', say: t('导弹手到位。抬头太久脖子会酸，轮着看。', 'Rocketeers in position. Take turns looking up, it is hard on the neck.'), look: 'foe' }] },
      { id: 'rack', when: { on: 'task', id: 'rack', n: 2 }, must: true, lines: [{ who: 'xianzhao', say: t('第二座防空架立起来了，就在归港线边上。', 'The second rack is up, right beside the harbour line.'), mood: 'worried', look: { spot: 'rack1' } }] },
      { id: 'silent', when: { on: 'task', id: 'silent' }, lines: [{ who: 'xianzhao', say: t('一座哑了。天上安静了一半。', 'One of them has gone quiet. That is half of the sky.'), mood: 'glad' }] },
      { id: 'clear', when: { on: 'task', id: 'silent', n: 2 }, lines: [{ who: 'xianzhao', say: t('两座都哑了，天上空出一条路。', 'Both are quiet. There is a way through the sky.'), mood: 'glad', look: { spot: 'home' } }] },
      { id: 'launch', when: { on: 'task', id: 'launch' }, must: true, lines: [{ who: 'crew', say: t('起航了。家里的灯还给我们留着吗？', 'We are off. Is the lamp at home still on for us?'), mood: 'warm' }] },
      { id: 'lost', when: { on: 'task', id: 'lost' }, must: true, lines: [{ who: 'crew', say: t('一艘落下去了。人都出来了，在堤上。', 'One ship is down. The crew got out, they are all on the causeway.'), mood: 'grave' }] },
      { id: 'home', when: { on: 'task', id: 'home' }, must: true, lines: [{ who: 'crew', say: t('过线了。原来从家里看，长堤这么亮。', 'We are across. So this is how bright the causeway looks from home.'), mood: 'glad', look: { spot: 'home' } }] },
    ],
    lost: {
      core: [{ who: 'xianzhao', say: t('船还没到家，家先没了。', 'The ships had not come home yet, and home was gone.'), mood: 'grave' }, { who: 'xianzhao', say: t('路要往前清，家门口也不能空着。', 'Clear the road ahead, but do not leave our own door open.') }],
      ships: [{ who: 'crew', say: t('两艘都落了。人没事，在堤上坐成一排。', 'Both ships are down. The crews are fine, sitting in a row on the causeway.'), mood: 'grave' }, { who: 'xianzhao', say: t('停着也会挨打。先守住锚地，等防空架哑了、前面空了再放行。', 'They can be hit at the mooring too. Hold it, and let them go once the racks are quiet and the road is clear.') }],
      racks: [{ who: 'xianzhao', say: t('船到家了，防空架还对着天。下一艘怎么办？', 'A ship is home, but a rack still points at the sky. What about the next one?'), mood: 'grave' }, { who: 'xianzhao', say: t('烈阳风暴和至日晷隔着老远也够得着它。', 'A sunstorm or a solstice dial reaches it from far away.') }],
      late: [{ who: 'crew', say: t('宵禁了。我们没过那条线，回锚地等明天。', 'Curfew. We are not across the line. We are going back to wait for tomorrow.'), mood: 'grave' }, { who: 'xianzhao', say: t('船跟着大军走。大军推不过归港线，它们也过不去。', 'The ships fly with the army. If the army does not get past the harbour line, neither do they.') }],
      any: [{ who: 'xianzhao', say: t('今晚没人到家。灯我先不关。', 'Nobody came home tonight. I will leave the lamp on.'), mood: 'grave' }],
    },
    won: [
      { stars: 3, lines: [{ who: 'crew', say: t('两艘都到了。锚地的老位置，还是热的。', 'Both of us are in. Our old berths are still warm.'), mood: 'glad' }, { who: 'cendeng', say: t('班次我补上了：巡航两艘，全数归港。', 'I have entered it in the schedule: patrol, two ships, all home.'), mood: 'warm' }] },
      { mark: { k: 'task', id: 'lost' }, lines: [{ who: 'crew', say: t('到了一艘。另一艘的人走着回来，已经看见灯了。', 'One ship is in. The crew of the other one is walking. They can see the lamp already.'), mood: 'warm' }, { who: 'cendeng', say: t('班次我补上了。下次请提前说一声。', 'I have entered it in the schedule. Let us know beforehand next time.') }] },
      { lines: [{ who: 'crew', say: t('到家了。灯真的还留着。', 'We are home. The lamp really was still on.'), mood: 'glad' }, { who: 'cendeng', say: t('班次我补上了。下次请提前说一声。', 'I have entered it in the schedule. Let us know beforehand next time.') }] },
    ],
    page: { item: t('一只用借条叠成的船', 'A ship folded out of an IOU'), note: t('巡航员在天上等得太久，把借条叠成了船。我本来想收折旧费，后来把它放在了窗台上。船头总是自己转过去，朝着虫巢那边。最后一笔光，好像就在那里。', 'Up there the wait was so long that the crew folded their IOU into a ship. I meant to charge for the wear. Then I put it on the window sill. Its bow keeps turning towards the nest of the swarm. The last of the light seems to be there.') } },
]
