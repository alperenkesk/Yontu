import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scanFolder} from '../web/folders.js'
const dir=(name,items)=>({kind:'directory',name,entries:async function*(){for(const [k,v] of Object.entries(items))yield [k,v]}})
const file={kind:'file',getFile:async()=>new File(['örnek'],'test.md')}
test('klasör seçimi alt dizinleri korur, gizli ve derlenmiş dosyaları dışarıda tutar',async()=>{
 const docs=await scanFolder(dir('Deneme',{'Ders':dir('Ders',{'test.md':file}),'.gizli.md':file,'node_modules':dir('',{'test.md':file}),'video.mp4':file}))
 assert.deepEqual(docs.map(d=>d.webkitRelativePath),['Deneme/Ders/test.md'])
})
