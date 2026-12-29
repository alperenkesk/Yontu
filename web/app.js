import {mergeLocalItems} from './team.js'
import {directory,scanFolder} from './folders.js'
let linked=null,folderDocs=null,folderEpoch=0
const folderFiles=()=>folderDocs??$('folder').files
import {defaults,sequence,instruction,conversations,rank,sectionsOf} from './team.js'
let autoDocument=false,turnCount=3,index=[],excluded=new Set(),audit=[],waiting=false,documentFile=null,output=null
import './stage.js'
const $=id=>document.getElementById(id)
const log=document.querySelector('article'),dialog=document.querySelector('dialog'),input=$('message')
let history=[],files=[],active=null,serial=0,loading=false
let claudeLimit
const usage={Claude:[],Codex:[]}
function add(parent,tag,text){
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function show(id,title){
  for(const s of dialog.querySelectorAll('section'))s.hidden=s.id!==id
  dialog.querySelector('strong').textContent=title
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
$('close').onclick=()=>dialog.close()
$('settings').onclick=()=>show('models','Ajanlar ve modeller')
$('usage').onclick=()=>{
  $('stats').replaceChildren()
  for(const [name,values] of Object.entries(usage)){
    add($('stats'),'p',name+' · '+values.length+' yanıt · '+values.reduce((s,n)=>s+(n??0),0).toLocaleString('tr-TR')+' bildirilen token')
  }
  add($('stats'),'small','Bu sekmedeki tamamlanan yanıtlar. Yarıda kesilen turlar dahil değildir.')
  const quota=add($('stats'),'div','')
  const line=(name,r)=>{
    const period=r.minutes?r.minutes/60+' saat':r.kind||''
    const amount=Number.isFinite(r.left)?'%'+r.left+' kaldı':r.status||'Yüzde bildirilmedi'
    add(quota,'p',[name,period,amount,r.reset?'Yenileme '+new Date(1000*r.reset).toLocaleString('tr-TR'):''].filter(Boolean).join(' · '))
  }
  if(claudeLimit)line('Claude · son bildirim',claudeLimit)
  else add(quota,'p','Claude henüz kota bildirmedi.')
  const msg=add(quota,'p','Codex kotası okunuyor…')
  post('/limits',{}).then(r=>r.json()).then(rows=>{
    if(!rows.length)throw Error()
    msg.remove()
    rows.forEach(row=>line('Codex',row))
  }).catch(()=>msg.textContent='Codex kotası alınamadı.')
  show('stats','Oturum kullanımı')
}
// Connection state belongs to this session, never to the saved project.
let connected=null
const available=a=>connected===null||connected.has(a.provider)
const readyAgents=()=>project.agents.filter(a=>a.enabled&&available(a))
export function setConnections(providers){
  const changed=!connected||connected.size!==providers.length||providers.some(name=>!connected.has(name))
  connected=new Set(providers)
  roster()
  const team=readyAgents()
  if(!active&&changed){
    if(team.length===1)$('mode').value=team[0].name
    else if(team.length>1)$('mode').value='auto'
    routePreview()
  }
  return team.map(a=>a.name)
}
function job(){
  return {document:documentFile?.document,edit:!!documentFile&&$('revise').checked&&!/sadece kontrol|yalnızca incele|değiştirme|düzenleme yapma/i.test(input.value),agents:memory().agents?.filter(available),limit:Number($('limit').value),autoTasks:$('autoTasks').checked,text:input.value,mode:$('mode').value,history,files:[...files,...relevant()],rules:instructions(),
    models:{Codex:$('codexModel').value.trim(),Claude:$('claudeModel').value.trim()}}
}
function render(){
  $('contextSummary').textContent=history.length+' mesaj · '+relevant().length+' otomatik kaynak · '+selected().length+' etkin kural'
  syncDesk()
  $('applied').textContent='Bu istekte etkin · '+topics().join(' + ')+' · '+selected().length+' karar veya beceri'
  $('names').replaceChildren()
  $('pinned').replaceChildren()
  for(const item of project.pinned||[]){
    const row=add($('pinned'),'div','')
    add(row,'b',item.name)
    add(row,'button','Bu sohbete ekle').onclick=()=>{if(!files.includes(item))files.push(item);render()}
    add(row,'button','Sil').onclick=()=>{if(confirm('Kalıcı kaynağı kaldır?')){project.pinned.splice(project.pinned.indexOf(item),1);files=files.filter(x=>x!==item);persist();render()}}
  }
  $('matches').replaceChildren()
  for(const item of suggestions()){
    add($('matches'),'button',(excluded.has(item.name)?'+ ':'✓ ')+item.name).onclick=()=>{
      if(excluded.has(item.name))excluded.delete(item.name)
      else excluded.add(item.name)
      render()
    }
  }
  files.forEach((f,i)=>{
    const row=add($('names'),'div','')
    add(row,'button',f.name+' ×').onclick=()=>{files.splice(i,1);render()}
    if(!project.pinned?.includes(f))add(row,'button','Projede sakla').onclick=()=>{
      project.pinned??=[]
      project.pinned.push(f)
      if(!persist())project.pinned.pop()
      render()
    }
  })
  $('preview').textContent='Kaynaklar · '+(files.length+relevant().length+(documentFile?1:0))
  if(!files.length&&!documentFile)$('names').textContent='Henüz dosya seçmedin.'
  if(documentFile)add($('names'),'b',documentFile.document.name)
  $('contextLinks').replaceChildren()
  for(const item of suggestions()){
    add($('contextLinks'),'button',(excluded.has(item.name)?'+ ':'✓ ')+item.name).onclick=()=>{
      if(excluded.has(item.name))excluded.delete(item.name)
      else excluded.add(item.name)
      render()
    }
  }
  const data=job()
  try{
    const steps=sequence(data)
    document.querySelector('#sources > details pre').textContent=steps.map(s=>s.name).join(' → ')+'\n\n'+instruction(data,steps[0].step,[])
  }catch(e){document.querySelector('#sources > details pre').textContent=e.message}
}
$('rules').oninput=()=>{memory().rules=$('rules').value;persist();render()}
$('library').onclick=$('preview').onclick=()=>{render();show('sources','Proje hafızası');tab(0);findContext().then(render).catch(()=>$('archiveState').textContent='Arşiv okunamadı.')}
$('files').onchange=async e=>{
  const chosen=Array.from(e.target.files)
  loading=true;$('send').disabled=true
  try{
    if(chosen.some(f=>!/[.](md|txt|csv|json)$/i.test(f))||chosen.reduce((s,f)=>s+f.size,0)>4000000)throw Error()
    files.push(...await Promise.all(chosen.map(async f=>({name:f.name,text:await f.text()}))))
    render()
  }catch{alert('Metin dosyalarını kontrol et. Tek seçimde en fazla 4 MB yüklenebilir.')}
  finally{loading=false;$('send').disabled=false;e.target.value=''}
}
function stamp(at){
  return at&&Number.isFinite(Date.parse(at))?new Date(at).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'}):'Tarih kaydedilmemiş'
}
function inline(parent,line){
  for(const bit of line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)){
    if(bit.startsWith('**')&&bit.endsWith('**')&&bit.length>4)add(parent,'strong',bit.slice(2,-2))
    else if(bit.startsWith('`')&&bit.endsWith('`')&&bit.length>2)add(parent,'code',bit.slice(1,-1))
    else parent.append(bit)
  }
}
function format(body,text){
  const lines=text.replace(/\r/g,'').split('\n')
  const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim())
  let list
  for(let i=0;i<lines.length;i++){
    const line=lines[i],trim=line.trim()
    if(trim.startsWith('```')){
      const code=[]
      while(++i<lines.length&&!lines[i].trim().startsWith('```'))code.push(lines[i])
      const block=trim==='```json'?add(body,'details',''):body
      if(block!==body)add(block,'summary','Teknik değişiklikler · JSON')
      add(block,'pre',code.join('\n'))
    }else if(trim.includes('|')&&lines[i+1]?.includes('|')&&cells(lines[i+1]).every(c=>/^:?-{2,}:?$/.test(c))){
      const wrap=add(body,'div','');wrap.className='tableWrap'
      const table=add(wrap,'table','')
      const row=(s,tag)=>{const tr=add(table,'tr','');for(const c of cells(s))inline(add(tr,tag,''),c)}
      row(trim,'th');i++
      while(lines[i+1]?.includes('|'))row(lines[++i],'td')
    }else if(/^([-*+] |\d+[.)] )/.test(trim)){
      const kind=/^\d/.test(trim)?'ol':'ul'
      if(list?.localName!==kind){list=add(body,kind,'');if(kind==='ol')list.start=parseInt(trim)}
      inline(add(list,'li',''),trim.replace(/^([-*+] |\d+[.)] )/,''))
      continue
    }else if(/^#{1,6} /.test(trim))inline(add(body,'h3',''),trim.replace(/^#+ /,''))
    else if(trim==='---')add(body,'hr','')
    else if(trim)inline(add(body,trim.startsWith('> ')?'blockquote':'p',''),trim.replace(/^> /,''))
    list=null
  }
}
const expand=add($('work').querySelector('.top'),'button','Genişlet')
expand.id='expand'
expand.setAttribute('aria-pressed','false')
expand.onclick=()=>{
  const wide=document.body.classList.toggle('wideChat')
  expand.setAttribute('aria-pressed',String(wide))
  expand.textContent=wide?'Ofise dön':'Genişlet'
}
let live
const nearEnd=()=>log.scrollHeight-log.scrollTop-log.clientHeight<80
function syncLatest(){$('latest').hidden=nearEnd()||!history.length}
log.addEventListener('scroll',syncLatest,{passive:true})
$('latest').onclick=()=>{log.scrollTop=log.scrollHeight;syncLatest()}
new ResizeObserver(syncLatest).observe(log)
function beginReply(name){
  const follow=nearEnd()
  const row=add(log,'section','');row.className='reply pending'
  add(row,'b',name)
  const state=add(row,'small','Yanıt hazırlanıyor')
  const body=add(row,'div','');body.className='prose'
  const started=Date.now()
  live={row,body,state,text:'',timer:setInterval(()=>{
    state.textContent=(live.text?'Yazıyor':'Yanıt hazırlanıyor')+' · '+Math.floor((Date.now()-started)/1000)+' sn'
  },1000)}
  if(follow)log.scrollTop=log.scrollHeight
  syncLatest()
}
function appendReply(e){
  const current=live
  if(!current)return
  current.text=(e.reset?'':current.text)+e.delta
  if(current.frame)return
  current.frame=setTimeout(()=>{
    current.frame=null
    const follow=nearEnd()
    current.state.textContent='Yazıyor…'
    current.body.replaceChildren()
    format(current.body,current.text.replace(/\n\[(SON|SOR|REVIZE|UYGUN)\]?\s*$/,''))
    if(follow)log.scrollTop=log.scrollHeight
  syncLatest()
  },60)
}
function stopReply(){
  if(!live)return
  clearInterval(live.timer);clearTimeout(live.frame)
  live.row.remove();live=null
}
function say(agent,text,restore=false,at=restore?null:new Date().toISOString()){
  const mine=agent==='Sen',follow=restore||nearEnd()||!history.length
  const y=log.scrollTop
  if(!mine)stopReply()
  if(!history.length)log.replaceChildren()
  history.push({agent,text,at})
  if(project.remember&&!restore){project.chat=history;persist()}
  const row=add(log,'section','')
  row.setAttribute('aria-label',agent+' · '+stamp(at))
  row.className='reply'+(mine?' mine':'')
  add(row,'b',agent)
  add(row,'time',stamp(at))
  if(mine)add(row,'p',text).className='user'
  else{
    const body=add(row,'div','');body.className='prose'
    format(body,text)
  }
  const actions=add(row,'div','')
  const copy=add(actions,'button','Kopyala')
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(text);copy.textContent='Kopyalandı'}
    catch{copy.textContent='Kopyalanamadı'}
    setTimeout(()=>copy.textContent='Kopyala',1800)
  }
  if(agent!=='Sen')add(actions,'button','↓ .md').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}))
    a.download=agent+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  actions.className='actions'
  add(actions,'button','+ Görev').onclick=()=>{ $('tasks').click();$('taskText').value=text }
  add(actions,'button','Karara dönüştür').onclick=()=>{ $('library').click();tab(1);$('entry').value=text }
  log.scrollTop=follow?log.scrollHeight:y
  syncLatest()
}
function status(name,phase){
  for(const el of document.querySelectorAll('.roster button'))el.classList.toggle('live',name===el.textContent)
  $('scene').dataset.active=phase===undefined?'':name
  const stage=phase==null?-1:phase===0?0:phase===turnCount-1?2:1
  document.querySelectorAll('.track b').forEach((b,i)=>b.classList.toggle('live',i===stage))
  if(phase!==undefined)$('scene').dataset.speaker=name
  $('scene').dataset.result=name==='Yanıtını bekliyor'?'question':name==='Çalışma durdu'?'error':''
  $('state').textContent=name; $('project').disabled=$('newProject').disabled=$('forget').disabled=!!active&&$('clear').disabled
}
$('example').onclick=()=>{
  if(input.value&&!confirm('Mevcut taslağın yerine örnek isteği yerleştir?'))return
  input.value=$('mode').value==='auto'&&readyAgents().some(a=>a.name==='Codex')&&readyAgents().some(a=>a.name==='Claude')?'@Codex Bir okuma grubu için üç etkinlik öner.\n@Claude Birini seç ve kısa bir davet yaz.':'Bir okuma grubu için üç etkinlik öner.'
  input.dispatchEvent(new Event('input'));input.focus()
}

