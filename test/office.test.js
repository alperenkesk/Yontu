import test from 'node:test'
import assert from 'node:assert/strict'
import {layout} from '../web/rooms.js'
for(let n=0;n<=8;n++)test(n+' ajan için bağımsız ofisler ve CEO',()=>{
 const names=Array.from({length:n},(_,i)=>'Ajan '+i)
 const {rooms,width,depth}=layout(names)
 assert.equal(rooms.length,n+1)
 assert.deepEqual(rooms.map(r=>r.name).filter(Boolean),names)
 for(const a of rooms){
  assert(Math.abs(a.x)+3.25<=width/2)
  assert(a.z+2.25<=depth/2-6.4)
  for(const b of rooms)if(a!==b)assert(Math.abs(a.x-b.x)>6.45||Math.abs(a.z-b.z)>6.5)
 }
})
test('Kalabalık ekiplerde CEO arka sırada ve iki sıra arasında geçiş alanı var',()=>{
 for(let count=3;count<=8;count++){
  const {rooms}=layout(Array.from({length:count},(_,i)=>String(i)))
  const rear=rooms.filter(r=>!r.interior)
  const front=rooms.filter(r=>r.interior)
  assert(rear.some(r=>r.name===null))
  assert(front[0].z-rear[0].z>=8.7)
  assert(Math.abs(rear.length-front.length)<=1)
 }
})
