export function layout(names){
  const office=[...names]
  const total=names.length+1
  const cols=total<=3?total:Math.ceil(total/2)
  office.splice(Math.floor(cols/2),0,null)
  const rows=Math.ceil(office.length/cols)
  const width=Math.max(3,cols)*6.6
  return {width,depth:rows*7+7+(rows-1)*1.8,rooms:office.map((name,i)=>{
    const row=Math.floor(i/cols),count=Math.min(cols,office.length-row*cols)
    return {name,x:(i%cols-(count-1)/2)*6.6,interior:row>0,z:row*8.8-rows*3.5-(rows-1)*.9}
  })}
}