$('save').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([history.map(m=>'## '+m.agent+' · '+stamp(m.at)+'\n\n'+m.text).join('\n\n')],{type:'text/markdown'}))
  a.download='yontu.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('clear').onclick=()=>{if(!active&&confirm('Sohbet ve geçici ekler temizlensin mi? Proje hafızası korunur.')){delete project.chat;if(persist())location.reload()}}
async function interrupt(){
  const current=active
  if(!current)return
  current.abort()
  try{await fetch('/stop',{method:'POST',headers:{'Content-Type':'application/json','X-Work-Id':current.id},body:'{}',signal:AbortSignal.timeout(3000)})}catch{}
  await running
}
function stop(){
  serial++
  if(!active){$('stop').disabled=true;status('Durduruldu')}
  interrupt()
}
$('stop').onclick=stop
window.onkeydown=e=>{if(e.key==='Escape'&&(active||loading||!$('stop').disabled))stop()}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();input.form.requestSubmit()}}
async function start(data){
  const ctl=active=new AbortController()
  ctl.id=crypto.randomUUID()
  ctl.edit=JSON.parse(data).edit
  $('stop').disabled=false;$('clear').disabled=true
  const lineup=sequence(JSON.parse(data))
  turnCount=lineup.length
  $('scene').dataset.lineup=JSON.stringify([...new Set(lineup.map(a=>a.name))])
  const original=documentFile
  output=null;$('copy').hidden=true;$('pdf').hidden=true
  audit=[];waiting=false
  $('audit').textContent='Gönderim kontrolü'
  $('pause').hidden=turnCount<2;$('pause').textContent='Sırayı beklet'
  $('send').textContent='Bilgi ekle ↑'
  status('Başlıyor')
  try{
    const response=await fetch('/work',{method:'POST',headers:{'Content-Type':'application/json','X-Work-Id':ctl.id},body:data,signal:ctl.signal})
    if(!response.ok)throw Error(response.status===413?'Bağlam çok büyük. İçerik kesilmedi.':response.status===409?'Başka bir çalışma sürüyor.':'Model kimliğini kontrol et.')
    say('Sen',JSON.parse(data).text)
    let buffer='',done=false
    for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
      buffer+=chunk
      const lines=buffer.split('\n');buffer=lines.pop()
      for(const line of lines){
        const e=JSON.parse(line)
        if(e.error)throw Error(e.error)
        if(typeof e.delta==='string'){appendReply(e);continue}
        if(e.note){say('Sen',e.note);continue}
        if(e.changes){
          output={original,changes:e.changes};$('copy').hidden=false;$('pdf').hidden=!original.data;continue
        }
        if(e.paused){status('Beklemede');continue}
        if(e.done){done=true;status(waiting?'Yanıtını bekliyor':'Tamamlandı')}
        else if(e.text){say(e.agent,e.text);usage[e.provider].push(e.tokens);if(e.limit)claudeLimit=e.limit;waiting=e.waiting
          if(JSON.parse(data).autoTasks){
            for(const match of e.text.matchAll(/^\[İŞ\] +(.+)$/gm)){
              const text=match[1].trim()
              if(text&&!memory().tasks.some(t=>t.text===text))memory().tasks.push({text,stage:0})
            }
            persist();board()
          }}
        else {
          audit.push(e)
          $('audit').textContent='Gönderim kontrolü · '+audit.length
          if(dialog.open&&!$('auditPanel').hidden)showAudit()
          if(e.action)turnCount=e.phase+(e.action==='revise'?2:1)
          beginReply(e.agent)
          status(e.agent,e.phase)
          if(e.action)$('state').textContent=e.agent+(e.action==='revise'?' · Kopya güncelleniyor':' · Ek bilgi kontrolü')
        }
      }
    }
    if(!done)throw Error('Bağlantı kesildi.')
  }catch(e){
    if(!input.value&&!history.some(m=>m.agent==='Sen'&&m.text===JSON.parse(data).text))input.value=JSON.parse(data).text
    if(ctl.signal.aborted)status('Durduruldu')
    else{status('Çalışma durdu');add(log,'p',e.message);log.scrollTop=log.scrollHeight}
  }finally{stopReply();$('send').textContent='Gönder ↗';$('pause').hidden=true;active=null;routePreview();$('stop').disabled=true;$('clear').disabled=false;$('project').disabled=$('newProject').disabled=$('forget').disabled=false}
}
let running=Promise.resolve()
input.form.onsubmit=async e=>{
  e.preventDefault()
  if(!input.value.trim())return
  const command=input.value.trim()
  if(command==='/dur'){input.value='';routePreview();stop();return}
  if(command==='/usage'){input.value='';routePreview();$('usage').click();return}
  if(!active&&(!connected||!connected.size))return $('connections')?.click()
  if(active&&$('send').disabled)return
  if(!active&&(loading||$('chooseFolder').disabled))return
  const pending=++serial,requested=input.value
  if(active){
    const current=active
    $('send').disabled=true
    try{
      const response=await fetch('/note',{method:'POST',headers:{'Content-Type':'application/json','X-Work-Id':current.id},body:JSON.stringify({text:requested})})
      if(!response.ok)throw Error()
      if(input.value===requested)input.value=''
      routePreview()
    }catch{alert('Ek bilgi alınamadı. Metnin kutuda kaldı. Çalışmanın durumunu kontrol et.')}
    finally{$('send').disabled=false}
    return
  }
  if(pending!==serial||requested!==input.value)return
  $('stop').disabled=false
  if($('recall').checked)$('state').textContent='Kaynaklar taranıyor…'
  try{await findContext()}catch{return alert('Yerel arşiv okunamadı. Hafızadan kontrol et.')}
  finally{if(!active&&pending===serial){$('stop').disabled=true;$('state').textContent='Hazır'}}
  if(pending!==serial||requested!==input.value)return
  const num=input.value.match(/\b\d+(?:\.\d+)+\b/g)
  if(autoDocument&&num?.length===1&&!documentFile?.document.name.match(/\d+(?:\.\d+)+/g)?.includes(num[0])){
    documentFile=null;autoDocument=false;$('reviewInfo').replaceChildren()
  }
  if(!documentFile&&$('useIndex').checked&&num?.length===1&&/slayt|sunum/i.test(input.value)&&folderFiles().length){
    const candidates=Array.from(folderFiles()).filter(f=>/\.pptx$/i.test(f.name)&&!/yedek|backup|arşiv|arsiv|eski|kopya|yontu-/i.test(f.webkitRelativePath)&&f.name.match(/\d+(?:\.\d+)+/g)?.includes(num[0]))
    if(candidates.length===1){
      const before=input.value
      await prepare(candidates[0])
      autoDocument=!!documentFile
      if(pending!==serial)return
      if(!documentFile||input.value!==before){$('library').click();$('review').closest('details').open=true;return}
    }else if(candidates.length>1){
      $('query').value=num[0];search();$('library').click();$('query').closest('details').open=true;$('query').focus();return
    }
  }
  try{sequence(job())}catch(e){return alert(e.message)}
  if($('recall').checked&&$('density').value==='Tam'&&!confirm('Tüm özel sohbet arşivi model sağlayıcılarına gönderilsin mi?'))return
  const request=job()
  if(documentFile?.data&&$('visualPage').value){
    const page=Number($('visualPage').value)
    if(!Number.isSafeInteger(page)||page<1)return alert('Geçerli bir sayfa numarası gir.')
    if(!sequence(request).some(a=>a.provider==='Codex'))return alert('Görsel kontrol için Codex kullanabilen bir ajan seç.')
    request.visual={page,data:documentFile.data}
  }
  const data=JSON.stringify(request)
  if(data.length>24000000)return alert('İstek 24 milyon karakteri geçti. Hiçbir içerik gönderilmedi.')
  const id=++serial
  input.value='';routePreview()
  if(id===serial&&!active)running=start(data)
}

