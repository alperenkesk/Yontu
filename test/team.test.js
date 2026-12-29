import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,sequence,conversations,sectionsOf,rank,replacement} from '../web/team.js'
import {run} from '../engine.js'
const base={mode:'auto',agents:defaults(),text:'Slayt 4.2 kontrol',history:[],files:[],models:{},rules:'Genel karar'}
test('özel rol ve model sadece doğru ajana ulaşır',async()=>{
  const agents=[...defaults(),{...defaults()[0],name:'Editör',role:'Dil uzmanı',model:'demo',rules:'Kısa cümleler'}]
  const turns=[]
  await run({...base,agents},new AbortController().signal,()=>{},async(provider,model,input)=>{
    assert(input.includes(base.rules))
    assert.equal(input.includes('Kısa cümleler'),model==='demo')
    turns.push(provider)
    return {text:'yanıt'}
  })
  assert.deepEqual(turns,['Codex','Claude','Codex','Codex'])
})
test('tek ajan, pasif ajan ve tartışma sınırı',()=>{
  assert.equal(sequence({...base,limit:8}).length,8)
  assert.equal(sequence({...base,mode:'Claude'}).length,1)
  const agents=defaults();agents[0].enabled=false
  assert.equal(sequence({...base,agents})[0].provider,'Claude')
  assert.throws(()=>sequence({...base,agents,edit:true}))
})
test('4.2 ile 4.20 karışmaz',()=>{
  const rows=['4.20','4.2','14.2'].flatMap(n=>sectionsOf(n+'.md','örnek'))
  assert.equal(rank('Slayt 4.2',rows).length,1)
  assert.equal(rank('Slayt 4.2',rows)[0].name,'4.2.md · 1–5')
})
test('Claude araç sonuçları sohbet metnine alınmaz',()=>{
  const rows=conversations(JSON.stringify({message:{role:'user',content:[{type:'tool_result',content:'gizli'},{type:'text',text:'Merhaba'}]}}),true)
  assert.equal(rows[0].text,'user — Merhaba')
})
test('ChatGPT etkin dalı okur',()=>{
  const msg=text=>({message:{author:{role:'assistant'},content:{parts:[text]}}})
  const rows=conversations(JSON.stringify([{current_node:'b',mapping:{a:msg('atla'),b:msg('al')}}]),false)
  assert.equal(rows[0].text,'assistant — al')
})
test('kopyada sadece eşleşen metin değişir ve son kontrole gider',async()=>{
  const patch='```json\n[{"id":"1/2","before":"ilk","after":"son"}]\n```'
  assert.throws(()=>replacement({'1/2':'başka'},patch))
  const job={...base,edit:true,document:{name:'test',parts:{'1/2':'ilk'}}}
  let n=0
  const events=[]
  await run(job,new AbortController().signal,e=>events.push(e),async(p,m,input)=>{
    if(++n===3)assert(input.includes('"1/2":"son"'))
    return {text:n===2?patch:'Rapor'}
  })
  assert.deepEqual(events.at(-1).changes,{'1/2':'son'})
  assert.equal(job.document.parts['1/2'],'ilk')
})
import {limitsOf,decode} from '../engine.js'
test('kota bildirilmiyorsa hak uydurulmaz',()=>{
  assert.deepEqual(limitsOf({}),[])
  assert.equal(limitsOf({primary:{usedPercent:34}})[0].left,66)
  const events=[{type:'rate_limit_event',rate_limit_info:{utilization:.22}},{type:'result',result:'ok'}]
  assert.equal(decode('Claude',events.map(e=>JSON.stringify(e)).join('\n')).limit.left,78)
})
test('açık görevler yalnız adı geçen sıraya gider',async()=>{
 const job={...base,text:'ChatGPT şunu yap sonrasında Claude sen de şunu uygula',agents:[...defaults(),{...defaults()[0],name:'Editör'}]}
 assert.deepEqual(sequence(job).map(x=>[x.name,x.task]),[['Codex','şunu yap'],['Claude','sen de şunu uygula']])
 assert.deepEqual(sequence({...job,text:'Claude: öner\n@Editör: düzelt\nCodex: kontrol et'}).map(x=>x.name),['Claude','Editör','Codex'])
 assert.equal(sequence({...job,text:'Codex ve Claude birlikte düşünün'}).length,4)
 const prompts=[]
 await run(job,new AbortController().signal,()=>{},async(p,m,input)=>{prompts.push(input);return {text:'ilk öneri'}})
 assert.equal(prompts.length,2)
 assert(prompts[1].includes('ilk öneri'))
})
test('ek bilgi sırayı korur ve son turda takip yanıtı alır',async()=>{
 const notes=[],calls=[]
 await run(base,new AbortController().signal,()=>{},async (name,model,text)=>{
   calls.push(name)
   if(calls.length===1)notes.push('Yeni ölçüt')
   else assert(text.includes('Yeni ölçüt'))
   if(calls.length===3)notes.push('Son ek')
   if(calls.length===4)assert(text.includes('Son ek'))
   return {text:'yanıt'}
 },undefined,notes)
 assert.deepEqual(calls,['Codex','Claude','Codex','Codex'])
})

