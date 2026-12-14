// The writing desk never touches a save. Only the explicit launch callback can
// replace a story. Connection fields stay here, separate from book and prompt.
;(() => {
  'use strict'
  const M=globalThis.MV
  const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0]
  const form={campaign:true,length:3,mode:'',difficulty:'',seed:roll(),theme:''}
  const direct={baseUrl:'',model:'',apiKey:''}
  let draft=null,bridge,source='',cancel,revision=null
  const inspirations=[
    ['每年秋分，村里有一栋房子会升上天空。今年轮到了收容伤员的药房。让一个怕高的学徒带队追上它。','Each autumn one village house floats into the sky. This year it is the infirmary. Its apprentice is afraid of heights.'],
    ['两位敌对领主同时声称自己是渡河失踪的孩子。沿着河底的脚印，查清他们为什么都记得同一首童谣。','Two rival lords each claim to be the child lost at a crossing. Follow the riverbed footprints and find out why both remember the same rhyme.'],
    ['一座地下城靠售卖梦境过冬。商路封锁后，工匠要用最后三场梦重新点亮天空灯塔。','An underground city sells dreams to survive winter. When the trade road closes, use the last three dreams to relight a sky beacon.'],
  ]
  let idea=0
  function exportBook(book){
    M.downloadJSON('Mistvale-story-'+book.seed+'.json',JSON.stringify(book,null,2))
  }
  function showAuthor(ui,launch,saved){
    const {T,L,box,dialog,icon,bind,btn}=ui
    const el=id=>dialog.querySelector('#'+id)
    const button=(id,title,kind='',attributes='')=>`<button type="button" data-write="${id}" class="btn ${kind}" ${attributes}>${title}</button>`
    const isCurrent=node=>dialog.open&&node?.isConnected
    const types=T(['地表','地下','天空'],['Surface','Depths','Sky'])
    const option=(value,label,pick)=>`<option value="${value}" ${value===pick?'selected':''}>${label}</option>`
    const count=()=>form.campaign?form.length:1
    const note=(msg,error=false)=>{
      const line=el('write-note')
      if(line){
        line.textContent=msg
        line.classList.toggle('warn',error)
      }
    }
    const errorText=e=>e.storyError?L(e.storyError):L(M.authorErrors[e.code]??M.authorErrors.response)
    function actions(fn){
      bind(e=>{
        const b=e.target.closest('[data-write]')
        if(!b)return
        e.stopPropagation()
        const [op,num]=b.dataset.write.split(':')
        fn(op,+num)
      })
    }
    function intro(){
      const sample=(id,cls,kicker,summary)=>`<button class="story-print landscape ${cls}" data-write="${id}">
        <small>${kicker}</small><b>${L(M.storySamples[id].title)}</b><span>${summary} ${icon('end')}</span></button>`
      const connected=bridge?.available&&source!=='direct'
      const modeOption=mode=>option(mode,M.modeLabel(T,mode),form.mode)
      box('author',icon('quill')+' '+T('AI 编剧','AI Writer'),`
        <div class="desk">
        <div class="author-form">
          <div class="format">
          ${button('single',icon('map')+T('单张地图','Single map'),form.campaign?'':'chosen')}
          ${button('series',icon('book')+T('连续战役','Campaign'),form.campaign?'chosen':'')}
          ${form.campaign?`<select id="chapter-count" aria-label="${T('章节数','Chapter count')}">${[2,3,4,5,6,7,8].map(n=>option(n,n+T(' 章',' chapters'),form.length)).join('')}</select>`:''}</div>
          <p class="writer-help">${form.campaign?
            T('让同一群人走过多张地图。章末决定同行者，传承能力和老兵训练。','One continuing story. Decisions, lasting perks and veteran training follow you across maps.'):
            T('一张地图，一段有起因、线索和结局的独立任务。','One map with a self-contained quest, a clue and a resolution.')}</p>
          <div class="theme-head"><label for="theme">${revision?T('改稿要求','Revision request'):T('故事构想','Story idea')}</label>
          <button data-write="${revision?'unrevise':'inspire'}" class="inline-action">${revision?T('取消改稿','Cancel revision'):icon('dice')+T('换个灵感','Inspire me')}</button></div>
          ${revision?`<small class="revision">${T('本次会发送完整剧本','Sending the full draft')} · ${L(revision.title)}</small>`:''}
          <textarea id="theme" rows="4" maxlength="3600"></textarea>
          <div class="design-opts"><label>${T('玩法','Mode')}<select id="author-mode">${option('',T('AI 决定','AI choice'),form.mode)}${M.scenarioOptions.mode.map(modeOption).join('')}</select></label>
          <label>${T('难度','Difficulty')}<select id="author-level">${option('',T('AI 决定','AI choice'),form.difficulty)}${T(['轻松','标准','困难'],['Easy','Standard','Hard']).map((v,i)=>option(String(i),v,form.difficulty)).join('')}</select></label>
          <label>${T('地图种子','Map seed')}<span><input id="author-seed" type="number" min="0" max="4294967295" required><button data-write="roll" aria-label="${T('更换种子','Reroll seed')}">${icon('dice')}</button></span></label></div>
          <details id="connection"><summary>${T('模型连接','Model connection')}<strong id="provider-state"></strong></summary>
            <div class="connection-options" ${bridge?.available?'':'hidden'}>
              ${button('bridge',T('本机服务','Local bridge'),connected?'chosen':'')}
              ${button('direct',T('浏览器直连','Browser direct'),!connected?'chosen':'')}</div>
            <div id="direct-inputs" ${connected?'hidden':''}>
              <label>${T('兼容 Chat Completions 的接口地址','Chat Completions base URL')}
                <input id="baseUrl" placeholder="https://…/v1" type="url" autocomplete="off"></label>
              <div class="wire-pair"><label>${T('模型名','Model')}<input id="model" autocomplete="off"></label>
              <label>${T('密钥 · 本机模型可选','Key · optional locally')}<input id="apiKey" type="password" autocomplete="new-password"></label></div>
              <small>${T('仅向你信任的地址发送密钥。密钥只在当前页面内存中保存。若遇跨域限制，可用本机服务或复制提示词。','Use only trusted endpoints. The key stays in page memory. For CORS issues, use the local bridge or copy the prompt.')}</small>
              <button class="inline-action" data-write="forget">${T('清除连接信息','Clear connection')}</button>
            </div>
            <small>${connected?T('密钥由本机服务保管。','Credentials stay on the local bridge.'):T('本机服务启动命令','Local bridge command')+'　<code>node author-server.mjs</code>'}</small>
          </details>
          <div id="write-note" role="status"></div>
          <div class="row primary-row">${button('copy',T('复制提示词','Copy prompt'))}${button('generate',icon('quill')+(revision?T('AI 改稿','Revise with AI'):T('生成剧本','Generate story')),'gold')}</div>
          <small class="disclosure">${T('点击生成才会把构想和规则发给模型，可能产生接口费用。不会发送游戏存档。','Generation sends your idea and game rules to the model and may incur charges. Saves stay private.')}</small>
        </div>
        <div class="bookshelf">
          <h3>${icon('book')} ${T('离线剧本','Offline stories')}</h3>
          ${sample('map','realm1',T('单图　·　解谜','SINGLE MAP　/　PUZZLES'),T('追查矿井里的钟声','Trace the echo below'))}
          ${sample('campaign','realm2',T('三章　·　混合','3 CHAPTERS　/　MIXED'),T('把退信送到云端','Deliver a letter to the sky'))}
          ${sample('neutral','realm0',T('单图　·　雾爪族','SINGLE MAP　/　MISTCLAWS'),T('护送银铃，避开追击','Outrun the Mistclaws'))}
          ${draft?button('draft',icon('scroll')+T('上次草稿','Latest draft')):''}
          ${saved?button('saved',icon('book')+T('查看在玩剧本','Active story')):''}
          <div class="row">${button('load',icon('load')+T('导入剧本','Open JSON'))}${button('paste',T('粘贴 JSON','Paste JSON'))}</div>
          <input type="file" accept=".json,application/json" id="story-file" hidden>
          <small>${T('无需密钥。也可以复制提示词到其他 AI，带回返回的 JSON。','No key needed. You can also copy the prompt to another AI and paste its JSON here.')}</small>
        </div></div>`)
      const anchor=el('theme')
      anchor.value=form.theme
      anchor.placeholder=revision?T('保留角色和主线，让第二章的护送穿过地下。','Keep the cast but route the second escort underground.'):T('写下主角、地点和一个未解的谜，或点击「换个灵感」。','Describe a character, a place and a mystery, or try Inspire me.')
      anchor.oninput=()=>{form.theme=anchor.value}
      const len=el('chapter-count')
      if(len)len.onchange=()=>{form.length=Number(len.value)}
      for(const [id,key] of [['author-level','difficulty'],['author-mode','mode']]){
        const select=el(id)
        select.onchange=()=>{form[key]=select.value}
      }
      const seed=el('author-seed')
      seed.value=form.seed
      seed.oninput=()=>{form.seed=seed.valueAsNumber}
      function modelLabel(){
        el('provider-state').textContent=connected?bridge.model:M.authorConfigured(direct)?direct.model:T('设置接口','Configure')
      }
      modelLabel()
      for(const id of Object.keys(direct)){
        const input=el(id)
        input.value=direct[id]
        input.oninput=()=>{
          if(id==='baseUrl'&&direct.apiKey)direct.apiKey=el('apiKey').value=''
          direct[id]=input.value
          modelLabel()
        }
      }
      if(bridge===undefined)M.authorStatus().then(status=>{
        bridge=status
        if(status?.available&&isCurrent(anchor)&&!el('connection').open&&!source)intro()
      })
      const file=el('story-file')
      file.onchange=async()=>{
        const item=file.files[0]
        file.value=''
        if(!item)return
        try{
          if(item.size>500000)throw {code:'large'}
          const raw=await item.text()
          if(isCurrent(anchor))accept(raw)
        }catch(e){if(isCurrent(anchor))note(errorText(e),true)}
      }
      actions(async op=>{
        if(op==='single'||op==='series'){form.campaign=op==='series';return intro()}
        if(op==='direct'||op==='bridge'||op==='forget'){
          if(op==='forget')for(const key of Object.keys(direct))direct[key]=''
          source=op==='bridge'?'bridge':'direct'
          intro()
          el('connection').open=true
          return
        }
        if(op==='inspire'){anchor.value=form.theme=T(...inspirations[idea++%inspirations.length]);anchor.focus();return}
        if(op==='unrevise'){revision=null;form.theme='';return intro()}
        if(op==='roll'){seed.value=form.seed=roll();return}
        if(op==='load')return file.click()
        if(op==='paste')return editor('')
        if(Object.hasOwn(M.storySamples,op))return preview(M.readStory(JSON.stringify(M.storySamples[op])))
        if(op==='draft')return preview(draft)
        if(op==='saved')return preview(saved)
        if(!seed.checkValidity())return seed.reportValidity()
        if(!form.theme.trim()){note(T('先写下故事构想，或选择一个灵感。','Enter an idea or choose an inspiration.'),true);anchor.focus();return}
        const request=M.storyPrompt({...form,count:count()})
        if(revision)request.prompt=JSON.stringify({...JSON.parse(request.prompt),reviseThisBook:revision})
        if(op==='copy')return copyPrompt(request)
        if(!connected&&!M.authorConfigured(direct)){
          el('connection').open=true
          note(L(M.authorErrors.config),true)
          el('baseUrl').focus()
          return
        }
        generate(request,connected)
      })
    }

    async function copyPrompt({system,prompt}){
      const text=system+'\n'+prompt
      const input=el('theme')
      try{
        await navigator.clipboard.writeText(text)
        if(isCurrent(input))note(T('已复制。把提示词发给 AI，再粘贴返回的 JSON。','Prompt copied. Paste the AI’s JSON here when ready.'))
      }catch{
        if(!isCurrent(input))return
        box('author',T('复制提示词','Copy prompt'),`<textarea id="copy-prompt" rows="15" readonly></textarea>${button('back',T('返回','Back'))}`)
        const field=el('copy-prompt')
        field.value=text;field.select()
        actions(intro)
      }
    }
    async function generate(request,server){
      const controller=new AbortController()
      cancel=()=>controller.abort()
      box('writing',T('AI 正在创作','Writing your story'),`
        <div class="writing-icon">${icon('quill')}</div>
        <h3 id="writing-status">${T('正在编排故事与任务…','Writing the story and its quests…')}</h3>
        <p>${T('收到剧本后，会按章节检查地形、任务和传承。关闭窗口可取消等待。','Each map, quest and choice is checked on arrival. Close this window to stop waiting.')}</p>
        ${button('cancel',T('停止生成','Cancel'))}`)
      const status=el('writing-status')
      actions(()=>{controller.abort();intro();note(L(M.authorErrors.aborted))})
      try{
        const raw=await M.authorRequest({...(server?{server}:direct),...request,signal:controller.signal})
        if(!isCurrent(status)||controller.signal.aborted)return
        accept(raw,true)
      }catch(e){
        if(!isCurrent(status)||controller.signal.aborted)return
        intro()
        note(errorText(e),true)
      }finally{if(!controller.signal.aborted)cancel=null}
    }
    function accept(raw,generated=false){
      try{
        const checked=generated?M.readStory(raw,count(),form):M.readStory(raw)
        draft=checked
        revision=null
        preview(checked)
      }catch(e){
        if(raw.length<=160000)editor(raw,errorText(e))
        else{intro();note(L(M.authorErrors.large),true)}
      }
    }
    function editor(text,message=''){
      box('author',T('编辑剧本 JSON','Edit story JSON'),`
        <p>${T('粘贴 AI 的 JSON，或直接调整章节、任务和地形。通过检查后可预览全图。','Paste a JSON response or edit chapters, objectives and terrain. Validate to preview all maps.')}</p>
        <textarea id="story-json" rows="16" maxlength="160000" spellcheck="false"></textarea>
        <div id="write-note" role="status"></div>
        <div class="row">${button('back',T('返回','Back'))}${button('validate',T('校验并预览','Validate & preview'),'gold')}</div>`)
      el('story-json').value=text
      note(message,!!message)
      actions(op=>op==='back'?intro():accept(el('story-json').value))
    }
    function preview(config,i=0,z=0,route=0){
      const {book}=config,ch=M.storyChapter(config,i,route)
      const lineage=Array(i).fill(0)
      if(i)lineage[i-1]=route
      const map=M.mapOf({config,chapter:i,lineage})
      const wards=ch.neutral&&ch.neutral!=='off'||ch.guarding&&ch.guarding!=='treasure'?
        M.createExpedition(config,i,[],undefined,lineage).wards:[]
      const camp=wards.find(w=>w.kind==='camp')
      const previewState=M.fogPreview(map)
      const fogOptions=T(['无迷雾','局部迷雾','全图迷雾'],['Clear','Partial fog','Full fog'])
      const planes=M.realms(map)
      if(!planes.includes(z))z=planes[0]
      const routes=M.storyRoutes(config,i)
      const mode=M.modeLabel(T,ch.mode)
      const settings=(field,names,selected)=>M.scenarioOptions[field].map((v,j)=>
        field==='hunt'&&(v==='carrier'&&ch.quest.kind!=='escort'||v==='rival'&&!M.battle(map))?'':option(v,names[j],selected)).join('')
      const change=j=>button('chapter:'+j,(j+1)+'　'+L(book.chapters[j].title),'','aria-pressed="'+(i===j)+'"')
      box('book-preview',icon('book')+' '+L(book.title),`
        <p>${L(book.summary)}</p>
        ${config.length>1?`<div class="chapter-rail">${book.chapters.map((_,j)=>change(j)).join('')}</div>`:''}
        <div class="proof">
        <div class="atlas-proof">
          ${routes.length>1?`<small>${T('上章选择','Previous choice')}</small><div class="post-links">${routes.map(j=>button('route:'+j,L(book.chapters[i-1].choices[j].name),j===route?'chosen':'')).join('')}</div>`:''}
          <canvas width="700" height="480" id="story-map" aria-label="${T('地图预览','Map preview')}"></canvas>
          ${planes.length>1?`<div class="layerpick">${planes.map(j=>button('layer:'+j,types[j],z===j?'chosen':'')).join('')}</div>`:''}
          <small>${T('① 任务地标　● 部队','① Quest　● Unit')}${map.portals.length?T('　□ 通道','　□ Gate'):''}${map.puzzles?.length?T('　◆ 机关','　◆ Shrine'):''}</small>
        </div>
        <div class="chapter-proof">
          <small>${mode}　·　${L(M.clans[ch.race].name)}　·　${map.w} × ${map.h}</small>
          <div class="story-challenge">
            <label>${T('本章难度','Difficulty')}<select id="chapter-difficulty">${M.difficultyNames(T).map((v,j)=>option(j,v,ch.difficulty)).join('')}</select></label>
            ${config.length>1?button('allDifficulty',T('应用到全战役','Apply to all')):''}
          </div>
          <div class="story-challenge"><label>${T('本章迷雾','Chapter fog')}<select id="chapter-fog">
            ${typeof ch.fog==='object'?'<option disabled selected>'+T('自定义区域','Custom areas')+'</option>':''}
            ${M.scenarioOptions.fog.map((v,j)=>option(v,fogOptions[j],ch.fog??'off')).join('')}
          </select></label></div>
          <div class="story-challenge story-camp">
            <label>${T('中立营地','Neutral camp')}<select id="chapter-clan">${settings('neutral',M.campNames(T),ch.neutral??'off')}</select></label>
            ${camp?`<label>${T('营地任务','Camp orders')}<select id="chapter-hunt">${settings('hunt',M.campOrders(T),ch.hunt??'watch')}</select></label>
              <small>${icon('shield')} ${L(M.neutralClan(camp).name)} · ${L(M.creatures[camp.type].name)} · ${T('离营最多 4 格','Within 4 hexes of camp')}</small>`:''}
          </div>
          <div class="challenge-facts">${M.difficultySummary(ui,map,ch.difficulty)}</div>
          <h3>${L(ch.title)}</h3>
          <p>${L(ch.opening)}</p>
          <h4>${icon('flag')} ${L(M.missionKind[ch.quest.kind])}　·　${L(M.bridges[ch.crossing])}</h4>
          <div class="post-links">${map.sites.map((p,j)=>planes.length>1?
            button('layer:'+p.z,(j+1)+' · '+L(p.name)+' / '+types[p.z]):
            `<small>${j+1} · ${L(p.name)} (${M.explored(previewState,p)?[p.x+1,p.y+1].join(', '):M.surveyDirection(map,p,T)})</small>`).join('')}</div>
          <p>${L(M.missionHelp[ch.quest.kind])} ${L(map.goal)}</p>
          <details class="memories"><summary>${T('展开剧情、结局与传承（含剧透）','Reveal plot, ending and choices')}</summary>
            <p>${L(ch.turning)}</p><p>${L(ch.ending)}</p>
            ${ch.choices.map(v=>`<h4>${L(v.name)}</h4><small>${L(M.storyPerks[v.perk])}</small><p>${L(v.next)}</p>`).join('')}
          </details>
        </div></div>
        <div class="proof-controls">
          ${button('back',T('返回','Back'))}${button('modify',T('编辑','Edit'))}${button('revise',T('AI 改稿','Revise'))}
          ${button('export',icon('save')+T('导出剧本','Export JSON'))}
          ${button('play',T('从头开始','Start story')+icon('play'),'gold')}
        </div>`)
      const tab=dialog.querySelector('.chapter-rail [aria-pressed=true]')
      if(tab)tab.parentElement.scrollLeft=tab.offsetLeft-tab.parentElement.offsetLeft-30
      M.sketch(el('story-map'),map,z,wards)
      function retune(fields,all=false){
        const chapters=book.chapters.map((c,j)=>all||i===j?{...c,...fields}:c)
        const updated=M.storyConfig({...book,chapters})
        draft=updated
        preview(updated,i,z,route)
      }
      el('chapter-difficulty').onchange=e=>retune({difficulty:Number(e.target.value)})
      el('chapter-fog').onchange=e=>retune({fog:e.target.value})
      el('chapter-clan').onchange=e=>retune({neutral:e.target.value})
      if(camp)el('chapter-hunt').onchange=e=>retune({hunt:e.target.value})
      actions((op,n)=>{
        if(op==='allDifficulty')retune({difficulty:ch.difficulty},true)
        if(op==='chapter')preview(config,n,0)
        if(op==='layer')preview(config,i,n,route)
        if(op==='route')preview(config,i,z,n)
        if(op==='back')intro()
        if(op==='modify')editor(JSON.stringify(book,null,2))
        if(op==='revise'){
          revision=book
          Object.assign(form,{campaign:config.length>1,length:config.length>1?config.length:3,seed:book.seed,theme:'',mode:'',difficulty:''})
          intro()
        }
        if(op==='export')exportBook(book)
        if(op==='play')launch(config)
      })
    }
    intro()
  }
  M.stopWriting=()=>{cancel?.();cancel=null}
  M.showAuthor=showAuthor
})()