const scopes=['Genel','Slayt','Konuşma metni','Video kurgu']
const stages=['Bekleyen','Çalışılıyor','İncelemede','Tamamlandı']
const key='yontu.projects.v1'
function blank(name){
  return {name,rules:'',items:[],tasks:[]}
}
const db=JSON.parse(localStorage.getItem(key)||'null')||{current:0,projects:[blank('Ana proje')]}
const privateProfile=await fetch('/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.json()).catch(()=>null)
if(privateProfile&&!db.loadedLocal){
  db.current=db.projects.push(privateProfile)-1
  db.loadedLocal=true
  persist()
}
if(privateProfile&&mergeLocalItems(db,privateProfile))persist()
let recalled=[],lastLookup=''
async function findContext(){
  const text=input.value
  if(!text.trim()||!$('recall').checked||lastLookup===text)return
  $('archiveState').textContent='Yerel arşiv taranıyor…'
  const data=await post('/recall',{text,mode:$('density').value,documents:$('docs').checked,video:topics().includes('Video kurgu')}).then(r=>r.json())
  if(text!==input.value||!$('recall').checked)return
  lastLookup=text;recalled=data.rows
  $('archiveState').textContent=data.method+' · '+recalled.length+' bölüm'
  $('hits').replaceChildren()
  for(const item of recalled){
    const d=add($('hits'),'details','')
    add(d,'summary',item.name)
    add(d,'pre',item.text)
  }
}
const memory=()=>db.projects[db.current]
function persist(){
  try{localStorage.setItem(key,JSON.stringify(db));return true}
  catch{alert('Tarayıcı hafızasına kaydedilemedi.');return false}
}
for(const s of scopes)for(const id of ['scope','topic'])add($(id),'option',s)
db.projects.forEach((p,i)=>add($('project'),'option',p.name).value=i)
$('project').value=db.current
$('rules').value=memory().rules
$('library').title=memory().name
function switchTo(i){
  if(active)return
  db.current=i
  if(persist())location.reload()
}
$('project').onchange=()=>switchTo(Number($('project').value))
$('newProject').onclick=()=>{
  const name=prompt('Yeni proje adı')?.trim()
  if(!name||db.projects.some(p=>p.name===name))return
  db.projects.push(blank(name));switchTo(db.projects.length-1)
}
$('forget').onclick=()=>{
  if(!confirm(memory().name+' projesinin bu tarayıcıdaki tüm hafızası silinsin mi?'))return
  if(project.folderId)directory(project.folderId,null).catch(()=>{})
  db.projects.splice(db.current,1)
  if(!db.projects.length)db.projects.push(blank('Ana proje'))
  switchTo(0)
}
function topics(){
  const s=$('topic').value
  if(s!=='Otomatik')return [...new Set(['Genel',s])]
  const t=(input.value+(documentFile?.data?' pptx':'')).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
  const matches=[true,/slayt|sunum|pptx/.test(t),/konusma|seslendirme|anlatim/.test(t),/video|montaj|kurgu/.test(t)]
  if(/slayt\w* (haric|dokunma)/.test(t))matches[1]=false
  if(/konusma met\w* (haric|dokunma)/.test(t))matches[2]=false
  return scopes.filter((_,i)=>matches[i])
}
function selected(){
  const scopes=topics()
  const t=input.value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
  const demo=/uygulamali|canli demo|canli goster/.test(t)
  const education=scopes.includes('Slayt')||scopes.includes('Konuşma metni')||demo||/egitim|ders|mufredat/.test(t)
  return memory().items.filter(x=>{
    if(!x.on)return false
    if(!x.skill)return scopes.includes(x.scope)
    if(!education||$('topic').value==='Genel'||$('topic').value==='Video kurgu')return false
    if(x.skill==='uygulamali-anlatim')return demo
    if(x.skill==='slayt-hazirlama'&&!/hazirla|olustur|tasarla|duzenle|uret|duzelt|yenile|yaz/.test(t)&&!$('revise').checked)return false
    return scopes.includes(x.scope)||(demo&&x.scope==='Konuşma metni')
  })
}
function instructions(){
  return [$('rules').value,...selected().map(x=>(x.kind===1?'Karar':'Beceri')+' ('+x.scope+') '+x.text)].join('\n')
}
$('topic').onchange=()=>{lastLookup='';render()}
let kind=0,editing=null
const tabs=[...$('tabs').children]
tabs.forEach((b,i)=>b.onclick=()=>tab(i))
function tab(i){
  kind=i;editing=null
  $('entry').value='';$('scope').selectedIndex=0
  $('shared').hidden=!!i;$('editor').hidden=!i
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  const list=$('entries')
  list.replaceChildren()
  for(const x of memory().items.filter(x=>x.kind===i)){
    const row=add(list,'details','')
    add(row,'summary',(x.on?'✓ ':'○ ')+(x.skill||x.text.slice(0,64))+' · '+x.scope)
    add(row,'p',x.text)
    for(const v of x.versions||[]){
      const old=add(row,'details','')
      add(old,'summary','Önceki sürüm · '+new Date(v.at).toLocaleString('tr-TR'))
      add(old,'p',v.text)
      add(old,'button','Taslağa al').onclick=()=>{editing=x;$('entry').value=v.text;$('scope').value=v.scope;$('entry').focus()}
    }
    add(row,'button',x.on?'Etkin ✓':'Kapalı').onclick=()=>{x.on=!x.on;update()}
    add(row,'button','Düzenle').onclick=()=>{editing=x;$('entry').value=x.text;$('scope').value=x.scope;$('entry').focus()}
    add(row,'button','Sil').onclick=()=>{if(confirm('Bu kayıt silinsin mi?')){memory().items.splice(memory().items.indexOf(x),1);update()}}
  }
  if(i&&!list.children.length)add(list,'p','Henüz kayıt yok.')
}
function update(){persist();tab(kind);render()}
$('create').onclick=()=>{
  const text=$('entry').value.trim()
  if(!text)return
  const item={text,kind,scope:$('scope').value}
  if(editing){
    editing.versions??=[]
    editing.versions.unshift({scope:editing.scope,text:editing.text,at:new Date().toISOString()})
    Object.assign(editing,item)
  }
  else memory().items.push({...item,on:true})
  update()
}
function board(){
  syncDesk()
  const lanes=$('lanes')
  lanes.replaceChildren()
  stages.forEach((name,i)=>{
    const lane=add(lanes,'div','')
    add(lane,'b',name)
    for(const t of memory().tasks.filter(t=>t.stage===i)){
      const card=add(lane,'div','')
      add(card,'p',t.text)
      const select=add(card,'select','')
      stages.forEach(s=>add(select,'option',s))
      select.selectedIndex=i
      select.onchange=()=>{t.stage=select.selectedIndex;persist();board()}
      add(card,'button','Sil').onclick=()=>{if(confirm('Görev silinsin mi?')){memory().tasks.splice(memory().tasks.indexOf(t),1);persist();board()}}
    }
  })
}
$('tasks').onclick=()=>{board();show('board',memory().name+' · Görevler')}
$('taskAdd').onclick=()=>{
  const text=$('taskText').value.trim()
  if(text){memory().tasks.push({text,stage:0});$('taskText').value='';persist();board()}
}
function search(){
  const matches=Array.from(folderFiles()).filter(f=>{
    const path=f.webkitRelativePath.toLocaleLowerCase('tr-TR')
    return /\.(md|txt|csv|json|pptx)$/.test(path)&&!/(^|\/)(\.|node_modules\/)|yedek|backup|arşiv|arsiv/.test(path)&&path.includes($('query').value.toLocaleLowerCase('tr-TR'))
  })
  const out=$('results')
  out.replaceChildren()
  add(out,'small',matches.length+' belge · ilk 30 eşleşme · yalnız seçtiklerin eklenir')
  for(const f of matches.slice(0,30))add(out,'button','+ '+f.webkitRelativePath).onclick=async()=>{
    if(/\.pptx$/i.test(f.name))return prepare(f)
    if(f.size>4000000)return alert('Belge 4 MB sınırını aşıyor.')
    if(!files.some(x=>x.name===f.webkitRelativePath))files.push({name:f.webkitRelativePath,text:await f.text(),fromFolder:true})
    render()
  }
}
$('folder').onchange=()=>{
  if(!$('folder').files.length)return
  folderEpoch++;folderDocs=null;linked=null
  resetFolder()
}
function resetFolder(){
  index=[];excluded.clear();$('scanState').textContent='';$('query').value=''
  $('useIndex').checked=false
  if(project.privateId&&folderFiles().length){
    $('docs').checked=false
    project.documents=false
    lastLookup=''
    persist()
  }
  if(documentFile?.source?.webkitRelativePath){documentFile=null;$('reviewInfo').replaceChildren();$('revise').checked=false;$('visualOptions').hidden=true}
  files=files.filter(f=>!f.fromFolder)
  search();render();sourceShortcut('folder')
}
$('query').oninput=search
const project=memory()
$('localArchive').hidden=!project.privateId
$('recall').checked=!!project.privateId&&project.recall!==false
$('recall').onchange=async()=>{
  project.recall=$('recall').checked;persist()
  try{await findContext()}catch{$('archiveState').textContent='Arşiv okunamadı.'}
  render()
}
$('library').textContent=project.privateId?'Hafıza •':'Hafıza'
project.agents??=defaults()
let editor
function editAgent(item){
  editor=item
  $('profile').hidden=false
  $('alias').value=item?.name||''
  $('provider').value=item?.provider||'Codex';$('provider').onchange()
  $('override').value=item?.model||''
  $('role').value=item?.role||''
  $('policy').value=item?.rules||''
  $('alias').focus()
}
function roster(){
  const mode=$('mode').value
  $('mode').replaceChildren()
  add($('mode'),'option','Tüm ekip').value='auto'
  $('people').replaceChildren()
  const bar=document.querySelector('.roster')
  bar.replaceChildren()
  project.agents.forEach((a,i)=>{
    const row=add($('people'),'div','')
    add(row,'b',a.name+' · '+a.provider+' · '+(a.model||project[a.provider+'Model']||'Varsayılan'))
    add(row,'small',available(a)?a.role:'Bağlantı bekleniyor · '+a.provider)
    add(row,'button',a.enabled?'Ekipte ✓':'Pasif').onclick=()=>{a.enabled=!a.enabled;saveTeam()}
    add(row,'button','Düzenle').onclick=()=>editAgent(a)
    if(i)add(row,'button','↑').onclick=()=>{project.agents.splice(i,1);project.agents.splice(i-1,0,a);saveTeam()}
    add(row,'button','Sil').onclick=()=>{if(confirm(a.name+' silinsin mi?')){project.agents.splice(i,1);saveTeam()}}
    const option=add($('mode'),'option',a.name)
    option.disabled=!available(a)
    option.selected=!option.disabled&&mode===a.name
    if(a.enabled&&available(a)){const chip=add(bar,'button',a.name);chip.dataset.floor='Oda '+bar.children.length;chip.onclick=()=>{$('mode').value=a.name;$('mode').dispatchEvent(new Event('change'));input.focus()}}
  })
  $('newAgent').disabled=project.agents.length>=8;routePreview()
}
function saveTeam(){persist();roster();$('profile').hidden=true}
$('newAgent').onclick=()=>editAgent(null)
$('applyAgent').onclick=()=>{
  const item={name:$('alias').value.trim(),provider:$('provider').value,role:$('role').value,model:$('override').value.trim(),rules:$('policy').value,enabled:editor?.enabled??true}
  if(['auto','sen'].includes(item.name.toLowerCase())||project.agents.some(a=>a!==editor&&a.name.toLowerCase()===item.name.toLowerCase()))return alert('Farklı bir ad seç.')
  try{sequence({agents:[item],mode:item.name,text:''})}catch{return alert('Ad 1–30 karakter olmalı. Model kimliğini kontrol et.')}
  if(editor)Object.assign(editor,item)
  else project.agents.push(item)
  saveTeam()
}
for(const id of ['codexModel','claudeModel','limit']){
  const k=id[0].toUpperCase()+id.slice(1)
  $(id).value=project[k]||$(id).value
  $(id).onchange=()=>{project[k]=$(id).value.trim();persist();roster()}
}
$('autoTasks').checked=!!project.autoTasks
$('autoTasks').onchange=()=>{project.autoTasks=$('autoTasks').checked;persist()}
roster()
$('pause').onclick=async()=>{
  if(!active)return
  const r=await fetch('/pause',{method:'POST',headers:{'Content-Type':'application/json','X-Work-Id':active.id},body:'{}'})
  if(r.ok)$('pause').textContent=(await r.json()).paused?'Devam et':'Sırayı beklet'
}
$('audit').onclick=showAudit
function showAudit(){
  const out=$('auditPanel')
  const expanded=[...out.querySelectorAll('details')].map(d=>d.open)
  out.replaceChildren()
  if(!audit.length)add(out,'p','Bu çalışmada henüz bir giriş yok.')
  for(const e of audit){
    const d=add(out,'details','')
    d.open=!!expanded[e.phase]
    add(d,'summary',(e.phase+1)+'. '+e.agent+(e.provider===e.agent?'':' · '+e.provider)+' · '+(e.noteCount||0)+' ek bilgi · '+e.input.length.toLocaleString('tr-TR')+' karakter')
    add(d,'pre',e.input)
  }
  if(!dialog.open||$('auditPanel').hidden)show('auditPanel','Son isteğin model girdileri')
}
$('archive').onchange=async e=>{
  const out=$('chats')
  out.replaceChildren()
  try{
    const f=e.target.files[0]
    const items=conversations(await f.text(),/jsonl$/i.test(f.name))
    if(!items.length)throw Error()
    for(const item of items){
      const d=add(out,'details','')
      add(d,'summary',item.name)
      add(d,'pre',item.text)
      add(d,'button','Ortak bağlama ekle').onclick=()=>{if(!files.includes(item))files.push(item);render()}
    }
  }catch{add(out,'p','Konuşma okunamadı. conversations.json veya Claude Code JSONL seç.')}
}
const post=(url,data)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
post('/claude-models',{}).then(r=>r.json()).then(ids=>{
  if(ids.length)$('claudeList').replaceChildren()
  for(const id of ids)add($('claudeList'),'option',id)
}).catch(()=>{})
post('/models',{}).then(r=>r.json()).then(ids=>{
  for(const id of ids)add($('codexList'),'option',id)
}).catch(()=>{})
$('provider').onchange=()=>$('override').setAttribute('list',$('provider').value==='Claude'?'claudeList':'codexList')
$('provider').onchange()
async function prepare(f){
  if(!f||loading)return
  loading=true;$('send').disabled=true
  documentFile=null;autoDocument=false
  $('reviewInfo').textContent='Okunuyor…'
  try{
    let data,parts
    const layout=$('layout').checked
    if(/\.pptx$/i.test(f.name)){
      if(f.size>24000000)throw Error('Sunum 24 MB sınırını aşıyor.')
      data=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject
        reader.readAsDataURL(f)
      })
      const r=await post('/slides',{data,layout})
      if(!r.ok)throw Error('Sunum metni okunamadı. Python 3 kurulumunu ve belgeyi kontrol et.')
      parts=await r.json()
    }else{
      if(!/\.(txt|md|js|jsx|ts|tsx|html|css)$/i.test(f.name)||f.size>4000000)throw Error('Desteklenen bir metin veya sunum dosyası seç.')
      parts=Object.fromEntries((await f.text()).split('\n').map((line,i)=>[String(i+1),line]))
    }
    $('visualPage').value='';$('visualOptions').hidden=!data
    documentFile={data,source:f,document:{name:f.name,parts,layout:!!data&&layout}}
    $('reviewInfo').textContent=f.name+(data&&layout?' · Metin ve yerleşim ':' · Yalnız metin ')
    if(data)add($('reviewInfo'),'button','Slaytları görüntüle').onclick=()=>previewPDF(documentFile)
    add($('reviewInfo'),'button','Çıkar').onclick=()=>{
      documentFile=null;$('visualOptions').hidden=true;$('review').value='';$('reviewInfo').replaceChildren();$('revise').checked=false;render()
    }
    render()
  }catch(e){$('reviewInfo').textContent=e.message}
  finally{loading=false;$('send').disabled=false}
}
$('review').onchange=e=>prepare(e.target.files[0])
$('revise').onchange=render
$('copy').onclick=async()=>{
  const {original,changes}=output
  let blob
  if(original.data){
    const r=await post('/slides',{data:original.data,changes,layout:original.document.layout})
    if(!r.ok)return alert('Sunum oluşturulamadı.')
    blob=await r.blob()
  }else blob=new Blob([Object.values({...original.document.parts,...changes}).join('\n')],{type:'text/plain'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='Yontu-'+original.document.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function suggestions(){
  const local=$('recall').checked&&lastLookup===input.value?recalled:[]
  return local.concat($('useIndex').checked?rank(input.value,index).slice(0,6):[])
}
function relevant(){
  return suggestions().filter(s=>!excluded.has(s.name)).map(({name,text})=>({name,text}))
}
$('useIndex').onchange=render
input.addEventListener('input',()=>{
  excluded.clear()
  $('preview').textContent='Kaynaklar · '+(files.length+relevant().length+(documentFile?1:0))
})
$('indexFolder').onclick=async()=>{
  const docs=Array.from(folderFiles()).filter(f=>/\.(md|txt)$/i.test(f.name)&&!/(^|\/)(\.|node_modules\/)|yedek|backup|arşiv|arsiv|eski|kopya/i.test(f.webkitRelativePath))
  if(!docs.length)return alert('Önce MD veya TXT içeren bir klasör seç.')
  if(docs.reduce((s,f)=>s+f.size,0)>32e6)return alert('Tek taramada en fazla 32 MB metin destekleniyor. Daha küçük bir klasör seç.')
  $('indexFolder').disabled=$('folder').disabled=true
  index=[];excluded.clear()
  try{
    for(const f of docs){
      $('scanState').textContent=f.name
      index.push(...sectionsOf(f.webkitRelativePath,await f.text()))
    }
    $('scanState').textContent=docs.length+' belge · '+index.length+' bölüm'
  }catch{index=[];$('scanState').textContent='Tarama başarısız.'}
  finally{$('indexFolder').disabled=$('folder').disabled=false;render()}
}
$('remember').checked=!!project.remember
$('remember').onchange=()=>{
  project.remember=$('remember').checked
  if(project.remember)project.chat=history
  else delete project.chat
  persist()
}
if(project.remember)for(const msg of project.chat||[])say(msg.agent,msg.text,true,msg.at)
$('exportMemory').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,project},null,2)],{type:'application/json'}))
  link.download='yontu-hafiza.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('importMemory').onclick=()=>$('restore').click()
