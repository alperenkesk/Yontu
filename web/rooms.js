export function layout(names){
  const office=[...names]
  office.splice(Math.floor(names.length/2),0,null)
  const cols=office.length<=3?office.length:Math.ceil(office.length/2)
  const rows=Math.ceil(office.length/cols)
  const width=Math.max(3,cols)*6.6
  return {width,depth:rows*7+7,rooms:office.map((name,i)=>{
    const row=Math.floor(i/cols),count=Math.min(cols,office.length-row*cols)
    return {name,x:(i%cols-(count-1)/2)*6.6,z:row*7-rows*3.5}
  })}
}
