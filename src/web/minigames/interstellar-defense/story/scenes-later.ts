// The scenes of the radiant, of the dark machines and of the mountain. Each people opens with the minute in which it went dark at their
// end, lights its lamp at the gate after the tenth battle, and gets a small evening afterwards. The campaigns can be played in any order,
// so nobody in here speaks of another people's lamp, and every clock still stands at 3:12. Whoever is needed somewhere else after a cut
// `enter`s there. The gate, its lamps and the guardroom are the same as in `scenes-first.ts`.
// Without a `cut` the camera is on its way for the whole shot, so the first line is still seen from the old side: a new side needs a cut.
// Small ones stand a little behind the tall ones they talk to, or they look up at them with their backs to us. The mountain has its eyes
// in the picture only from fifteen metres away and from low down. The camera looks at whoever acts, even at a box that is taken away, so
// such things leave in a shot in which somebody speaks.
import { t } from '../types'
import type { Actor, Line, Scene, Voice } from './types'

const by = (who: Voice) => (zh: string, en: string, mood?: Line['mood']): Line => ({ who, say: t(zh, en), mood })
const cendeng = by('cendeng'), xiaohui = by('xiaohui'), xianzhao = by('xianzhao'), lingqi = by('lingqi'), shanya = by('shanya'), laoshan = by('laoshan'), recruit = by('recruit'), crew = by('crew'), narrator = by('narrator')

/** The gate with its clock and its five lamps from left to right: keepers, swarm, radiant, dark machines, mountain. Only what is named here burns from the start. */
const gate = (...lit: readonly string[]): readonly Actor[] => [
  ...([['gate', 0, 5], ['lamp1', -6.8, 2.9], ['lamp2', -3.5, 2.1], ['lamp3', 0, 1.8], ['lamp4', 3.5, 2.1], ['lamp5', 6.8, 2.9]] as const).map(([id, x, y]): Actor => ({ id, figure: id === 'gate' ? 'gate' : 'lampstand', at: [x, y], turn: 270, ...!lit.includes(id) && { dark: true as const } })),
  { id: 'clock', figure: 'clock', at: [2.75, 4.5], turn: 270 },
]