$('restore').onchange=async e=>{
  if(active)return
  try{
    const {version,project:p}=JSON.parse(await e.target.files[0].text())
    const string=s=>typeof s==='string'
    if(version!==1||!string(p.name)||!string(p.rules)||!p.items.every(i=>[1,2].includes(i.kind)&&string(i.text)&&scopes.includes(i.scope))||
      !p.tasks.every(t=>string(t.text)&&Number.isInteger(t.stage)&&stages[t.stage])||
      !p.agents.every(a=>string(a.name)&&string(a.model)&&string(a.rules)&&string(a.role))||
      !(p.chat||[]).every(m=>string(m.agent)&&string(m.text))||
      !(p.pinned||[]).every(f=>string(f.name)&&string(f.text)))throw Error()
    sequence({agents:p.agents.map(a=>({...a,enabled:true})),mode:'auto',text:''})
    if(!confirm(p.name+' hafızası yeni proje olarak alınacak. Yalnız güvendiğin dosyaları kullan.'))return
    delete p.folderId;delete p.privateId
    p.name+=' · İçe aktarılan'
    db.projects.push(p)
    switchTo(db.projects.length-1)
  }catch{alert('Geçerli bir Yontu hafıza dosyası seç.')}
}
$('density').value=project.mode||'Dengeli'
$('docs').checked=!!project.documents
$('density').onchange=$('docs').onchange=()=>{
  project.mode=$('density').value
  project.documents=$('docs').checked
  lastLookup=''
  $('hits').replaceChildren()
  persist()
  $('recall').onchange()
}
$('lookupBtn').onclick=async()=>{
  const text=$('lookup').value.trim()
  if(!text)return
  const out=$('lookupOut')
  out.textContent='Aranıyor…'
  try{
    const {rows}=await post('/recall',{text,documents:$('docs').checked,video:true}).then(r=>r.json())
    out.textContent=rows.length+' eşleşme'
    for(const item of rows){
      const d=add(out,'details','')
      add(d,'summary',item.name);add(d,'pre',item.text)
      add(d,'button','Karar taslağı').onclick=()=>{tab(1);$('entry').value=item.text;$('entry').focus()}
      add(d,'button','Bağlama ekle').onclick=()=>{files.push(item);render()}
    }
  }catch{out.textContent='Arama başarısız.'}
}
$('sessions').onclick=async()=>{
  const list=$('sessionList')
  list.textContent='Oturum tarihleri okunuyor…'
  $('sessions').disabled=true
  const date=t=>t?new Date(t).toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'}):'Tarih yok'
  try{
    const rows=await post('/sessions',{}).then(r=>r.json())
    const draw=()=>{
      list.textContent=rows.length+' oturum · Son etkinliğe göre'
      const seen=new Set()
      for(const row of rows){
        const short=row.id.slice(0,8)
        const title=row.title+' · '+short
        const btn=add(list,'button','')
        add(btn,'b',title)
        if(!seen.has(row.title)&&row.end&&rows.filter(x=>x.title===row.title).length>1)add(btn,'strong','En güncel')
        seen.add(row.title)
        add(btn,'span',date(row.start)+' – '+date(row.end)+' · '+row.count+' kullanıcı kaydı')
        add(btn,'small','Başlangıç klasörü · '+row.folder)
        btn.onclick=async()=>{
          list.replaceChildren()
          add(list,'button','← Oturumlara dön').onclick=draw
          add(list,'b',title)
          try{
            const r=await fetch('/session',{method:'POST',headers:{'Content-Type':'application/json','X-Session':row.token},body:'{}'})
            if(!r.ok)throw Error()
            const [item]=conversations(await r.text(),true)
            if(!item)throw Error()
            item.name='Claude Code · '+title
            add(list,'pre',item.text)
            add(list,'button','Ortak bağlama ekle').onclick=()=>{
              if(!files.some(f=>f.name===item.name))files.push(item)
              list.replaceChildren();render()
            }
          }catch{add(list,'p','Oturum okunamadı.')}
        }
      }
      list.scrollTop=0
    }
    draw()
  }catch{list.textContent='Oturumlar okunamadı.'}
  finally{$('sessions').disabled=false}
}

