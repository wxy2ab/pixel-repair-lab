// The night the lamps went out, the scenes of the keepers and of the swarm, and the morning on which the ordinary ships came in.
// Whatever a scene talks about hangs in it as an actor of its own: at the gate the gate itself and its five lamps, in the homes the
// furniture somebody uses. The places bring sky, floor and walls. `enter` alone means that somebody comes in from the first spot,
// `enter` with `to` that they stand there when the picture cuts. Every clock stands at 3:12 until it does `work`, and only the last
// one does.
// Seen with the real theatre: somebody who speaks looks at the one who spoke before, or at the nearest person within five metres, so a
// face needs the camera on that side. Small and tall ones fit into one picture only from some metres away, a mountain and somebody else
// only when that one stands much closer to the viewer. Three pictures look in from outside, out of the dark: nobody knocks, somebody
// answers, and in the end the lamps shine out there.
import { t, type Text } from '../types'
import type { Actor, Line, Scene, Voice } from './types'

type Spot = Actor['at']
const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood']): Line => ({ who, say: t(zh, en), mood })
const cendeng = by('cendeng'), xiaohui = by('xiaohui'), xianzhao = by('xianzhao'), lingqi = by('lingqi'), shanya = by('shanya'), laoshan = by('laoshan'), muhou = by('muhou'), recruit = by('recruit'), crew = by('crew'), narrator = by('narrator')
const thing = (id: string, figure: string, x: number, y: number, more?: Partial<Actor>): Actor => ({ id, figure, at: [x, y], ...more })
const scene = (id: Scene['id'], title: Text, place: Scene['place'], brief: Text, actors: readonly Actor[], shots: Scene['shots']): Scene => ({ id, title, place, brief, actors, shots })

const walk = (who: string, x: number, y: number, turn?: number) => ({ who, does: 'walk' as const, to: [x, y] as Spot, turn })
const there = (who: string, x: number, y: number, turn?: number) => ({ who, does: 'enter' as const, to: [x, y] as Spot, turn })
const enter = (...ids: string[]) => ids.map(who => ({ who, does: 'enter' as const }))

/** The five lamps before the gate from left to right: keepers, swarm, radiant, dark machines, mountain. */
const LAMPS: readonly Spot[] = [[-6.8, 2.9], [-3.5, 2.1], [0, 1.8], [3.5, 2.1], [6.8, 2.9]]
const lamps = (burn: boolean) => LAMPS.map((at, k): Actor => ({ id: `lamp${k + 1}`, figure: 'lampstand', at, turn: 270, ...!burn && { dark: true as const } }))
const gate = (burns: boolean): Actor => ({ id: 'gate', figure: 'gate', at: [0, 5], turn: 270, ...!burns && { dark: true as const } })
/** It hangs on the ring of the gate. The first scene and the last one look at it from the same spot. */
const clock = thing('clock', 'clock', 2.75, 4.5, { turn: 270 }), CLOCK = { at: [2.75, 4.5] as Spot, far: 3.4, up: 2.05, from: 262 }
/** The guardroom as it always is: the door on the left with a chair on which nobody ever sits, the desk with the shift book on the right. */
const GUARDROOM: readonly Actor[] = [
  thing('door', 'door', -4.2, 3.6, { turn: 270 }), thing('empty', 'chair', -2.6, 3.1, { turn: 270 }), thing('wallclock', 'clock', 1.4, 4.4, { turn: 270 }),
  thing('desk', 'desk', 3, 2.2, { turn: 180 }), thing('seat', 'chair', 3, 2.95, { turn: 270 }), thing('book', 'logbook', 2.95, 2.1, { turn: 90 }), thing('light', 'lamp', 3.55, 2.32), thing('tea', 'cup', 3.4, 1.95), thing('stove', 'stove', 5.4, 3.2, { turn: 240 }), thing('kettle', 'kettle', 5.4, 3.2, { turn: 200 }),
]

