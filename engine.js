import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

import {replacement,sequence,instruction as prompt} from './web/team.js'
export {prompt}
export const plan=job=>sequence(job).map(a=>[a.name,a.step])

export function decode(agent,raw) {
  let limit,text='',tokens=0,reported=false
  for(const line of raw.trim().split('\n')){
    const e=JSON.parse(line)
    if(e.is_error||e.type==='turn.failed')throw Error('Model işlemi tamamlayamadı.')
    if(agent==='Claude'){
      if(e.type==='rate_limit_event'&&e.rate_limit_info){
        const info=e.rate_limit_info
        limit={kind:info.rateLimitType,status:info.status,reset:info.resetsAt}
        if(Number.isFinite(info.utilization)&&info.utilization>=0&&info.utilization<=1)limit.left=Math.round(100-100*info.utilization)
      }
      if(typeof e.result==='string')text=e.result
    }
    else if(e.type==='item.completed'&&e.item?.type==='agent_message')text=e.item.text
    if(e.usage){
      for(const k of ['input_tokens','output_tokens','cache_creation_input_tokens','cache_read_input_tokens']){
        if(Number.isFinite(e.usage[k])){tokens+=e.usage[k];reported=true}
      }
    }
  }
  if(typeof text!=='string'||!text.trim())throw Error('Metin yanıtı alınamadı.')
  return {...(limit?{limit}:{}),text:text.trim(),tokens:reported?tokens:null}
}

export async function invoke(agent,model,input,signal,slide,emit){
  const cwd=await mkdtemp(join(tmpdir(),'yontu-'))
  try{
    signal.throwIfAborted()
    if(emit&&agent==='Codex'&&!slide){
      const result=await streamCodex(cwd,model,input,signal,emit)
      if(result)return result
      signal.throwIfAborted()
    }
    const args=agent==='Claude'
      ?['-p','--no-session-persistence','--strict-mcp-config','--tools','','--verbose','--output-format','stream-json']
      :['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--json']
    if(slide){
      const bytes=await new Promise((resolve,reject)=>{
        const child=spawn('python3',[fileURLToPath(new URL('slides.py',import.meta.url))],{signal,timeout:70000,stdio:['pipe','pipe','ignore']})
        const chunks=[]
        child.on('error',reject)
        child.stdout.on('data',c=>chunks.push(c))
        child.stdin.on('error',()=>{})
        child.stdin.end(JSON.stringify({...slide,preview:true}))
        child.on('close',code=>code===0?resolve(Buffer.concat(chunks)):reject(Error('Slayt çizilemedi. Sayfa numarasını, LibreOffice ve pdftoppm kurulumunu kontrol et.')))
      })
      await writeFile(join(cwd,'slide.png'),bytes)
      signal.throwIfAborted()
      args.push('--image',join(cwd,'slide.png'))
    }
    if(emit&&agent==='Claude')args.push('--include-partial-messages')
    if(model) args.push('--model',model)
    if(agent==='Codex')args.push('-')
    return await new Promise((resolve,reject)=>{
      const child=spawn(agent.toLowerCase(),args,{cwd,detached:true,stdio:['pipe','pipe','ignore']})
      let pending='',out='',overflow=false
      const stop=()=>{try{process.kill(-child.pid,'SIGKILL')}catch{}}
      signal.addEventListener('abort',stop,{once:true})
      child.stdin.on('error',()=>{})
      child.stdin.end(input)
      child.stdout.setEncoding('utf8').on('data',s=>{
        if(emit&&agent==='Claude'){
          pending+=s
          const rows=pending.split('\n');pending=rows.pop()
          for(const line of rows){
            let e
            try{e=JSON.parse(line)}catch{continue}
            if(e.type==='stream_event'&&e.event?.delta?.type==='text_delta')emit(e.event.delta.text)
          }
        }
        out+=s
        if(out.length>12000000){overflow=true;stop()}
      })
      child.on('error',()=>reject(Error(agent+' komutu çalıştırılamadı. Kurulumu kontrol et.')))
      child.on('close',code=>{
        signal.removeEventListener('abort',stop)
        try{
          signal.throwIfAborted()
          if(overflow)throw Error('Model çıktısı 12 milyon karakteri geçti.')
          if(code!==0) throw Error(agent+' durdu. Oturumunu, model seçimini ve giriş boyutunu kontrol et.')
          resolve(decode(agent,out))
        }catch(e){reject(e)}
      })
    })
  }finally{await rm(cwd,{recursive:true,force:true})}
}