$('layout').onchange=()=>{if(documentFile?.data)prepare(documentFile.source)}
function routePreview(){
  syncDesk()
  const area=$('route')
  area.replaceChildren()
  if(!input.value.trim())return
  if(!active&&connected?.size===0){area.textContent='Göndermek için Bağlantılar bölümünden bir hesap bağla.';return}
  if(active){area.textContent=active.edit?'Codex ek bilgiyi kontrol eder. Gerekirse Claude kopyayı günceller ve Codex tekrar denetler.':'Ek bilgi sonraki yanıta aktarılır. Son turdaysan aynı ajan tekrar yanıtlar.';return}
  try{
    const steps=sequence(job())
    if(steps.some(a=>a.task)){
      steps.forEach((a,i)=>add(area,'div',(i+1)+'. '+a.name+' · '+(a.task||'Son kontrol')))
    }else add(area,'div','Standart akış · '+steps.map(a=>a.name).join(' → '))
  }catch(e){area.textContent=e.message}
}
input.addEventListener('input',routePreview)
$('mode').addEventListener('change',routePreview)
$('close').addEventListener('click',routePreview)
document.querySelectorAll('.group').forEach(group=>group.ontoggle=()=>{
  if(group.open)for(const other of document.querySelectorAll('.group'))if(other!==group)other.open=false
})

