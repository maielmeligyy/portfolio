export const types=['apartment','villa','duplex']
export const stages=['new','contacted','viewing','won','lost']
export const schemas={
  properties:['id','title','title_ar','area','area_ar','type','price','beds','sqm'],
  leads:['id','name','contact','property_id','budget','stage','notes']
}
export const inventory=[
['P01','Palm Courtyard','فناء النخيل','New Cairo','القاهرة الجديدة','apartment',4250000,3,155],
['P02','Dune House','بيت الكثبان','Sheikh Zayed','الشيخ زايد','villa',8650000,4,290],
['P03','Nile Terrace','شرفة النيل','Maadi','المعادي','duplex',5700000,3,208],
['P04','Juniper Place','دار العرعر','New Cairo','القاهرة الجديدة','apartment',3350000,2,118],
['P05','Garden Steps','درج الحديقة','Maadi','المعادي','apartment',3900000,3,145],
['P06','West Grove','بستان الغرب','Sheikh Zayed','الشيخ زايد','duplex',4950000,3,179],
['P07','Amber Court','ساحة العنبر','New Cairo','القاهرة الجديدة','villa',9900000,5,335],
['P08','Canal View','إطلالة القناة','Maadi','المعادي','apartment',2650000,1,88],
['P09','Olive Square','ساحة الزيتون','Sheikh Zayed','الشيخ زايد','apartment',4500000,3,164]
].map(row=>Object.fromEntries(schemas.properties.map((k,i)=>[k,row[i]])))
export function rank(items,{budget,beds,area,type,strict}){
  return items.map(p=>{
    const ok={price:p.price<=budget,beds:p.beds>=beds,area:!area||area===p.area,type:!type||type===p.type}
    const points={price:Math.max(0,Math.round(40*(1-Math.max(0,p.price/budget-1)*2))),
      beds:Math.round(25*Math.min(1,p.beds/Math.max(1,beds))),area:ok.area?20:0,type:ok.type?15:0}
    if(!beds)points.beds=25
    return {p,points,ok,score:Object.values(points).reduce((a,b)=>a+b,0)}
  }).filter(r=>!strict||Object.values(r.ok).every(Boolean))
    .sort((a,b)=>b.score-a.score||a.p.price-b.p.price||a.p.id.localeCompare(b.p.id))
}
function fail(code,line){throw Object.assign(Error(code),{code,line})}
// RFC-style quoting. Embedded newlines are part of the quoted field.
function parse(text){
  if(!text||text.length>1500000)fail('size')
  const rows=[]
  let row=[],field='',quoted=false,closed=false
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  for(let i=0;i<=text.length;i++){
    const c=text[i]??'\n'
    if(quoted){
      if(c==='"'){
        if(text[i+1]==='"'){field+='"';i++}
        else {quoted=false;closed=true}
      }else field+=c
    }else if(c===','||c==='\n'){
      row.push(field.trim());field='';closed=false
      if(row.length>10)fail('columns',rows.length+1)
      if(c==='\n'){
        if(row.length>1||row[0])rows.push(row)
        row=[]
        if(rows.length>501)fail('size')
      }
    }else if(closed)fail('quotes',rows.length+1)
    else if(c==='"'){
      if(field)fail('quotes',rows.length+1)
      quoted=true
    }else field+=c
  }
  if(quoted)fail('quotes',rows.length+1)
  return rows
}
const formula=/^[=+@-]/
export function csv(kind,records){
  const fields=schemas[kind]
  const quote=v=>{
    const s=String(v)
    return '"'+(/^'*[=+@-]/.test(s.trimStart())?"'":'')+s.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+fields.join(',')+'\r\n'+records.map(r=>fields.map(f=>quote(r[f])).join(',')).join('\r\n')
}
export function validate(kind,records,properties,leads){
  if(records.length>500||(!records.length&&kind==='properties'))fail('size')
  const ids=new Set()
  const areas=new Map()
  for(const [i,r] of records.entries()){
    for(const k of schemas[kind]){
      if((!String(r[k]??'').trim()&&!['contact','notes'].includes(k))||
        String(r[k]).length>(k==='notes'?1000:100)||/[\x00-\x08\x0b-\x1f]/.test(r[k]))fail('required',i+2)
    }
    if(!/^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,39}$/.test(r.id)||ids.has(r.id))fail('duplicate',i+2)
    ids.add(r.id)
    for(const k of (kind==='leads'?['budget']:['price','beds','sqm'])){
      if(!/^\d+$/.test(r[k])||+r[k]<(k==='beds'?0:1)||+r[k]>(k==='beds'?99:999999999999))fail('number',i+2)
    }
    if(kind==='leads'){
      if(!stages.includes(r.stage))fail('enumError',i+2)
      if(!properties.some(p=>p.id===r.property_id))fail('reference',i+2)
    }else{
      if(!types.includes(r.type))fail('enumError',i+2)
      if(areas.has(r.area)&&areas.get(r.area)!==r.area_ar)fail('areaError',i+2)
      areas.set(r.area,r.area_ar)
    }
  }
  if(kind==='properties'&&leads.some(l=>!ids.has(l.property_id)))fail('reference')
}
export function readCSV(kind,text,properties=[],leads=[]){
  const [header,...rows]=parse(text)
  const fields=schemas[kind]
  if(!header||header.length!==fields.length||!fields.every(k=>header.includes(k)))fail('columns')
  const records=rows.map((row,i)=>{
    if(row.length!==fields.length)fail('columns',i+2)
    return Object.fromEntries(header.map((k,j)=>{
      const v=row[j].replace(/^'(?='*[=+@-])/,'')
      return [k,['price','beds','sqm','budget'].includes(k)&&/^\d+$/.test(v)?Number(v):v]
    }))
  })
  validate(kind,records,properties,leads)
  return records
}
