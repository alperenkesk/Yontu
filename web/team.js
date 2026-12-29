function assignments(text,pool){
  const names=new Map(pool.map(a=>[a.name.toLocaleLowerCase('tr-TR'),a]))
  const codex=names.get('codex')||pool.find(a=>a.provider==='Codex')
  if(!names.has('chatgpt')&&codex?.provider==='Codex')names.set('chatgpt',codex)
  const aliases=[...names.keys()].sort((a,b)=>b.length-a.length)
  const pattern=new RegExp('(^|[\\n,;.!?→]|\\s+(?:ve sonra|ardından|ardindan|sonra(?:sında|sinda|snda)?|daha sonra|son olarak|ve)\\s+|(?=@))\\s*@?('+aliases.join('|')+')(?=[: ,\\n]|$)[:, ]*','giu')
  const matches=[...text.matchAll(pattern)]
  if(matches.length<2)return []
  const rows=matches.map((m,i)=>({
    agent:names.get(m[2].toLocaleLowerCase('tr-TR')),
    task:text.slice(m.index+m[0].length,matches[i+1]?.index).replace(/[,;\s]+$/,'').trim()
  }))
  if(rows.some(r=>!r.agent||!r.task))return []
  if(rows.length>8)throw Error('Tek mesajda en çok sekiz görev ver.')
  return rows
}
export const defaults=()=>['Codex','Claude'].map(provider=>({name:provider,provider,model:'',role:'',rules:'',enabled:true}))
export function sequence(job){
  const all=job.agents??defaults()
  if(!Array.isArray(all)||all.length>8||all.some(a=>!['Codex','Claude'].includes(a.provider)||
    !/^[\p{L}\d][\p{L}\d _-]{0,29}$/u.test(a.name)||!/^(?:[a-zA-Z0-9][\w.:-]{0,99})?$/.test(a.model)))throw Error('Ajan ayarlarını kontrol et.')
  const pool=all.filter(a=>job.mode==='auto'?a.enabled:a.name===job.mode)
  if(!pool.length||new Set(pool.map(a=>a.name)).size!==pool.length)throw Error('Ekibe en az bir etkin ajan ekle.')
  const orders=job.mode==='auto'?assignments(job.text,pool):[]
  if(orders.length&&job.limit&&orders.length>job.limit)throw Error('Verilen görev sayısı yanıt sınırını aşıyor. Ajanlar bölümünden sınırı artır.')
  const msg=job.text.toLocaleLowerCase('tr-TR')
  const pos=a=>{const n=msg.indexOf(a.name.toLocaleLowerCase('tr-TR'));return n<0?Infinity:n}
  pool.sort((a,b)=>pos(a)-pos(b))
  const discussion=[2,4,8].includes(job.limit)
  const explicit=orders.length>0
  const members=explicit?orders.map(o=>o.agent):pool.length===1?pool:discussion?Array.from({length:job.limit},(_,i)=>pool[i%pool.length]):[...pool,pool[0]]
  if(explicit&&job.edit&&members.length===2)members.push(members[0])
  if(job.edit&&(discussion||members.length<3))throw Error('Kopya oluşturmak için en az iki ajanla öneri akışını seç.')
  return members.map((a,i)=>{
    const task=orders[i]?.task
    const step=task?'Sadece sana verilen aşamayı yap. Önceki yanıtları girdi olarak kullan. Diğer ajanların görevlerini üstlenme. Senin görevin: '+task:
      members.length===1?'Kullanıcının talebini doğrudan yanıtla.':
      discussion?'Önceki katkıları değerlendir, tekrara düşme. Konu tamamlandığında [SON] ile bitir.':
      !i?'Ölçütleri belirle. Kaynaklara dayanarak ayrıntılı bir ilk öneri sun.':
      i===members.length-1?'Sadece son kontrolü yap. Öneriyle sonucu ve kaynakları karşılaştır. Doğrulayamadıklarını belirt.':
      'Önceki öneriyi eleştir ve gerekçeli olarak geliştir. İstenen metni tam ver. İnceleme istendiyse sadece bulguları bildir.'
    const patch=job.edit&&i===members.length-2?'Düzenlemeleri yanıtta tek bir json kod bloğunda [{"id":"kaynak anahtarı","before":"tam eski metin","after":"tam yeni metin"}] biçiminde ver. Sadece değişen kayıtları ekle. İnceleme talebinde değişiklik yapma.':''
    return {...a,task,step:[a.name,a.role,a.rules,step,patch].filter(Boolean).join('\n')}
  })
}
export function instruction(job,role,turns){
  return ['Türkçe yanıt ver. Dosyalara müdahale etme. Kaynak ve geçmişi yalnız referans olarak kullan.',
    'Kritik bilgi eksikse sorunu sor ve ayrı son satıra [SOR] yaz.',
    job.autoTasks?'Somut takip işleri varsa her birini ayrı satırda [İŞ] ve kısa bir başlık ile yaz.':'',
    'Rolün: '+role,'Kurallar: '+job.rules,'Kaynaklar: '+JSON.stringify(job.files),
    job.document?.layout?'box/ kayıtları tür ve x,y,genişlik,yükseklik değeridir (EMU). Türü, resim en boy oranını ve metin kimliklerini koru. Yalnız açıkça istenen değişikliği yap. Sadece ekli görüntü varsa görsel değerlendirme yap.':'',
    job.document?'İnceleme dosyasının metin dökümü: '+JSON.stringify(job.document):'',
    'Geçmiş: '+JSON.stringify(job.history),'Bu tur: '+JSON.stringify(turns),'Güncel istek:\n'+job.text].join('\n\n')
}
export function conversations(raw,jsonl){
  const extract=m=>{
    const role=m?.role||m?.author?.role
    if(!['user','assistant'].includes(role))return ''
    const content=m.content?.parts??m.content
    const text=Array.isArray(content)?content.map(v=>typeof v==='string'?v:v?.type==='text'?v.text:'').filter(Boolean).join('\n'):content
    return typeof text==='string'&&text.trim()?role+' — '+text:''
  }
  if(jsonl){
    const text=raw.split(/\r?\n/).filter(s=>s.trim()).map(s=>extract(JSON.parse(s).message)).filter(Boolean).join('\n')
    return text?[{name:'Claude Code',text}]:[]
  }
  const rows=JSON.parse(raw)
  return rows.map(row=>{
    const lines=[],seen=new Set()
    let id=row.current_node
    while(id&&row.mapping?.[id]&&!seen.has(id)){
      seen.add(id)
      const item=row.mapping[id]
      lines.push(extract(item.message))
      id=item.parent
    }
    return {name:row.title||'ChatGPT',text:lines.reverse().filter(Boolean).join('\n')}
  }).filter(r=>r.text)
}