export const SCENES: readonly Scene[] = [
  scene('prologue', t('三点十二分', 'Twelve Past Three'), 'stargate',
    t('夜班没来，灯灭了。五族都以为，是别人碰了开关。', 'The night shift never came, and the lamps went out. Each of the five peoples thinks that somebody else touched the switch.'), [
      gate(true), ...lamps(true), clock,
      thing('desk', 'desk', 5.4, -1.3, { turn: 180 }), thing('seat', 'chair', 5.4, -.55, { turn: 270 }), thing('cendeng', 'cendeng', 5.4, -.55, { turn: 270 }), thing('book', 'logbook', 5.3, -1.35, { turn: 90 }), thing('tea', 'cup', 5.85, -1.2), thing('light', 'lamp', 4.85, -1.15), thing('stove', 'stove', 7.5, -.2, { turn: 240 }), thing('kettle', 'kettle', 7.5, -.2, { turn: 200 }),
      // Four corners of the night. Each is seen when its turn comes, and all of them together once, around the dark gate.
      thing('eggs1', 'eggs', -6.9, -1.3, { off: true }), thing('eggs2', 'eggs', -6.1, -.7, { off: true, turn: 70 }), thing('eggs3', 'eggs', -7.4, -2.3, { off: true, turn: 140 }), thing('egg', 'egg', -6.2, -1.9, { off: true }), thing('xiaohui', 'xiaohui', -5.6, -1.6, { off: true, turn: 250 }),
      thing('xianzhao', 'xianzhao', -2.5, -3.4, { off: true, turn: 285 }), thing('crate', 'crate', -3.2, -3.2, { off: true }), thing('candle', 'candle', -3.2, -3.2, { off: true }),
      thing('lingqi', 'lingqi', 1.2, -4.1, { off: true, turn: 265 }), thing('console', 'console', 2.5, -3.6, { off: true, turn: 215 }), thing('toolbox', 'toolbox', .4, -4.4, { off: true, turn: 300 }),
      thing('laoshan', 'laoshan', -8.6, 8.8, { off: true, turn: 290 }), thing('shanya', 'shanya', -8.5, 2.7, { off: true, turn: 265 }),
    ], [
      { at: [0, 3.4], far: 17, up: 4.4, from: 266, light: .8, acts: [{ who: 'cendeng', does: 'sit' }], lines: [narrator('这扇星门很旧了，旧到会自己哼歌。', 'This star gate is so old that it hums to itself.'), narrator('门前五盏灯，一直亮着。谁点的，没人记得了。', 'The five lamps in front of it have always been lit. By whom, nobody remembers.')] },
      { at: [5.4, -.9], far: 3.7, up: 1.7, from: 284, cut: true, light: .75, acts: [{ who: 'cendeng', does: 'work' }], lines: [cendeng('二十二点。夜班没到。', 'Ten o’clock. No night shift.', 'calm')] },
      { at: [5.5, -.9], far: 3, up: 1.6, from: 262, light: .6, lines: [cendeng('零点。没到。茶热了第二遍。', 'Midnight. Still nobody. I’ve warmed the tea up again.', 'calm')] },
      { at: [5.6, -1], far: 2.4, up: 1.45, from: 278, light: .5, acts: [{ who: 'cendeng', does: 'work' }], lines: [cendeng('三点。没到。第四遍。', 'Three o’clock. Nobody. That’s the fourth time.', 'worried')] },
      // The hum stops a minute before the light goes, and of all those who are up or asleep that night only one takes notice.
      { at: [0, 3.6], far: 10, up: 2.6, from: 274, cut: true, light: .5, lines: [narrator('三点十一分，门不哼了。谁也没留意。', 'At eleven minutes past three the gate stopped humming. Nobody noticed.')] },
      { at: [-7.2, 7.2], far: 13.5, up: 2.8, from: 252, cut: true, light: .36, acts: [...enter('laoshan', 'shanya'), { who: 'laoshan', does: 'sleep' }], lines: [laoshan('……嗯？', '... Mm?', 'worried')] },
      { at: [-8.5, 2.7], far: 2.5, up: .9, from: 256, cut: true, light: .36, lines: [shanya('它醒了！刚才还睡得好好的。', 'It’s awake! And it was sleeping so nicely just now.', 'worried'), shanya('才睡了一千年。', 'It had only been a thousand years.', 'worried')] },
      { ...CLOCK, cut: true, light: .5, lines: [narrator('三点十二分。', 'Twelve minutes past three.')] },
      { at: [0, 2.8], far: 13.6, up: 2.3, from: 270, cut: true, light: .05, acts: ['lamp1', 'lamp2', 'lamp3', 'lamp4', 'lamp5', 'gate'].map(who => ({ who, does: 'dim' as const })), lines: [], seconds: 2.4 },
      { at: [0, 2.8], far: 12.8, up: 2.2, from: 270, light: .05, lines: [narrator('五盏灯，一起灭了。', 'All five lamps went out at once.')] },
      { at: [-6, -1.6], far: 2.7, up: .95, from: 292, cut: true, light: .12, acts: enter('eggs1', 'eggs2', 'eggs3', 'egg', 'xiaohui'), lines: [xiaohui('谁把歌关了？', 'Who turned off the song?', 'worried'), xiaohui('……还差一下呢！', '... There was one more beat to go!', 'worried')] },
      // Everybody is alone with this. Whoever has had a turn steps out of the next picture, until all of them are seen at once.
      { at: [-2.6, -3.4], far: 2.8, up: 1.75, from: 256, cut: true, light: .12, acts: [...enter('xianzhao', 'crate', 'candle'), { who: 'xiaohui', does: 'leave' }], lines: [xianzhao('灯光五盏，借期一夜。', 'The light of five lamps, lent for one night.', 'calm'), xianzhao('……逾期一千年。', '... A thousand years overdue.', 'grave')] },
      { at: [1.3, -4], far: 3.3, up: 1.5, from: 280, cut: true, light: .12, acts: [...enter('lingqi', 'console', 'toolbox'), { who: 'xianzhao', does: 'leave' }], lines: [lingqi('故障代码 0312。检修队，开机。', 'Fault code 0312. Repair crew, start up.', 'calm'), lingqi('手册共四十一条。现有四十条。', 'Rules in the manual: forty-one. Rules present: forty.', 'worried')] },
      { at: [0, 0], far: 19, up: 8.5, from: 270, cut: true, light: .08, acts: enter('xiaohui', 'xianzhao'), lines: [narrator('每一家都以为，是别人碰了开关。', 'Each of them was sure that somebody else had touched the switch.')] },
      { at: [1.5, 1.4], far: 4.4, up: 1.5, from: 94, cut: true, light: .1, acts: [there('cendeng', 2.3, .3, 110), there('light', 2.15, 1.35), walk('cendeng', 1.5, 1.3, 90)], lines: [cendeng('来换班的人，会先敲门。', 'Whoever comes to relieve you knocks first.', 'calm'), cendeng('……没有人敲门。', '... Nobody has knocked.', 'worried')] },
    ]),

  scene('open-human', t('十点的岗', 'Due at Ten'), 'gatehouse',
    t('夜班没来，来了一支箭，箭上绑着一封很客气的信。', 'The night shift does not come. An arrow does, with a very polite letter tied to it.'), [
      ...GUARDROOM, thing('cup', 'cup', 2.6, 2.38),
      thing('cendeng', 'cendeng', 3, 2.95, { turn: 270 }), thing('recruit', 'recruit', -4.2, 4.2, { off: true, turn: 290 }),
    ], [
      { at: [2.6, 2.2], far: 6.8, up: 2.1, from: 262, light: .32, acts: [{ who: 'cendeng', does: 'sit' }], lines: [cendeng('大衣十点就穿好了。', 'I had my coat on at ten.', 'calm'), cendeng('那杯是给夜班的。没人来喝，也没舍得倒。', 'That cup’s for the night shift. Nobody’s drunk it, and I can’t bring myself to pour it away.', 'worried')] },
      { at: [3, 2.3], far: 2.4, up: 1.6, from: 284, cut: true, light: .32, acts: [{ who: 'cendeng', does: 'work' }], lines: [cendeng('日志停在三点十二分。', 'The log stops at 3:12.', 'grave'), cendeng('交班簿最后一页，五个格子，全空着。', 'Last page of the shift book: five boxes, all of them empty.', 'calm'), cendeng('上头还有一行，也空着。可是纸是凹的，有人写过。', 'There’s a line above them. Blank as well. But the paper is dented. Somebody wrote there once.', 'worried')] },
      { at: [-.6, 2], far: 5.6, up: 1.7, from: 298, cut: true, light: .32, acts: [{ who: 'door', does: 'work' }, there('recruit', -3.6, 2.6, 330), walk('recruit', 1.5, 1.6, 45)], lines: [recruit('门上钉着一支箭！', 'There’s an arrow in our door!', 'worried'), recruit('箭上绑着信。字写得真好看。', 'It’s got a letter tied to it. Lovely handwriting.', 'calm')] },
      { at: [1.5, 1.6], far: 2.3, up: 1.6, from: 312, cut: true, light: .32, acts: [{ who: 'recruit', does: 'work' }], lines: [recruit('「请于天亮前，归还灯光五盏。」', '“Kindly return our five lights before daybreak.”', 'calm'), recruit('下面还有一行小字：「用箭送信，敬请原谅。」', 'And in small letters: “Please forgive the arrow.”', 'amused')] },
      { at: [2, 2.2], far: 3.6, up: 1.7, from: 274, cut: true, light: .32, acts: [walk('cendeng', 1.8, 2.7, 255)], lines: [cendeng('……归还？', '... Return?', 'worried'), cendeng('我守了二十年，没签过借条。', 'Twenty years on this door, and I’ve never signed for any light.', 'grave'), recruit('那怎么回信？', 'So what do we write back?', 'worried')] },
      { at: [-2.1, 1.9], far: 5, up: 1.7, from: 254, cut: true, light: .32, acts: [there('recruit', -1.7, 1.75, 180), walk('recruit', -3.2, 1.8, 350), there('cendeng', .1, 2.05, 185), walk('cendeng', -1.8, 2, 205)], lines: [cendeng('不写。我们过去说。点名，能站的都来。', 'We don’t. We go over there and talk. Roll call. Everyone who can stand is coming.', 'grave'), recruit('要带什么？', 'What do we bring?', 'glad'), cendeng('带上耳朵。先听他们说完。', 'Your ears. We let them finish first.', 'calm')] },
      { at: [2.6, 2.3], far: 2.1, up: 1.25, from: 340, cut: true, light: .24, lines: [cendeng('……那杯茶别收。夜班要是来了，得是热的。', '... And leave that cup out. If the night shift turns up, it ought to be warm.', 'warm')] },
    ]),

  scene('end-human', t('第一盏灯', 'The First Lamp'), 'stargate',
    t('第三根火柴点着了灯。灰底下有五个手印，守门人的只是其中一个。', 'The third match lights the lamp. Under the dust are five handprints, and only one of them belongs to a keeper.'), [
      gate(false), ...lamps(false), clock,
      thing('cendeng', 'cendeng', -3.1, -.8, { turn: 70 }), thing('recruit', 'recruit', .8, -2.2, { turn: 110 }), thing('guard1', 'aegis', 2, -1.4, { turn: 120 }), thing('guard2', 'trooper', 2.9, -2.2, { turn: 125 }),
      thing('xiaohui', 'xiaohui', -1.5, 2.2, { turn: 250 }), thing('bug1', 'stinger', -6, -.6, { turn: 60 }), thing('bug2', 'shellback', -7.4, .7, { turn: 70 }), thing('bug3', 'stinger', -8.8, -.6, { turn: 55 }), thing('bug4', 'stag', -9.6, -2.2, { turn: 50 }),
      thing('crate', 'crate', -4.9, -2.9, { turn: 20 }), thing('kettle', 'kettle', -5, -2.8), thing('tea', 'cup', -4.75, -3),
    ], [
      { at: [-1.6, 1.6], far: 11.6, up: 3, from: 264, light: .16, lines: [xiaohui('我站着呢，一步都没动。', 'I’m standing still. Look. Not one step.', 'calm'), cendeng('好。就这么站着。', 'Good. Stay just like that.', 'grave')] },
      { at: [-6, 3], far: 4.4, up: 1.7, from: 296, cut: true, light: .16, acts: [there('cendeng', -5, 3.5, 190), walk('cendeng', -6.1, 3.35, 215), there('bug1', -1.4, -1.8, 100), there('bug2', -.2, -1, 110), there('bug3', -10.8, -2.6, 50), there('bug4', -11.4, -3.6, 50)], lines: [cendeng('再等我一会儿。……手别抖。', 'Give me a moment. ... Keep still, hand.', 'worried')] },
      { at: [-6.4, 3], far: 2.7, up: 1.6, from: 302, light: .16, acts: [{ who: 'cendeng', does: 'work' }], lines: [cendeng('第一根。……第二根。', 'First match. ... Second.', 'worried')] },
      { at: [-5.6, 3], far: 7, up: 1.9, from: 284, light: .55, acts: [{ who: 'cendeng', does: 'light', to: [-6.8, 2.9] }], lines: [cendeng('……着了。', '... There.', 'warm')] },
      { at: [-1.35, 3.7], far: 3.9, up: 1.25, from: 336, cut: true, light: .55, acts: [there('cendeng', -2.1, 3.5, 25), there('xiaohui', -.9, 3.9, 60), { who: 'xiaohui', does: 'turn', turn: 215 }], lines: [xiaohui('……前面真的没有地。', '... There really isn’t any floor there.', 'worried'), cendeng('现在有了。光照到哪儿，地就铺到哪儿。', 'There is now. It goes as far as the light does.', 'warm'), xiaohui('原来你不是吓唬我们。', 'So you weren’t just trying to scare us.', 'calm'), cendeng('是我自己怕。', 'No. I was scared.', 'worried')] },
      { at: [-6.8, 2.7], far: 4.6, up: 1.6, from: 268, cut: true, light: .6, acts: [there('cendeng', -5.95, 2.95, 190), there('recruit', -7.65, 3.1, 340), { who: 'recruit', does: 'work' }], lines: [recruit('这么厚的灰……底下有手印！五个！', 'All this dust ... There are handprints under it! Five of them!', 'glad'), recruit('这个细长，会发光。这个带四个螺丝眼。这个比脸盆还大。', 'This one’s long and thin, and it glows. This one has four screw holes. And this one’s bigger than a washbasin.', 'glad'), cendeng('只有这个是我们的。', 'Only this one is ours.', 'worried')] },
      { at: [-6.4, 2.5], far: 2.4, up: 1.1, from: 318, cut: true, light: .6, acts: [there('xiaohui', -6.1, 2.3, 90), there('cendeng', -4.2, .4, 150), there('recruit', -9.8, 1.2, 0)], lines: [xiaohui('还有一个，三个爪尖。……我按上去，正好！', 'And here’s one with three little claws. ... Look, mine fits!', 'glad')] },
      { at: [-6, 2.8], far: 3.6, up: 1.6, from: 284, cut: true, light: .6, acts: [there('cendeng', -5.95, 2.95, 270), there('recruit', -7.65, 3.1, 340), there('xiaohui', -6.35, 2.1, 60)], lines: [cendeng('我一直怕有人进来。', 'All this time I was afraid of somebody coming in.', 'worried'), cendeng('没想过，有人本来就该在这儿。', 'It never crossed my mind that somebody might belong here.', 'warm')] },
      { at: [-4.9, -2.6], far: 3.3, up: 1.4, from: 268, cut: true, light: .6, acts: [there('cendeng', -5.6, -2.3, 330), there('xiaohui', -4.1, -2.6, 165), there('bug1', -2.5, .5, 215)], lines: [cendeng('……喝茶吗？热第五遍了。', '... Tea? I’ve warmed it up a fifth time.', 'warm'), xiaohui('你们这杯子，爪子没处拿。', 'There’s nowhere on this cup for a claw.', 'worried'), cendeng('……明天我去换。', '... I’ll get other ones tomorrow.', 'warm')] },
    ]),

  scene('after-human', t('交班', 'Handing Over'), 'gatehouse',
    t('第二天晚上十点，有人敲门。夜班喝到了热茶，岑灯下了班，没走远。', 'At ten the next evening somebody knocks. The night shift gets its tea while it is hot, and Cen Deng goes off duty, though not very far.'), [
      ...GUARDROOM, thing('stool', 'stool', -5.6, 2.3),
      thing('cendeng', 'cendeng', 3, 2.95, { turn: 270 }), thing('recruit', 'recruit', .5, 3.2, { turn: 50 }), thing('crew', 'crew', -4.2, 4.2, { off: true, turn: 290 }),
    ], [
      { at: [1.7, 2.9], far: 5.4, up: 2, from: 268, light: .4, acts: [{ who: 'cendeng', does: 'sit' }], lines: [narrator('第二天晚上。墙上的钟还是不走。', 'The next evening. The clock on the wall still isn’t going.'), recruit('几点了？', 'What time is it?', 'calm'), cendeng('夜班敲门，就是十点。', 'When the night shift knocks, it’s ten.', 'worried')] },
      { at: [-4.1, 3.2], far: 3.6, up: 1.6, from: 282, cut: true, light: .38, lines: [crew('咚、咚咚。', 'Knock, knock-knock.', 'calm')] },
      { at: [2.9, 2.75], far: 2.7, up: 1.5, from: 280, cut: true, light: .4, lines: [cendeng('……十点。', '... Ten o’clock.', 'glad')] },
      { at: [.3, 2.2], far: 6, up: 1.8, from: 277, cut: true, light: .4, acts: [{ who: 'door', does: 'work' }, there('crew', -3.6, 2.6, 330), walk('crew', 2, 1.75, 20), { who: 'recruit', does: 'turn', turn: 200 }], lines: [crew('夜班到岗。今天路上没堵。', 'Night shift, reporting. No jams today.', 'glad'), crew('……茶还冒着热气！', '... The tea’s still steaming!', 'glad'), cendeng('今天只热了一遍。', 'I only had to warm it once.', 'warm')] },
      { at: [2.7, 2.2], far: 2.6, up: 1.6, from: 286, cut: true, light: .4, acts: [there('crew', 1.95, 2.1, 5), { who: 'crew', does: 'work' }], lines: [crew('五个格子，我签哪个？', 'Five boxes. Which one do I sign?', 'calm'), cendeng('我们那个。别的给人留着。', 'Ours. The others are taken.', 'calm'), crew('给谁？', 'By whom?', 'calm'), cendeng('还没来敲门的人。', 'By people who haven’t knocked yet.', 'warm')] },
      { at: [-.9, 2], far: 4.8, up: 1.7, from: 266, cut: true, light: .4, acts: [there('crew', 3, 2.95, 270), { who: 'crew', does: 'sit' }, there('cendeng', 1.4, 2.3, 190), there('recruit', .5, 3.2, 235), walk('cendeng', -2.4, 2, 335)], lines: [cendeng('钥匙在左边抽屉。门轴要上油。三点以后会冷。', 'The key’s in the left drawer. The hinge wants oil. It gets cold after three.', 'worried'), recruit('您交代过了。四遍。', 'You’ve told us. Four times.', 'amused'), cendeng('……那我下班了。', '... That’s me done, then.', 'calm')] },
      { at: [-3, 2.4], far: 5.2, up: 1.8, from: 262, light: .4, acts: [{ who: 'cendeng', does: 'leave', to: [-4.2, 4.2] }], lines: [], seconds: 3 },
      { at: [-4.8, 2.4], far: 4.4, up: 1.6, from: 278, cut: true, light: .4, acts: [there('cendeng', -4.2, 3.3, 250), walk('cendeng', -5.6, 2.3, 300), { who: 'cendeng', does: 'sit' }], lines: [narrator('岑灯走到路口，又走了回来。', 'Cen Deng got as far as the corner and came back.'), cendeng('我就在门口坐会儿。不算上班。', 'I’ll just sit by the door for a bit. It doesn’t count as work.', 'calm')] },
      { at: [-4.9, 2.4], far: 3.3, up: 1.45, from: 288, cut: true, light: .26, acts: [there('recruit', -4.5, 2.6, 200), there('crew', -3.9, 2.95, 205), { who: 'cendeng', does: 'sleep' }], lines: [recruit('……睡着了。', '... Asleep.', 'warm'), crew('灯调暗点。……别关。', 'Turn the lamp down a bit. ... Not off.', 'warm')] },
    ]),

  scene('open-swarm', t('还差一下', 'One More Beat'), 'nest',
    t('摇篮曲断在最后一下，四千颗卵全醒了。小回出门去找那一下。', 'The lullaby breaks off one beat before its end, and four thousand eggs wake up. Echo goes out to find the beat.'), [
      thing('lantern', 'lantern', 0, 1.4), thing('cradle', 'cradle', -1.8, 1.4, { turn: 15 }), thing('egg', 'egg', 1.15, -.5), thing('egg2', 'egg', .75, -1.05, { size: .85 }),
      thing('eggs1', 'eggs', -.6, 1.9), thing('eggs2', 'eggs', 1.9, 1.5, { turn: 60 }), thing('eggs3', 'eggs', -3.2, .4, { turn: 120 }), thing('eggs4', 'eggs', 3.6, .8, { turn: 200 }), thing('eggs5', 'eggs', -4.4, 2.4, { turn: 260 }), thing('eggs6', 'eggs', 4.6, 2.8, { turn: 310 }), thing('eggs7', 'eggs', .6, 3.4, { turn: 30 }),
      thing('xiaohui', 'xiaohui', .4, -.3, { turn: 320 }),
    ], [
      { at: [0, 1], far: 8.5, up: 2.2, from: 264, light: .55, lines: [muhou('咚、咚咚。……天还早，再睡一会儿。', 'Knock, knock-knock. ... It’s early yet. Sleep a little longer.', 'warm'), xiaohui('都别动。唱到最后一段了。', 'Keep still, all of you. It’s the last verse.', 'calm'), muhou('咚、咚……', 'Knock, knock ...', 'warm')] },
      { at: [.2, .8], far: 7, up: 1.7, from: 268, light: .1, lines: [], seconds: 2.6 },
      { at: [.8, -.4], far: 2, up: .7, from: 288, cut: true, light: .13, acts: [{ who: 'egg', does: 'nod' }], lines: [xiaohui('等一下。她就是换口气。', 'Wait. She’s only catching her breath.', 'calm'), xiaohui('……这口气好长。', '... That’s a very long breath.', 'worried')] },
      { at: [0, 1], far: 7.5, up: 2.4, from: 256, cut: true, light: .13, acts: ['egg', 'egg2', 'eggs1', 'eggs2', 'eggs3', 'eggs4', 'eggs5', 'eggs6', 'eggs7'].map(who => ({ who, does: 'nod' as const })), lines: [narrator('四千颗卵，全醒了。', 'All four thousand eggs were awake.'), xiaohui('别哭别哭，我来补上。咚！', 'Don’t cry, don’t cry, I’ll do it for her. Knock!', 'worried')] },
      { at: [.85, -.5], far: 1.9, up: .75, from: 250, cut: true, light: .13, acts: [{ who: 'egg', does: 'nod' }, { who: 'xiaohui', does: 'turn', turn: 340 }], lines: [xiaohui('不像？太高了？', 'Not like that? Too high?', 'worried'), xiaohui('……那当然。母后是从肚子里敲的。', '... Well, of course. Mother does it from her belly.', 'calm')] },
      { at: [1.6, -.8], far: 3.2, up: .95, from: 278, light: .13, acts: [walk('xiaohui', 2.6, -1.2, 170), { who: 'egg2', does: 'nod' }], lines: [xiaohui('我去把那一下找回来。你们谁也不许先破壳。', 'I’m going to fetch that beat. And nobody hatches until I’m back.', 'calm'), xiaohui('对，我才三个月大。所以我耳朵最好。', 'Yes, I’m only three months old. That’s why I’ve got the best ears.', 'glad')] },
      { at: [5, -1.6], far: 4.2, up: .9, from: 236, cut: true, light: .08, acts: [there('xiaohui', 3.7, -1.4, 340), walk('xiaohui', 5.6, -1.8, 300)], lines: [xiaohui('门在亮的那边。……现在哪边都不亮。', 'The gate’s where it’s bright. ... It isn’t bright anywhere now.', 'worried'), xiaohui('那就听。', 'Then I’ll listen.', 'calm')] },
      { at: [5.4, -1.7], far: 2.6, up: .75, from: 226, light: .08, lines: [], seconds: 1.8 },
      { at: [5.6, -1.8], far: 2.3, up: .7, from: 220, light: .08, acts: [{ who: 'xiaohui', does: 'turn', turn: 325 }], lines: [xiaohui('……那边。', '... That way.', 'glad')] },
    ]),

  scene('end-swarm', t('留条缝', 'Open a Crack'), 'stargate',
    t('门开了，歌涌了出来。关门的那个说了对不起，四千颗卵睡着了。', 'The gate opens, and out comes the song. Whoever shut it says sorry, and four thousand eggs go to sleep.'), [
      gate(false), ...lamps(false), clock,
      thing('cendeng', 'cendeng', -1.1, 3.7, { turn: 340 }), thing('recruit', 'recruit', 4.8, .4, { turn: 170 }), thing('guard', 'aegis', 5.8, 1.2, { turn: 185 }),
      thing('xiaohui', 'xiaohui', .2, 3.5, { turn: 170 }), thing('bug1', 'stinger', -3.2, -.8, { turn: 60 }), thing('bug2', 'shellback', 1.3, -1.2, { turn: 105 }), thing('bug3', 'wasp', -4.6, -.8, { turn: 55 }),
      thing('eggs1', 'eggs', -2.6, .8, { turn: 40 }), thing('eggs2', 'eggs', -1.4, .2, { turn: 130 }), thing('egg', 'egg', -.1, 1.15),
      thing('muhou', 'muhou', 0, 7.6, { off: true, turn: 270 }),
    ], [
      { at: [-.3, 3.6], far: 4.4, up: 1.5, from: 244, light: .14, lines: [cendeng('这把锁，我每晚检查两遍。真要开，倒不敢了。', 'I check this lock twice a night. Now that I’m to open it, I don’t dare.', 'worried'), cendeng('万一里面没有人呢？', 'What if there’s nobody there?', 'worried'), xiaohui('那你听。', 'Then listen.', 'calm')] },
      { at: [.3, 4.2], far: 2.1, up: .9, from: 248, cut: true, light: .12, acts: [there('xiaohui', .3, 4.2, 90), { who: 'xiaohui', does: 'work' }], lines: [xiaohui('咚、咚咚！', 'Knock, knock-knock!', 'calm')] },
      // Seen from the dark they listen to. The answer comes from where we stand.
      { at: [-.4, 3.9], far: 3.4, up: 1.1, from: 78, cut: true, light: .1, acts: [there('cendeng', -1, 3.8, 70), there('xiaohui', .2, 4.1, 90)], lines: [], seconds: 2 },
      { at: [-.4, 3.9], far: 3, up: 1.1, from: 80, light: .1, lines: [muhou('……最后那下，敲重了。', '... That last knock was a little heavy.', 'warm'), cendeng('有人！', 'There is somebody!', 'glad')] },
      { at: [-.8, 3.6], far: 8.6, up: 3.2, from: 262, cut: true, light: .7, acts: [{ who: 'gate', does: 'light' }, { who: 'lamp2', does: 'light' }, there('cendeng', -2, 3.9, 60), there('xiaohui', -.3, 4.2, 250), walk('xiaohui', -.9, 3.5, 245), there('bug1', -5.6, 3.6, 300), there('bug2', 3, -.9, 120), there('bug3', -4.9, 4.6, 290)], lines: [xiaohui('听见没有？听见没有？一下都没少！', 'Hear that? Do you hear that? Not one beat missing!', 'glad')] },
      { at: [-.2, 4.8], far: 7.4, up: 2.1, from: 243, cut: true, light: .75, acts: [...enter('muhou'), walk('muhou', 0, 5.8, 270), there('xiaohui', -1, 4.75, 40), there('cendeng', -3, 4.3, 20)], lines: [xiaohui('母后！我就知道你没停！', 'Mother! I knew you hadn’t stopped!', 'glad'), muhou('门关上了，你们听不见，我就唱响一点。', 'The gate was shut and you couldn’t hear me. So I sang a little louder.', 'warm')] },
      { at: [-1, 4.8], far: 4.4, up: 1.7, from: 312, cut: true, light: .7, acts: [there('cendeng', -1.9, 3.9, 45), there('xiaohui', -.6, 7.4, 300), there('muhou', 0, 5.8, 250)], lines: [cendeng('……对不起。门是我关的。', '... I’m sorry. I was the one who shut it.', 'worried'), muhou('外面黑，关门是对的。', 'It was dark. You were right to shut it.', 'warm'), muhou('下次，留条缝。', 'Next time, leave it open a crack.', 'warm')] },
      { at: [-1.3, 1.8], far: 5.4, up: 1.7, from: 276, cut: true, light: .5, acts: [there('muhou', -1.2, 3.5, 265), there('xiaohui', -.75, 1.9, 275), { who: 'xiaohui', does: 'sit' }, there('cendeng', 1.9, 3.9, 210)], lines: [xiaohui('四千颗，都睡着了。', 'Four thousand, all asleep.', 'warm'), muhou('你呢？', 'And you?', 'warm'), xiaohui('我不困。我还得……', 'I’m not tired. I still have to ...', 'calm')] },
      { at: [-1.2, 1.9], far: 5, up: 1.6, from: 276, light: .4, acts: [{ who: 'xiaohui', does: 'sleep' }], lines: [muhou('嘘。', 'Shh.', 'warm')] },
    ]),

  scene('after-swarm', t('后半夜', 'The Second Half of the Night'), 'nest',
    t('小回和母后分着唱，一个前半夜，一个后半夜。每唱完一段，老山在很远的地方接一下。', 'Echo and the queen share the night, one half each. After every verse Old Mountain puts in one beat from a long way off.'), [
      thing('lantern', 'lantern', 0, 1.4), thing('muhou', 'muhou', -1.2, 4.2, { turn: 285 }), thing('cradle', 'cradle', -2, .5, { turn: 20 }), thing('stool', 'stool', 1.5, .5), thing('bell', 'bell', 1.5, .5, { turn: 260 }),
      thing('eggs1', 'eggs', 2.9, 2.2), thing('eggs2', 'eggs', -3.4, 1.8, { turn: 60 }), thing('eggs3', 'eggs', 3.6, 1.4, { turn: 120 }), thing('eggs4', 'eggs', -4.2, .2, { turn: 200 }), thing('eggs5', 'eggs', 2.3, 3.9, { turn: 300 }),
      thing('xiaohui', 'xiaohui', 1.2, 2.9, { turn: 165 }), thing('crew', 'crew', 4.3, -.2, { race: 'swarm', off: true, turn: 175 }),
    ], [
      { at: [-.3, 2.4], far: 6.8, up: 2, from: 264, light: .6, lines: [xiaohui('我排好班了。你唱前半夜，后半夜归我。', 'I’ve worked out the shifts. You sing until midnight, and the rest is mine.', 'glad'), muhou('后半夜，你会打瞌睡。', 'You’ll nod off.', 'warm'), xiaohui('那你就叫醒我！', 'Then wake me up!', 'glad')] },
      { at: [2.2, .2], far: 4.6, up: 1.1, from: 276, cut: true, light: .6, acts: [there('xiaohui', .8, .2, 350), ...enter('crew'), walk('crew', 2.8, -.1, 175), { who: 'muhou', does: 'nod' }], lines: [crew('冰谷那窝搬来了。我们睡哪头？', 'The nest from the ice has moved in. Which end do we get?', 'calm'), xiaohui('对面！你们反着唱，得跟我们面对面。', 'That one, over there! You sing it backwards, so you have to sit facing us.', 'glad')] },
      { at: [-.4, 2.6], far: 7, up: 2, from: 270, cut: true, light: .22, acts: [there('xiaohui', .3, .8, 110), there('crew', 3.2, .2, 160), { who: 'crew', does: 'sit' }], lines: [muhou('咚、咚咚。', 'Knock, knock-knock.', 'warm')] },
      { at: [-.4, 2.6], far: 6.4, up: 1.9, from: 270, light: .2, lines: [], seconds: 1.8 },
      { at: [.3, .7], far: 2.6, up: .9, from: 40, cut: true, light: .22, lines: [laoshan('咚。', 'Knock.', 'calm'), xiaohui('……这一下我认得！是老山！', '... I know that one! It’s Old Mountain!', 'glad')] },
      { at: [-.4, 2.7], far: 5.2, up: 1.6, from: 345, cut: true, light: .2, acts: [{ who: 'xiaohui', does: 'turn', turn: 125 }], lines: [muhou('原来叫老山。每唱完一段，我都给它留一下。', 'So that’s the name. After every verse I’ve always left one beat free.', 'warm'), xiaohui('它慢了半拍！', 'It’s half a beat late!', 'worried'), muhou('它离得远。', 'It’s a long way off.', 'warm')] },
      { at: [-1.4, .8], far: 4, up: 1.2, from: 262, cut: true, light: .18, acts: [there('xiaohui', -.9, .3, 180), walk('xiaohui', -1.4, 0, 285), { who: 'xiaohui', does: 'sit' }], lines: [xiaohui('……那我们等等它。', '... Then we’ll wait for it.', 'warm'), muhou('睡吧。轮到你了，我叫你。', 'Go to sleep. When it’s your turn, I’ll wake you.', 'warm')] },
      { at: [-1.2, 1.2], far: 4.6, up: 1.3, from: 278, cut: true, light: .1, acts: [{ who: 'xiaohui', does: 'sleep' }], lines: [muhou('小回。到你了。', 'Echo. It’s your turn.', 'warm')] },
      { at: [-1.4, .1], far: 2.4, up: .8, from: 35, cut: true, light: .12, acts: [{ who: 'xiaohui', does: 'turn', turn: 275 }, { who: 'muhou', does: 'sleep' }], lines: [xiaohui('……咚、咚咚。', '... Knock, knock-knock.', 'calm')] },
      { at: [-1, 2], far: 7.8, up: 2, from: 266, cut: true, light: .14, lines: [laoshan('咚。', 'Knock.', 'warm'), xiaohui('……这回准了。', '... Right on the beat.', 'glad')] },
    ]),

  scene('finale', t('早饭', 'Breakfast'), 'table',
    t('五盏灯转向门外，船进了港，交班簿上那行字出来了。然后大家吃早饭。', 'The lamps turn towards the outside, the ships come in, and the line in the shift book shows. Then everybody has breakfast.'), [
      gate(false), ...lamps(true), clock,
      thing('table1', 'table', -1.9, -1.4, { turn: 0 }), thing('table2', 'table', 0, -1.4, { turn: 0 }), thing('table3', 'table', 1.9, -1.4, { turn: 0 }),
      thing('chair1', 'chair', -1.9, -.5, { turn: 270 }), thing('chair2', 'chair', -.6, -.5, { turn: 270 }), thing('chair3', 'chair', .7, -.5, { turn: 270, off: true }), thing('stool1', 'stool', -3.4, -1.5), thing('stool2', 'stool', 2, -.5),
      thing('book', 'logbook', .2, -1.45, { turn: 90 }), thing('bread', 'bread', -1, -1.4), thing('plate1', 'plate', -2.5, -1.5), thing('plate2', 'plate', -.5, -1.6), thing('plate3', 'plate', 1, -1.6), thing('kettle', 'kettle', 1.05, -1.15), thing('cup1', 'cup', -1.6, -1.6), thing('cup2', 'cup', -.45, -1.15), thing('cup3', 'cup', 1.3, -1.6), thing('bowl', 'bowl', 2.5, -1.4), thing('flower', 'flower', 2.1, -1.35), thing('ledger', 'ledger', -1.9, -1.25, { turn: 90 }),
      thing('cendeng', 'cendeng', -6.1, 2.2, { turn: 340 }), thing('xiaohui', 'xiaohui', -3, 1.4, { turn: 120 }), thing('xianzhao', 'xianzhao', .7, 1.2, { turn: 140 }), thing('lingqi', 'lingqi', 4.1, 1.4, { turn: 130 }), thing('shanya', 'shanya', 6.2, 2.2, { turn: 50 }), thing('laoshan', 'laoshan', 11, 6.4, { turn: 220 }),
      thing('muhou', 'muhou', -9.4, 1.4, { turn: 320 }), thing('eggs', 'eggs', -8, -.2), thing('recruit', 'recruit', -1.9, 3.6, { turn: 80 }), thing('greens', 'crate', 3.35, -.75, { turn: 15, off: true }),
      // Whoever calls from the ships is out there until the greens are carried in: that is where everybody looks.
      thing('crew', 'crew', .4, 7.6, { off: true }),
      thing('ship1', 'ship', -5.6, 8, { size: .5, turn: 300, off: true }), thing('ship2', 'ship', 5.2, 8, { size: .4, turn: 240, off: true }), thing('ship3', 'shuttle', .4, 7.8, { size: .6, turn: 270, off: true }),
    ], [
      { at: [0, 2.8], far: 15.2, up: 3, from: 266, light: .25, lines: [narrator('五盏灯，从来只照着门里。', 'The five lamps had only ever shone inwards.'), cendeng('往外转。一起。', 'Turn them round. All together.', 'calm')] },
      // For the first time the light falls on whoever is outside, so that is where we see it from.
      { at: [0, 3], far: 13.4, up: 1.8, from: 90, cut: true, light: .4, acts: [...['cendeng', 'xianzhao', 'lingqi'].map(who => ({ who, does: 'work' as const })), ...LAMPS.map((_, k) => ({ who: `lamp${k + 1}`, does: 'turn' as const, turn: 90 }))], lines: [], seconds: 2.4 },
      { at: [0, 5.4], far: 9.4, up: 2.4, from: 268, cut: true, light: .5, acts: [there('ship1', -9.4, 9.2, 300), walk('ship1', -5.6, 8.2), there('ship2', 9, 9.2, 240), walk('ship2', 5.2, 8.2), there('ship3', -2, 9.4, 270), walk('ship3', -1.7, 8.2), { who: 'recruit', does: 'turn', turn: 290 }, { who: 'recruit', does: 'wave' }], lines: [recruit('外面有船！', 'There are ships out there!', 'glad'), crew('星门，我们是送菜的。能进港了吗？', 'Gate, this is the vegetable boat. May we come in now?', 'calm')] },
      { at: [-5.9, 2.4], far: 3.4, up: 1.7, from: 300, cut: true, light: .5, acts: [{ who: 'cendeng', does: 'turn', turn: 25 }], lines: [cendeng('你们怎么不敲门？', 'Why didn’t you knock?', 'worried'), crew('外面一点光都没有。找了一夜，没找着门。', 'There’s been no light out here. We’ve looked for the door all night.', 'worried'), cendeng('……进来吧。灯给你们照着。', '... Come in. We’ll hold the light for you.', 'warm')] },
      { at: [.2, 4], far: 15, up: 5.4, from: 100, cut: true, light: .65, acts: [{ who: 'gate', does: 'light' }, there('ship3', -.4, 9, 270), walk('ship3', .4, 6.2)], lines: [], seconds: 2.2 },
      { at: [.4, -1.1], far: 3, up: 1.7, from: 262, cut: true, light: .7, acts: [there('shanya', 2, -.5, 200), { who: 'shanya', does: 'sit' }, there('lingqi', .8, -.35, 250), there('cendeng', .05, -.3, 280)], lines: [shanya('看簿子！光一照，字长出来了。', 'Look at the book! There’s writing growing in the light.', 'glad'), cendeng('是凹下去的那一行。', 'It’s the line with the dents.', 'grave')] },
      { at: [.4, -1], far: 2.7, up: 1.9, from: 280, cut: true, light: .7, lines: [lingqi('末行，显影完成。「下一班到了再走。」', 'Last line, fully developed. “Leave when the next shift is here.”', 'calm')] },
      { at: [.5, -.8], far: 1.8, up: 1.6, from: 276, light: .7, lines: [], seconds: 1.4 },
      { at: [.5, -.8], far: 1.7, up: 1.6, from: 272, light: .7, lines: [lingqi('……「再走」。', '... “Leave.”', 'worried'), lingqi('请问，留下来吃早饭，算不算违规？', 'Query. Does staying for breakfast count as a violation?', 'worried')] },
      { at: [.5, -.8], far: 3.8, up: 1.7, from: 264, cut: true, light: .8, acts: [...enter('chair3'), there('cendeng', .25, .15, 300), there('lingqi', 1.3, -.1, 200), walk('lingqi', .7, -.5, 270), { who: 'lingqi', does: 'sit' }], lines: [cendeng('坐。', 'Sit down.', 'warm'), lingqi('已就座。……椅子是软的。', 'Seated. ... The chair is soft.', 'warm')] },
      { at: [-1.8, -1.2], far: 4.4, up: 1.55, from: 264, cut: true, light: .85, acts: [there('xiaohui', -3.4, -1.5, 5), { who: 'xiaohui', does: 'sit' }, there('xianzhao', -1.9, -.5, 270), { who: 'xianzhao', does: 'sit' }, there('cendeng', -.6, -.5, 230), { who: 'cendeng', does: 'sit' }, there('recruit', -3.1, .4, 320)], lines: [xiaohui('盘子里那个圆的，是谁？', 'That round one on the plate. Who’s that?', 'worried'), cendeng('……面包。今天不吃蛋。', '... Bread. We’re not having eggs.', 'warm'), xianzhao('早饭记谁账上？……不记了。', 'Whom do I charge for breakfast? ... Never mind.', 'warm')] },
      { at: [-.85, -1], far: 7.9, up: 2.2, from: 274, cut: true, light: .9, acts: [...enter('greens'), there('crew', 3.45, .15, 215), there('recruit', -3, 0, 320)], lines: [xiaohui('先唱一段再吃！咚、咚咚。咚、咚。', 'A song before we eat! Knock, knock-knock. Knock, knock.', 'glad'), lingqi('核对完毕：少一下。', 'Checked. One beat missing.', 'calm'), xiaohui('……我？我少敲了一下？', '... Me? I left one out?', 'worried')] },
      { at: [7.4, 3], far: 12, up: 2.6, from: 244, cut: true, light: .9, lines: [laoshan('咚。', 'Knock.', 'warm')] },
      { at: [-3.1, -1.3], far: 2.7, up: 1.2, from: 335, cut: true, light: .9, acts: [there('recruit', -4.25, 1.5, 330)], lines: [xiaohui('……那下是留给它的！', '... I was saving that one for it!', 'glad')] },
      { at: [-.85, -.6], far: 8.4, up: 2.3, from: 274, cut: true, light: .95, acts: [there('recruit', -3, 0, 320)], lines: [recruit('那，今晚谁值班？', 'So who’s on tonight?', 'calm'), cendeng('一。', 'One.', 'calm'), xiaohui('二！', 'Two!', 'glad'), xianzhao('三。', 'Three.', 'warm'), lingqi('四。', 'Four.', 'calm')] },
      { at: [3, 2.4], far: 17.5, up: 4.6, from: 260, light: 1, lines: [laoshan('咚、咚咚。', 'Knock, knock-knock.', 'warm')] },
      { ...CLOCK, cut: true, light: 1, acts: [{ who: 'clock', does: 'work' }], lines: [], seconds: 1.6 },
      { ...CLOCK, light: 1, lines: [narrator('三点十三分。', 'Thirteen minutes past three.')] },
    ]),
]
