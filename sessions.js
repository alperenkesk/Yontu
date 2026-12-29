import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {createInterface} from 'node:readline'
import {basename,dirname} from 'node:path'
const cache=new Map()
export async function describe(file){
 const info=await stat(file)
 const stamp=info.size+'-'+info.mtimeMs
 if(cache.get(file)?.stamp===stamp)return cache.get(file)
 const row={stamp,id:basename(file,'.jsonl'),folder:'',start:null,end:null,count:0}
 for await(const line of createInterface({input:createReadStream(file),crlfDelay:Infinity})){
   if(!line.includes('"user"'))continue
   let obj
   try{obj=JSON.parse(line)}catch{continue}
   const content=obj.message?.content
   if(obj.type!=='user'||obj.isMeta||!(typeof content==='string'||Array.isArray(content)&&content.some(c=>c.type==='text')))continue
   const t=Date.parse(obj.timestamp)
   if(!Number.isFinite(t))continue
   if(row.start===null||t<row.start){row.start=t;row.folder=obj.cwd||''}
   row.end=Math.max(row.end||0,t)
   row.count++
 }
 row.folder ||= basename(dirname(file))
 row.title=basename(row.folder)
 cache.set(file,row)
 return row
}
