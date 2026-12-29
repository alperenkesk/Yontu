import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,writeFile,rm,readFile,copyFile,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

test('İki sunucu ayrı adres açar ve yalnız kendi kaynağından istek alır', {timeout:15000}, async t=>{
  const dir=await mkdtemp(join(tmpdir(),'yontu-start-'))
  const children=[]
  t.after(async()=>{
    for(const child of children)child.kill()
    await rm(dir,{force:true,recursive:true})
  })
  await mkdir(join(dir,'web'))
  for(const file of ['server.js','engine.js','sessions.js','package.json','web/team.js']){
    await copyFile(new URL('../'+file,import.meta.url),join(dir,file))
  }
  for(const tool of ['open','xdg-open']){
    await writeFile(join(dir,tool),'#!/bin/sh\necho "$1" > "$MARK"\n',{mode:0o755})
  }
  async function launch(id){
    const mark=join(dir,id)
    const child=spawn(process.execPath,['server.js'],{cwd:dir,env:{PATH:dir,MARK:mark,YONTU_OPEN:'1'}})
    children.push(child)
    for(let i=0;i<100;i++){
      const url=await readFile(mark,'utf8').catch(()=>'')
      if(url)return new URL(url.trim()).origin
      if(child.exitCode!==null)break
      await delay(50)
    }
    assert.fail('Sunucu tarayıcı adresi üretmedi')
  }
  const a=await launch('a'),b=await launch('b')
  assert.notEqual(a,b)
  assert.equal(new URL(b).hostname,'127.0.0.1')
  const check=origin=>fetch(b+'/connections',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'})
  assert.equal((await check(a)).status,403)
  assert.deepEqual(await (await check(b)).json(),['Bulunamadı','Bulunamadı'])
})