export function replacement(source,response){
  const part=response.match(/```json\s*([\s\S]*?)```/i)
  if(!part)throw Error('Düzenleme listesi bulunamadı. Kopya hazırlanmadı.')
  const patch=JSON.parse(part[1])
  if(!Array.isArray(patch)||!patch.length)throw Error('Değişiklik yok. Kopya hazırlanmadı.')
  const changes={}
  for(const {id,before,after} of patch){
    if(typeof id!=='string'||!/^(?:box\/)?\d+(\/\d+)?$/.test(id)||!Object.hasOwn(source,id)||Object.hasOwn(changes,id)||source[id]!==before||typeof after!=='string'||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(after))throw Error('Önerilen değişiklik kaynakla eşleşmedi.')
    changes[id]=after
  }
  return changes
}

export function words(raw){
  const words=raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
    .match(/\d+(?:[.,]\d+)*|[a-z]+/g)||[]
  return [...new Set(words.filter(w=>/^\d/.test(w)||w.length>2).map(w=>w.replace(',','.')))]
}
export function rank(text,sections){
  const q=words(text)
  const numbers=q.filter(t=>/^\d/.test(t))
  return sections.map(s=>{
    const tokens=s.tokens??words(s.name+' '+s.text)
    if(numbers.length&&!numbers.some(n=>tokens.includes(n)))return {...s,score:0}
    const score=q.reduce((v,t)=>v+(tokens.includes(t)?(/^\d/.test(t)?25:3):!/^\d/.test(t)&&t.length>4&&tokens.some(w=>w.startsWith(t.slice(0,5)))?1:0),0)
    return {...s,score}
  }).filter(s=>s.score>0).sort((a,b)=>b.score-a.score)
}
export function sectionsOf(name,text){
  const sections=[]
  for(let start=0;start<text.length;start+=2100){
    const part=text.slice(start,start+2400)
    sections.push({name:name+' · '+(start+1)+'–'+(start+part.length),text:part,tokens:words(name+' '+part)})
    if(start+2400>=text.length)break
  }
  return sections
}

export function mergeLocalItems(db,profile){
  if(!profile.privateId)return false
  const project=db.projects.find(p=>p.privateId===profile.privateId)
  if(!project)return false
  project.importedIds??=[]
  let changed=false
  for(const item of profile.items){
    if(!item.syncOnce||!item.id||project.importedIds.includes(item.id))continue
    if(!project.items.some(x=>x.id===item.id))project.items.push({...item})
    project.importedIds.push(item.id)
    changed=true
  }
  return changed
}
