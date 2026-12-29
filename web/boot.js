const $=id=>document.getElementById(id)
const demo=new URLSearchParams(location.search).get('demo')==='1'
if(demo){
  document.body.classList.add('demo')
  document.querySelector('header').replaceChildren(document.querySelector('h1'),'Demo · Örnek ekip')
  $('work').innerHTML=`<article class="tutorial"><h2>Ofisi keşfet</h2>
  <p>Örnek ekiplerle dene. Gerçek hesaplara bağlanılmaz ve mesaj gönderilmez.</p>
  <label>Ekip büyüklüğü <select id="count"><option>2</option><option selected>5</option><option>8</option></select></label>
  <select id="mode" hidden></select>
  <button id="meet">Toplantıya çağır</button>
  <p>Bir isme tıklayarak odasına yaklaş. Genel görünüme dönmek için Ortala’yı seç.</p>
  <h3>Gerçek ajanlarla çalış</h3><p>Proje klasöründe Terminal’i açıp <code>sh start.sh</code> çalıştır. Terminal’de gösterilen adresi aç ve kurulum adımlarını izle.</p></article>`
  const names=['Codex','Claude','Editör','Analist','Tasarımcı','Denetçi','Yazar','Planlayıcı']
  const bar=document.querySelector('.roster')
  const state=$('scene').dataset
  function meeting(on){
    state.active=on?names[0]:''
    $('meet').textContent=on?'Masalara dön':'Toplantıya çağır'
    $('reset').click()
  }
  function team(){
    meeting(false)
    const list=names.slice(0,Number($('count').value))
    state.lineup=JSON.stringify(list)
    $('mode').replaceChildren(...list.map(n=>new Option(n)))
    bar.replaceChildren(...list.map(n=>{
      const b=document.createElement('button')
      b.textContent=n
      b.onclick=()=>{$('mode').value=n;$('mode').dispatchEvent(new Event('change'))}
      return b
    }))
  }
  $('meet').onclick=()=>meeting(!state.active)
  $('count').onchange=team
  team()
  await import('./stage.js')
  state.demo='true'
}else{
  const {setConnections}=await import('./app.js')
  const btn=document.createElement('button')
  btn.id='connections'
  btn.textContent='Bağlantılar'
  $('settings').before(btn)
  const panel=document.createElement('dialog')
  panel.className='tutorial'
  const key='yontu.welcome.v1'
  let first=true
  try{first=!localStorage.getItem(key)}catch{}
  panel.classList.add('setup')
  panel.setAttribute('aria-labelledby','setupTitle')
  panel.innerHTML=`<div class="top"><strong>Yontu · Bağlantılar</strong><button id="later">Kapat ×</button></div>
  <h2 id="setupTitle"></h2>
  <p>Başlamak için tek hesap yeterli. Yontu bu bilgisayardaki oturumları kullanır. Şifreni veya API anahtarını buraya yazma.</p>
  <div id="providers"></div>
  <p id="setupHint" role="status"></p>
  <div class="row"><button id="checkLogin">Tekrar kontrol et</button><button id="enterOffice" disabled>Ofise geç</button></div>
  <a href="/?demo=1" target="_blank" rel="noopener">Hesapsız demoyu dene ↗</a>`
  document.body.append(panel)
  const tools=[
    ['Codex','cx','codex login','https://developers.openai.com/codex/cli/'],
    ['Claude','cl','claude auth login','https://code.claude.com/docs/en/quickstart']
  ]
  for(const [name,id,command,url] of tools){
    const card=document.createElement('section')
    card.innerHTML=`<h3>${name==='Claude'?'Claude Code':name} <span id="${id}"></span></h3>
    <details><summary>Nasıl bağlarım?</summary>
    <p>1. <a href="${url}" target="_blank" rel="noopener">${name} kurulumunu aç ↗</a> ve kurulumu tamamla.</p>
    <p>2. Yeni bir Terminal penceresi aç. Bu komutu yapıştırıp Enter’a bas.</p>
    <code>${command}</code> <button>Kopyala</button>
    <p>3. Tarayıcıda giriş yapıp burada <b>Tekrar kontrol et</b> düğmesine bas.</p></details>`
    const copy=card.querySelector('button')
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(command);copy.textContent='Kopyalandı'}
      catch{copy.textContent='Komutu elle kopyala'}
    }
    $('providers').append(card)
  }
  let checking=false
  async function check(){
    if(checking)return
    checking=true
    $('enterOffice').disabled=$('checkLogin').disabled=true
    $('setupHint').textContent='Oturumlar kontrol ediliyor…'
    for(const [,id] of tools)$(id).textContent='Kontrol ediliyor…'
    try{
      const r=await fetch('/connections',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(9500)})
      if(!r.ok)throw Error()
      const states=await r.json()
      const online=[]
      tools.forEach(([name,id],i)=>{
        const ok=states[i]==='Oturum açık'
        if(ok)online.push(name)
        const label=$(id)
        label.textContent=states[i]
        label.dataset.ready=String(ok)
        const details=label.closest('section').querySelector('details')
        details.open=false
        details.hidden=ok
      })
      const team=setConnections(online)
      $('enterOffice').disabled=!online.length
      $('enterOffice').textContent=team.length===1?team[0]+' ile başla':team.length?'Ofise geç':'Ajanları düzenle'
      $('setupHint').textContent=!online.length?'Bir araç seç ve “Nasıl bağlarım?” adımlarını izle. Yeni kurulan araç bulunamazsa Yontu’yu yeniden başlat.':
        !team.length?'Bağlı hesap için etkin bir ajan oluştur veya mevcut ajanı etkinleştir.':
        (team.length===1?team[0]+' hazır.':'Ekibin hazır. Mesajda önce çağırdığın ajan başlar.')+' İlk deneme için “Örnek görev yaz” düğmesini kullan.'
      if(!online.length&&!document.querySelector('dialog[open]'))openPanel()
    }catch{
      $('setupHint').textContent='Bağlantı kontrolü tamamlanamadı. Terminal penceresinin açık olduğunu doğrula ve tekrar dene.'
      for(const [,id] of tools)$(id).textContent='Kontrol edilemedi'
    }finally{checking=false;$('checkLogin').disabled=false}
  }
  function openPanel(){
    $('setupTitle').textContent=first?'Yontu’ya hoş geldin':'Hesaplarını yönet'
    panel.showModal()
  }
  $('later').onclick=()=>panel.close()
  $('enterOffice').onclick=()=>{
    first=false
    try{localStorage.setItem(key,'1')}catch{}
    panel.close()
    if(!document.querySelector('.roster button'))$('settings').click()
    else $('message').focus()
  }
  btn.onclick=()=>{openPanel();check()}
  $('checkLogin').onclick=check
  if(first)openPanel()
  check()
}
