// Store only a browser-granted directory handle, never an absolute path.
export async function directory(key,handle){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('yontu.folders',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('links')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('links',handle===undefined?'readonly':'readwrite')
      const store=tx.objectStore('links')
      const req=handle===undefined?store.get(key):handle===null?store.delete(key):store.put(handle,key)
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
    })
  }finally{db.close()}
}
export async function scanFolder(root){
  const docs=[]
  async function scan(dir,prefix){
    for await(const [name,handle] of dir.entries()){
      if(/^\.|^(node_modules|venv|dist|build|__pycache__)$/i.test(name))continue
      if(handle.kind==='directory'){await scan(handle,prefix+name+'/');continue}
      if(!/\.(md|txt|csv|json|pptx)$/i.test(name))continue
      const file=await handle.getFile()
      Object.defineProperty(file,'webkitRelativePath',{value:prefix+name})
      docs.push(file)
    }
  }
  await scan(root,root.name+'/')
  return docs
}
