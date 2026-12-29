import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {invoke} from '../engine.js'
test('yerel model taklitleri ile girdi, çıktı ve kesme',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'yontu-test-'))
  const old=process.env.PATH
  t.after(async()=>{process.env.PATH=old;await rm(dir,{recursive:true,force:true})})
  for(const name of ['codex','claude']){
    await writeFile(join(dir,name),`#!/usr/bin/env node
const data=require('node:fs').readFileSync(0,'utf8')
if(!process.argv.includes('demo'))process.exit(1)
if(data==='wait')setTimeout(()=>{},15000)
else console.log(JSON.stringify({result:data,type:'item.completed',item:{type:'agent_message',text:data}}))
`,{mode:0o755})
  }
  process.env.PATH=dir+':'+old
  for(const agent of ['Codex','Claude']){
    const result=await invoke(agent,'demo','Türkçe 4.2',new AbortController().signal)
    assert.equal(result.text,'Türkçe 4.2')
  }
  await assert.rejects(invoke('Codex','demo','wait',AbortSignal.timeout(150)),{name:'TimeoutError'})
})

test('Canlı yanıt yalnız görünen metni taşır ve son yanıtı çoğaltmaz',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'stream-test-'))
  const old=process.env.PATH
  t.after(async()=>{process.env.PATH=old;await rm(dir,{recursive:true,force:true})})
  process.env.PATH=dir+':'+old
  await writeFile(join(dir,'claude'),`#!/usr/bin/env node
for(const type of ['thinking_delta','text_delta']){
 console.log(JSON.stringify({type:'stream_event',event:{delta:{type,text:type==='text_delta'?'Yanıt':'gizli'}}}))
}
console.log(JSON.stringify({result:'Yanıt',usage:{output_tokens:3}}))`,{mode:0o755})
  await writeFile(join(dir,'codex'),`#!/usr/bin/env node
const send=e=>console.log(JSON.stringify(e))
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const {id}=JSON.parse(line)
 if(id===1)send({id,result:{}})
 if(id===2)send({id,result:{thread:{id:'example'}}})
 if(id===3){
  for(const delta of ['Ya','nıt'])send({method:'item/agentMessage/delta',params:{itemId:'one',delta}})
  send({method:'item/completed',params:{item:{type:'agentMessage',text:'Yanıt'}}})
  send({method:'thread/tokenUsage/updated',params:{tokenUsage:{total:{totalTokens:3}}}})
  send({method:'turn/completed',params:{turn:{status:'completed'}}})
 }
})`,{mode:0o755})
  for(const agent of ['Codex','Claude']){
    let visible=''
    const r=await invoke(agent,'','örnek',AbortSignal.timeout(5000),null,d=>visible+=d)
    assert.equal(visible,'Yanıt')
    assert.equal(r.text,visible)
    assert.equal(r.tokens,3)
  }
})
