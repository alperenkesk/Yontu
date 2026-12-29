import test from 'node:test'
import assert from 'node:assert/strict'
import {run,plan,decode} from '../engine.js'
const job={mode:'auto',text:'Öneri ver',rules:'yalın anlat',files:[{name:'a.md',text:'4.2'}],history:[],models:{Codex:'x',Claude:'y'}}
test('sıra ve tek model',()=>{
  assert.deepEqual(plan(job).map(t=>t[0]),['Codex','Claude','Codex'])
  assert.equal(plan({...job,text:'Claude başlasın'})[0][0],'Claude')
  assert.equal(plan({...job,mode:'Claude'}).length,1)
})
test('tam içerik ve önceki raporlar',async()=>{
  const text='ü'.repeat(35000)+' son'
  let i=0
  await run({...job,text},new AbortController().signal,()=>{},async (agent,model,input)=>{
    assert.equal(model,job.models[agent])
    assert(input.endsWith(text))
    assert(input.includes('4.2')&&input.includes(job.rules))
    if(i)assert(input.includes('Yanıt '+i))
    return {text:'Yanıt '+(++i)}
  })
  assert.equal(i,3)
})
for(const [marker,n] of [['SOR',1],['SON',2]]){
  test(marker,async()=>{
    const answers=[]
    await run(job,new AbortController().signal,e=>{if(e.text)answers.push(e.text)},async()=>({text:'Özet\n['+marker+']'}))
    assert.deepEqual(answers,Array(n).fill('Özet'))
  })
}
test('durdurulduktan sonra yeni tur veya geç yanıt yok',async()=>{
  const c=new AbortController(),events=[]
  await assert.rejects(run(job,c.signal,e=>events.push(e),async()=>{c.abort();return {text:'geç'}}),{name:'AbortError'})
  assert.equal(events.length,1)
})
test('Codex önbelleği tekrar sayılmaz',()=>{
 const lines=[{type:'item.completed',item:{type:'agent_message',text:'a'}},{type:'turn.completed',usage:{input_tokens:120,cached_input_tokens:80,output_tokens:5}}]
 assert.deepEqual(decode('Codex',lines.map(o=>JSON.stringify(o)).join('\n')),{text:'a',tokens:125})
})
test('Claude kullanım çıktısı',()=>{
 assert.equal(decode('Claude',JSON.stringify({result:'a',usage:{input_tokens:10,cache_read_input_tokens:22,output_tokens:8}})).tokens,40)
 assert.throws(()=>decode('Claude','{"is_error":true}'))
})
