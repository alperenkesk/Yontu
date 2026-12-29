import {describe} from './sessions.js'
import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {readdir,readFile} from 'node:fs/promises'
import {run,codexLimits,claudeModels} from './engine.js'
let host
const watcher=spawn('python3',[fileURLToPath(new URL('watch.py',import.meta.url)),fileURLToPath(new URL('../.yontu-local/',import.meta.url))],{stdio:'ignore'})
watcher.on('error',()=>{})
process.on('exit',()=>watcher.kill())
const assets={'/boot.js':'boot.js','/folders.js':'folders.js','/rooms.js':'rooms.js','/rounded.js':'rounded.js','/three.js':'three.js','/team.js':'team.js','/':'index.html','/app.js':'app.js','/stage.js':'stage.js','/style.css':'style.css'}
let active
const sessionFiles=new Map()
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  const fail=n=>{res.writeHead(n);res.end()}
  if(req.headers.host!==host)return fail(403)
  try{
    if(req.url==='/?demo=1')req.url='/'
    if(req.method==='GET'&&Object.hasOwn(assets,req.url)){
      const name=assets[req.url]
      res.setHeader('Content-Type',({'js':'text/javascript','html':'text/html','css':'text/css'})[name.split('.')[1]]+'; charset=utf-8')
      return res.end(await readFile(new URL('./web/'+name,import.meta.url)))
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return fail(403)
    if(req.url==='/connections'){
      const status=(tool,args)=>new Promise(resolve=>{
        const child=spawn(tool,args,{timeout:6000,stdio:'ignore',cwd:homedir()})
        child.once('error',e=>resolve(e.code==='ENOENT'?'Bulunamadı':'Kontrol edilemedi'))
        child.once('close',code=>resolve(code===0?'Oturum açık':code===null?'Kontrol edilemedi':'Girişi kontrol et'))
      })
      return res.end(JSON.stringify(await Promise.all([
        status('codex',['login','status']),status('claude',['auth','status'])
      ])))
    }
    if(req.url==='/note'){
      let text=''
      req.setEncoding('utf8')
      for await(const part of req){text+=part;if(text.length>24000000)return fail(413)}
      const note=JSON.parse(text).text
      if(typeof note!=='string'||!note.trim())return fail(400)
      if(!active?.note||active.signal.aborted||req.headers['x-work-id']!==active.id)return fail(409)
      active.note(note)
      return res.end('{}')
    }
    if(req.url==='/pause'){
      if(!active||req.headers['x-work-id']!==active.id)return fail(409)
      active.paused=!active.paused
      if(!active.paused)active.resume?.()
      return res.end(JSON.stringify({paused:active.paused}))
    }
    if(req.url==='/stop'){
      if(active && req.headers['x-work-id']===active.id){
        active.abort()
        await active.finished
      }
      return res.end('{}')
    }
    const local=fileURLToPath(new URL('../.yontu-local/',import.meta.url))
    if(req.url==='/sessions'){
      const dir=homedir()+'/.claude/projects'
      const list=[]
      for(const entry of await readdir(dir,{withFileTypes:true}).catch(()=>[])){
        if(!entry.isDirectory())continue
        for(const file of await readdir(dir+'/'+entry.name,{withFileTypes:true}).catch(()=>[])){
          if(file.isFile()&&file.name.endsWith('.jsonl'))list.push(dir+'/'+entry.name+'/'+file.name)
        }
      }
      const rows=[]
      for(const path of list){
        try{
          const data=await describe(path)
          const token=sessionFiles.get(path)||randomUUID()
          sessionFiles.set(path,token)
          rows.push({...data,token})
        }catch{}
      }
      return res.end(JSON.stringify(rows.sort((a,b)=>b.end-a.end)))
    }
    if(req.url==='/session'){
      const match=[...sessionFiles].find(([,token])=>token===req.headers['x-session'])
      if(!match)return fail(404)
      return res.end(await readFile(match[0]))
    }
    if(req.url==='/profile'){
      res.setHeader('Content-Type','application/json')
      return res.end(await readFile(local+'profile.json').catch(()=> 'null'))
    }
    if(req.url==='/recall'){
      let query=''
      req.setEncoding('utf8')
      for await(const s of req){query+=s;if(query.length>4000000)return fail(413)}
      const proc=spawn(local+'sem/bin/python',[fileURLToPath(new URL('recall.py',import.meta.url)),local,'search'],{timeout:30000,stdio:['pipe','pipe','ignore']})
      proc.stdin.on('error',()=>{})
      proc.stdin.end(query)
      const output=[]
      proc.stdout.on('data',b=>output.push(b))
      proc.on('error',()=>fail(500))
      proc.on('close',code=>{if(!res.writableEnded){if(code)fail(500);else res.end(Buffer.concat(output))}})
      return
    }
    if(req.url==='/limits')return res.end(JSON.stringify(await codexLimits()))
    if(req.url==='/claude-models')return res.end(JSON.stringify(await claudeModels()))
    if(req.url==='/models'){
      let ids=await codexLimits(true)
      if(ids.length)return res.end(JSON.stringify(ids))
      try{
        const data=JSON.parse(await readFile((process.env.CODEX_HOME||homedir()+'/.codex')+'/models_cache.json','utf8'))
        ids=data.models.filter(m=>m.visibility!=='hide').map(m=>m.slug).filter(Boolean)
      }catch{}
      return res.end(JSON.stringify(ids))
    }
    if(req.url==='/slides'){
      let raw=''
      req.setEncoding('utf8')
      for await(const s of req){raw+=s;if(raw.length>36000000)return fail(413)}
      const proc=spawn('python3',[fileURLToPath(new URL('./slides.py',import.meta.url))],{timeout:55000,stdio:['pipe','pipe','ignore']})
      proc.stdin.on('error',()=>{})
      proc.stdin.end(raw)
      const chunks=[]
      proc.stdout.on('data',b=>chunks.push(b))
      proc.on('error',()=>fail(500))
      proc.on('close',n=>{if(!res.writableEnded){if(n)fail(400);else res.end(Buffer.concat(chunks))}})
      return
    }
    if(req.url!=='/work')return fail(404)
    let body=''
    req.setEncoding('utf8')
    for await(const s of req){body+=s;if(body.length>24000000)return fail(413)}
    const job=JSON.parse(body)
    if(!job.text?.trim()||typeof job.mode!=='string'||
      !['Claude','Codex'].every(k=>typeof job.models[k]==='string'&&/^(?:[a-zA-Z0-9][\w.:-]{0,99})?$/.test(job.models[k])))return fail(400)
    if(active)return fail(409)
    const ctl=active=new AbortController()
    ctl.id=req.headers['x-work-id']
    let finish
    ctl.finished=new Promise(r=>finish=r)
    res.on('close',()=>ctl.abort())
    const timer=setTimeout(()=>ctl.abort(),600000)
    res.writeHead(200,{'Content-Type':'application/x-ndjson'})
    const emit=e=>res.write(JSON.stringify(e)+'\n')
    ctl.signal.addEventListener('abort',()=>ctl.resume?.())
    const gate=async()=>{
      if(ctl.paused&&!ctl.signal.aborted){
        emit({paused:true})
        await new Promise(resolve=>ctl.resume=resolve)
      }
    }
    const notes=[]
    ctl.note=text=>{notes.push(text);emit({note:text})}
    try{await run(job,ctl.signal,emit,undefined,gate,notes);emit({done:true})}
    catch(e){emit({error:ctl.signal.aborted?'Durduruldu':e instanceof SyntaxError?'Model çıktısı okunamadı.':e.message})}
    finally{clearTimeout(timer);active=null;finish();res.end()}
  }catch{fail(400)}
})
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{watcher.kill();active?.abort();server.close()})
let port=19842
server.on('error',err=>{
  if(err.code!=='EADDRINUSE'||!port)throw err
  port=port<19862?port+1:0
  server.listen(port,'127.0.0.1')
})
server.once('listening',()=>{
  const actual=server.address().port
  host='127.0.0.1:'+actual
  const url='http://'+host+'/'
  if(actual!==19842)console.log('Varsayılan adres kullanımda. Diğer oturum açık kaldı. Her adresin tarayıcı hafızası ayrıdır.')
  console.log('Yontu hazır · '+url+'\nBu pencereyi açık tut. Kapatmak için Ctrl+C kullan.')
  if(process.env.YONTU_OPEN==='1'){
    const browser=spawn(process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore'})
    const manual=()=>console.log('Tarayıcı açılmazsa yukarıdaki adresi aç.')
    browser.once('error',manual)
    browser.once('exit',code=>{if(code)manual()})
    browser.unref()
  }
})
server.listen(port,'127.0.0.1')