export async function run(job,signal,send,execute=invoke,gate=async()=>{},notes=[]){
  const turns=[]
  const steps=sequence(job)
  let changes
  const planned=steps.length
  const editor=steps[planned-2],reviewer=steps[planned-1]
  let editedAt=0,revisions=0
  const choose=(provider,preferred)=>[preferred,...steps,...(job.agents||[]).filter(a=>a.enabled)].find(a=>a?.provider===provider)
  function followup(provider,preferred,kind,task){
    const a=choose(provider,preferred)
    if(!a)throw Error(provider+' etkin değil. Kopyayı güncellemek için ajanı etkinleştir.')
    return {...a,kind,step:[a.name,a.role,a.rules,task].filter(Boolean).join('\n')}
  }
  const check=()=>followup('Codex',reviewer,'check','Güncel kopyayı kullanıcının en son taleplerine göre denetle.')
  const revise=()=>followup('Claude',editor,'revise','Son ek istekleri uygula. En son dosya dökümünü esas al. Önceki geçerli düzeltmeleri koru. Yalnız değişen kayıtları tek bir json kod bloğunda [{"id":"anahtar","before":"güncel tam metin","after":"yeni tam metin"}] olarak döndür. Dosyayı doğrudan yazma.')
  for(const profile of steps){
    await gate()
    const {name:agent,step:role,provider,model}=profile
    signal.throwIfAborted()
    const slide=job.visual&&provider==='Codex'?{...job.visual,changes,layout:job.document?.layout}:undefined
    const seen=notes.length
    const extra=seen?'\nKullanıcının sonradan eklediği bilgiler (sırayla dikkate al):\n'+notes.join('\n'):''
    const reviewing=job.edit&&(profile.kind==='check'||turns.length===planned-1)
    const verify=reviewing&&(seen>editedAt||profile.kind==='check')
    if(verify&&provider!=='Codex'){steps.push(check());continue}
    const decision=verify?'\nSonradan gelen istekler ilk talebin çelişen kısımlarını geçersiz kılar. Geçerli içerik yalnızca inceleme dosyasındaki en son parts alanıdır. Kısa gerekçe ver. Son satırda tam olarak bir karar belirt: Dosyada değişiklik gerekiyorsa [REVIZE], mevcut dosya uygunsa veya yalnız açıklama isteniyorsa [UYGUN], kullanıcı kararı gerekiyorsa [SOR]. Düzenlemeyi Claude yapacak.':''
    const input=prompt(job,role,turns)+extra+decision+(slide?'\nEkte sunumun '+slide.page+'. sayfasının '+(changes?'düzeltilmiş':'özgün')+' görüntüsü var. Okunabilirlik, taşma ve hizalamayı görüntüden kontrol et.':'')
    send({agent,provider,phase:turns.length,input,noteCount:seen,action:profile.kind||(verify?'check':undefined)})
    const result=await execute(provider,model||job.models[provider],input,signal,slide,job.edit?undefined:(delta,reset)=>send({agent,delta,reset}))
    signal.throwIfAborted()
    const verdict=verify?result.text.trim().match(/(?:^|\n)\[(REVIZE|UYGUN|SOR)\]$/)?.[1]:null
    const end=result.text.match(/(?:^|\n)\[(SOR|SON)\]$/)?.[1]
    const text=(verdict&&verdict!=='SOR'?result.text.replace(/\[(REVIZE|UYGUN)\]$/,''):result.text).replace(/(?:^|\n)\[(SOR|SON)\]$/,'').trim()
    if(!text&&!verdict)throw Error('Yanıt boş.')
    turns.push({agent,text:text||verdict})
    send({agent,provider,text:text||verdict,tokens:result.tokens,limit:result.limit,waiting:end==="SOR"})
    if(job.edit&&(turns.length===planned-1||profile.kind==='revise')&&end!=='SOR'){
      const patch=replacement(job.document.parts,text)
      changes={...changes,...patch}
      editedAt=seen
      job={...job,document:{...job.document,parts:{...job.document.parts,...changes},version:'Değişiklikler uygulandı. Önceki turdaki önerilerle karşılaştır.'}}
    }
    if(reviewing&&notes.length>seen){
      steps.push(check())
      continue
    }
    if(verify){
      if(verdict==='SOR')break
      if(verdict==='REVIZE'){
        if(revisions>=2)throw Error('İki ek düzenlemeden sonra kontrol geçmedi. Yeni kopya sunulmadı.')
        revisions++
        steps.push(revise(),check())
        continue
      }
      if(verdict!=='UYGUN')throw Error('Codex son kararını doğrulayamadı. Kopya sunulmadı.')
    }
    if(notes.length>seen){
      if(turns.length===steps.length)steps.push({...profile,step:[profile.name,profile.role,profile.rules,'Ek bilgiye göre son yanıtını güncelle. Önceki çalışmayı tekrarlama. Dosyaya yeni bir değişiklik uygulandığını iddia etme.'].filter(Boolean).join('\n')})
      continue
    }
    if(changes&&turns.length===steps.length&&end!=='SOR')send({changes})
    if(end==='SOR'||(end==='SON'&&!profile.task&&turns.length>=2&&(!job.agents||job.limit)))break
  }
}

export function limitsOf(data){
  return [data?.primary,data?.secondary].filter(w=>Number.isFinite(w?.usedPercent)).map(w=>({
    left:Math.max(0,Math.min(100,100-w.usedPercent)),minutes:w.windowDurationMins,reset:w.resetsAt
  }))
}