async function previewPDF(f,changes){
  if(!confirm('Sunum LibreOffice ile bu bilgisayarda PDF olarak açılacak. Yalnızca güvendiğin dosyalarda devam et.'))return
  const tab=window.open('about:blank','_blank')
  if(!tab)return alert('Önizleme için yeni sekmeye izin ver.')
  tab.opener=null;tab.document.body.textContent='Sunum hazırlanıyor…'
  try{
    const r=await post('/slides',{preview:true,data:f.data,layout:f.document.layout,changes})
    if(!r.ok)throw Error()
    const url=URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:'application/pdf'}))
    tab.location.replace(url)
    setTimeout(()=>URL.revokeObjectURL(url),180000)
  }catch{tab.close();alert('PDF oluşturulamadı. LibreOffice kurulumunu ve dosyayı kontrol et.')}
}
$('pdf').onclick=()=>previewPDF(output.original,output.changes)

function syncDesk(){
  const open=project.tasks.filter(t=>t.stage<3).length
  const folder=linked?.name||folderFiles()[0]?.webkitRelativePath.split('/')[0]
  $('currentProject').textContent=[project.name,folder?(linked?'Klasör · ':'Geçici klasör · ')+folder:'', 'Özgün dosyalar korunur'].filter(Boolean).join(' · ')
  $('tasks').textContent='Görevler · '+open
  $('scene').dataset.tasks=JSON.stringify(stages.map((_,i)=>project.tasks.filter(t=>t.stage===i).length))
  $('brief').textContent=[$('recall').checked?$('density').value+' hafıza':'Yerel bağlam',open+' açık iş',documentFile?.document.name||'',$('recall').checked?'Claude Code bağlı':''].filter(Boolean).join(' · ')
  $('modelSummary').textContent=['Codex','Claude'].filter(provider=>available({provider})).map(p=>p+' › '+($(p.toLowerCase()+'Model').value||'Otomatik')).join('    ·    ')
  $('chars').textContent=Array.from(input.value).length.toLocaleString('tr-TR')+' karakter'
  $('quickTopic').value=$('topic').value
  $('quickLimit').value=$('limit').value
  $('quickLimit').disabled=$('mode').value!=='auto'
  $('design').textContent=documentFile?($('revise').checked?'Kopya düzenle':'İnceleme'):'Tasarım akışı'
}
for(const [target,source] of [['quickTopic','topic'],['quickLimit','limit']]){
  for(const opt of $(source).options)$(target).add(new Option(opt.value==='0'?'Öneri + kontrol':source==='limit'?'En çok '+opt.value+' yanıt':opt.value==='Otomatik'?'İş türü · Otomatik':opt.value,opt.value))
  $(target).onchange=()=>{
    $(source).value=$(target).value
    $(source).dispatchEvent(new Event('change'))
    routePreview()
  }
}
function sourceShortcut(id){
  $('library').click()
  const group=$(id).closest('.group')
  for(const el of document.querySelectorAll('.group'))el.open=el===group
  requestAnimationFrame(()=>group.scrollIntoView({block:'center'}))
}

