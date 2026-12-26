// What is said in the two errands and the two trials of the keepers: the shuttles nobody saw, the tape from the blind spot, the ships
// that come when the road takes too long, and the night the last dome stood.
import { t } from '../../types'
import type { Script } from '../types'

export const HUMAN_SIDE: readonly Script[] = [
  { n: 56,
    about: t('夜班没有来，因为他们的车一直堵在长堤上。', 'The night shift never came. Its shuttles have been stuck on the causeway all along.'),
    brief: [
      { who: 'cendeng', mood: 'calm', look: 'own', say: t('夜班十点就该到。钟停在三点十二分，椅子还是空的。', 'The night shift was due at ten. The clock has stopped at 3:12, and the chairs are still empty.') },
      { who: 'recruit', mood: 'glad', look: { spot: 'depot' }, say: t('长堤中段的岔道里有灯，闪三下，停一停。是我们的车！', 'There’s a light in the siding halfway down the causeway. Three flashes, then a pause. Those are our shuttles!') },
      { who: 'crew', mood: 'worried', look: 'front', say: t('前面路上全是虫子。这车只会往前开，不会打架。', 'The road ahead is full of bugs. This thing knows how to drive. It doesn’t know how to fight.') },
      { who: 'cendeng', mood: 'calm', look: { spot: 'station' }, say: t('一共三辆，每隔五十秒出来一辆。到我门口这盏灯底下，就算到了。', 'Three of them, one every fifty seconds. Once they are under the lamp by my door, they are here.') },
      { who: 'cendeng', mood: 'worried', look: 'own', say: t('来两辆，就能排一个夜班。少一辆，我会一直数到天亮。', 'With two of them I have a night shift. If one is missing, I shall be counting until morning.') },
    ],
    calls: [
      { id: 'first', when: { on: 'task', id: 'depart', n: 1 }, lines: [{ who: 'crew', mood: 'calm', look: { spot: 'depot' }, say: t('一号车出发。灯开着，别打我们。', 'Shuttle one is off. Our lights are on, so please don’t shoot.') }] },
      { id: 'hurt', when: { on: 'task', id: 'hurt' }, lines: [{ who: 'crew', mood: 'worried', say: t('车顶破了个洞。还能开！', 'There’s a hole in the roof. We’re still driving!') }] },
      { id: 'home', when: { on: 'task', id: 'home', n: 1 }, lines: [{ who: 'cendeng', mood: 'warm', look: { spot: 'station' }, say: t('到了一辆。有把椅子有人坐了。', 'One is in. Somebody is sitting in that chair.') }] },
      { id: 'lost', when: { on: 'task', id: 'lost', n: 1 }, lines: [{ who: 'cendeng', mood: 'grave', look: 'front', say: t('有一辆的灯灭了。', 'One set of lights has gone out.') }, { who: 'cendeng', mood: 'worried', say: t('剩下的别停，接着开。', 'The rest of you, don’t stop. Keep driving.') }] },
      { id: 'last', when: { on: 'task', id: 'depart', n: 3 }, lines: [{ who: 'recruit', mood: 'calm', look: { spot: 'depot' }, say: t('最后一辆也出岔道了。', 'The last one has left the siding.') }] },
      { id: 'two', when: { on: 'task', id: 'home', n: 2 }, lines: [{ who: 'cendeng', mood: 'warm', look: { spot: 'station' }, say: t('两辆了。够排一个夜班。', 'That’s two. Enough for a night shift.') }] },
    ],
    lost: {
      shuttles: [{ who: 'cendeng', mood: 'grave', say: t('有两辆没能到站。车出发之前，路上就得有我们的人。', 'Two of them never made it. Our people have to be on the road before a shuttle leaves.') }],
      late: [{ who: 'cendeng', mood: 'grave', say: t('四分钟到了，车还在半路。前面的路得早点清出来。', 'Four minutes are up, and they are still on the road. It has to be cleared much earlier.') }],
      core: [{ who: 'cendeng', mood: 'grave', say: t('车来了也没有站可停了。门口也要留人。', 'There is no station left for them to come to. Somebody has to stay at the door as well.') }],
      any: [{ who: 'cendeng', mood: 'grave', say: t('椅子还是空的。再来一次。', 'The chairs are still empty. Let us try that again.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'crew', mood: 'glad', say: t('三辆都到了。车上的钟说，迟到五小时四十四分。', 'All three are here. By our own clock we are five hours and forty-four minutes late.') }, { who: 'cendeng', mood: 'warm', say: t('不算晚。水刚烧开。', 'That’s not late. The kettle has only just boiled.') }] },
      { heard: 'lost', lines: [{ who: 'crew', mood: 'calm', say: t('夜班报到。少了一辆，我们有人站着来的。', 'Night shift reporting. One shuttle short, so some of us stood all the way.') }, { who: 'cendeng', mood: 'warm', say: t('坐吧。椅子我数过，够的。', 'Sit down. I’ve counted the chairs. There are enough.') }] },
      { lines: [{ who: 'cendeng', mood: 'warm', say: t('夜班到了头一批。人头我数了两遍，钟还停着。', 'The first of the night shift are here. I have counted heads twice. The clock still hasn’t moved.') }] },
    ],
    page: { item: t('一块交接牌，背面写着昨晚的日期', 'A handover tag with last night’s date on the back'), note: t('夜班没有偷懒，是堵在路上了。那灯灭的时候，门口到底是谁在值班？', 'The night shift hadn’t overslept. It was stuck on the road. Then who was on duty at the gate when the lights went out?') } },

  { n: 57,
    about: t('两座哑了的中继塔后面，有一封没寄到的信。', 'Behind two silent relay masts there is a letter that never arrived.'),
    brief: [
      { who: 'cendeng', mood: 'calm', look: { spot: 'blind' }, say: t('冰川角落里有一片盲区，雷达照不到。今晚那边响了一声。', 'There is a corner of the glacier that our radar never reaches. Tonight something over there made a sound.') },
      { who: 'recruit', mood: 'worried', look: { spot: 'mast0' }, say: t('两座中继塔都好好站着，就是不应声。像是有人把线剪了。', 'Both relay masts are standing there in one piece. They just don’t answer. It looks as if somebody has cut the wire.') },
      { who: 'lingqi', mood: 'calm', look: 'foe', say: t('工单一〇七：废弃线路两条，予以剪除。', 'Work order one-zero-seven: two disused lines. To be removed.') },
      { who: 'cendeng', mood: 'calm', look: { spot: 'mast1' }, say: t('先接哨站那座，再接星能井那座。信号只能一站传一站。', 'The mast at the mercenary post first, then the one at the star well. A signal can only be handed on from one to the next.') },
      { who: 'cendeng', mood: 'calm', look: 'own', say: t('占下以后还不算通。得守着它，等雷达从头扫完一圈。', 'Taking the place is not enough. It has to be held until the radar has gone round once from the start.') },
      { who: 'cendeng', mood: 'worried', say: t('那头要是真有人写了信，我不想让人家再等一晚。', 'If somebody out there really has written a letter, I don’t want them to wait another night.') },
    ],
    calls: [
      { id: 'gang', when: { on: 'task', id: 'gang', n: 1 }, lines: [{ who: 'lingqi', mood: 'calm', look: { spot: 'gang0' }, say: t('有人占用废弃线路。我们从盲区过来，请让一让。', 'A disused line is occupied. We are coming in from the blind spot. Please step aside.') }] },
      { id: 'taken', when: { on: 'task', id: 'taken', n: 1 }, lines: [{ who: 'recruit', mood: 'glad', say: t('据点占住了！现在就等雷达。', 'We’ve got the place! Now it’s up to the radar.') }] },
      { id: 'cut', when: { on: 'task', id: 'cut' }, lines: [{ who: 'recruit', mood: 'worried', say: t('据点丢了，刚才那一圈白扫了。', 'We’ve lost the place. That sweep was for nothing.') }] },
      { id: 'answer', must: true, when: { on: 'task', id: 'answer', n: 1 }, lines: [{ who: 'tape', look: { spot: 'mast0' }, say: t('……喂……听得见吗……咚、咚咚……', '... hello ... can you hear ... knock, knock-knock ...') }, { who: 'cendeng', mood: 'calm', say: t('通了一座。那不是电码，是有人在打拍子。', 'One of them is through. That isn’t code. Somebody is keeping a beat.') }] },
      { id: 'dark', when: { on: 'task', id: 'dark' }, lines: [{ who: 'cendeng', mood: 'worried', look: { spot: 'mast0' }, say: t('第一座又哑了。它传过来的，我都记下了。', 'The first one is silent again. I have written down whatever it passed on.') }] },
      { id: 'grudge', when: { on: 'task', id: 'gang', n: 3 }, lines: [{ who: 'lingqi', mood: 'calm', look: { spot: 'gang2' }, say: t('第一条线又接上了。返工，再剪一次。', 'The first line has been reconnected. Rework: cut it again.') }] },
    ],
    lost: {
      late: [{ who: 'cendeng', mood: 'grave', say: t('时间到了，信还卡在半路。争夺队要早点出发。', 'Time is up, and the letter is stuck halfway. The raiding parties have to leave earlier.') }],
      short: [{ who: 'cendeng', mood: 'grave', say: t('剩下的工夫不够雷达再转一圈。去第二座的人，可以早点集合。', 'There is no time left for another sweep. The party for the second mast could have gathered sooner.') }],
      core: [{ who: 'cendeng', mood: 'grave', say: t('我们自己的门先塌了。信该寄到哪儿去？', 'Our own door has fallen first. Where is a letter supposed to go now?') }],
      any: [{ who: 'cendeng', mood: 'grave', say: t('那头又安静了。再接一次。', 'It has gone quiet over there. Let us try once more.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'tape', say: t('咚、咚咚。咚、咚咚。……不对，你少敲了一下。', 'Knock, knock-knock. Knock, knock-knock. ... No, you left one out.') }, { who: 'cendeng', mood: 'amused', say: t('两座塔的灯都亮着，信号很清楚。它说我敲错了。', 'Both masts are lit, and the signal is very clear. It says I got it wrong.') }] },
      { lines: [{ who: 'tape', say: t('咚、咚咚……你少敲了一下……', 'Knock, knock-knock ... you left one out ...') }, { who: 'cendeng', mood: 'calm', say: t('是盘录音带，缺了一个角。里面有个很小的声音，在教人打拍子。', 'It is a tape with one corner missing. There is a very small voice on it, teaching somebody to keep time.') }] },
    ],
    page: { item: t('一盘缺了角的录音带', 'A tape with one corner missing'), note: t('有个很小的声音在唱歌，后面还有敲蛋壳的声音。可我们这边没有人养蛋。', 'A very small voice is singing, and behind it something knocks on eggshells. Nobody on our side keeps eggs.') } },

  { n: 66,
    about: t('光辉族忽然不走地面了，锤兵只能抬头看。', 'All at once the Radiants stop coming on foot, and the hammers can only look up.'),
    brief: [
      { who: 'cendeng', mood: 'calm', look: 'front', say: t('光辉族走到一半，全停下来抬头。我也抬头看了，什么都没有。', 'Halfway here the Radiants all stopped and looked up. So did I. There was nothing.') },
      { who: 'xianzhao', mood: 'calm', look: 'foe', say: t('走路收账太慢。后半夜，我方改坐船来。', 'Collecting on foot takes too long. For the second half of the night we shall come by ship.') },
      { who: 'recruit', mood: 'worried', look: { spot: 'camp' }, say: t('锤兵让我问一声，天上的东西算不算他们的。', 'The hammers want me to ask whether things in the sky are their job.') },
      { who: 'cendeng', mood: 'amused', say: t('算。就是够不着。', 'They are. It’s just that nobody can reach.') },
      { who: 'cendeng', mood: 'calm', look: 'foe', say: t('领头的两艘挂着一圈白灯。天亮之前，那两艘得下来。', 'The two that lead wear a ring of white lamps. Those two have to come down before morning.') },
      { who: 'cendeng', mood: 'worried', look: 'own', say: t('还有，让雷达转一圈。今晚我不想靠猜。', 'And let a radar go round once. I don’t want to guess tonight.') },
    ],
    calls: [
      { id: 'scan', when: { on: 'task', id: 'scan' }, lines: [{ who: 'recruit', mood: 'calm', say: t('雷达转完一圈了。', 'The radar has been round once.') }, { who: 'cendeng', mood: 'calm', say: t('记下了。比抬头看清楚。', 'Noted. That beats looking up.') }] },
      { id: 'rockets', when: { on: 'came', unit: 'rocketeer', side: 0 }, lines: [{ who: 'recruit', mood: 'glad', say: t('导弹手到了。他们问，朝哪儿抬头。', 'The rocketeers are here. They ask which way to look up.') }] },
      { id: 'marked', must: true, when: { on: 'task', id: 'marked', n: 1 }, lines: [{ who: 'xianzhao', mood: 'calm', look: { spot: 'ship0' }, say: t('第一艘出港了。请备好零钱。', 'The first ship has left port. Please have your change ready.') }] },
      { id: 'down', when: { on: 'task', id: 'down', n: 1 }, lines: [{ who: 'cendeng', mood: 'calm', say: t('下来一艘。白灯还剩一圈。', 'One is down. One ring of white lamps to go.') }] },
      { id: 'hit', must: true, when: { on: 'task', id: 'hit' }, lines: [{ who: 'recruit', mood: 'glad', look: { spot: 'camp' }, say: t('是换了装的那一营打下来的！刚才他们还在抡锤子。', 'That was the camp that changed over! They were still swinging hammers a while ago.') }] },
      { id: 'second', when: { on: 'task', id: 'marked', n: 2 }, lines: [{ who: 'xianzhao', mood: 'calm', look: { spot: 'ship1' }, say: t('第二艘也出港了。这艘算利息。', 'The second ship has left port. This one is the interest.') }] },
    ],
    lost: {
      ships: [{ who: 'cendeng', mood: 'grave', say: t('白灯还在头顶上。能朝天打的人，要在船来之前就到。', 'The white lamps are still overhead. Whoever can shoot upwards has to be here before the ships are.') }],
      blind: [{ who: 'cendeng', mood: 'grave', say: t('整晚没有扫完过一圈，雷达那一栏我没东西可写。下回早点把它立起来。', 'Not one sweep has come full circle tonight, and that column stays empty. Let us put the radar up earlier next time.') }],
      core: [{ who: 'cendeng', mood: 'grave', say: t('光顾着看天，门口没人了。', 'We were all looking at the sky, and nobody was at the door.') }],
      any: [{ who: 'cendeng', mood: 'grave', say: t('锤子够不到，手也没够到。再来。', 'Too high for the hammers, and too high for us. Once more.') }],
    },
    won: [
      { heard: 'hit', lines: [{ who: 'recruit', mood: 'glad', say: t('换装的那一营打下来一艘。那锤子怎么办？', 'The camp that changed over has got one. What do we do with the hammers?') }, { who: 'cendeng', mood: 'amused', say: t('垫在脚底下。正好高一截。', 'Stand on them. That’s just the bit we were missing.') }] },
      { lines: [{ who: 'cendeng', mood: 'warm', say: t('两圈白灯都落了。天亮就给各营补发仰角尺，一人一把。', 'Both rings of lamps are down. In the morning every camp gets elevation rulers, one each.') }] },
    ],
    missed: { hit: [{ who: 'cendeng', mood: 'calm', say: t('补记一条：开局那座突击营可以换编制。锤子够不到的，导弹够得到。', 'For the book: the assault camp we start with can change over. Rockets reach what hammers can’t.') }] },
    page: { item: t('一把仰角尺，刻度是新描的', 'An elevation ruler with freshly painted marks'), note: t('船舱里没有炮弹，只有一张旧收条：灯油已付，夜班代收。哪个夜班？', 'There were no shells in the hold of that ship, only an old receipt: lamp oil paid, received by the night shift. Which night shift?') } },

  { n: 67,
    about: t('三组阵地，两场酸雨，一道要歇很久的穹顶。', 'Three positions, two showers of acid, and one dome that needs a long rest.'),
    brief: [
      { who: 'cendeng', mood: 'calm', look: 'foe', say: t('今晚有两场雨。桶放在外面试过了，桶没了。', 'Two showers tonight. I put a bucket outside to test it. There is no bucket now.') },
      { who: 'recruit', mood: 'worried', look: { spot: 'post1' }, say: t('三组阵地都在长堤上，搬不走。云正好冲着他们去。', 'All three positions are out on the causeway, and they can’t be moved. The clouds are heading straight for them.') },
      { who: 'cendeng', mood: 'calm', look: 'own', say: t('应急穹顶只剩一道。升起来撑十四秒，然后要歇五十秒。', 'There is one emergency dome left. It stands for fourteen seconds, and then it rests for fifty.') },
      { who: 'cendeng', mood: 'calm', look: 'front', say: t('云来之前二十秒，我看得见。我会报时。', 'I can see the clouds twenty seconds ahead. I will call out the time.') },
      { who: 'cendeng', mood: 'worried', look: { spot: 'post1' }, say: t('出去了三组人。至少要有两组，走回来自己签字。', 'Three crews went out. At least two of them have to walk back and sign off in person.') },
    ],
    calls: [
      { id: 'clouds', when: { on: 'task', id: 'clouds', n: 1 }, lines: [{ who: 'cendeng', mood: 'worried', look: { spot: 'shower' }, say: t('云来了。二十秒。', 'Clouds. Twenty seconds.') }] },
      { id: 'rain', when: { on: 'task', id: 'rain', n: 1 }, lines: [{ who: 'xiaohui', mood: 'glad', look: { spot: 'shower' }, say: t('下雨啦！洗蛋壳的，谁叫你们站在下面。', 'It’s raining! It’s for washing eggshells. Who told you to stand under it?') }] },
      { id: 'dry', when: { on: 'task', id: 'dry', n: 1 }, lines: [{ who: 'recruit', mood: 'glad', look: { spot: 'post1' }, say: t('穹顶接住了！响得像铁皮屋顶。', 'The dome has caught it! It sounds like a tin roof.') }] },
      { id: 'soaked', when: { on: 'task', id: 'soaked' }, lines: [{ who: 'cendeng', mood: 'grave', look: { spot: 'post1' }, say: t('这一场什么都没挡住。数一数还有几组。', 'Nothing stopped that one. Count how many are left.') }] },
      { id: 'lost', when: { on: 'task', id: 'lost', n: 1 }, lines: [{ who: 'cendeng', mood: 'grave', say: t('有一组的灯灭了。剩下两组，一组也不能再少。', 'One position has gone dark. Two are left, and not one of them can be spared.') }] },
      { id: 'again', when: { on: 'task', id: 'clouds', n: 2 }, lines: [{ who: 'cendeng', mood: 'worried', look: { spot: 'shower' }, say: t('第二场。也是二十秒。', 'The second one. Twenty seconds again.') }] },
    ],
    lost: {
      posts: [{ who: 'cendeng', mood: 'grave', say: t('两组阵地都空了。下雨的时候，头顶上得有东西。不下雨的时候，前面得有人。', 'Two positions are empty. They need something overhead when it rains, and somebody in front of them when it does not.') }],
      core: [{ who: 'cendeng', mood: 'grave', say: t('没有门了，他们回来签给谁看。', 'There is no gate any more. Who are they supposed to sign off with?') }],
      any: [{ who: 'cendeng', mood: 'grave', say: t('没等到接班的人。再守一次。', 'The next shift never got here. Let us hold it once more.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'recruit', mood: 'glad', say: t('两场雨，穹顶都接住了。', 'Two showers, and the dome has caught both.') }, { who: 'cendeng', mood: 'warm', say: t('底下那一圈地是干的。我去摸过。', 'The ground under it is dry. I went and touched it.') }] },
      { lines: [{ who: 'cendeng', mood: 'warm', say: t('接班的人到了。阵地上还有人站着，我数过。', 'The next shift is here. There are people standing in the positions. I have counted.') }] },
    ],
    page: { item: t('交班簿，那一页只有一滴水印', 'The shift book. That page shows nothing but the mark of a single drop'), note: t('那一页没有字，只有一滴水。闻着不酸。是谁坐在这里，写不下去了？', 'There is no writing on that page, only one drop. It doesn’t smell of acid. Who sat here and could not go on writing?') } },
]