test('ilk tur değişmez, iki ek bilgi sırasıyla Claude ve son Codex girdisine girer',async()=>{
 const notes=[],events=[]
 await run(base,new AbortController().signal,e=>events.push(e),async name=>{
   if(!notes.length)notes.push('EK-610','EK-611')
   return {text:name+' yanıtı'}
 },undefined,notes)
 const inputs=events.filter(e=>e.input)
 assert.deepEqual(inputs.map(e=>e.agent),['Codex','Claude','Codex'])
 assert.deepEqual(inputs.map(e=>e.noteCount),[0,2,2])
 assert(!inputs[0].input.includes('EK-610'))
 for(const {input} of inputs.slice(1)){
   assert(input.endsWith('EK-610\nEK-611'))
   assert.equal(input.split('EK-610').length,2)
 }
 assert(inputs[2].input.includes('Claude yanıtı'))
})
test('bekleme sırasında girilen ek bilgi sonraki ajana ulaşır',async()=>{
 const notes=[],seen=[]
 let step=0
 await run(base,new AbortController().signal,()=>{},async(provider,model,input)=>{
   seen.push(input.includes('beklerken'))
   return {text:'yanıt'}
 },async()=>{if(++step===2)notes.push('beklerken')},notes)
 assert.deepEqual(seen,[false,true,true])
})
test('durdurulan işin notları yeni tura geçmez',async()=>{
 const ctl=new AbortController(),notes=[]
 let count=0
 await assert.rejects(run(base,ctl.signal,()=>{},async()=>{
   count++;notes.push('önceki görev');ctl.abort();return {text:'geç yanıt'}
 },undefined,notes),{name:'AbortError'})
 assert.equal(count,1)
 await run(base,new AbortController().signal,()=>{},async(p,m,input)=>{
   assert(!input.includes('önceki görev'))
   return {text:'yeni yanıt'}
 })
})

import {mergeLocalItems} from '../web/team.js'
test('özel karar bir kez eklenir, kullanıcı değişiklikleri korunur',()=>{
 const db={projects:[{privateId:'a',items:[]},{items:[]}]}
 const profile={privateId:'a',items:[{syncOnce:true,id:'x',on:true}]}
 assert(mergeLocalItems(db,profile))
 db.projects[0].items[0].on=false
 assert(!mergeLocalItems(db,profile))
 assert.equal(db.projects[0].items[0].on,false)
 assert.equal(db.projects[1].items.length,0)
})
const patchText=(id,before,after)=>'\x60\x60\x60json\n'+JSON.stringify([{id,before,after}])+'\n\x60\x60\x60'
const editable={...base,edit:true,document:{parts:{1:'a',2:'b'}}}
test('geç istek Claude ile kopyaya işlenir, Codex iki değişikliği de görür',async()=>{
 const notes=[],events=[],calls=[]
 await run(editable,new AbortController().signal,e=>events.push(e),async(p,m,input)=>{
   calls.push(p)
   if(calls.length===3)notes.push('ikinci satırı düzelt')
   if(calls.length===6)assert(input.includes('"parts":{"1":"A","2":"B"}'))
   return {text:['öneri',patchText('1','a','A'),'ilk kontrol','[REVIZE]',patchText('2','b','B'),'[UYGUN]'][calls.length-1]}
 },undefined,notes)
 assert.deepEqual(calls,['Codex','Claude','Codex','Codex','Claude','Codex'])
 assert.deepEqual(events.filter(e=>e.changes),[{changes:{1:'A',2:'B'}}])
 assert.deepEqual(editable.document.parts,{1:'a',2:'b'})
})
test('açıklama için ek düzenleme yok',async()=>{
 const notes=[],events=[]
 let n=0
 await run(editable,new AbortController().signal,e=>events.push(e),async()=>{
   if(++n===3)notes.push('neden?')
   return {text:['öneri',patchText('1','a','A'),'ilk','gerekçe\n[UYGUN]'][n-1]}
 },undefined,notes)
 assert.equal(n,4)
 assert.deepEqual(events.at(-1).changes,{1:'A'})
})
test('düzeltme döngüsü sınırlı ve reddedilen dosya indirmeye sunulmaz',async()=>{
 const notes=[],events=[]
 let n=0
 await assert.rejects(run(editable,new AbortController().signal,e=>events.push(e),async()=>{
   if(++n===3)notes.push('yeni')
   return {text:['öneri',patchText('1','a','A'),'ilk','[REVIZE]',patchText('1','A','B'),'[REVIZE]',patchText('1','B','C'),'[REVIZE]'][n-1]}
 },undefined,notes),/İki ek düzenleme/)
 assert(!events.some(e=>e.changes))
})
