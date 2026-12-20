import {rank,inventory,stages,types,schemas,readCSV,csv,validate} from './core.mjs'
import {words} from './locale.mjs'
const $=id=>document.getElementById(id)
let ar=0,crm=false,properties=inventory,leads=[],editing=null
const t=k=>words[k][ar], title=p=>ar?p.title_ar:p.title, area=p=>ar?p.area_ar:p.area
const number=n=>n.toLocaleString(ar?'ar-EG':'en-GB')
const money=n=>number(n)+' '+t('currency')
const kind=()=>crm?'leads':'properties'
const text=(id,v)=>$(id).textContent=v
function node(tag,value,cls){
  const n=document.createElement(tag)
  if(value!==undefined)n.textContent=value
  if(cls)n.className=cls
  return n
}
function options(el,pairs){
  const old=el.value
  el.replaceChildren(...pairs.map(([value,label])=>new Option(label,value)))
  if(pairs.some(([v])=>v===old))el.value=old
}
function layout(){
  document.documentElement.lang=ar?'ar':'en'
  document.documentElement.dir=ar?'rtl':'ltr'
  document.title='Bayt | '+t(crm?'crm':'home')
  $('language').lang=ar?'en':'ar'
  text('language',ar?'English':'العربية')
  document.querySelectorAll('[data-key]').forEach(e=>e.textContent=t(e.dataset.key))
  $('search').placeholder=t('search')
  $('search').setAttribute('aria-label',t('search'))
  $('filter').setAttribute('aria-label',t('stage'))
  $('crm').setAttribute('aria-pressed',crm)
  $('browse').setAttribute('aria-pressed',!crm)
  $('pipeline').hidden=!crm;$('finder').hidden=crm
  text('heading',t(crm?'crm':'home'))
  const all=['',t('any')]
  options($('area'),[all,...new Map(properties.map(p=>[p.area,area(p)]))])
  options($('type'),[all,...types.map(k=>[k,t(k)])])
  options($('filter'),[['',t('stage')+' · '+t('any')],...stages.map(k=>[k,t(k)])])
  text('transfer',t(kind())+' · CSV')
  text('fields',schemas[kind()].join(','))
  text('message','')
  crm?contacts():cards()
}
function scenery(index){
  // All SVG content is generated from internal numeric indices.
  const sky=['#69b8bf','#eba979','#8394cb'][index%3]
  const offset=[0,58,-27][index%3]
  const frame=node('div',undefined,'scene')
  frame.setAttribute('aria-hidden','true')
  let windows=''
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    windows+='<rect x="'+(93+i*29)+'" y="'+(51+j*35)+'" width="23" height="26" fill="'+((i+j+index)%4?'#24445a':'#e4bb8d')+'"/>'
  }
  frame.innerHTML=`<svg viewBox="0 0 360 158" preserveAspectRatio="xMidYMid slice">
  <rect width="360" height="158" fill="${sky}"/><circle cx="${286-offset*3}" cy="44" r="28" fill="#fff4d2" opacity=".8"/>
  <path fill="#23415a" opacity=".3" d="M0 86h30V65h35v35h206V72h28v25h40V55h21v120H0Z"/>
  <g transform="translate(${offset} ${index%2*24})"><path fill="#9b8579" d="M37 158V60L80 39v119Z"/>
  <path fill="#edd7bd" d="M80 39h165v119H80z"/><path fill="#b07e60" d="M149 16h78v142h-78z"/>
  <path fill="#725548" d="M121 39l28-23v23z"/>${windows}
  <path fill="#f4e5cf" d="M73 38h182v8H73zM73 77h185v8H73zM73 112h185v8H73z"/>
  <path stroke="#534847" stroke-width="2" d="M80 66h170M80 101h170"/></g>
  <g fill="#153b40"><ellipse cx="44" cy="122" rx="20" ry="45"/><ellipse cx="320" cy="114" rx="15" ry="54"/><ellipse cx="298" cy="124" rx="13" ry="36"/><path d="M0 134q55-13 89 6t155 0 116-16v34H0Z"/></g></svg>`
  return frame
}
function cards(){
  const list=$('cards')
  list.replaceChildren()
  const results=$('criteria').checkValidity()?rank(properties,{budget:+$('budget').value,beds:+$('beds').value,area:$('area').value,type:$('type').value,strict:$('strict').checked}):[]
  text('count',t('results')+' · '+number(results.length))
  if(!results.length)list.append(node('p',t('empty')))
  for(const {p,score,points,ok} of results){
    const card=node('article',undefined,'card property'),scene=scenery(properties.indexOf(p))
    scene.append(node('strong',number(score)+'% '+t('match')))
    const box=node('div',undefined,'info'),details=node('details')
    details.append(node('summary',t('details')))
    for(const [k,max] of Object.entries({price:40,beds:25,area:20,type:15})){
      details.append(node('div',(ok[k]?'✓ ':'− ')+t(k==='beds'?'rooms':k)+'  '+number(points[k])+' / '+number(max)))
    }
    details.append(node('p',t('rule')))
    const row=node('div',undefined,'row'),add=node('button',t('add'))
    add.onclick=()=>editor(null,p.id)
    row.append(node('strong',money(p.price)),add)
    box.append(node('small',area(p)+'  /  '+t(p.type)),node('h2',title(p)),node('p',number(p.beds)+' '+t('bed')+'   ·   '+number(p.sqm)+' '+t('sqm')+'   ·   '+p.id),details,row)
    card.append(scene,box);list.append(card)
  }
}
function contacts(){
  const list=$('contacts')
  list.replaceChildren()
  const q=$('search').value.trim().toLowerCase()
  for(const l of leads){
    const p=properties.find(p=>p.id===l.property_id)
    if($('filter').value&&$('filter').value!==l.stage)continue
    if(![...Object.values(l),title(p),t(l.stage)].join(' ').toLowerCase().includes(q))continue
    const line=node('article',undefined,'lead'),info=node('div'),stage=node('select'),edit=node('button',t('edit'))
    info.append(node('strong',l.name),node('div',l.contact),node('p',l.notes))
    options(stage,stages.map(s=>[s,t(s)]))
    stage.value=l.stage;stage.setAttribute('aria-label',t('stage')+' '+l.name)
    stage.onchange=()=>{l.stage=stage.value;contacts()}
    edit.onclick=()=>editor(l)
    line.append(info,node('div',title(p)+' · '+money(l.budget)),stage,edit)
    list.append(line)
  }
  text('total',t('leads')+' · '+number(list.childElementCount)+' / '+number(leads.length))
  if(!list.childElementCount)list.append(node('p',t('empty')))
}
const form=$('editor'),fields=form.elements
function editor(lead,id){
  editing=lead
  text('action',t(lead?'edit':'add'));text('error','')
  form.reset()
  options(fields.property_id,properties.map(p=>[p.id,p.id+' · '+title(p)]))
  options(fields.stage,stages.map(k=>[k,t(k)]))
  const data=lead||{property_id:id||properties[0].id,budget:$('budget').value,stage:'new'}
  for(const k of schemas.leads.slice(1))fields[k].value=data[k]??''
  $('delete').hidden=!lead
  $('modal').showModal()
}
function error(e){return (e.line?t('record')+' '+e.line+' · ':'')+(words[e.code]?.[ar]||t('invalid'))}
function saved(){
  $('modal').close();crm=true;$('filter').value=$('search').value='';layout()
}
form.onsubmit=e=>{
  e.preventDefault()
  let n=1
  while(leads.some(l=>l.id==='L'+n))n++
  const data={id:editing?.id||'L'+n}
  for(const [k,v] of new FormData(form))data[k]=v.trim()
  data.budget=Number(data.budget)
  const next=editing?leads.map(l=>l===editing?data:l):[data,...leads]
  try{validate('leads',next,properties,leads);leads=next;saved()}catch(e){text('error',error(e))}
}
$('new').onclick=()=>editor(null)
$('close').onclick=()=>$('modal').close()
$('delete').onclick=()=>{if(confirm(t('confirmDelete'))){leads=leads.filter(l=>l!==editing);saved()}}
$('language').onclick=()=>{ar=1-ar;layout()}
$('browse').onclick=()=>{crm=false;layout()}
$('crm').onclick=()=>{crm=true;layout()}
$('filter').onchange=$('search').oninput=contacts
$('criteria').onsubmit=e=>{e.preventDefault();cards();$('count').scrollIntoView({block:'start'})}
$('criteria').onchange=$('strict').onchange=cards
$('export').onclick=()=>{
  const a=node('a')
  a.href=URL.createObjectURL(new Blob([csv(kind(),crm?leads:properties)],{type:'text/csv;charset=utf-8'}))
  a.download='bayt-'+kind()+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0],target=kind()
  $('file').value='';text('message','')
  if(!file)return
  try{
    if(file.size>1500000)throw {code:'size'}
    const data=readCSV(target,new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()),properties,leads)
    if(target!==kind()||!confirm(t('replace')+' '+data.length))return
    if(crm){leads=data;$('search').value=$('filter').value=''}
    else{properties=data;$('area').value=$('type').value='';$('strict').checked=false}
    layout();text('message',t('done')+' · '+data.length)
  }catch(e){text('message',error(e))}
}
layout()