$('importChat').onclick=()=>sourceShortcut('archive')
$('design').onclick=()=>sourceShortcut('review')
$('editTeam').onclick=()=>$('settings').click()
function picker(){
  const box=$('pickerBody')
  box.replaceChildren()
  for(const provider of ['Codex','Claude']){
    const name=provider.toLowerCase(),field=$(name+'Model')
    const label=add(box,'label',provider)
    const select=add(label,'select','')
    select.setAttribute('aria-label',provider+' modeli')
    select.add(new Option('Otomatik',''))
    const ids=new Set(Array.from($(name+'List').options,o=>o.value))
    if(field.value)ids.add(field.value)
    for(const id of ids)select.add(new Option(id,id))
    select.value=field.value
    select.onchange=()=>{field.value=select.value;field.dispatchEvent(new Event('change'));syncDesk()}
  }
}
$('quickModels').onclick=()=>{picker();show('quickPicker','Modeller')}
for(const name of ['codexList','claudeList'])new MutationObserver(()=>{if(dialog.open&&!$('quickPicker').hidden)picker()}).observe($(name),{childList:true})
dialog.addEventListener('close',routePreview)
$('revise').addEventListener('change',syncDesk)
syncDesk()
$('scene').addEventListener('roomaction',({detail})=>{
  if(detail==='Arşiv')return sourceShortcut('pinned')
  if(detail==='Görevler')return $('tasks').click()
  if(detail==='Test odası')return $('audit').click()
  if(detail==='CEO')return $('settings').click()
  $('mode').value=detail==='Toplantı'?'auto':detail
  routePreview()
  input.focus()
})
async function attachFolder(handle,restore=false){
  const epoch=++folderEpoch
  $('chooseFolder').disabled=true
  $('chooseFolder').textContent='Okunuyor…'
  try{
    const docs=await scanFolder(handle)
    if(epoch!==folderEpoch)return
    linked=handle;folderDocs=docs
    $('folder').value=''
    $('resumeFolder').hidden=true
    $('detach').hidden=false
    if(!restore){
      project.folderId??=crypto.randomUUID()
      try{await directory(project.folderId,handle);persist()}catch{alert('Klasör bu sekmede kullanılabilir. Kalıcı bağlantı kaydedilemedi.')}
      resetFolder()
    }else{search();syncDesk()}
  }catch{alert('Klasör okunamadı. Erişim iznini kontrol et.')}
  finally{$('chooseFolder').disabled=false;$('chooseFolder').textContent='Klasör seç'}
}
$('chooseFolder').onclick=async()=>{
  if(!window.showDirectoryPicker)return $('folder').click()
  try{await attachFolder(await window.showDirectoryPicker({mode:'read'}))}
  catch(e){if(e.name!=='AbortError')$('folder').click()}
}
$('detach').onclick=async()=>{
  folderEpoch++
  if(project.folderId)await directory(project.folderId,null)
  delete project.folderId;persist()
  linked=folderDocs=null;$('folder').value=''
  $('resumeFolder').hidden=$('detach').hidden=true
  resetFolder()
}
if(project.folderId){
  $('detach').hidden=false
  directory(project.folderId).then(async handle=>{
    if(!handle)return
    if(await handle.queryPermission({mode:'read'})==='granted')return attachFolder(handle,true)
    $('resumeFolder').hidden=false
    $('resumeFolder').onclick=async()=>{
      if(await handle.requestPermission({mode:'read'})==='granted')await attachFolder(handle,true)
    }
  }).catch(()=>{$('chooseFolder').title='Klasörü yeniden seç'})
}
