function siteName(i){
  return ['Fern','Red','Oak','Gold','High','Stone','Pine','Dawn','West','Fox','Green','Ash','Elm','Mist','Sun','Wild'][i%16]+['vale','haven','wood','bank','hill','mere','field','brook','stead','wick','ridge','fall','ford','bay','moor','well'][(i>>4)%16]
}
// Terrain is cached separately from dynamic overlays and the simulation RNG.
function atlas(w){
  const c=document.createElement('canvas'),g=c.getContext('2d'),r=randomStream('paint'+w.seed)
  const s=w.w>400?3:w.w>240?6:10
  c.width=w.w*s;c.height=w.h*s
  const rect=(x,y,b,h,color)=>{g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(b),Math.ceil(h))}
  const dot=(x,y,color)=>rect(x,y,1,1,color)
  const colors=['#082733','#0b303e','#103f4e','#155968','#217c80','#57a99c','#ade2c5','#f4d995','#dac876','#aeb958','#82a94f','#559545','#327048','#23553d']
  for(let i=0;i<w.height.length;i++){
    let z=w.height[i],x=i%w.w*s,y=(i/w.w|0)*s,m=w.green[i]
    let k=z<-.32?0:z<-.22?1:z<-.14?2:z<-.085?3:z<-.046?4:z<-.018?5:z<=0?6:z<.042?7:z<.068?8:Math.min(13,9+Math.floor((m+z*.25)*4.4))
    const edge=Math.min(i%w.w,w.w-1-i%w.w,i/w.w|0,w.h-1-(i/w.w|0))
    if(k===0)continue
    g.globalAlpha=z>0?1:Math.min(1,edge/6)
    rect(x,y,s,s,colors[k])
    if(z>0){
      let d=(z-w.height[i-w.w-1])*2.8
      rect(x,y,s,s,d>0?'rgba(255,238,135,'+Math.min(.32,d)+')':'rgba(5,29,30,'+Math.min(.45,-d)+')')
      for(let j=0;j<s;j++)rect(x+r()*s,y+r()*s,1+r()*2,1,r()<.45?'#fff5a52b':'#082f3026')
      if(w.height[i+w.w]<=0)rect(x,y+s-2,s,3,'#926c49')
    }else if(r()<.15)rect(x,y+r()*s,r()*s+1,1,'#caffe54a')
  }
  g.globalAlpha=1
  if(s>3)for(let i of w.land){
    let x=i%w.w*s+Math.floor(r()*s),y=(i/w.w|0)*s+r()*s|0,z=w.height[i]
    if(w.trees[i]&&r()<.84){
      let h=6+Math.floor(r()*10)
      rect(x-3,y,9,2,'#0f372f80');rect(x,y-3,2,4,'#483d28')
      for(let j=0;j<h;j++){
        let b=Math.floor(j*.34)+(j%4===3?1:0)
        rect(x-b,y-h+j,2*b+1,1,'#133d32')
        rect(x-b,y-h+j,b+1,1,j<h*.36?'#b0c562':j<h*.75?'#559348':'#286545')
      }
    }else if(z<.38&&z>.07&&r()<.22){
      rect(x,y,1,3,'#476d38')
      rect(x-1,y-1,2,2,r()<.7?'#fbe58c':'#f8bd5e')
    }else if(z>.43&&r()<Math.min(.45,(z-.43)*2.4)){
      let h=Math.floor(9+(z-.43)*78*r()+r()*12)
      for(let j=0;j<h;j++){
        let b=Math.round(j*.73+r()),snow=j<h*.29&&z>.54
        rect(x-b,y-h+j,b*2+1,1,snow?'#a0b8b8':'#435454')
        rect(x-b,y-h+j,b*.83+1,1,snow?'#fffae6':j>h*.8?'#84866a':'#b9ae8d')
        if(r()<.65)rect(x-b+1,y-h+j,b*r(),1,'#fff9cd65')
        dot(x+b,y-h+j,'#273d3a')
      }
    }
  }
  return c
}
class View{
  constructor(canvas){
    this.c=canvas;this.g=canvas.getContext('2d')
    let r=randomStream('sea')
    this.waves=Array.from({length:1100},()=>[r(),r(),r()*7])
    this.mode='terrain'
    this.motion=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.time=0;this.ping=-1
  }
  reset(w){this.drawn=null;this.w=w;this.base=atlas(w);this.fit()}
  fit(){this.zoom=1;this.dx=this.dy=0;this.ping=-1;this.hover=-1;this.path=[];this.tracking=false}
  center(i,zoom=3){
    this.zoom=zoom;this.resize()
    this.dx=(this.w.w/2-i%this.w.w-.5)*this.s
    this.dy=(this.w.h/2-(i/this.w.w|0)-.5)*this.s
    this.resize()
  }
  resize(){
    const c=this.c,d=Math.min(devicePixelRatio,2)
    let W=this.W=c.clientWidth,H=this.H=c.clientHeight
    if(c.width!==Math.round(W*d)||c.height!==Math.round(H*d)){
      c.width=Math.round(W*d);c.height=Math.round(H*d)
    }
    this.g.setTransform(d,0,0,d,0,0)
    const room=this.room=W-(W>1080?330:W>850?290:0)
    this.cy=H/2-(W<=850&&H>462?38:5)
    this.s=Math.min(room/this.w.w,Math.max(100,H-(W<=850&&H>462?184:86))/this.w.h)*this.zoom
    this.x=(room-this.w.w*this.s)/2+this.dx
    this.y=this.cy-this.w.h*this.s/2+this.dy
  }
  point(i){return [this.x+(i%this.w.w+.5)*this.s,this.y+((i/this.w.w|0)+.5)*this.s]}
  change(z,x=this.x+this.w.w*this.s/2-this.dx,y=this.cy){
    let next=Math.min(24,Math.max(.8,this.zoom*z))
    this.dx+=(x-this.x)*(1-next/this.zoom)+(next/this.zoom-1)*this.s*this.w.w/2
    this.dy+=(y-this.y)*(1-next/this.zoom)
    this.zoom=next;this.resize()
  }
  displayPoint(a,t){
      let [u,v]=this.point(a.pos)
      if(t<1&&this.w.people.length<1500){
        let [p,q]=this.point(a.prev);u=p+t*(u-p);v=q+t*(v-q)
      }
      return [u,v]
  }
  find(x,y){
    let best=24,id=null
    for(let a of this.w.people){
      let [u,v]=this.displayPoint(a,this.progress),d=Math.hypot(u-x,v-y)
      if(d<best){best=d;id=a}
    }
    return id
  }
  draw(focus,t,time=0){
    this.time=this.motion?time:0
    this.resize()
    let {w,W,H,g,s,x,y}=this
    if(w.people.length>=1500)t=1
    t=t*t*(3-2*t)
    if(!this.motion)t=1
    if(this.tracking&&focus){
      const [u,v]=this.displayPoint(focus,t)
      this.dx+=this.room/2-u;this.dy+=this.cy-v
      this.resize();x=this.x;y=this.y
    }
    const key=[Math.floor(this.time/(w.people.length>1500?200:50)),this.ping,this.hover,w.day,W,H,s,x,y,this.mode,focus?.id,t,this.c.width].join('/')
    if(this.drawn===key)return
    this.drawn=key;this.progress=t
    g.fillStyle='#082733';g.fillRect(0,0,W,H)
    g.imageSmoothingEnabled=false
    g.drawImage(this.base,x,y,w.w*s,w.h*s)
    const phase=this.time/1000
    g.fillStyle='#b1e9de28'
    for(let [a,b,l] of this.waves){
      let i=Math.floor((a*W-x)/s),j=Math.floor((b*H-y)/s)
      if(i<0||j<0||i>=w.w||j>=w.h||w.height[j*w.w+i]<0){
        const shimmer=.5+.5*Math.sin(l*12+phase*1.65)
        g.fillRect(a*W+shimmer*4,b*H,1+l*shimmer,1)
      }
    }
    if(this.mode==='food'){
      g.fillStyle='#061a20a0';g.fillRect(0,0,W,H)
      let palette=['#ba5635','#d69241','#c8be58','#96c95b','#4cc89d']
      for(let j=Math.max(0,Math.floor(-y/s));j<Math.min(w.h,(H-y)/s);j++)
        for(let k=Math.max(0,Math.floor(-x/s));k<Math.min(w.w,(W-x)/s);k++){
          let i=j*w.w+k
          if(!w.cap[i])continue
          g.fillStyle=palette[Math.floor(w.food[i]/w.cap[i]*4)]
          g.fillRect(x+k*s,y+j*s,s+.4,s+.4)
        }
    }
    if(this.mode==='terrain'){
      // Soft moving light, strictly illustrative.
      if(g.createRadialGradient){
        for(let k=0;k<7;k++){
          let u=((k*.381+phase*.009)%1.4-.2)*this.room,v=(.18+.63*((k*.63)%1))*H
          let d=95+25*(k%3),shade=g.createRadialGradient(u,v,0,u,v,d)
          shade.addColorStop(0,'#061f3438');shade.addColorStop(1,'#10213a00')
          g.fillStyle=shade;g.fillRect(u-d,v-d,d*2,d*2)
        }
      }
    }
    const members=w.census()
    if(this.mode==='homes'){
      g.fillStyle='#04131dc0';g.fillRect(0,0,W,H)
      g.lineWidth=.9
      for(let a of w.people)if(w.resident(a)){
        g.strokeStyle='hsla('+a.home%360+',90%,75%,.65)'
        g.beginPath();g.moveTo(...this.point(a.pos));g.lineTo(...this.point(a.home));g.stroke()
      }
    }
    const labels=[]
    for(let [i,n] of members)if(n>=3){
      if(n>=4||s>=9)labels.push([i,n])
      let [u,v]=this.point(i)
      if(u< -40||u>this.room+40||v< -40||v>H+90)continue
      g.save();g.translate(u,v);g.scale(Math.min(2.5,Math.max(.75,s/6)),Math.min(2.5,Math.max(.75,s/6)))
      g.fillStyle='#402b20';g.fillRect(-6,-3,12,9)
      g.fillStyle='#ffda88';g.fillRect(-5,-3,10,8)
      g.fillStyle='#703521';g.fillRect(-1,0,3,5)
      g.fillStyle='#f1783e';g.beginPath();g.moveTo(-8,-2);g.lineTo(0,-10);g.lineTo(8,-2);g.fill()
      g.strokeStyle='#4c2818';g.stroke()
      g.fillStyle='#603c2f';g.fillRect(3,-9,2,5)
      if(this.mode==='terrain'&&s>3)for(let k=0;k<3;k++){
        let a=(k/3+phase*.36+i*.13)%1
        g.fillStyle='rgba(255,247,221,'+(.76*(1-a))+')'
        g.fillRect(3+a*6+Math.sin(phase+i+a*5),-10-a*13,1.7+a*2,2+a)
      }
      g.restore()
    }
    if(focus&&this.path.length){
      g.save();g.setLineDash([3,4]);g.lineWidth=2
      for(let j=0;j<this.path.length;j++){
        const p=this.path[j],q=this.path[j+1]
        g.strokeStyle='rgba(255,227,133,'+((j+1)/this.path.length)+')'
        g.beginPath();g.moveTo(...this.point(p))
        g.lineTo(...(q===undefined?this.displayPoint(focus,t):this.point(q)));g.stroke()
      }
      g.restore()
    }
    let radius=Math.min(4,Math.max(.95,s*.39))
    for(let a of w.people){
      let [u,v]=this.displayPoint(a,t)
      if(u<0||v<0||u>W||v>H)continue
      const tint=a.hunger?'#ff8960':this.mode==='homes'&&w.resident(a)?'hsl('+a.home%360+',95%,72%)':'#fff9ce'
      if(s>=7&&this.mode==='terrain'){
        const scale=Math.min(3.5,.7+s*.048)
        const step=this.motion&&a.prev!==a.pos&&t<1?Math.sin(t*12.56)*1.4:0
        g.save();g.translate(u,v);g.scale(scale,scale)
        g.fillStyle='#192d2799';g.fillRect(-3,2,7,2)
        g.fillStyle='#382d25';g.fillRect(-2,0,1.6,3+step);g.fillRect(.5,0,1.6,3-step)
        g.translate(0,-Math.abs(step)*.5)
        g.fillStyle='#243332';g.fillRect(-2.7,-3,5.4,5)
        g.fillStyle=tint;g.fillRect(-2,-3,4,4)
        g.fillStyle='#563a2e';g.fillRect(-2,-6,4,3)
        g.fillStyle=['#dfa16c','#f4ba83','#bf7855','#935841'][a.id%4];g.fillRect(-1.6,-5,3.2,2.3)
        g.fillStyle=a.hunger?'#fe633c':'#fff2b7';g.fillRect(-2.3,-7,4.6,2)
        g.restore();continue
      }
      g.fillStyle=tint
      g.strokeStyle='#10241ddd';g.lineWidth=radius*.55
      g.beginPath();g.arc(u,v,radius,0,7);g.stroke();g.fill()
    }
    const boxes=[]
    g.font='12px Georgia';g.textAlign='center'
    for(let [i,n] of labels.sort((a,b)=>b[1]-a[1])){
      if(boxes.length>=(s>9?8:3))break
      const [u,v]=this.point(i),top=v-Math.min(32,3*s)-12
      if(u<62||u>this.room-62||top<86||top>H-96||boxes.some(([a,b])=>Math.abs(a-u)<125&&Math.abs(b-top)<34))continue
      boxes.push([u,top])
      g.fillStyle='#102626dc';g.fillRect(u-56,top-13,112,20)
      g.fillStyle='#ffe8ae';g.fillText(siteName(i)+' · '+n,u,top+1)
    }
    if(this.ping>=0||this.hover>=0){
      let [u,v]=this.point(this.hover>=0?this.hover:this.ping)
      g.strokeStyle='#fff7bc';g.lineWidth=2
      for(const r of [18,26+4*Math.sin(phase*3)]){
        g.beginPath();g.arc(u,v,r,0,7);g.stroke()
      }
    }
    if(focus){
      g.beginPath();g.arc(...this.displayPoint(focus,t),Math.max(13,Math.min(28,s*.5+7)),0,7);g.strokeStyle='#ffce69';g.lineWidth=2;g.stroke()
    }
  }
}
