(async()=>{
 const el=id=>document.getElementById(id),root=el('world'),canvas=el('earth'),pen=canvas.getContext('2d')
 const load=async file=>{const res=await fetch(file);if(!res.ok)throw Error(file);return res}
 const [raw,lights]=await Promise.all([load('land.txt').then(r=>r.text()),load('lights.json').then(r=>r.json())])
 const host=['Vienna','AT',48.21,16.37],names=new Intl.DisplayNames(['en'],{type:'region'})
 const label=r=>r[0]+', '+names.of(r[1]),rad=Math.PI/180
 const coords=new DataView(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer),land=[]
 for(let i=0;i<coords.byteLength;i+=4)land.push([coords.getUint16(i+2,true)/100-90,coords.getUint16(i,true)/100-180])
 let lat=30,lon=18,chosen=null
 function draw(){
  const a=lat*rad,s=Math.sin(a),c=Math.cos(a),r=385
  function xy(y,x){
   const b=y*rad,d=(x-lon)*rad,k=Math.cos(b),z=k*Math.cos(d),v=Math.sin(b)
   return [450+r*k*Math.sin(d),450-r*(v*c-z*s),v*s+z*c]
  }
  function dot(x,y,r,color){pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fillStyle=color;pen.fill()}
  pen.clearRect(0,0,900,900)
  const ocean=pen.createRadialGradient(330,260,50,450,450,r)
  ocean.addColorStop(0,'#1c4066');ocean.addColorStop(.85,'#09162d');ocean.addColorStop(1,'#19395e')
  pen.shadowColor='#468bde';pen.shadowBlur=42;dot(450,450,r,ocean);pen.shadowBlur=0
  pen.strokeStyle='#89bce5';pen.lineWidth=1.6;pen.stroke()
  pen.strokeStyle='#95bbdb29';pen.lineWidth=1
  for(let i=-180;i<=180;i+=15){
   pen.beginPath()
   for(let j=-180;j<=180;j+=2){
    const [x,y,z]=Math.abs(i)<=90?xy(i,j):[0,0,-1]
    if(z>0){const t=xy(i,j+2);pen.moveTo(x,y);pen.lineTo(t[0],t[1])}
    if(Math.abs(j)<90){const p=xy(j,i),q=xy(j+2,i);if(p[2]>0){pen.moveTo(p[0],p[1]);pen.lineTo(q[0],q[1])}}
   }
   pen.stroke()
  }
  for(const point of land){
   const [x,y,z]=xy(...point)
   if(z>0)dot(x,y,1.3+1.55*z,'rgba(151,204,238,'+(.3+.59*z)+')')
  }
  for(const place of [host,...lights,...(chosen?[chosen]:[])]){
   const [x,y,z]=xy(place[2],place[3]);if(z<0)continue
   const color=place===chosen?'#fff':'#ffb25d'
   pen.shadowBlur=22;pen.shadowColor=color;dot(x,y,10,color);pen.shadowBlur=0
   pen.beginPath();pen.arc(x,y,20,0,Math.PI*2);pen.strokeStyle=color;pen.lineWidth=2;pen.stroke()
   if(place===(chosen||host)){
    pen.font='bold 29px Arial';const name=place[0],w=Math.min(pen.measureText(name).width,560)+34,left=Math.max(2,Math.min(898-w,x-w/2)),top=y>95?y-86:y+30
    pen.fillStyle='#091327';pen.fillRect(left,top,w,48);pen.fillStyle=color;pen.fillText(name,left+17,top+34,w-34)
   }
  }
 }
 function focusPlace(place){lat=place[2];lon=place[3];draw()}
 el('pins').textContent=lights.length?lights.length+' community '+(lights.length===1?'city':'cities'):'Vienna · Host city'
 for(const place of lights){const b=document.createElement('button');b.textContent=label(place);b.onclick=()=>focusPlace(place);el('places').append(b)}
 el('home').onclick=()=>{lat=30;lon=18;draw()}
 for(const [id,d] of [['west',-40],['east',40]])el(id).onclick=()=>{lon+=d;draw()}
 let start,frame
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,lon,lat]}
 canvas.onlostpointercapture=()=>start=null
 canvas.onpointermove=e=>{if(!start)return
  lon=start[2]-(e.clientX-start[0])*180/canvas.clientWidth
  lat=Math.max(-85,Math.min(85,start[3]+(e.clientY-start[1])*150/canvas.clientHeight))
  cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)
 }
 const lookup=el('lookup'),list=el('matches'),status=el('status')
 const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 let cities
 function select(row){
  chosen=row;focusPlace(row);lookup.value=label(row);list.replaceChildren();status.textContent=''
  el('chosen').hidden=false;el('preview').textContent='Private preview · '+label(row)
  el('request').href='mailto:talks@markusmooslechner.com?subject='+encodeURIComponent('Outside globe | '+label(row))+'&body='+encodeURIComponent('Please add a public light for '+label(row)+'. I agree to show the city and country only. This is separate from the newsletter.')
  if(innerWidth<=740){lookup.blur();canvas.scrollIntoView({block:'start'})}
  track('globe-preview')
 }
 el('request').onclick=()=>track('globe-request-open')
 el('bring').onclick=()=>{el('city').value=chosen[0];el('city').oninput();el('invite').showModal();track('globe-invite')}
 function search(){
  list.replaceChildren();el('chosen').hidden=true
  if(chosen){chosen=null;draw()}
  const q=norm(lookup.value);status.textContent=''
  if(q.length<2)return
  if(!cities){status.textContent='Loading cities…';return}
  const hits=cities.filter(p=>p[4].startsWith(q)).sort((a,b)=>Number(b[4]===q)-Number(a[4]===q)).slice(0,8)
  for(const row of hits){
   const button=document.createElement('button')
   button.textContent=label(row)+(hits.some(p=>p!==row&&label(p)===label(row))?' ('+row[2]+', '+row[3]+')':'')
   button.onclick=()=>select(row);list.append(button)
  }
  if(!hits.length)status.textContent='Try a larger town nearby or the local spelling.'
 }
 lookup.oninput=search
 lookup.onkeydown=e=>{if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();list.firstChild?.focus()}}
 root.hidden=false;draw()
 let loading=false
 async function init(){
  if(loading)return
  loading=true
  try{
   cities=await (await load('cities.json')).json()
   for(const p of cities)p[4]=norm(p[0])
   search()
  }catch{loading=false;status.textContent='Couldn’t load the cities. Tap the field to retry.'}
 }
 lookup.onfocus=lookup.onclick=init
})().catch(()=>{document.getElementById('world').hidden=false;document.getElementById('status').textContent='Globe unavailable. Please try again later.'})
