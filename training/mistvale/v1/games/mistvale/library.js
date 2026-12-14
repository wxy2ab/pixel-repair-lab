// Built-in copies for file:// play. The importable JSON files in examples/
// are checked for exact equality in tests/mistvale-library.test.mjs.
;(() => {
  'use strict'
  const M = globalThis.MV ||= {}
  M.storySamples = {
    "neutral": {
      "seed": 7330,
      "title": {
        "zh": "谁在偷铃",
        "en": "The Bell Thief"
      },
      "summary": {
        "zh": "送一枚银铃过河。雾爪族只追带铃的人。派谁去拿，谁来掩护，还是先去谈一笔交易？",
        "en": "Carry a silver bell across the river. The Mistclaws hunt its bearer. Choose an escort, send cover, or strike a bargain before you take the bell."
      },
      "chapters": [
        {
          "title": {
            "zh": "谁在偷铃",
            "en": "The Bell Thief"
          },
          "opening": {
            "zh": "捎信的姑娘阿禾已经过河三次了。她空手来去，林子里连一根树枝也不响。一带上银铃，紫火就紧跟着她。去西岸旧驿取铃，送到东岸的摇篮屋。让同伴贴身护送，或者先与雾爪族营地交涉。",
            "en": "Ahe has crossed the river three times. Empty-handed, she never heard a twig snap. The moment she took up the silver bell, violet flames followed her. Pick it up at the West Post and deliver it to the Cradle House in the east. Keep a companion beside the bearer or visit the Mistclaw camp first."
          },
          "turning": {
            "zh": "银铃内壁有两排磨得发亮的小牙印。阿禾指着林边的界石说，每次紫火都在那里停下，离营地正好四格。赶在守军堵死桥头前，把铃送到摇篮屋。",
            "en": "Two rows of tooth marks gleam inside the bell. Ahe recognizes the violet flame. It stops at the same boundary stone every time, four hexes from camp. Reach the Cradle House before the garrison cuts you off."
          },
          "ending": {
            "zh": "摇篮里探出一只毛茸茸的小爪。小家伙把铃抢过去，咬住那两排旧牙印，睡着了。阿禾在驿站的失物簿上划掉了“银铃”，又把“拾得狐狸一只”改成了“送错了家”。",
            "en": "A furry paw reaches out of the cradle. The cub bites down on the worn grooves, then falls asleep. In the post ledger, Ahe crosses out “missing bell.” She changes “one fox found” to “delivered to the wrong house.”"
          },
          "mode": "war",
          "size": 1,
          "difficulty": 1,
          "race": 2,
          "sides": 2,
          "biome": "wood",
          "start": "sw",
          "crossing": "twins",
          "guarding": "varied",
          "neutral": "mist",
          "hunt": "carrier",
          "quest": {
            "kind": "escort",
            "sites": [
              {
                "z": 0,
                "zone": "w",
                "name": {
                  "zh": "西岸旧驿",
                  "en": "West Post"
                }
              },
              {
                "z": 0,
                "zone": "e",
                "name": {
                  "zh": "摇篮屋",
                  "en": "Cradle House"
                }
              }
            ]
          },
          "choices": []
        }
      ]
    },
    "map": {
      "seed": 130013,
      "title": {
        "zh": "第十三响",
        "en": "The Thirteenth Chime"
      },
      "summary": {
        "zh": "一口钟，一座封了九天的矿井。跟小钟匠穿过山谷，追查正午多出来的一声钟响。途中没有敌军，记下各处机关的读数。",
        "en": "One town bell. One mine sealed for nine days. Follow a young bellmaker into the hills to trace an extra chime at noon. There are no rival armies here. Keep a record of the dial readings you find."
      },
      "chapters": [
        {
          "title": {
            "zh": "第十三响",
            "en": "The Thirteenth Chime"
          },
          "opening": {
            "zh": "铜岚镇的午钟只该响十二声。封矿第九天，山里多响了一声。小钟匠梓禾拦住拆钟的车，说她昨天把钟敲慢了，那一声也跟着迟了。她要借你的耳朵，去东边的试音台听一听。",
            "en": "The noon bell in Coppervale strikes twelve. Nine days after the mine was sealed, the hills answered with a thirteenth chime. Zihe, the bellmaker’s apprentice, stops the cart sent to take the bell away. Yesterday she played the twelve strokes slowly. The extra one waited for her. Will you listen with her at the Sounding Bench to the east?"
          },
          "turning": {
            "zh": "梓禾敲出两短一长。脚下的铜管先是轻轻一震，接着也敲了两短一长。旧图上，这根管子一直通到地下的七号井。去井底找敲钟的人，再解开控制升降笼的星盘。",
            "en": "Zihe taps twice quickly, then holds a long note. A copper pipe trembles under your feet. Two quick taps and a long one come back. On an old survey the pipe runs down to Shaft Seven. Find the signaller below and solve the astral lock that controls the lift cage."
          },
          "ending": {
            "zh": "升降笼带上来十二名矿工，梓禾还在等。笼子又跑了一趟，里面蹲着一只灰耳驴，脖子上系着那把报信的小锤。如今铜岚镇的午钟响十三声，末一声由驴子拉绳。",
            "en": "Twelve miners ride the lift to daylight. Zihe waits by the gate. On its second trip the cage brings up a grey donkey wearing the little signal hammer on a cord. The noon bell in Coppervale now strikes thirteen times. The donkey pulls the rope for the last one."
          },
          "mode": "puzzle",
          "size": 0,
          "difficulty": 0,
          "sides": 2,
          "victory": "leaders",
          "buildings": 2,
          "project": "off",
          "richness": 2,
          "puzzles": 1,
          "mixedCity": false,
          "race": 3,
          "biome": "ridge",
          "start": "sw",
          "crossing": "north",
          "quest": {
            "kind": "visit",
            "sites": [
              {
                "z": 0,
                "zone": "e",
                "name": {
                  "zh": "试音台",
                  "en": "Sounding Bench"
                }
              },
              {
                "z": 1,
                "zone": "nw",
                "name": {
                  "zh": "七号井",
                  "en": "Shaft Seven"
                }
              }
            ]
          },
          "choices": []
        }
      ]
    },
    "campaign": {
      "seed": 618028,
      "title": {
        "zh": "逆流邮路",
        "en": "Letters Against the Current"
      },
      "summary": {
        "zh": "一封退信上的邮戳早了三天。陪邮差阿荻追过河口、潮井和云上邮站，让失去地址的三百户人家重新收到信。每章结束时结交一位新朋友，让他们的本领伴你走完余下的路。",
        "en": "A letter comes back stamped three days before it was sent. Travel with Adi, a courier, from a river mouth to a tidal well and a post office in the clouds. Three hundred families have lost their addresses. Between chapters choose an ally whose skills will stay with you for the rest of the journey."
      },
      "chapters": [
        {
          "title": {
            "zh": "退信河口",
            "en": "Return to Sender"
          },
          "opening": {
            "zh": "邮差阿荻捡起自己寄给妹妹小满的生日信。信上盖着“查无此村”，日期竟比寄出日早三天。河口守军正在清空西岸的晒网场。派一队去取回被扣的邮袋，送往东岸鸬鹚桩。",
            "en": "Adi finds the birthday letter she sent her sister Min. It says “Village unknown,” stamped three days before Adi mailed it. The garrison is clearing the Net Racks on the west bank. Send one troop to fetch the impounded mailbag and carry it to Cormorant Post in the east."
          },
          "turning": {
            "zh": "鼓鼓的邮袋里全是空信封，退信戳已经盖到了下个月。袋底缝着一张领款条，落款是鸬鹚桩的船娘。让取袋的队伍带着原物去找她。",
            "en": "The bulging bag holds only empty envelopes stamped with return dates well into next month. A receipt sewn into the lining bears the mark of the ferrywoman at Cormorant Post. Keep the bag with the troop that found it and take it to her."
          },
          "ending": {
            "zh": "渡口重开。船娘拿出自己的账本，阿荻一笔笔核对。每退回一封信，港署便冒领一趟船费。“我的船在岸上修了半年，”船娘说，“你们去听潮井找总账吧。”",
            "en": "The crossing reopens. Adi checks the ferrywoman’s books. For every letter sent back, the port office claimed the cost of a crossing. “My boat’s been ashore for repairs for six months,” says the ferrywoman. “The main ledger is at Tidewell.”"
          },
          "mode": "war",
          "size": 0,
          "difficulty": 0,
          "sides": 2,
          "victory": "leaders",
          "buildings": 2,
          "project": "off",
          "richness": 2,
          "puzzles": 1,
          "mixedCity": false,
          "race": 4,
          "biome": "tide",
          "start": "nw",
          "crossing": "twins",
          "quest": {
            "kind": "escort",
            "sites": [
              {
                "z": 0,
                "zone": "w",
                "name": {
                  "zh": "晒网场",
                  "en": "Net Racks"
                }
              },
              {
                "z": 0,
                "zone": "e",
                "name": {
                  "zh": "鸬鹚桩",
                  "en": "Cormorant Post"
                }
              }
            ]
          },
          "choices": [
            {
              "name": {
                "zh": "邀船娘领路",
                "en": "Follow the ferrywoman"
              },
              "perk": "scout",
              "next": {
                "zh": "船娘用粉笔在井道图上画出一串小鱼。跟着鱼尾走，退潮前就能通过最窄的石缝。每一队都学会了她的抄近路法。她在南桥的桥墩上也留了一条。",
                "en": "The ferrywoman draws a school of fish on the survey. Follow their tails, she says, and even the narrowest ledge can be crossed before the tide turns. Every troop learns the trick. She marks the south bridge with one last fish."
              },
              "route": {
                "kind": "hold",
                "crossing": "south"
              }
            },
            {
              "name": {
                "zh": "请账房同行",
                "en": "Hire the bookkeeper"
              },
              "perk": "steward",
              "next": {
                "zh": "老账房把领款条带去商会，替船娘讨回了积欠的渡资。她托他开了个公账，往后每到一处驿站都能领到补给。有了商会的凭条，两座桥都能过了。",
                "en": "The bookkeeper takes the receipt to the merchants’ hall and recovers the missing fares. The ferrywoman opens an account for the expedition. Supplies will be waiting at every new station. The guild pass opens both bridges."
              },
              "route": {
                "kind": "hold",
                "crossing": "twins"
              }
            }
          ]
        },
        {
          "title": {
            "zh": "听潮井",
            "en": "The Tidal Ledger"
          },
          "opening": {
            "zh": "听潮井有两班工。白天，南岸纸坊印好退信。入夜，井底账房便把旧凭据泡成纸浆。两处得同时有人看守。再建起一条商路，把两份账交给沿岸各家核验。",
            "en": "Tidewell works two shifts. Southbank Mill prints returns by day. At night, the Deep Counting House pulps the old receipts. Station a troop at each site at the same time. Build a trade route so the households along the river can check both records."
          },
          "turning": {
            "zh": "新截下的账页一片空白。阿荻把纸举到灯前，一排小孔在墙上投出船名。两地的纸叠在一起才能读出收款人。让第一队留下，派第二队去守另一处。",
            "en": "Every page seems blank. Adi holds a sheet to the lamp. Pinpricks cast the names of boats on the wall. Only two sheets laid together will reveal the payee. Leave the first troop in place and station a second at the other site."
          },
          "ending": {
            "zh": "商队带回三百户人的签名，没人见过港署派来的送信船。阿荻把两张纸重叠，读出了领走全部渡资的名字。是小满。最后一笔款，付在云上的分信台。",
            "en": "The caravan returns with three hundred signatures. Nobody has seen a port office mailboat. Adi lays the two sheets together and reads the name of the person who took every fare. Min. The last payment was made high above them at the Sky Sorting Hall."
          },
          "mode": "city",
          "size": 1,
          "difficulty": 0,
          "sides": 2,
          "victory": "leaders",
          "buildings": 2,
          "project": "trade",
          "richness": 3,
          "puzzles": 1,
          "mixedCity": false,
          "race": 3,
          "biome": "wood",
          "start": "se",
          "crossing": "south",
          "quest": {
            "kind": "hold",
            "sites": [
              {
                "z": 0,
                "zone": "s",
                "name": {
                  "zh": "南岸纸坊",
                  "en": "Southbank Mill"
                }
              },
              {
                "z": 1,
                "zone": "center",
                "name": {
                  "zh": "井底账房",
                  "en": "Deep Counting House"
                }
              }
            ]
          },
          "choices": [
            {
              "name": {
                "zh": "带上井医",
                "en": "Take the well doctor"
              },
              "perk": "healer",
              "next": {
                "zh": "井医背着药箱上了风梯。他教会大家用一片薄荷压住晕眩，每天清晨还挨个查看巡夜人的旧伤。中桥只放行登记过的信使，取证人须亲自送达。",
                "en": "The well doctor takes his satchel onto the wind lift. He hands out mint for the dizziness and visits the night watch at dawn to change their dressings. Only registered couriers can use the middle bridge. Whoever takes the seal must deliver it in person."
              },
              "route": {
                "kind": "escort",
                "crossing": "center"
              }
            },
            {
              "name": {
                "zh": "请织工加固护衣",
                "en": "Line coats with sailcloth"
              },
              "perk": "warden",
              "next": {
                "zh": "纸坊的织工把旧船帆一层层缝进护衣。阿荻在每件内衬上写好收信地址，嘱咐大家平安回去。穿着这身护衣，两座桥旁的驿站都认得你们，可以接力送信。",
                "en": "The mill weavers stitch layers of sailcloth into the company’s coats. Adi writes a return address inside each one. “Come home safe,” she tells them. Both bridge stations recognise the coats. Any of your couriers can take the second leg."
              },
              "route": {
                "kind": "visit",
                "crossing": "twins"
              }
            }
          ]
        },
        {
          "title": {
            "zh": "云上分信台",
            "en": "The Sky Sorting Hall"
          },
          "opening": {
            "zh": "港署要在今晚从航图上抹去群岛。阿荻攥着两张账页登上风梯。派一队去空中分信台查清签收人，再把证据送到地表的流灯渡。沿途的石印能解开封住航图的星盘。",
            "en": "Tonight the port office will erase the islands from its charts. Adi climbs the wind lift with both pages in her fist. Send one troop to the Sky Sorting Hall to identify the payee. Carry the evidence down to Lantern Ferry. The seals along the way hold the key to the chart’s astral lock."
          },
          "turning": {
            "zh": "小满从信架后探出头，亮出三年前摔掉一角的邮印。账上的印记却是完整的。柜子里还有一整排假印。把小满的缺角真章送去流灯渡，让三百户人亲眼比对。",
            "en": "Min peers out from behind the mail racks. She shows Adi her postal seal. A corner broke off three years ago, yet the mark on the accounts is whole. A drawer holds row upon row of copies. Carry Min’s chipped seal down to Lantern Ferry. Three hundred families are waiting to see it."
          },
          "ending": {
            "zh": "群岛重新出现在航图上。灯船挨家挨户送完积信，船底还剩一封揉皱的生日信。阿荻把它交给妹妹。小满笑着蘸了印泥，在姐姐的手背上盖下缺了一角的“妥投”。",
            "en": "The islands are back on the chart. The lantern boat delivers the backlog door by door. One crumpled birthday letter remains in the hull. Adi passes it to her sister. Min grins, inks her chipped seal and stamps “Delivered” on the back of Adi’s hand."
          },
          "mode": "mixed",
          "size": 1,
          "difficulty": 0,
          "sides": 2,
          "victory": "leaders",
          "buildings": 2,
          "project": "off",
          "richness": 3,
          "puzzles": 2,
          "mixedCity": false,
          "race": 5,
          "biome": "moor",
          "start": "ne",
          "crossing": "center",
          "quest": {
            "kind": "escort",
            "sites": [
              {
                "z": 2,
                "zone": "n",
                "name": {
                  "zh": "空中分信台",
                  "en": "Sky Sorting Hall"
                }
              },
              {
                "z": 0,
                "zone": "sw",
                "name": {
                  "zh": "流灯渡",
                  "en": "Lantern Ferry"
                }
              }
            ]
          },
          "choices": []
        }
      ]
    }
  }
})()