export function codexLimits(models=false){
  return new Promise(resolve=>{
    const proc=spawn('codex',['app-server'],{stdio:['pipe','pipe','ignore']})
    const timeout=setTimeout(()=>finish([]),9000)
    function finish(data){
      clearTimeout(timeout)
      proc.kill()
      resolve(data)
    }
    function send(obj){proc.stdin.write(JSON.stringify(obj)+'\n')}
    proc.on('error',()=>finish([]))
    proc.on('exit',()=>{clearTimeout(timeout);resolve([])})
    proc.stdin.on('error',()=>finish([]))
    let buffer=''
    proc.stdout.setEncoding('utf8').on('data',s=>{
      buffer+=s
      const rows=buffer.split('\n');buffer=rows.pop()
      for(const row of rows){
        let e
        try{e=JSON.parse(row)}catch{continue}
        if(e.id===1&&e.result){
          send({method:'initialized'})
          send(models?{id:2,method:'model/list',params:{limit:150}}:{id:2,method:'account/rateLimits/read',params:null})
        }
        if(e.id===2)finish(models?(e.result?.data||[]).map(m=>m.model||m.id).filter(Boolean):limitsOf(e.result?.rateLimits))
      }
    })
    send({id:1,method:'initialize',params:{clientInfo:{name:'yontu',title:'Yontu',version:'0.2.0'}}})
  })
}

export function claudeModels(){
  return new Promise(resolve=>{
    const cli=spawn('claude',['-p','--verbose','--input-format','stream-json','--output-format','stream-json','--tools','','--strict-mcp-config','--no-session-persistence'],{timeout:11000,cwd:tmpdir(),stdio:['pipe','pipe','ignore']})
    cli.on('error',()=>resolve([]))
    cli.stdin.on('error',()=>{})
    let data=''
    cli.stdout.setEncoding('utf8').on('data',chunk=>data+=chunk)
    cli.on('close',()=>{
      for(const line of data.split('\n')){
        try{
          const event=JSON.parse(line)
          const options=event.response?.response?.models
          if(Array.isArray(options))return resolve(options.map(o=>o.value).filter(Boolean))
        }catch{}
      }
      resolve([])
    })
    cli.stdin.end(JSON.stringify({type:'control_request',request_id:'catalog',request:{subtype:'initialize'}})+'\n')
  })
}

// Fall back to exec only if no turn was submitted.
function streamCodex(cwd,model,input,signal,emit){
 return new Promise((resolve,reject)=>{
  const proc=spawn('codex',['app-server'],{cwd,detached:true,stdio:['pipe','pipe','ignore']})
  let sent=false,closed=false,buf='',text='',tokens=null,lastId
  const timer=setTimeout(()=>finish(null),12000)
  const abort=()=>finish(null,signal.reason)
  function finish(value,error){
   if(closed)return
   closed=true
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   try{process.kill(-proc.pid,'SIGKILL')}catch{}
   if(error)reject(error)
   else if(sent&&!value)reject(Error('Codex yanıtı tamamlayamadı. Bağlantıyı, oturumu ve seçili modeli kontrol et.'))
   else resolve(value)
  }
  signal.addEventListener('abort',abort,{once:true})
  const write=obj=>proc.stdin.write(JSON.stringify(obj)+'\n')
  proc.stdin.on('error',()=>finish(null))
  proc.once('error',()=>finish(null))
  proc.once('close',()=>finish(null))
  proc.stdout.setEncoding('utf8').on('data',chunk=>{
   buf+=chunk
   const lines=buf.split('\n');buf=lines.pop()
   for(const line of lines){
    if(closed)return
    let e
    try{e=JSON.parse(line)}catch{continue}
    const p=e.params||{}
    if(e.error)return finish(null)
    if(e.method&&e.id!=null){write({id:e.id,error:{code:-32601,message:'Unsupported request'}});continue}
    if(e.id===1){
     write({method:'initialized'})
     write({id:2,method:'thread/start',params:{cwd,ephemeral:true,approvalPolicy:'never',sandbox:'read-only',...(model?{model}:{})}})
    }
    if(e.id===2&&e.result?.thread?.id){
     clearTimeout(timer);sent=true
     write({id:3,method:'turn/start',params:{threadId:e.result.thread.id,input:[{type:'text',text:input,text_elements:[]}]}})
    }
    if(e.method==='item/agentMessage/delta'&&typeof p.delta==='string'){
     emit(p.delta,lastId!==p.itemId);lastId=p.itemId
    }
    if(e.method==='item/completed'&&p.item?.type==='agentMessage')text=p.item.text
    if(e.method==='thread/tokenUsage/updated')tokens=p.tokenUsage?.total?.totalTokens??tokens
    if(e.method==='turn/completed')finish(p.turn.status==='completed'&&text?.trim()?{text:text.trim(),tokens}:null)
   }
  })
  write({id:1,method:'initialize',params:{clientInfo:{name:'yontu',title:'Yontu',version:'0.5.0'}}})
 })
}
