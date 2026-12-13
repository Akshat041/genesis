'use strict'
const $=id=>document.getElementById(id), map=$('map'),view=new View(map)
let stopDay=null,world,selected,paused=false,speed=1,credit=0,last=performance.now(),pin=null,initial
const fmt=n=>n.toLocaleString('en-US')
const labels={pop:'Population',stock:'Wild food',grain:'Communal grain',withdrawals:'Grain withdrawals',gini:'Wealth Gini',settlements:'Settlements',hungry:'Hungry',trades:'Trades',gifts:'Food gifts',births:'Births',deaths:'Deaths'}
const row=(k,v)=>'<div class="row">'+k+'<b>'+v+'</b></div>'
const legends={terrain:'<span>●</span> Individual<br><span style="color:#ff8960">●</span> Hungry<br><span style="color:#ffc15e">▲</span> Settlement',
food:'Food / capacity<br><span style="background:linear-gradient(90deg,#ba5635,#c8be58,#4cc89d);width:95px;height:6px"></span><br>Empty &nbsp; &nbsp; &nbsp; &nbsp; Full',
homes:'Resident ties<br>Color by affiliation'}
// Observe completed ticks only. This layer never draws from the model RNG.
let entries=[],seen=new Set(),serial=0,trackedTime=0,landmark=''
const personName=id=>['Ari','Ira','Noor','Remy','Omi','Zia','Mira','Kavi','Aya','Ravi','Uma','Eli','Nara','Rio','Nia','Tao'][id%16]+' #'+id
function logStory(title,body,site=-1,kind='World'){
  entries.unshift({id:++serial,day:world.day,title,body,site,kind})
  if(entries.length>60)entries.pop()
}
function advance(){
  const w=world,old=w.census(),before=w.people.length
  const {births,deaths,trades,gifts,drawn}=w
  if(selected&&!selected.dead){
    view.path.push(selected.pos)
    if(view.path.length>12)view.path.shift()
  }
  w.tick()
  let now=w.census(),newSite=-1,lost=-1
  for(let [site,n] of now)if(n>=3&&(old.get(site)||0)<3){newSite=site;break}
  if(w.day%10===0)for(let [site,n] of old)if(n>=3&&(now.get(site)||0)<3){lost=site;break}
  function first(key,condition,title,body,site=-1){
    if(!condition||seen.has(key))return
    seen.add(key);logStory(title,body,site,'First record')
  }
  const build=w.events[0]
  if(build&&build.day===w.day)first('build',true,'A first shelter','#'+build.id+' and #'+build.other+' pooled four wood at '+siteName(build.i)+'. Watch for returning residents.',build.i)
  if(w.births&&!births){
    const child=w.people.find(a=>a.age===0)
    if(child)first('birth',true,'A new generation',personName(child.id)+' was born with eight rations from two parents. '+(w.births>1?w.births+' births today.':''),child.pos)
  }
  first('settled',newSite>=0,siteName(newSite)+' takes root',now.get(newSite)+' people have each visited at least three times in 14 days.',newSite)
  if(!trades&&w.trades){
    const trader=w.people.find(a=>a.memory.some(line=>line.startsWith('D'+w.day+' · Bartered')))
    first('trade',true,'The first barter',(trader?personName(trader.id)+' took part. ':'')+'One wood traded for three food at the fixed model rate.',trader?.pos)
  }
  if(!gifts&&w.gifts){
    const donor=w.people.find(a=>a.action==='Giving food')
    first('gift',true,'Food shared',(donor?personName(donor.id):'A donor')+' gave two rations to a neighbor with three or fewer.',donor?.pos)
  }
  first('store',w.drawn>drawn,'The stores open','A resident with no food drew a ration from a local store.')
  first('death',w.deaths>deaths,'First loss',w.deaths+' died today. Individuals die from starvation or reaching their lifespan.')
  if(before&&!w.people.length)logStory('The last inhabitant is gone','No one remains. Compare this trajectory with a different renewal rate.')
  else if(w.day-entries[0].day>=7){
    const prior=w.history.at(-2)
    if(lost>=0)logStory(siteName(lost)+' falls below three','Fewer than three residents now qualify. The structure remains.',lost,'Settlement')
    else if(newSite>=0&&w.day%3===0)logStory(siteName(newSite)+' gathers residents',now.get(newSite)+' people meet the residence rule. The site holds '+w.stores[newSite]+' grain.',newSite,'Settlement')
    else if(w.day%10===0&&prior){
      const m=w.history.at(-1)
      const largest=Array.from(now).reduce((best,pair)=>pair[1]>best[1]?pair:best,[-1,0])
      if(w.day%40===0&&largest[1]>=3){
        const [site,n]=largest
        logStory(siteName(site)+' holds '+w.stores[site]+' rations',n+' residents make this one of the largest settlements. Its store has room for '+w.built[site]+' rations.',site,'Local census')
      }else if(w.day%30===0&&m.withdrawals>prior.withdrawals){
        logStory('Drawing on the grain stores',(m.withdrawals-prior.withdrawals)+' rations drawn in five days. '+fmt(m.grain)+' remain across all sites, including abandoned ones.',-1,'Food')
      }else if(m.hungry)logStory(m.hungry+' living with hunger',fmt(m.stock)+' wild rations remain across the map. Individuals can only forage locally.',w.people.find(a=>a.hunger).pos,'Food')
      else if(m.trades>prior.trades||m.gifts>prior.gifts)logStory('Neighbors exchange food',(m.trades-prior.trades)+' trades and '+(m.gifts-prior.gifts)+' gifts over five days.',-1,'Exchange')
      else logStory(fmt(m.pop)+' inhabitants',(m.births-prior.births)+' births and '+(m.deaths-prior.deaths)+' deaths in five days. '+m.settlements+' active settlements.')
    }
  }
}
function storyHTML(e){
  return '<button class="entry" data-entry="'+e.id+'"><span>'+(e.site>=0?'⌖':'→')+'</span><small>DAY '+e.day+' · '+e.kind.toUpperCase()+'</small><em>'+e.title+'</em><div>'+e.body+'</div></button>'
}
$('stories').onpointerover=e=>{
  const entry=e.target.closest('[data-entry]')
  view.hover=entries.find(item=>item.id===Number(entry?.dataset.entry))?.site??-1
}
$('stories').onpointerleave=()=>{view.hover=-1}
function journal(){
  const e=entries[0]
  if($('stories').dataset.current!==String(e.id)){
    view.hover=-1;$('stories').dataset.current=String(e.id)
    $('stories').innerHTML=entries.slice(0,5).map(storyHTML).join('')
  }
  $('briefday').textContent=selected?'INDIVIDUAL · OPEN PROFILE':'FIELD JOURNAL · DAY '+e.day
  $('brieftext').textContent=selected?personName(selected.id)+' · '+(selected.dead?'Died':selected.action):e.title+'  →'
}
function openStory(e){
  if(!e)return
  if(e.site<0){
    modal(e.title,'<small>DAY '+e.day+' · '+e.kind.toUpperCase()+'</small><p>'+e.body+'</p><button class="wide" id="toLog">Browse journal</button>')
    $('toLog').onclick=$('archive').onclick
    return
  }
  $('dialog').close();$('rail').classList.remove('open')
  selected=null;view.tracking=false;view.hover=-1;view.ping=e.site
  landmark='Day '+e.day+' · '+(world.built[e.site]?siteName(e.site):'Event location')
  view.center(e.site,Math.min(24,Math.max(2.4,14/(view.s/view.zoom))));refresh()
}
function choose(a){
  selected=a||null;view.path=[];landmark='';view.ping=-1;view.tracking=!!a
  if(a)view.center(a.pos,Math.min(24,Math.max(2.6,18/(view.s/view.zoom))))
  else view.fit()
  $('rail').classList.remove('open');refresh()
}
function overview(){choose(null)}
function cameraText(){
  $('where').textContent=selected?(selected.dead?'Last position · ':view.tracking?'Following ':'Selected ')+personName(selected.id):landmark
  $('context').hidden=!selected&&!landmark
  $('tip').hidden=!$('context').hidden
  $('tip').textContent=world.day<30?'One ration per person each day. Who will settle here?':'Select a person to follow their journey'
}