export const SCENES: readonly Scene[] = [
  // ---- the radiant -----------------------------------------------------------------------------------
  {
    id: 'open-radiant', title: t('第四十七号挂钩', 'Hook Forty-Seven'), place: 'lanternhall',
    brief: t('光辉族的灯库里空着一个挂钩。窗外的星门一黑，弦照出门去收一笔一千年前的债。', 'One hook in the lamp store of the Radiants is empty. When the star gate goes dark outside, Xianzhao sets out to collect a debt that is a thousand years old.'),
    actors: [
      { id: 'l45', figure: 'lantern', at: [-4.6, 2.6] }, { id: 'l46', figure: 'lantern', at: [-3, 2.6] }, { id: 'l48', figure: 'lantern', at: [.2, 2.6] }, { id: 'l49', figure: 'lantern', at: [1.8, 2.6] }, { id: 'left', figure: 'lantern', at: [-.7, 2.9], off: true, dark: true },
      { id: 'window', figure: 'window', at: [5.6, 4], turn: 270 }, { id: 'desk', figure: 'desk', at: [4.4, 1], turn: 180 }, { id: 'ledger', figure: 'ledger', at: [4.15, .95], turn: 90 }, { id: 'lamp', figure: 'lamp', at: [4.95, 1.05] },
      { id: 'xianzhao', figure: 'xianzhao', at: [-7, 1.2], turn: 0 }, { id: 'crew', figure: 'crew', race: 'radiant', at: [-.1, 1.1], turn: 190 },
    ],
    shots: [
      { at: [-3.3, 1.9], far: 9.5, up: 2.6, from: 282, light: .6, acts: [{ who: 'xianzhao', does: 'walk', to: [-3.1, 1.2], turn: 320 }], lines: [
        narrator('光辉族的灯库。一万两千盏灯，每一盏都有号码。', 'The lamp store of the Radiants. Twelve thousand lamps, each with a number of its own.'),
        xianzhao('四十五号，在。四十六号，在。', 'Forty-five: present. Forty-six: present.', 'calm'),
      ] },
      { at: [-1.2, 1.7], far: 5, up: 1.9, from: 262, acts: [{ who: 'xianzhao', does: 'walk', to: [-1.9, 1.2], turn: 345 }], lines: [
        xianzhao('四十七号，五盏一套。外借。', 'Forty-seven, a set of five. On loan.', 'calm'),
        crew('借期多久？', 'For how long?', 'calm'),
        xianzhao('一夜。……那是一千年前的事了。', 'One night. ... That was a thousand years ago.', 'worried'),
      ] },
      { at: [-1, 1.4], far: 3.7, up: 1.8, from: 292, cut: true, lines: [
        crew('挂钩空着怪冷清的。要不要配盏新的？', 'The hook looks so bare. Shall I hang a new one on it?', 'warm'),
        xianzhao('东西借出去了，位置要留着。', 'When something has been lent, one keeps its place.', 'warm'),
      ] },
      { at: [4.5, 1.5], far: 4, up: 1.9, from: 250, cut: true, acts: [{ who: 'xianzhao', does: 'enter', to: [3.95, 1.8], turn: 290 }, { who: 'crew', does: 'enter', to: [5.2, 1.75], turn: 215 }], lines: [
        crew('这就是那张借条？折得只剩手掌大了。', 'So that is the IOU? Folded down to the size of a hand.', 'calm'),
        xianzhao('每次想去收，就拿出来看看，再折一折。四十六回了。', 'Each time I meant to collect, I looked at it and folded it once more. Forty-six times so far.', 'worried'),
      ] },
      { at: [4.55, 1.65], far: 3.2, up: 1.85, from: 302, cut: true, lines: [
        xianzhao('最里面那一折不是我折的。粘着蜡，打不开。', 'The innermost fold is not mine. It is stuck with wax and will not open.', 'calm'),
        crew('里面写了什么？', 'What does it say inside?', 'calm'),
        xianzhao('不知道。不影响本金。', 'I have no idea. It does not affect the principal.', 'amused'),
      ] },
      { at: [4.05, 1.75], far: 2.3, up: 1.9, from: 312, lines: [
        xianzhao('祖母交给我的时候，只说：去看看就好。', 'When my grandmother gave it to me, she only said: go and have a look, that will do.', 'warm'),
        xianzhao('看什么，没说。我以为是看账。', 'At what, she did not say. I took it to be the books.', 'calm'),
      ] },
      { at: [5.2, 2.8], far: 6.4, up: 2, from: 244, light: .12, acts: [{ who: 'window', does: 'dim' }, { who: 'crew', does: 'walk', to: [5.7, 2.9], turn: 90 }], lines: [], seconds: 2.4 },
      { at: [4.9, 2.4], far: 4.8, up: 1.9, from: 238, light: .12, acts: [{ who: 'crew', does: 'turn', turn: 215 }, { who: 'xianzhao', does: 'turn', turn: 20 }], lines: [
        crew('窗外怎么黑了？', 'Why has it gone dark out there?', 'worried'),
        xianzhao('星门的灯灭了。三点十二分。', 'The lamps of the star gate are out. It is 3:12.', 'grave'),
        crew('那……那是我们的光。', 'But ... that is our light.', 'worried'),
      ] },
      { at: [4, 1.7], far: 2.5, up: 1.9, from: 288, cut: true, light: .14, acts: [{ who: 'xianzhao', does: 'enter', to: [3.95, 1.8], turn: 278 }], lines: [
        xianzhao('四十七号。逾期未还，现在又灭了。', 'Number forty-seven. Overdue, and now out as well.', 'grave'),
      ] },
      { at: [-.8, 1.4], far: 6.2, up: 2.1, from: 276, cut: true, light: .16, acts: [{ who: 'left', does: 'enter' }, { who: 'xianzhao', does: 'enter', to: [-1.9, 1.1], turn: 345 }, { who: 'crew', does: 'enter', to: [.5, 1.2], turn: 195 }], lines: [
        xianzhao('这次，我去收。', 'This time I shall go.', 'calm'),
        crew('现在？路上这么黑。', 'Now? In the dark?', 'worried'),
        xianzhao('黑，才看得清谁还亮着。', 'In the dark one can see who still has a light.', 'warm'),
      ] },
      { at: [-1.4, 1.3], far: 3.4, up: 1.9, from: 294, lines: [
        xianzhao('给我留一盏，挂在四十七号旁边。别占了它的位置。', 'Leave one on for me, next to number forty-seven. Not on its hook, please.', 'warm'),
      ] },
      { at: [-1.4, 1.9], far: 9, up: 2.7, from: 280, light: .28, acts: [{ who: 'xianzhao', does: 'leave', to: [-9, .8] }, { who: 'crew', does: 'walk', to: [-.4, 2], turn: 120 }, { who: 'crew', does: 'light', to: [-.7, 2.9] }], lines: [], seconds: 5.3 },
    ],
  },
  {
    id: 'end-radiant', title: t('背面', 'The Back of the IOU'), place: 'stargate',
    brief: t('弦照没有收走巢里的灯，只借了一点火，点亮星门前自己那盏。借条的最后一折打开了。', 'Xianzhao leaves the lamp in the nest, borrows only a light from it and lights the Radiants’ own lamp at the gate. The last fold of the IOU opens.'),
    actors: [
      ...gate(),
      { id: 'cendeng', figure: 'cendeng', at: [-1.7, .6], turn: 250 }, { id: 'xianzhao', figure: 'xianzhao', at: [5.6, .3], turn: 180, off: true }, { id: 'xiaohui', figure: 'xiaohui', at: [4.2, -.4], turn: 180, off: true }, { id: 'egg', figure: 'egg', at: [4.9, -.8], off: true },
      { id: 'crate', figure: 'crate', at: [-2.8, 1.9], turn: 280 }, { id: 'kettle', figure: 'kettle', at: [-2.8, 1.9] }, { id: 'box', figure: 'crate', at: [2.5, .3], turn: 264 }, { id: 'candle', figure: 'candle', at: [2.35, .42], held: 'xianzhao' },
      { id: 'ledger', figure: 'ledger', at: [2.56, .24], turn: 80, off: true }, { id: 'stool', figure: 'stool', at: [1.2, 2.05] },
    ],
    shots: [
      { at: [-.8, .9], far: 5, up: 1.5, from: 264, light: .1, acts: [{ who: 'cendeng', does: 'turn', turn: 345 }], lines: [
        xiaohui('慢点走！它刚学会滚！', 'Slow down! It’s only just learnt to roll!', 'worried'),
      ] },
      { at: [.5, .7], far: 6.4, up: 1.6, from: 252, light: .1, acts: [{ who: 'xianzhao', does: 'enter' }, { who: 'xianzhao', does: 'walk', to: [1.5, .4], turn: 190 }, { who: 'xiaohui', does: 'enter' }, { who: 'xiaohui', does: 'walk', to: [.3, .65], turn: 175 },
        { who: 'egg', does: 'enter' }, { who: 'egg', does: 'walk', to: [-.3, .5] }], lines: [
        cendeng('你们还带了颗蛋？', 'You’ve brought an egg?', 'calm'),
        xiaohui('四千颗里就它没睡着。它自己要来的。', 'It’s the only one of the four thousand still awake. It wanted to come.', 'amused'),
      ] },
      { at: [0, .6], far: 4.6, up: 1.2, from: 288, cut: true, acts: [{ who: 'xianzhao', does: 'enter', to: [1.5, .4], turn: 190 }, { who: 'xiaohui', does: 'enter', to: [.3, .65], turn: 175 }, { who: 'egg', does: 'enter', to: [-.3, .5] }], lines: [
        cendeng('灯呢？不是去收灯了吗？', 'Where’s the lamp? I thought you’d gone to collect it.', 'calm'),
        xianzhao('留在巢里了。四千颗卵挨着它睡，我站了一会儿，没伸手。', 'Still in the nest, four thousand eggs asleep around it. I stood there a while, and kept my hands to myself.', 'worried'),
      ] },
      { at: [1.2, .4], far: 5, up: 1.1, from: 240, cut: true, lines: [
        xianzhao('只借了一点火。', 'All I borrowed was a light from it.', 'warm'),
        xiaohui('母后说，不用还。', 'Mother says there’s no need to pay it back.', 'glad'),
        xianzhao('……从来没有人对我说过这句话。', '... Nobody has ever said that to me before.', 'worried'),
      ] },
      { at: [-.1, 1.1], far: 4, up: 1.5, from: 278, cut: true, acts: [{ who: 'xianzhao', does: 'enter', to: [1.15, 1.2], turn: 165 }, { who: 'cendeng', does: 'enter', to: [-1.35, .9], turn: 10 }, { who: 'xiaohui', does: 'enter', to: [-.65, .7], turn: 20 }, { who: 'egg', does: 'enter', to: [-1, .35] }], lines: [
        xianzhao('灯座上刻着号码。四十七。', 'There is a number on this base. Forty-seven.', 'worried'),
        cendeng('我看了二十年，以为是尺码。', 'I’ve been looking at that for twenty years. I thought it was the size.', 'amused'),
      ] },
      { at: [0, 1.6], far: 5, up: 1.9, from: 272, light: .42, acts: [{ who: 'xianzhao', does: 'light', to: [0, 1.8] }, { who: 'xiaohui', does: 'walk', to: [.15, .7], turn: 30 }], lines: [], seconds: 3.2 },
      { at: [.7, 1], far: 3.9, up: 1.2, from: 288, light: .44, cut: true, acts: [{ who: 'xianzhao', does: 'enter', to: [1.2, 1.05], turn: 268 }, { who: 'xiaohui', does: 'enter', to: [.25, .75], turn: 330 }], lines: [
        xianzhao('蜡化了。', 'The wax is melting.', 'worried'),
        xiaohui('打开了！念呀，念呀！', 'It’s opening! Read it, read it!', 'glad'),
        xianzhao('「不用还，夜里给大家留盏灯就行。」', '“No need to pay it back. Just leave a lamp on for everyone at night.”', 'warm'),
      ] },
      { at: [1.15, 1.05], far: 2.2, up: 1.9, from: 280, lines: [], seconds: 2.2 },
      { at: [-.1, .85], far: 4.6, up: 1.2, from: 278, cut: true, lines: [
        xiaohui('跟母后说的一样！', 'That’s just what Mother said!', 'glad'),
        xianzhao('……这影响本金了。', '... This does affect the principal.', 'worried'),
        cendeng('谁写的？', 'Who wrote it?', 'calm'),
        xianzhao('我祖母。她叫我去看看，我看了一辈子账。', 'My grandmother. She told me to go and have a look. I have spent my whole life looking at the books.', 'warm'),
      ] },
      { at: [1.9, .75], far: 3.9, up: 1.35, from: 282, cut: true, acts: [{ who: 'ledger', does: 'enter' }, { who: 'candle', does: 'enter', to: [2.35, .42] }, { who: 'xianzhao', does: 'enter', to: [2.45, 1], turn: 262 }, { who: 'xianzhao', does: 'work', turn: 262 }, { who: 'xiaohui', does: 'enter', to: [1.45, .8], turn: 350 }, { who: 'egg', does: 'enter', to: [1, .5] }, { who: 'cendeng', does: 'enter', to: [.1, .55], turn: 5 }], lines: [
        xianzhao('「应收」，划掉。……「赠予」。', '“Due”: crossed out. ... “A gift.”', 'warm'),
        xiaohui('听着是对的。两拍。', 'It sounds right. Two beats.', 'glad'),
      ] },
      { at: [1.3, .75], far: 4.3, up: 1.4, from: 276, lines: [
        cendeng('水是热的。坐一会儿？', 'There’s hot water. Will you stay a while?', 'warm'),
        xianzhao('好。我不赶时间了。', 'With pleasure. I am no longer in a hurry.', 'warm'),
      ] },
      { at: [.45, .8], far: 2.8, up: .9, from: 270, cut: true, light: .4, acts: [{ who: 'xianzhao', does: 'enter', to: [1.2, 2.05], turn: 240 }, { who: 'xianzhao', does: 'sit' }, { who: 'xiaohui', does: 'enter', to: [.55, .55], turn: 215 }, { who: 'egg', does: 'enter', to: [.15, .75] }, { who: 'cendeng', does: 'enter', to: [-1.4, 1.2], turn: 345 }], lines: [
        xiaohui('嘘。……四千。', 'Shh. ... Four thousand.', 'warm'),
      ] },
      { at: [0, 1.8], far: 10, up: 3, from: 270, light: .34, lines: [], seconds: 3 },
    ],
  },
  {
    id: 'after-radiant', title: t('四十八号', 'Number Forty-Eight'), place: 'lanternhall',
    brief: t('岑灯替一个怕黑的新兵来借灯。弦照不要归还日期，只要一个名字。', 'Cen Deng comes to borrow a lamp for a recruit who is afraid of the dark. Xianzhao asks for no return date, only for a name.'),
    actors: [
      { id: 'l45', figure: 'lantern', at: [-4.6, 2.6] }, { id: 'l46', figure: 'lantern', at: [-3, 2.6] }, { id: 'l47', figure: 'lantern', at: [-1.4, 2.6] }, { id: 'l48', figure: 'lantern', at: [.2, 2.6] }, { id: 'given', figure: 'lantern', at: [.2, 2.6], held: 'cendeng', off: true }, { id: 'l49', figure: 'lantern', at: [1.8, 2.6] },
      { id: 'window', figure: 'window', at: [5.6, 4], turn: 270 }, { id: 'desk', figure: 'desk', at: [4.4, 1], turn: 180 }, { id: 'ledger', figure: 'ledger', at: [4.2, .95], turn: 90 }, { id: 'flower', figure: 'flower', at: [4.95, 1.1] },
      { id: 'xianzhao', figure: 'xianzhao', at: [-2.3, 1.3], turn: 345 }, { id: 'crew', figure: 'crew', race: 'radiant', at: [-.3, 1.3], turn: 190 }, { id: 'cendeng', figure: 'cendeng', at: [-7.4, .7], turn: 0, off: true },
    ],
    shots: [
      { at: [-1.4, 1.8], far: 5.6, up: 2.1, from: 266, light: .62, lines: [
        crew('四十七号上挂的是……借条？', 'Is that ... the IOU, on number forty-seven?', 'calm'),
        xianzhao('纸老了，透光正好。我给它糊了个骨架。', 'Old paper lets through just the right amount of light. I built it a frame.', 'glad'),
      ] },
      { at: [-1.25, 1.4], far: 3.8, up: 1.8, from: 279, cut: true, lines: [
        crew('那它现在算账，还是算灯？', 'Then is it an account now, or a lamp?', 'amused'),
        xianzhao('算灯。账已经平了。', 'A lamp. The account is settled.', 'warm'),
      ] },
      { at: [-3, 1.2], far: 7, up: 2.1, from: 280, acts: [{ who: 'cendeng', does: 'enter' }, { who: 'cendeng', does: 'walk', to: [-4.1, 1], turn: 350 }, { who: 'xianzhao', does: 'turn', turn: 195 }], lines: [
        cendeng('九点四十分。打扰了，我想借盏灯。', 'Twenty to ten. Sorry to trouble you. I’d like to borrow a lamp.', 'worried'),
        xianzhao('请问用途。', 'May I ask what for?', 'calm'),
      ] },
      { at: [-3.2, 1.1], far: 3.5, up: 1.8, from: 256, cut: true, acts: [{ who: 'cendeng', does: 'enter', to: [-4.1, 1], turn: 345 }], lines: [
        cendeng('有个新兵十点上岗，怕黑。没说，是我看出来的。', 'A recruit goes on duty at ten, and is afraid of the dark. Hasn’t said a word, but I can tell.', 'warm'),
        xianzhao('怎么看出来的？', 'How?', 'calm'),
        cendeng('站岗的时候，一直跟自己的影子聊天。', 'Chats to the shadows all through the watch.', 'amused'),
      ] },
      { at: [4.1, 1.3], far: 4, up: 1.9, from: 254, cut: true, acts: [{ who: 'xianzhao', does: 'enter', to: [4.75, 1.8], turn: 235 }, { who: 'cendeng', does: 'enter', to: [3.2, 1.35], turn: 345 }, { who: 'xianzhao', does: 'work' }], lines: [
        cendeng('归还日期，这次我写上。哪天？', 'I’ll put down a return date this time. Which day?', 'calm'),
        xianzhao('请不要写。写了，您夜里会惦记。', 'Please do not. You would lie awake over it.', 'warm'),
      ] },
      { at: [4, 1.5], far: 3.3, up: 1.8, from: 300, cut: true, lines: [
        cendeng('不用还，还登什么记？', 'If it needn’t come back, why the ledger?', 'calm'),
        xianzhao('赠予也要登记。不登记，我睡不着。', 'Gifts have to be entered as well. Otherwise I cannot sleep.', 'amused'),
        cendeng('你们不是从来不睡吗？', 'I thought you people never slept.', 'calm'),
        xianzhao('……最近在学。', '... I have been taking lessons.', 'warm'),
      ] },
      { at: [3.9, 1.5], far: 3, up: 1.75, from: 272, cut: true, lines: [
        cendeng('那我按个手印。', 'A handprint, then.', 'calm'),
        xianzhao('签个名字吧。我好知道，是谁提着它。', 'Your name, if you please. I like to know who is carrying it.', 'warm'),
        cendeng('岑灯。……我名字里就有一盏。', 'Cen Deng. ... “Deng” means lamp. So I’ve always had one.', 'amused'),
      ] },
      { at: [.3, 1.6], far: 5, up: 2, from: 260, cut: true, acts: [{ who: 'l48', does: 'leave' }, { who: 'given', does: 'enter' }, { who: 'cendeng', does: 'enter', to: [-.7, 1.2], turn: 350 }, { who: 'xianzhao', does: 'enter', to: [1.2, 1.3], turn: 190 }, { who: 'crew', does: 'enter', to: [2.7, 1.9], turn: 200 }], lines: [
        xianzhao('四十八号，请拿好。外面路暗，提高一点。', 'Number forty-eight. Careful. It is dark outside, so hold it high.', 'warm'),
        cendeng('知道。……这些年的光，谢谢了。', 'I will. ... And thank you for the light, all these years.', 'warm'),
      ] },
      { at: [-.6, 1.5], far: 7.8, up: 2.4, from: 280, light: .5, acts: [{ who: 'cendeng', does: 'leave', to: [-9, .6] }, { who: 'crew', does: 'walk', to: [2.2, 1.4], turn: 190 }], lines: [
        crew('四十八号空了。要不要配盏新的？', 'Number forty-eight is empty now. Shall I put up a new one?', 'calm'),
        xianzhao('不用。备注写：有人用着。', 'No, thank you. Under remarks, put: “in use”.', 'glad'),
      ] },
      { at: [-.6, 2.2], far: 5.6, up: 2.2, from: 270, lines: [], seconds: 2.6 },
    ],
  },
  // ---- the dark machines -----------------------------------------------------------------------------
  {
    id: 'open-dark', title: t('开机清单', 'Start-Up Checklist'), place: 'dock',
    brief: t('零七待机一千年后开机，带着一本缺页的手册去修星门。', 'After a thousand years on standby Zero-Seven starts up and leaves to repair the star gate, with a manual that lacks its last page.'),
    actors: [
      { id: 'console', figure: 'console', at: [3.5, 3], turn: 235 }, { id: 'desk', figure: 'desk', at: [-3.6, 2], turn: 180 }, { id: 'manual', figure: 'manual', at: [-3.6, 1.95], turn: 90 }, { id: 'lamp', figure: 'lamp', at: [-3.05, 1.9], dark: true },
      { id: 'toolbox', figure: 'toolbox', at: [-2.3, .7], turn: 285 },
      { id: 'locker', figure: 'locker', at: [-5.8, 3.6], turn: 270 }, { id: 'c1', figure: 'crate', at: [5.9, 1.6], turn: 260 }, { id: 'c2', figure: 'crate', at: [6.8, 2.4], turn: 283 }, { id: 'shuttle', figure: 'shuttle', at: [.2, 6.2], turn: 180 },
      { id: 'lingqi', figure: 'lingqi', at: [.2, 1.4], turn: 270 }, { id: 'eight', figure: 'crew', race: 'dark', at: [1.9, 1.6], turn: 270 },
    ],
    shots: [
      { at: [.8, 1.5], far: 8, up: 2.4, from: 270, light: .03, acts: [{ who: 'eight', does: 'sleep' }], lines: [], seconds: 2.4 },
      { at: [-.1, 1.5], far: 5.8, up: 1.8, from: 264, light: .26, acts: [{ who: 'lamp', does: 'light' }, { who: 'lingqi', does: 'nod' }], lines: [
        lingqi('开机。', 'Start-up.', 'calm'),
        lingqi('自检。左臂：在。右臂：在。灰尘：很多。', 'Self-test. Left arm: present. Right arm: present. Dust: considerable.', 'calm'),
      ] },
      { at: [.95, 1.5], far: 3.6, up: 1.7, from: 294, cut: true, lines: [
        lingqi('待机时长：八百七十六万小时。', 'Time on standby: 8,760,000 hours.', 'calm'),
        lingqi('折合三十六万五千夜。不含闰日。', 'That is 365,000 nights. Leap days not included.', 'worried'),
      ] },
      { at: [3, 2.4], far: 4, up: 1.7, from: 322, cut: true, light: .3, acts: [{ who: 'lingqi', does: 'enter', to: [2.75, 2.2], turn: 48 }, { who: 'lingqi', does: 'work' }], lines: [
        lingqi('故障代码 0312：星门灯灭。', 'Fault code 0312: star gate, lamps out.', 'grave'),
        lingqi('派工单。执行人：零七，零八。', 'Job sheet. Assigned to: Zero-Seven and Zero-Eight.', 'calm'),
        lingqi('预计工时：一夜。修完就回。', 'Estimated time: one night. Return when done.', 'calm'),
      ] },
      { at: [2.3, 1.4], far: 3.4, up: 1.7, from: 262, cut: true, acts: [{ who: 'lingqi', does: 'enter', to: [2.95, 1.3], turn: 190 }], lines: [
        lingqi('零八，开机。', 'Zero-Eight, start up.', 'calm'),
        lingqi('……零八？', '... Zero-Eight?', 'worried'),
        lingqi('风扇转速：低。状态：正在做梦。', 'Fan speed: low. Status: dreaming.', 'warm'),
      ] },
      { at: [2.6, 1.4], far: 2.6, up: 1.7, from: 244, lines: [
        lingqi('派工单更正。执行人：零七。', 'Job sheet corrected. Assigned to: Zero-Seven.', 'warm'),
      ] },
      { at: [-3.5, 2.1], far: 3.8, up: 1.8, from: 272, cut: true, light: .32, acts: [{ who: 'lingqi', does: 'enter', to: [-3.5, 2.8], turn: 272 }, { who: 'lingqi', does: 'work' }], lines: [
        lingqi('手册。第一条到第四十条：在。', 'Manual. Rules one to forty: present.', 'calm'),
        lingqi('第四十一条：缺页。待机以前就缺了。', 'Rule forty-one: page missing. It was missing before standby.', 'worried'),
      ] },
      { at: [-3.5, 2.4], far: 2.7, up: 1.7, from: 288, lines: [
        lingqi('四十条，够用了。……应该够用。', 'Forty rules are enough. ... They ought to be enough.', 'worried'),
        lingqi('执行第一条：请无关人员离开现场。', 'Applying rule one: would all unauthorised persons please leave the site.', 'grave'),
      ] },
      { at: [-.4, 2], far: 9.8, up: 3.3, from: 276, cut: true, light: .22, lines: [], seconds: 2.6 },
      { at: [-3.5, 2.3], far: 3.4, up: 1.7, from: 262, cut: true, light: .3, lines: [
        lingqi('……无人离开。', '... Nobody is leaving.', 'calm'),
        lingqi('现场本来就没有人。', 'There was nobody here to begin with.', 'worried'),
      ] },
      { at: [-1.8, 1.5], far: 6.4, up: 2.1, from: 284, cut: true, light: .05, acts: [{ who: 'lingqi', does: 'enter', to: [-2.45, 1.25], turn: 330 }, { who: 'lamp', does: 'dim' }], lines: [
        lingqi('待机舱的灯：关。', 'Standby bay, lights: off.', 'calm'),
      ] },
      { at: [-3.1, 2.1], far: 3.4, up: 1.7, from: 278, cut: true, light: .3, acts: [{ who: 'lingqi', does: 'enter', to: [-3.05, 2.75], turn: 272 }, { who: 'lingqi', does: 'light', to: [-3.05, 1.9] }], lines: [
        lingqi('……更正：留一盏。', '... Correction: leave one on.', 'warm'),
        lingqi('零八醒了，要看得见。', 'When Zero-Eight wakes up, it will want to see.', 'warm'),
        lingqi('本机回来，也要看得见。', 'So will this unit, when it comes back.', 'calm'),
      ] },
      { at: [-.6, 1.7], far: 8.6, up: 2.7, from: 280, light: .28, acts: [{ who: 'toolbox', does: 'leave' }, { who: 'lingqi', does: 'leave', to: [-10, .4] }], lines: [], seconds: 3 },
    ],
  },
  {
    id: 'end-dark', title: t('第四十一条', 'Rule Forty-One'), place: 'stargate',
    brief: t('零七点亮暗械那盏灯，在灯下读到手册的最后一页，然后在那把没人坐的椅子上坐了下来。', 'Zero-Seven lights the machines’ lamp, reads the last page of the manual by its light, and sits down on the chair that nobody ever used.'),
    actors: [
      ...gate(),
      { id: 'lingqi', figure: 'lingqi', at: [2.8, 1.5], turn: 350 }, { id: 'toolbox', figure: 'toolbox', at: [2.6, .7], turn: 250 }, { id: 'cendeng', figure: 'cendeng', at: [4.6, 1.3], turn: 195 },
      { id: 'chair', figure: 'chair', at: [.9, 1.2], turn: 285 }, { id: 'stool', figure: 'stool', at: [1.5, 1.6] }, { id: 'cup', figure: 'cup', at: [1.5, 1.6], off: true }, { id: 'warm', figure: 'cup', at: [1.5, 1.6], held: 'lingqi', off: true }, { id: 'crate', figure: 'crate', at: [5.7, 2], turn: 262 }, { id: 'kettle', figure: 'kettle', at: [5.7, 2] },
    ],
    shots: [
      { at: [3.3, 1.6], far: 8, up: 2.3, from: 274, light: .12, acts: [{ who: 'lingqi', does: 'work' }], lines: [
        lingqi('灯芯：已装。保险丝：已装。螺丝：六颗，已拧紧。', 'Wick: fitted. Fuse: fitted. Screws: six, all tight.', 'calm'),
        cendeng('那就点吧。', 'Light it, then.', 'calm'),
      ] },
      { at: [3.6, 1.5], far: 3.9, up: 1.8, from: 294, cut: true, lines: [
        lingqi('……第三颗，再拧一遍。', '... Screw three requires another turn.', 'worried'),
        cendeng('第三颗，你拧过四遍了。', 'You’ve done screw three four times now.', 'calm'),
      ] },
      { at: [3.7, 1.4], far: 3.8, up: 1.75, from: 256, cut: true, lines: [
        cendeng('修好了，你就走？', 'And when it works, you’ll go?', 'worried'),
        lingqi('第四十条：修复后离开现场。手册到那里为止。', 'Rule forty: after the repair, leave the site. The manual ends there.', 'grave'),
        cendeng('……先点灯。', '... Light the lamp first.', 'calm'),
      ] },
      { at: [3.4, 1.9], far: 5, up: 2, from: 268, light: .42, acts: [{ who: 'lingqi', does: 'light', to: [3.5, 2.1] }], lines: [], seconds: 3 },
      { at: [3.6, 1.4], far: 3.8, up: 1.8, from: 288, cut: true, light: .44, acts: [{ who: 'lingqi', does: 'enter', to: [2.9, 1.4], turn: 340 }, { who: 'cendeng', does: 'enter', to: [4.2, 1.3], turn: 200 }], lines: [
        lingqi('灯亮。故障代码 0312：解除。', 'Lamp on. Fault code 0312: cleared.', 'calm'),
        cendeng('这下看得清了。这张纸，你念。', 'Now there’s light enough. Here’s your page. Read it.', 'warm'),
      ] },
      { at: [3.55, 1.4], far: 3.5, up: 1.75, from: 258, cut: true, lines: [
        lingqi('撕口吻合。钉眼四个，新旧不一。', 'The tear matches. Nail holes: four, of different ages.', 'worried'),
        cendeng('一掉下来，就有人钉回去。三代人了，以为是家里的规矩。', 'Each time it fell, one of us nailed it back up. Three generations. We took it for a house rule.', 'warm'),
      ] },
      { at: [3.15, 1.4], far: 3, up: 1.7, from: 246, cut: true, acts: [{ who: 'lingqi', does: 'turn', turn: 262 }], lines: [
        lingqi('第四十一条。', 'Rule forty-one.', 'grave'),
        lingqi('「修好以后，请留下来，和大家一起住。」', '“Once everything works, please stay and live here with everyone.”', 'warm'),
      ] },
      { at: [3.45, 1.5], far: 3.9, up: 1.8, from: 262, lines: [], seconds: 2.4 },
      { at: [3.7, 1.4], far: 3.4, up: 1.8, from: 252, acts: [{ who: 'lingqi', does: 'turn', turn: 345 }], lines: [
        cendeng('我天天出门都看见它，还以为是叫我别走。', 'I see it every time I go out. I thought it was telling me not to leave.', 'worried'),
        lingqi('第四十条：离开。第四十一条：留下来。条款冲突。', 'Rule forty: leave. Rule forty-one: stay. The rules conflict.', 'worried'),
      ] },
      { at: [3.7, 1.4], far: 3, up: 1.8, from: 290, cut: true, lines: [
        cendeng('听后面那条。', 'Go by the later one.', 'calm'),
        lingqi('依据？', 'On what grounds?', 'calm'),
        cendeng('……水都烧好了。', '... I’ve put the kettle on.', 'worried'),
      ] },
      { at: [2.3, 1.3], far: 4.2, up: 1.8, from: 276, cut: true, acts: [{ who: 'cup', does: 'enter' }, { who: 'lingqi', does: 'turn', turn: 195 }], lines: [
        lingqi('那把椅子，是坏的吗？', 'That chair. Is it broken?', 'calm'),
        cendeng('不坏。一直放在门边，没人坐。……我顺手搬来了。', 'No. It’s always stood by the door, and nobody sits in it. ... I just happened to bring it along.', 'worried'),
        lingqi('明白。缺少的零件：一个人。', 'Understood. Missing part: one person.', 'warm'),
      ] },
      { at: [1.7, 1.3], far: 4.4, up: 1.7, from: 266, light: .5, acts: [{ who: 'lingqi', does: 'walk', to: [.9, 1.2], turn: 285 }, { who: 'lingqi', does: 'sit' }, { who: 'cendeng', does: 'walk', to: [2.4, 1.1], turn: 190 }], lines: [
        cendeng('喝口热水？', 'Something hot to drink?', 'warm'),
        lingqi('不能喝。', 'I cannot drink.', 'calm'),
      ] },
      { at: [1.35, 1.25], far: 3.5, up: 1.35, from: 280, cut: true, acts: [{ who: 'cup', does: 'leave' }, { who: 'warm', does: 'enter' }], lines: [
        lingqi('……可以拿着。', '... I can hold it.', 'warm'),
      ] },
      { at: [1.6, 2], far: 9.4, up: 2.8, from: 272, light: .36, lines: [], seconds: 3 },
    ],
  },
  {
    id: 'after-dark', title: t('同一个故障', 'The Same Fault Every Evening'), place: 'gatehouse',
    brief: t('岗亭的水壶每晚都坏，坏在同一个地方。零七查明了原因，决定留着这个故障。', 'Every evening the kettle in the gatehouse has the same fault. Zero-Seven has traced the cause and decides to keep it.'),
    actors: [
      { id: 'door', figure: 'door', at: [-4.2, 3.6], turn: 270 }, { id: 'chair', figure: 'chair', at: [-2.6, 3.1], turn: 270 }, { id: 'wallclock', figure: 'clock', at: [1.4, 4.4], turn: 270 }, { id: 'desk', figure: 'desk', at: [3, 2.2], turn: 180 },
      { id: 'seat', figure: 'chair', at: [3, 2.95], turn: 270 }, { id: 'book', figure: 'logbook', at: [2.95, 2.1], turn: 90 }, { id: 'light', figure: 'lamp', at: [3.55, 2.32] }, { id: 'stove', figure: 'stove', at: [5.4, 3.2], turn: 240 },
      { id: 'table', figure: 'table', at: [-1.9, 2.2], turn: 0 }, { id: 'kettle', figure: 'kettle', at: [-2.4, 2.2], turn: 310 }, { id: 'wrench', figure: 'wrench', at: [-2.05, 2], turn: 30 }, { id: 'lamp', figure: 'lamp', at: [-1.25, 2.4] },
      { id: 'bowl', figure: 'bowl', at: [-2.7, 2.35], off: true }, { id: 'stool', figure: 'stool', at: [-1.3, 3] }, { id: 'toolbox', figure: 'toolbox', at: [-.6, 2.6], turn: 250 },
      { id: 'lingqi', figure: 'lingqi', at: [-2.6, 3.1], turn: 285 }, { id: 'recruit', figure: 'recruit', at: [-1.3, 3], turn: 245 }, { id: 'cendeng', figure: 'cendeng', at: [-4.2, 3.3], turn: 290, off: true },
    ],
    shots: [
      { at: [-1.9, 2.7], far: 4.7, up: 1.9, from: 266, light: .42, acts: [{ who: 'lingqi', does: 'sit' }, { who: 'lingqi', does: 'work' }, { who: 'recruit', does: 'sit' }], lines: [
        lingqi('故障记录，第六晚。对象：水壶。症状：不响。', 'Fault log, evening six. Object: kettle. Symptom: does not whistle.', 'calm'),
        recruit('又坏了？昨天不是刚修好？', 'Again? Didn’t you mend it yesterday?', 'worried'),
      ] },
      { at: [-2, 2.7], far: 3.2, up: 1.6, from: 290, lines: [
        lingqi('原因：壶嘴里有一颗螺丝。与昨晚相同。', 'Cause: a screw in the spout. Same as last night.', 'calm'),
        recruit('螺丝还会自己爬进去？', 'Do screws crawl in there by themselves?', 'amused'),
      ] },
      { at: [-2.4, 2.8], far: 2.6, up: 1.5, from: 302, cut: true, lines: [
        lingqi('每晚九点零五分，岑灯在炉子边站十秒。旁边：无人。', 'Every evening at 9:05 Cen Deng stands by the stove for ten seconds. Also present: nobody.', 'calm'),
      ] },
      { at: [-1.8, 2.7], far: 3.1, up: 1.6, from: 256, cut: true, lines: [
        recruit('……啊？要不要我去说一声？', '... What? Shall I have a word?', 'worried'),
        lingqi('不用。故障已经查明。', 'No. The fault has been traced.', 'calm'),
        lingqi('有人担心，没有东西可修，我就会走。', 'Somebody is worried that I will leave once there is nothing left to repair.', 'warm'),
      ] },
      { at: [-1.9, 2.7], far: 3, up: 1.6, from: 286, lines: [
        recruit('那你会走吗？', 'And will you?', 'worried'),
        lingqi('零八醒了，也问我什么时候回去。', 'Zero-Eight has woken up. It asks when I am coming back, too.', 'calm'),
      ] },
      { at: [-1.9, 2.7], far: 2.9, up: 1.6, from: 262, cut: true, lines: [
        recruit('你怎么说的？', 'What did you say?', 'worried'),
        lingqi('「请过来。自带椅子。」', '“Come here. Bring a chair.”', 'warm'),
        recruit('那你倒是告诉岑灯呀！', 'Then go and tell Cen Deng!', 'glad'),
        lingqi('……再修几晚。我喜欢这个故障。', '... A few more evenings. I am fond of this fault.', 'amused'),
      ] },
      { at: [-2.7, 2.5], far: 5.2, up: 1.9, from: 284, cut: true, acts: [{ who: 'door', does: 'work' }, { who: 'cendeng', does: 'enter', to: [-4.15, 3], turn: 285 }, { who: 'cendeng', does: 'walk', to: [-3.45, 2.2], turn: 5 }], lines: [
        cendeng('水壶……又坏了？', 'The kettle ... broken again?', 'worried'),
        lingqi('是。大约要修到明天。', 'Yes. It will take until tomorrow, approximately.', 'calm'),
        cendeng('这样啊。那，先吃饭。', 'I see. Well, then. Eat something first.', 'warm'),
      ] },
      { at: [-2.8, 2.5], far: 3.6, up: 1.7, from: 258, cut: true, acts: [{ who: 'bowl', does: 'enter' }, { who: 'cendeng', does: 'enter', to: [-3.45, 2.2], turn: 5 }], lines: [
        lingqi('我不能吃饭。', 'I cannot eat.', 'calm'),
        cendeng('知道。放你面前，热闹。', 'I know. It’s so that you’ve got one in front of you, too.', 'warm'),
      ] },
      { at: [-2.8, 2.5], far: 3.2, up: 1.7, from: 294, lines: [
        lingqi('螺丝：第六颗。已收好。', 'Screws: six. Kept in a safe place.', 'warm'),
        cendeng('……什么螺丝？', '... What screws?', 'worried'),
        lingqi('没什么。', 'Nothing.', 'amused'),
      ] },
      { at: [-1.4, 2.6], far: 7.4, up: 2.4, from: 274, light: .46, acts: [{ who: 'recruit', does: 'nod' }], lines: [], seconds: 2.6 },
    ],
  },
  // ---- the mountain ----------------------------------------------------------------------------------
  {
    id: 'open-meteor', title: t('翻身', 'Turning Over'), place: 'mountain',
    brief: t('星门不响了，老山第一次在夜里醒来，翻了个身。底下住着刀螳。', 'The star gate stops humming, and Old Mountain wakes up at night for the first time. It turns over. There were mantises underneath.'),
    actors: [
      { id: 'laoshan', figure: 'laoshan', at: [-6.5, 8], turn: 302 }, { id: 'shanya', figure: 'shanya', at: [3, -2.2], turn: 240 }, { id: 'gate', figure: 'gate', at: [3.3, 8], turn: 268, size: .55 }, { id: 'mantis', figure: 'mantis', race: 'swarm', at: [-.4, 5.3], turn: 215, off: true },
      { id: 'q1', figure: 'quartz', at: [-6.8, -.4] }, { id: 'q2', figure: 'quartz', at: [4.8, 2.8] }, { id: 's1', figure: 'stone', at: [8.6, 1.2] }, { id: 's2', figure: 'stone', at: [-3.2, 1] },
    ],
    shots: [
      { at: [.2, 2.4], far: 15, up: 2.8, from: 275, light: .4, acts: [{ who: 'laoshan', does: 'sleep' }], lines: [
        narrator('星门嗡嗡地响了一万年。老山枕着这个声音睡觉。', 'For ten thousand years the star gate has hummed, and Old Mountain has slept to the sound of it.'),
      ] },
      { at: [1.9, -1.6], far: 5, up: .9, from: 300, cut: true, acts: [{ who: 'laoshan', does: 'sleep' }], lines: [
        shanya('嘘。听，这一段最好听。', 'Shh. Listen, this is the best part.', 'warm'),
        shanya('……跟上一段一样。', '... Same as the last part.', 'glad'),
      ] },
      { at: [2.8, -2.15], far: 3.4, up: .45, from: 269, cut: true, acts: [{ who: 'shanya', does: 'turn', turn: 110 }], lines: [], seconds: 2.6 },
      { at: [1.9, -1.6], far: 5, up: .9, from: 301, cut: true, acts: [{ who: 'shanya', does: 'enter', turn: 215 }], lines: [
        shanya('咦，怎么没声了？', 'Oh. Where’s the sound gone?', 'worried'),
        laoshan('……没了。', '... Gone.', 'worried'),
        shanya('你醒啦？刚才不是才醒过？', 'You’re awake? But you were up only just now!', 'worried'),
      ] },
      { at: [2.4, -1.2], far: 5, up: .9, from: 324, cut: true, lines: [
        shanya('我哼给你听。嗡——嗡——', 'I’ll hum for you. Hmmm. Hmmm.', 'warm'),
        laoshan('不像。', 'No.', 'calm'),
      ] },
      { at: [1.9, -1.6], far: 5.4, up: 1, from: 298, cut: true, lines: [
        shanya('那数石头。一块。……数完了。', 'Let’s count stones, then. One. ... That’s all of them.', 'amused'),
        laoshan('……热。', '... Too warm.', 'worried'),
        shanya('热就换个凉快的边。翻过去，慢慢的。', 'Then try the cool side. Turn over. Slowly.', 'calm'),
      ] },
      { at: [1.2, -.6], far: 7, up: 1.3, from: 302, acts: [{ who: 'laoshan', does: 'turn', turn: 244 }, { who: 'shanya', does: 'turn', turn: 255 }, { who: 'shanya', does: 'wave' }], lines: [
        shanya('慢点、慢点……', 'Slowly, slowly ...', 'worried'),
        shanya('……底下什么响？', '... What was that crunch?', 'worried'),
      ] },
      { at: [-.9, 4.7], far: 4.4, up: 1.3, from: 262, cut: true, acts: [{ who: 'mantis', does: 'enter' }, { who: 'mantis', does: 'wave' }, { who: 'shanya', does: 'enter', to: [-1.5, 4.2], turn: 345 }], lines: [
        shanya('呀，底下有人住。对不起！我们刚搬来！', 'Oh! Somebody lives down there. Sorry! We’ve only just moved in!', 'worried'),
        shanya('什么，一万年了？……对呀，刚搬来！', 'What, ten thousand years? ... Yes, only just!', 'glad'),
      ] },
      { at: [-1, 3.2], far: 14.5, up: 3, from: 275, cut: true, light: .08, acts: [{ who: 'gate', does: 'dim' }], lines: [], seconds: 2.8 },
      { at: [2.3, -1.7], far: 5.2, up: .95, from: 303, cut: true, light: .16, acts: [{ who: 'shanya', does: 'enter', to: [3, -2.2], turn: 215 }, { who: 'mantis', does: 'enter', to: [4.1, -.6], turn: 215 }], lines: [
        shanya('灯也灭了。……这个真不是我们。', 'Now the lamps are out, too. ... That really wasn’t us.', 'worried'),
        laoshan('……冤。', '... Innocent.', 'worried'),
      ] },
      { at: [3.5, -1.5], far: 4.2, up: 1.1, from: 282, cut: true, lines: [
        shanya('她说底下还有卵，请你起来一下。', 'She says there are eggs underneath. Could you get up for a moment?', 'calm'),
        shanya('它起床有点慢。要不，你先数会儿石头？', 'It’s a little slow in the mornings. Would you like to count stones while you wait?', 'warm'),
      ] },
      { at: [2.4, -1.6], far: 5.4, up: 1, from: 302, cut: true, lines: [
        shanya('我去问问，谁把声音关了。一会儿就回来。', 'I’ll go and ask who’s turned off the sound. Back in a moment.', 'glad'),
        laoshan('……唉。', '... Sigh.', 'worried'),
      ] },
      { at: [.3, 2.2], far: 14, up: 3.4, from: 273, cut: true, light: .14, acts: [{ who: 'shanya', does: 'walk', to: [5, -2.5] }], lines: [], seconds: 2.8 },
    ],
  },
  {
    id: 'end-meteor', title: t('轮流', 'Taking Turns'), place: 'stargate',
    brief: t('老山点亮自己那盏灯，说睡就睡。剩下的人照着一张一千年前的排班表，决定轮流守夜。', 'Old Mountain lights its own lamp and falls asleep at once. The others go by a roster that is a thousand years old and agree to take turns.'),
    actors: [
      ...gate(),
      { id: 'laoshan', figure: 'laoshan', at: [10.8, 7.2], turn: 230 }, { id: 'shanya', figure: 'shanya', at: [5.5, 1.7], turn: 330 }, { id: 'lingqi', figure: 'lingqi', at: [7.9, 1.2], turn: 200 }, { id: 'xianzhao', figure: 'xianzhao', at: [8.8, .5], turn: 195 },
      { id: 'cendeng', figure: 'cendeng', at: [4.5, .9], turn: 345 }, { id: 'xiaohui', figure: 'xiaohui', at: [6.6, 1.5], turn: 265 },
      { id: 'q1', figure: 'quartz', at: [4.4, 3.8] }, { id: 's1', figure: 'stone', at: [9.8, -.4] },
    ],
    shots: [
      { at: [6.6, 2], far: 9.4, up: 1, from: 262, light: .14, acts: [{ who: 'laoshan', does: 'turn', turn: 227 }], lines: [
        lingqi('灯座完好。灯芯已装。谁来点？', 'Lamp intact. Wick fitted. Who will light it?', 'calm'),
        shanya('老山点。它手大，挡风。', 'Old Mountain will. It has big hands. They keep the wind off.', 'warm'),
      ] },
      { at: [7.4, 3], far: 9.4, up: 2.2, from: 258, light: .42, acts: [{ who: 'laoshan', does: 'light', to: [6.8, 2.9] }], lines: [], seconds: 3.4 },
      { at: [6.3, 2.8], far: 9.6, up: 1.1, from: 267, light: .52, acts: [{ who: 'gate', does: 'light' }, { who: 'laoshan', does: 'sleep' }], lines: [
        xiaohui('门响了！听，咚、咚咚……呼！', 'The gate’s humming! Listen: knock, knock-knock ... snore!', 'glad'),
        shanya('它睡着了。……连晚安都没说。', 'It’s asleep. ... And never said good night.', 'warm'),
      ] },
      { at: [6.3, 1.3], far: 6, up: 1.7, from: 305, cut: true, lines: [
        xianzhao('灯是亮了。今晚谁看着它？', 'The lamp is lit. And who will mind it tonight?', 'calm'),
        cendeng('我。一直是我。', 'I will. It’s always been me.', 'calm'),
        lingqi('连续值班时长：表格写不下。', 'Hours on duty without a break: too many for the form.', 'worried'),
      ] },
      { at: [5, 1.3], far: 4, up: 1.2, from: 290, cut: true, lines: [
        shanya('那你什么时候睡觉？', 'Then when do you sleep?', 'worried'),
        cendeng('……有空的时候。', '... When there’s time.', 'worried'),
      ] },
      { at: [8, 1], far: 4.8, up: 2.3, from: 256, cut: true, lines: [
        xianzhao('灯座底下不是有张排班表吗？五个名字，现成的。', 'Was there not a roster under the lamp? Five names, ready for use.', 'glad'),
        lingqi('排定日期：一千年前。', 'Drawn up: one thousand years ago.', 'calm'),
      ] },
      { at: [6.9, 1.2], far: 5.6, up: 2.6, from: 276, lines: [
        shanya('刚才排的，还新着呢。', 'Just now, then. It’s still fresh.', 'amused'),
        xiaohui('我要唱歌的那天！', 'I want the night with the singing!', 'glad'),
        xianzhao('哪天您不唱？', 'On which night do you not sing?', 'amused'),
      ] },
      { at: [5, 1.2], far: 4.1, up: 1.2, from: 294, cut: true, acts: [{ who: 'shanya', does: 'enter', to: [5.45, 1.35], turn: 215 }], lines: [
        cendeng('那……从谁开始？', 'Then ... who goes first?', 'worried'),
        shanya('我。它睡了，我正好没事。', 'Me. Now that it’s asleep, I’m free.', 'glad'),
      ] },
      { at: [5, 1.2], far: 3.8, up: 1.2, from: 275, lines: [
        cendeng('换班的时候，有句话要说的。', 'There’s something one says when the shift changes.', 'calm'),
        cendeng('……我想不起来了。', '... I can’t remember what it is.', 'worried'),
        shanya('不急。想起来再告诉我。', 'No hurry. Tell me when it comes back to you.', 'warm'),
      ] },
      { at: [5.6, 1.2], far: 6.6, up: .9, from: 242, cut: true, acts: [{ who: 'laoshan', does: 'sleep' }], lines: [
        cendeng('你一个人，行吗？', 'Will you be all right on your own?', 'worried'),
        shanya('不是一个人呀，它在这儿呢。', 'I’m not on my own. It’s right here.', 'warm'),
      ] },
      { at: [6.2, 3.4], far: 13.5, up: 3.2, from: 266, cut: true, light: .4, lines: [
        laoshan('呼。', 'Snore.', 'warm'),
      ] },
    ],
  },
  {
    id: 'after-meteor', title: t('第一班', 'The First Shift'), place: 'stargate',
    brief: t('山芽守了第一夜。天亮了没人来换，它就接着等。二十年来头一回，岑灯睡过了头。', 'Sprout takes the first watch. Nobody comes at sunrise, so it goes on waiting. For the first time in twenty years Cen Deng has overslept.'),
    actors: [
      ...gate('gate', 'lamp5'),
      { id: 'chair', figure: 'chair', at: [5, 1], turn: 275 }, { id: 'desk', figure: 'desk', at: [2.5, .7], turn: 180 }, { id: 'logbook', figure: 'logbook', at: [2.4, .65], turn: 90 }, { id: 'lamp', figure: 'lamp', at: [3.05, .8] },
      { id: 'blanket', figure: 'blanket', at: [5.7, 1], turn: 290, off: true }, { id: 'toolbox', figure: 'toolbox', at: [4.5, .4], turn: 250, off: true },
      { id: 'shanya', figure: 'shanya', at: [5, 1], turn: 275 }, { id: 'xiaohui', figure: 'xiaohui', at: [7.6, -.1], turn: 180, off: true }, { id: 'lingqi', figure: 'lingqi', at: [4, 1.1], turn: 350, off: true }, { id: 'cendeng', figure: 'cendeng', at: [-1.2, -.2], turn: 0, off: true },
    ],
    shots: [
      { at: [4.2, 2], far: 8.4, up: .8, from: 274, light: .1, acts: [{ who: 'shanya', does: 'sit' }], lines: [
        shanya('值班第一夜。天黑，门在哼，老山睡了。', 'First night on duty. It’s dark, the gate’s humming, and Old Mountain’s asleep.', 'calm'),
        shanya('岑灯说，天一亮就来换我。', 'Cen Deng’s coming to take over at sunrise.', 'warm'),
      ] },
      { at: [5, 1.1], far: 3.8, up: 1.2, from: 262, cut: true, light: .5, lines: [
        shanya('天亮了。……没人来。', 'Sunrise. ... Nobody here.', 'calm'),
        shanya('那再等会儿。', 'I’ll wait a little, then.', 'calm'),
      ] },
      { at: [5.4, .8], far: 4.4, up: 1.3, from: 282, cut: true, light: .88, acts: [{ who: 'xiaohui', does: 'enter' }, { who: 'xiaohui', does: 'walk', to: [6, .2], turn: 165 }, { who: 'blanket', does: 'enter' }], lines: [
        xiaohui('你还在呀？给，被子。卵睡过的，暖的。', 'Still here? Have a blanket. It’s warm. The eggs have been sleeping on it.', 'glad'),
        xiaohui('怎么不去叫岑灯？', 'Why don’t you go and wake Cen Deng?', 'calm'),
        shanya('刚睡着，别叫。', 'Only just asleep. Let’s not.', 'warm'),
      ] },
      { at: [4.6, 1], far: 4.4, up: 1.6, from: 256, cut: true, light: .34, acts: [{ who: 'xiaohui', does: 'leave' }, { who: 'lingqi', does: 'enter' }, { who: 'toolbox', does: 'enter' }], lines: [
        lingqi('连续值班：二十小时。需要换人吗？', 'On duty without a break: twenty hours. Do you require a replacement?', 'calm'),
        shanya('不用。等人嘛，我最会了。', 'No, thank you. Waiting’s what I’m best at.', 'amused'),
        lingqi('……椅子有异响。已修。', '... The chair squeaks. Repaired.', 'warm'),
      ] },
      { at: [4.7, 1.8], far: 8.2, up: .7, from: 266, cut: true, light: .06, acts: [{ who: 'lingqi', does: 'leave', to: [-9, -.6] }], lines: [], seconds: 3 },
      { at: [3.4, .8], far: 6.6, up: 1.8, from: 280, cut: true, light: .62, acts: [{ who: 'toolbox', does: 'leave' }, { who: 'cendeng', does: 'enter' }, { who: 'cendeng', does: 'walk', to: [3.9, .1], turn: 20 }], lines: [
        cendeng('我睡过头了！……我从来没睡过头。', 'I overslept! ... I’ve never overslept in my life.', 'worried'),
        shanya('睡得好吗？', 'Did you sleep well?', 'warm'),
      ] },
      { at: [4.5, .8], far: 3.2, up: 1.4, from: 296, cut: true, acts: [{ who: 'cendeng', does: 'enter', to: [3.9, .5], turn: 345 }], lines: [
        cendeng('……好。几点了？', '... I did. What time is it?', 'worried'),
        shanya('明天了。', 'Tomorrow.', 'calm'),
      ] },
      { at: [4.5, .8], far: 3.4, up: 1.4, from: 258, lines: [
        cendeng('早就过点了。你怎么没走？', 'Your shift was over long ago. Why are you still here?', 'worried'),
        shanya('你还没来呀。', 'You hadn’t come yet.', 'calm'),
      ] },
      { at: [4.4, .8], far: 2.9, up: 1.4, from: 262, lines: [], seconds: 2.6 },
      { at: [2.9, 1], far: 3.7, up: 1.7, from: 280, cut: true, light: .8, acts: [{ who: 'cendeng', does: 'enter', to: [2.4, 1.5], turn: 275 }, { who: 'shanya', does: 'enter', to: [3.75, .5], turn: 200 }, { who: 'cendeng', does: 'work' }], lines: [
        cendeng('交班时间……钟还停在三点十二分。', 'Time of handover ... The clock still says 3:12.', 'calm'),
        shanya('写「刚才」。', 'Put “just now”.', 'glad'),
      ] },
      { at: [2.6, 1.2], far: 2.6, up: 1.7, from: 264, lines: [
        cendeng('「刚才。山芽交，岑灯接。」', '“Just now. Sprout to Cen Deng.”', 'warm'),
        cendeng('两个名字，正好写满一行。', 'Two names. They fill the line exactly.', 'warm'),
      ] },
      { at: [4.2, 1.3], far: 8, up: 2.3, from: 276, cut: true, light: .9, acts: [{ who: 'cendeng', does: 'enter', to: [3.6, .3], turn: 350 }, { who: 'shanya', does: 'enter', to: [4.6, 0], turn: 170 }], lines: [
        shanya('那我走啦。', 'I’ll be off, then.', 'glad'),
        cendeng('慢走。……晚上见。', 'Mind how you go. ... See you tonight.', 'warm'),
      ] },
      { at: [3, 2.6], far: 11.5, up: 3.4, from: 270, light: .9, acts: [{ who: 'shanya', does: 'leave', to: [11, -.6] }, { who: 'cendeng', does: 'wave' }], lines: [], seconds: 3.2 },
    ],
  },
]
