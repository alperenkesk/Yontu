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
