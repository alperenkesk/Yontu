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
  <h3>Gerçek ajanlarla çalış</h3><p>Proje klasöründe Terminal’i açıp <code>sh start.sh</code> çalıştır. Ardından <a href="http://127.0.0.1:19842/">yerel ofise geç</a> ve Bağlantılar’ı aç.</p></article>`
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
  await import('./app.js')
  const btn=document.createElement('button')
  btn.id='connections'
  btn.textContent='Bağlantılar'
  $('settings').before(btn)
  const panel=document.createElement('dialog')
  panel.className='tutorial'
  panel.innerHTML=`<form method="dialog"><button>Kapat</button></form><h2>Hesapları bağla</h2>
  <p>Yontu bilgisayarındaki oturumları kullanır. Şifreni veya anahtarını sohbete yazma. Bir araç yeterli.</p>
  <h3>Codex · <span id="cx"></span></h3>
  <a href="https://developers.openai.com/codex/cli/" target="_blank" rel="noopener">Codex’i kur</a>
  <p>Terminal’de <code>codex login</code> çalıştır ve tarayıcıda giriş yap.</p>
  <h3>Claude Code · <span id="cl"></span></h3>
  <a href="https://code.claude.com/docs/en/quickstart" target="_blank" rel="noopener">Claude Code’u kur</a>
  <p>Terminal’de <code>claude auth login</code> çalıştır ve giriş yap.</p>
  <button id="checkLogin">Tekrar kontrol et</button>
  <p>Yeni kurduğun araç bulunamazsa Yontu’yu yeniden başlat. Tek hesapla çalışırken mesaj kutusundan o ajanı seç. İkisi de hazırsa Tüm ekip’i kullan.</p>`
  document.body.append(panel)
  async function check(){
    $('cx').textContent=$('cl').textContent='Kontrol ediliyor…'
    try{
      const r=await fetch('/connections',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
      const [cx,cl]=await r.json()
      $('cx').textContent=cx
      $('cl').textContent=cl
    }catch{$('cx').textContent=$('cl').textContent='Sunucuya ulaşılamadı'}
  }
  btn.onclick=()=>{panel.showModal();check()}
  $('checkLogin').onclick=check
}
