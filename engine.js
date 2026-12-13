'use strict';
// One cell is one foraging site. No browser dependencies.
function randomStream(seed){
  let s=2166136261
  for(const c of String(seed)) s=Math.imul(s^c.charCodeAt(0),16777619)
  return ()=>{
    s=(s+0x6D2B79F5)|0
    let t=Math.imul(s^s>>>15,1|s)
    t^=t+Math.imul(t^t>>>7,61|t)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
function noise(r){
  const grid=Float32Array.from({length:65536},r)
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
  return (x,y)=>{
    let i=Math.floor(x),j=Math.floor(y),k=(i+j*256)&65535
    return mix(mix(grid[k],grid[(k+1)&65535],x-i),mix(grid[(k+256)&65535],grid[(k+257)&65535],x-i),y-j)
  }
}
class World{
  constructor(seed='1859',count=200,rain=100,fertility=100,{contacts=true,attraction=true}={}){
    if(!Number.isInteger(count)||count<1||count>10000)throw RangeError('Founders must be 1–10000')
    Object.assign(this,{seed,count,rain,fertility,contacts,attraction,day:0,pooled:0,drawn:0,renew:randomStream("renew:"+seed),next:1,births:0,deaths:0,trades:0,gifts:0,
      people:[],villages:[],events:[],history:[],changes:[],r:randomStream(seed)})
    const scale=Math.max(1,Math.sqrt(count/400))
    const w=this.w=Math.round(168*scale),h=this.h=Math.round(120*scale),n=w*h
    for(let key of ['height','green','food','cap','wood','trees','built'])this[key]=new Float32Array(n)
    const f=noise(this.r), land=this.land=[]
    this.near=[]
    this.head=new Int32Array(n)
    this.stores=new Uint8Array(n)
    this.ledger={food:0,wood:0,grown:0,timber:0,eaten:0,rot:0,lost:0}
    for(let i=0;i<n;i++){
      let x=i%w,y=i/w|0,u=x/w*2-1,v=y/h*2-1
      let z=.43-.82*(u*u+v*v)-.55*Math.pow(Math.max(Math.abs(u),Math.abs(v)),10)+1.04*(f(x/43,y/43)-.5)+.39*(f(x/18,y/18)-.5)+.17*(f(x/7,y/7)-.5)+.08*(f(x/2,y/2)-.5)
      if(!x||!y||x===w-1||y===h-1)z=-1
      this.height[i]=z
      if(z<=0)continue
      land.push(i)
      let m=this.green[i]=f(x/16+67,y/16)*.72+.28*this.r()
      this.ledger.food+=this.food[i]=this.cap[i]=z>.59?1:Math.ceil(2+8*m)
      this.ledger.wood+=this.wood[i]=this.trees[i]=m>.56&&z<.56&&z>.05?6:0
    }
    for(let i of land)this.near[i]=[i,i-1,i+1,i-w,i+w,i-w-1,i-w+1,i+w-1,i+w+1].filter(j=>this.cap[j])
    for(let i=0;i<count;i++){
      let a=this.add(this.pick(land),8+Math.floor(this.r()*8),Math.floor(this.r()*4))
      a.age=60+Math.floor(this.r()*400)
      this.ledger.food+=a.food
      this.ledger.wood+=a.wood
    }
    this.wild=this.ledger.food-this.people.reduce((s,a)=>s+a.food,0)
    this.sample()
  }
  pick(list){return list[Math.floor(this.r()*list.length)]}
  add(pos,food,wood,parent){
    const trait=k=>parent?Math.min(1,Math.max(0,parent[k]+.3*(this.r()-.5))):this.r()
    let a={id:this.next++,pos,prev:pos,food,wood,age:0,hunger:0,parent:parent?.id,
      life:600+Math.floor(this.r()*500),social:trait('social'),craft:trait('craft'),
      roam:trait('roam'),trust:new Map(),memory:[],action:'Arriving',cool:0,home:-1,lastVisit:-Infinity,second:-Infinity,third:-Infinity,local:-1,link:-1}
    this.people.push(a)
    return a
  }
  bond(a,b,action){
    for(let p of [a,b]){
      let id=p===a?b.id:a.id
      if(!p.trust.has(id)&&p.trust.size>=8)p.trust.delete(p.trust.keys().next().value)
      p.trust.set(id,Math.min(10,(p.trust.get(id)||0)+1))
      p.memory.unshift('D'+this.day+' · '+action+' #'+id)
      p.memory.length=Math.min(4,p.memory.length)
    }
  }
  exchange(a,b){
    let [rich,poor]=a.food>b.food?[a,b]:[b,a]
    if(rich.food>=6&&poor.food<=3){
      if(poor.wood&&rich.wood<6){
        poor.wood--;rich.wood++;poor.food+=3;rich.food-=3
        this.trades++;this.bond(a,b,'Bartered with')
        rich.action=poor.action='Trading'
      }else if(this.r()<rich.social+.08*(rich.trust.get(poor.id)||0)){
        poor.food+=2;rich.food-=2;this.gifts++;this.bond(a,b,'Shared food with')
        rich.action='Giving food';poor.action='Receiving food'
      }
    }
    if(a.food>=9&&b.food>=9&&a.age>=65&&b.age>=65&&a.cool<=0&&b.cool<=0&&
      this.people.length<10000&&this.r()<.034*this.fertility/100*(1+.12*(a.trust.get(b.id)||0))){
      a.food-=4;b.food-=4;a.cool=b.cool=65
      let c=this.add(a.pos,8,0,a)
      this.births++;this.bond(a,b,'Co-parent with');this.bond(c,a,'Family');this.bond(c,b,'Family')
    }
  }
  // A passing visitor can discover a site, but only repeat visitors count.
  visit(a,site){
    if(site<0)return
    if(a.home!==site){
      if(a.home>=0&&this.built[site]<=this.built[a.home])return
      a.home=site
      a.lastVisit=a.second=a.third=-Infinity
    }
    a.local=site
    a.third=a.second;a.second=a.lastVisit;a.lastVisit=this.day
  }
  resident(a){return a.home>=0&&this.day-a.third<14}
  census(){
    if(this.countedDay===this.day)return this.members
    const m=new Map()
    for(let a of this.people)if(this.resident(a))m.set(a.home,(m.get(a.home)||0)+1)
    this.countedDay=this.day
    return this.members=m
  }
  // Local grain is a transfer. Deposits precede withdrawals, then all eat.
  provision(n){
    const P=this.people
    for(let j=0;j<n;j++){
      const a=P[j],i=a.local
      if(i>=0&&this.resident(a)&&a.food>=11&&this.stores[i]<this.built[i]&&this.r()<a.social){
        a.food--;this.stores[i]++;this.pooled++;a.action='Storing grain'
      }
    }
    for(let j=0;j<n;j++){
      const a=P[j],i=a.local
      if(i>=0&&a.food===0&&this.stores[i]&&this.resident(a)){
        a.food++;this.stores[i]--;this.drawn++;a.action='Using communal grain'
      }
      if(a.food){a.food--;this.ledger.eaten++;a.hunger=Math.max(0,a.hunger-1)}
      else a.hunger++
    }
  }
  move(a){
    a.local=-1
    if(this.day-a.lastVisit>30)a.home=-1
    const home=this.attraction&&a.home>=0&&a.food>8
    const hx=a.home%this.w,hy=a.home/this.w|0
    const before=home?Math.abs(a.pos%this.w-hx)+Math.abs((a.pos/this.w|0)-hy):0
    let best=-Infinity,target=a.pos
    for(let i of this.near[a.pos]){
      let score=Math.min(this.food[i],4)*(a.food<6?2:.55)+
        (a.wood<5&&this.wood[i]?a.craft*3:0)+this.r()*(1+4*a.roam)
      let j=this.head[i]
      if(j>=0&&this.people[j]===a)j=a.link
      if(this.contacts&&j>=0)score+=a.social*2+(a.trust.get(this.people[j].id)||0)*.35-(a.food<4?2:0)
      if(this.attraction&&this.built[i])score+=a.social*2
      if(home)score+=(before-Math.abs(i%this.w-hx)-Math.abs((i/this.w|0)-hy))*(.5+a.social*2)
      if(score>best){best=score;target=i}
    }
    a.prev=a.pos;a.pos=target
  }
  tick(){
    this.day++
    const P=this.people,L=this.ledger,n=P.length,r=this.r
    this.head.fill(-1)
    // Shuffle claims to remove permanent first-mover advantage.
    for(let j=n-1;j>0;j--){
      let k=Math.floor(r()*(j+1)),tmp=P[j];P[j]=P[k];P[k]=tmp
    }
    for(let j=0;j<n;j++){const a=P[j];a.link=this.head[a.pos];this.head[a.pos]=j}
    for(let a of P)this.move(a)
    this.head.fill(-1)
    for(let j=0;j<n;j++){
      let a=P[j],i=a.pos
      a.link=this.head[i];this.head[i]=j
      a.age++;a.cool--;a.action='Exploring'
      if(this.wood[i]&&a.wood<7&&a.food>3&&r()<.35+.6*a.craft){
        a.wood++;this.wood[i]--;a.action='Cutting wood'
      }else if(this.food[i]&&a.food<15){
        let take=Math.min(this.food[i],2+(r()>.6?1:0))
        a.food+=take;this.food[i]-=take;this.wild-=take;a.action='Foraging'
      }
    }
    for(let j=0;j<n;j++){
      if(!this.contacts)break
      let a=P[j],i=a.pos,b=null,site=-1,rank=-1
      for(let k of this.near[i]){
        if(this.built[k]&&(site<0||this.built[k]>this.built[site]))site=k
        let t=this.head[k]
        if(t===j)t=a.link
        if(t<0)continue
        let p=P[t],score=(a.trust.get(p.id)||0)+r()+Math.abs(a.food-p.food)*.08
        if(score>rank){b=p;rank=score}
      }
      if(b)this.exchange(a,b)
      if(site<0&&a.home<0&&b&&a.wood>=2&&b.wood>=2&&r()<a.social*b.social*.18){
        a.wood-=2;b.wood-=2;this.built[i]=4;site=i;this.villages.push(i)
        this.bond(a,b,'Built with');a.action='Building'
        this.events.unshift({day:this.day,i,id:a.id,other:b.id})
        if(this.events.length>12)this.events.pop()
      }
      if(site>=0){
        this.visit(a,site)
        if(a.wood&&this.built[site]<30&&r()<.18*a.social){
          a.wood--;this.built[site]++;a.action='Building'
        }
      }
    }
    this.provision(n)
    let alive=0
    for(let a of P){
      if(a.hunger>=8||a.age>=a.life){
        this.deaths++;L.rot+=a.food;L.lost+=a.wood;a.dead=this.day
      }else P[alive++]=a
    }
    P.length=alive
    // Uniform sampling with replacement, proportional to fertile area.
    for(let j=0;j<this.land.length*.0432*this.rain/100;j++){
      let i=this.land[Math.floor(this.renew()*this.land.length)]
      if(this.food[i]<this.cap[i]){this.food[i]++;this.wild++;L.grown++}
      if(this.wood[i]<this.trees[i]&&this.renew()<.2){this.wood[i]++;L.timber++}
    }
    if(this.day%5===0)this.sample()
  }
  metrics(){
    let sum=0,weighted=0,hungry=0,members=this.census(),wealth=[]
    for(let a of this.people){
      wealth.push(a.food+3*a.wood)
      if(a.hunger)hungry++
    }
    wealth.sort((a,b)=>a-b)
    let pop=wealth.length
    wealth.forEach((v,i)=>{sum+=v;weighted+=(2*i-pop+1)*v})
    return {day:this.day,pop,hungry,gini:sum?weighted/(pop*sum):0,
      settlements:[...members.values()].filter(n=>n>=3).length,
      stock:this.wild,grain:this.pooled-this.drawn,withdrawals:this.drawn,births:this.births,deaths:this.deaths,trades:this.trades,gifts:this.gifts}
  }
  sample(){this.history.push(this.metrics())}
  audit(){
    let L=this.ledger,total=x=>x.reduce((a,b)=>a+b,0)
    return [L.food+L.grown-L.eaten-L.rot-total(this.stores)-total(this.food)-total(this.people.map(a=>a.food)),
      L.wood+L.timber-L.lost-total(this.wood)-total(this.built)-total(this.people.map(a=>a.wood))]
  }
}
if(typeof module!=='undefined')module.exports={World,randomStream}