function start(options){
  stopDay=null;initial={...options}
  world=new World(options.seed,options.count,options.rain,options.fertility)
  view.reset(world);view.resize();selected=null;credit=0
  seen.clear();entries=[];landmark='';trackedTime=0
  logStory(fmt(world.count)+' arrive on bare land','Each person needs one ration a day. Watch them forage, exchange food and build homes.')
  $('seedlabel').textContent='SEED '+world.seed
  $('rail').classList.remove('open');$('dialog').close();refresh()
}
function plot(c,key,series,mini=false){
  let W=c.clientWidth,H=c.clientHeight
  c.width=W*2;c.height=H*2
  let g=c.getContext('2d');g.scale(2,2)
  let low=Infinity,high=0,end=1
  for(let data of series)for(let m of data){low=Math.min(low,m[key]);high=Math.max(high,m[key]);end=Math.max(end,m.day)}
  if(high===low){low=Math.max(0,low-1);high++}
  let left=mini?2:65,top=mini?7:14,bottom=H-(mini?6:26)
  g.font='11px monospace'
  for(let i=0;i<=2;i++){
    let y=top+(bottom-top)*i/2
    g.fillStyle='#aec7ba27';g.fillRect(left,y,W-left,1)
    g.fillStyle='#afc4c0'
    if(!mini)g.fillText(fmt(high-(high-low)*i/2),0,y+4)
  }
  if(!mini){g.fillText('Day 0',left,H-3);g.textAlign='right';g.fillText('Day '+end,W,H-3)}
  series.forEach((data,i)=>{
    let color=i?'#edbf70':'#82d9bc'
    g.strokeStyle=color;g.lineWidth=1.8;g.beginPath()
    if(i)g.setLineDash([5,4])
    let x,y
    for(let m of data){
      x=left+m.day/end*(W-left-4);y=bottom-(m[key]-low)/(high-low)*(bottom-top)
      g.lineTo(x,y)
    }
    g.stroke()
    if(mini){
      let grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#71dbaf55');grad.addColorStop(1,'#71dbaf00')
      g.lineTo(x,H);g.lineTo(left,H);g.fillStyle=grad;g.fill()
    }
    g.fillStyle=color;g.beginPath();g.arc(x,y,3,0,7);g.fill()
  })
}
window.addEventListener('resize',()=>refresh())
function refresh(){
  cameraText();journal()
  $('mobile').textContent=selected?'Profile':fmt(world.people.length)+' people'
  $('day').dataset.tick=String(world.day)
  $('day').textContent='Day '+fmt(world.day)+ (stopDay?' / '+fmt(stopDay):'')
  $('status').textContent=paused?'PAUSED':'LIVE'
  $('play').textContent=''
  $('play').ariaLabel=paused?'Play':'Pause'
  $('legend').innerHTML=legends[view.mode]
  $('overview').hidden=!!selected;$('individual').hidden=!selected
  if(selected){
    let a=selected,home=a.home<0?'None':siteName(a.home)+' · '+a.home
    $('individual').innerHTML='<button id="back">← World census</button><h1>'+personName(a.id)+'</h1><small>'+
      (a.dead?'DIED ON DAY '+a.dead:a.action.toUpperCase())+'</small><section>'+
      row('Age',a.age+' days')+row('Hunger',a.hunger+' / 8')+row('Food',a.food)+row('Wood',a.wood)+row('Home',home)+(!a.dead&&a.home>=0?row('Residence',world.resident(a)?'Resident':'Visitor')+row('Site grain',world.stores[a.home]):'')+
      row('Sociability',a.social.toFixed(2))+row('Woodcraft',a.craft.toFixed(2))+row('Exploration',a.roam.toFixed(2))+
      row('Remembered ties',a.trust.size)+'</section><small>RECENT ENCOUNTERS</small><p>'+ (a.memory.join('<br>')||'No encounters yet.')+'</p><button class="wide" id="next">Another individual →</button>'
    $('back').onclick=overview
    $('next').onclick=inspect
    return
  }
  let m=world.metrics()
  $('population').textContent=fmt(m.pop)
  for(let k of ['births','deaths'])$(k).textContent=fmt(m[k])
  $('headline').innerHTML=['settlements','stock','hungry'].map(k=>row(labels[k],k==='gini'?m[k].toFixed(3):fmt(m[k]))).join('')
  const trace=world.history.slice(-100)
  if(world.day%5)trace.push(m)
  plot($('spark'),'pop',[trace.slice(-100)],true)
  $('inspect').disabled=!m.pop
}
function timeline(){return world.day%5?[...world.history,world.metrics()]:world.history.slice()}
function inspect(){
  const people=world.people
  let a=people[(people.indexOf(selected)+1)%people.length]
  if(!selected&&people.length){
    const center=view.room/2
    let distance=Infinity
    for(const p of people){
      let [x,y]=view.point(p.pos),d=Math.hypot(x-center,y-view.cy)
      if(d<distance){a=p;distance=d}
    }
  }
  choose(a)
}
$('inspect').onclick=inspect
$('return').onclick=overview
$('mobile').onclick=()=>{$('rail').classList.toggle('open');refresh()}
$('brief').onclick=()=>selected?$('mobile').onclick():$('archive').onclick()
$('details').onclick=()=>{
  const m=world.metrics()
  modal('World census','<small>DAY '+m.day+' · MODEL 2</small><section>'+Object.entries(labels).map(([k,v])=>row(v,k==='gini'?m[k].toFixed(3):fmt(m[k]))).join('')+'</section><p>Births, deaths, exchanges and withdrawals are cumulative. Private wealth counts each wood as three food. A Gini of zero means equal holdings.</p>'+row('Unaccounted food / wood',world.audit().join(' / ')))
}
$('guide').onclick=()=>modal('How to watch','<div id="guideText"><p><b>Follow the light dots.</b> Each is one person looking for food or wood. Each needs a ration a day. Orange means hunger. Select someone to follow. The dotted trail traces their last 12 observed moves. Drag to pan, pinch to zoom and press 0 to return.</p><p><b>Look for red roofs.</b> Two neighbors can build with four wood. A settlement appears when three people have each visited at least three times in 14 days. Labels show resident counts.</p><p><b>Read the land.</b> Food shows the fraction left in each cell. Society connects residents to homes. A journal crosshair takes you to the spot as it looks now.</p><p><b>Test a change.</b> Pin a run in Experiments, then lower renewal in a new world using the same seed. Compare at the same day.</p><p>Model 2 uses local rules and seeded chance. Names are display labels and can repeat. Terrain art, light and smoke are illustrative. Journal entries are selected observations. One simulated day takes half a second at 1× when hardware allows.</p></div>')
$('archive').onclick=()=>modal('Field journal','<p>Selected events, newest first. ⌖ locates a past event on the current map.</p><div id="archiveList">'+entries.map(storyHTML).join('')+'</div>')
$('stories').onclick=$('content').onclick=e=>{
  const el=e.target.closest('[data-entry]')
  if(el)openStory(entries.find(item=>item.id===+el.dataset.entry))
}
function toggle(){paused=!paused;refresh()}
$('play').onclick=toggle
$('step').onclick=()=>{paused=true;advance();if(stopDay<=world.day)stopDay=null;credit=0;refresh()}
document.onkeydown=e=>{
  if($('dialog').open)return
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='Escape'||e.key==='0')overview()
  if(e.key==='+'||e.key==='=')view.change(1.35)
  if(e.key==='-')view.change(1/1.35)
}
for(let b of $('rates').children)b.onclick=()=>{
  speed=parseInt(b.textContent)
  for(let other of $('rates').children)other.classList.toggle('on',other===b)
}
for(let b of document.querySelectorAll('[data-layer]'))b.onclick=()=>{
  view.mode=b.dataset.layer
  document.querySelector('.layers .on').classList.remove('on');b.classList.add('on');refresh()
}
$('plus').onclick=()=>view.change(1.35)
$('minus').onclick=()=>view.change(1/1.35)
$('fit').onclick=overview
map.onwheel=e=>{e.preventDefault();view.change(Math.exp(-Math.sign(e.deltaY)*.17),e.offsetX,e.offsetY)}
const touches=new Map()
let gesture=false
function span(){
  const [a,b]=touches.values()
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
map.onpointerdown=e=>{
  map.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,{x:e.offsetX,y:e.offsetY,ox:e.offsetX,oy:e.offsetY})
  gesture=touches.size>1
}
map.onpointermove=e=>{
  const p=touches.get(e.pointerId)
  if(!p)return
  const old=touches.size===2?span():0
  const dx=e.offsetX-p.x,dy=e.offsetY-p.y
  p.x=e.offsetX;p.y=e.offsetY
  if(old){
    const [a,b]=touches.values()
    view.change(span()/old,(a.x+b.x)/2,(a.y+b.y)/2)
  }else if(gesture||Math.hypot(p.x-p.ox,p.y-p.oy)>4){
    gesture=true;view.tracking=false;view.dx+=dx;view.dy+=dy;cameraText()
  }
}
map.onpointercancel=e=>{touches.delete(e.pointerId);gesture=true}
map.onpointerup=e=>{
  touches.delete(e.pointerId)
  if(!gesture){
    const a=view.find(e.offsetX,e.offsetY)
    if(a)choose(a)
    else if(selected||landmark)overview()
    else $('rail').classList.remove('open')
  }
}
function modal(title,body){
  $('content').innerHTML='<small>GENESIS / FIELD LAB</small><h2>'+title+'</h2>'+body
  if(!$('dialog').open)$('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
$('dialog').onclose=()=>{credit=0;refresh()}
function sliders(o){
  return ['rain','fertility'].map(k=>'<label>'+(k==='rain'?'Resource renewal':'Reproduction rate')+' · <output>'+o[k]+'%</output><input id="'+k+'" type="range" min="0" max="250" step="5" value="'+o[k]+'" oninput="this.previousElementSibling.value=this.value+\'%\'"></label>').join('')
}
const params=()=>({rain:+$('rain').value,fertility:+$('fertility').value})
$('new').onclick=()=>{
  modal('New world','<form id="create"><label>World seed<input id="seed" required maxlength="14" pattern="[a-zA-Z0-9_\\-]+" value="'+world.seed+'"></label><label>Founders · 1 to 10,000<input type="number" id="count" required min="1" max="10000" value="'+world.count+'"></label>'+sliders(world)+'<p>Starting over clears the current timeline. A pinned experiment stays available.</p><div class="actions"><button>Start world</button><button type="button" id="reset">Reset original</button><button type="button" id="random">Random seed</button></div></form>')
  $('random').onclick=()=>$('seed').value=crypto.getRandomValues(new Uint32Array(1))[0]
  $('reset').onclick=()=>start(initial)
  $('create').onsubmit=e=>{e.preventDefault();start({seed:$('seed').value,count:+$('count').value,...params()})}
}
$('config').onclick=()=>{
  modal('Environment',sliders(world)+'<p>Renewal changes the number of daily regrowth attempts for food and timber. Reproduction scales the chance of birth between eligible neighbors. Changes take effect next day.</p><button id="apply" class="wide">Apply on day '+(world.day+1)+'</button>')
  $('apply').onclick=()=>{
    let change=params()
    world.changes.push({day:world.day+1,...change});Object.assign(world,change);$('dialog').close()
  }
}
function record(){return {model:2,initial,changes:world.changes.slice(),data:timeline()}}
function describe(run){
  return 'Seed '+run.initial.seed+' · '+run.initial.count+' founders · renewal / reproduction '+run.initial.rain+'% / '+run.initial.fertility+'%'+run.changes.map(c=>' → D'+c.day+' '+c.rain+'% / '+c.fertility+'%').join('')
}
$('compare').onclick=()=>{
  const current=record()
  modal('Experiments','<select aria-label="Metric" id="metric">'+Object.entries(labels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select><canvas id="chart"></canvas><div id="summary"></div><p>Pin the current timeline, then start a new world to compare at matching days. Wealth uses one wood = three food. Settlements require three residents with at least three visits each in the last 14 days. Residents can store or draw food locally.</p><div class="actions"><button id="pin">Pin current run</button><button id="export">Export JSON</button><button id="clear">Clear pin</button></div><form id="runTo" class="actions"><label>Pause at day<input id="target" type="number" min="'+(world.day+1)+'" required value="'+(stopDay||world.day+500)+'"></label><button>Run to day</button><button type="button" id="cancelStop">Clear target</button></form>') 
  $('runTo').onsubmit=e=>{
    e.preventDefault();stopDay=+$('target').value;paused=false;$('dialog').close()
  }
  $('cancelStop').onclick=()=>{stopDay=null;$('dialog').close()}
  function chart(){
    let k=$('metric').value,runs=pin?[current,pin]:[current]
    plot($('chart'),k,runs.map(r=>r.data))
    $('summary').innerHTML=runs.map((r,i)=>'<p style="color:'+(i?'#edbf70':'#82d9bc')+'">'+(i?'Pinned':'Current')+' · Day '+r.data.at(-1).day+' · '+labels[k]+' '+fmt(r.data.at(-1)[k])+'<br>'+describe(r)+'</p>').join('')
    $('clear').disabled=!pin
  }
  $('metric').onchange=chart
  $('pin').onclick=()=>{pin=current;chart()}
  $('clear').onclick=()=>{pin=null;chart()}
  $('export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({current,pin},null,2)],{type:'application/json'}))
    a.download='genesis-'+world.seed+'-'+world.day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  chart()
}
start({seed:'1859',count:200,rain:100,fertility:100})
let lastRefresh=0
function frame(now){
  if(!paused&&!$('dialog').open){
    trackedTime+=Math.min(100,Math.max(0,now-last))
    credit+=Math.max(0,Math.min(100,now-last))*speed/500
    const deadline=performance.now()+13
    while(credit>=1&&performance.now()<deadline){
      advance();credit--
      if(!world.people.length||world.day>= (stopDay??Infinity)){stopDay=null;paused=true;refresh();break}
    }
    credit=Math.min(credit,2)
  }
  if(now-lastRefresh>220&&$('day').dataset.tick!==String(world.day)){refresh();lastRefresh=now}
  view.draw(selected,paused||speed>5||$('dialog').open?1:Math.min(1,credit*1.3),trackedTime)
  last=now;requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
