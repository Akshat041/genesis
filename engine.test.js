const test=require('node:test')
const assert=require('node:assert/strict')
const {World}=require('./engine')
const advance=(w,n)=>{for(let i=0;i<n;i++)w.tick();return w}

test('founders enter an unbuilt, seeded landscape',()=>{
  let w=new World()
  assert.equal(w.people.length,200)
  assert.equal(w.villages.length,0)
  assert.ok(w.people.every(a=>a.home===-1&&a.memory.length===0))
  assert.notDeepEqual(w.height,new World('other').height)
  assert.throws(()=>new World('x',10001),RangeError)
})
test('same interventions reproduce agents, terrain stocks and history',()=>{
  function run(){
    let w=advance(new World('river'),76)
    w.rain=30;w.fertility=150
    return advance(w,87)
  }
  let a=run(),b=run()
  for(let key of ['history','people','food','built','wood','ledger'])assert.deepEqual(a[key],b[key])
})
test('long run conserves stocks, population and spatial bounds',()=>{
  let w=new World()
  for(let d=1;d<=2000;d++){
    w.tick()
    assert.equal(w.people.length,w.count+w.births-w.deaths)
    if(d%25)continue
    assert.deepEqual(w.audit(),[0,0])
    assert.ok(w.people.every(a=>w.near[a.prev].includes(a.pos)&&a.food>=0&&a.wood>=0&&a.trust.size<=8&&a.memory.length<=4))
    for(let key of ['food','wood'])assert.ok(w[key].every((x,i)=>x>=0&&x<=w[key==='food'?'cap':'trees'][i]))
  }
  for(let k of ['settlements','births','deaths','gifts','trades'])assert.ok(w.history.some(m=>m[k]>0))
})
test('barter moves exactly three food for one timber and records a tie',()=>{
  let w=new World('a',2),[a,b]=w.people
  Object.assign(a,{food:10,wood:0});Object.assign(b,{food:1,wood:1})
  w.exchange(a,b)
  assert.deepEqual([a.food,a.wood,b.food,b.wood,a.trust.get(b.id)],[7,1,4,0,1])
})
test('no renewal or reproduction when disabled',()=>{
  let w=advance(new World('1859',200,0,0),1100)
  assert.deepEqual([w.ledger.grown,w.ledger.timber,w.births,w.people.length],[0,0,0,0])
  assert.deepEqual(w.audit(),[0,0])
})
test('wealth Gini matches two-person examples',()=>{
  let w=new World('a',2),[a,b]=w.people
  a.food=b.food=a.wood=b.wood=0
  assert.equal(w.metrics().gini,0)
  b.wood=1;assert.equal(w.metrics().gini,.5)
  a.food=3;assert.equal(w.metrics().gini,0)
})
test('two simultaneous claims cannot duplicate a last ration',()=>{
  let w=new World('a',2,0,0),i=w.people[0].pos
  w.food.fill(0);w.food[i]=1
  for(let a of w.people){a.pos=i;a.food=0}
  w.tick()
  assert.equal(w.ledger.eaten,1)
  assert.equal(w.metrics().hungry,1)
})
test('a last-minute gift saves an earlier claimant before consumption',()=>{
  let w=new World('rescue',2,0,0)
  const [a,b]=w.people
  w.move=()=>{}
  b.pos=a.pos
  w.food[a.pos]=w.wood[a.pos]=0
  Object.assign(a,{food:0,wood:0,hunger:7})
  Object.assign(b,{food:10,social:1})
  w.r=()=>.75
  const exchange=w.exchange.bind(w)
  // Only the second initiator can offer assistance in this fixture.
  w.exchange=(x,y)=>{if(x===b)exchange(x,y)}
  w.tick()
  assert.equal(w.people.length,2)
  assert.deepEqual([a.food,a.hunger,b.food,w.gifts],[1,6,7,1])
})
test('residence requires repeated visits and expires even at intact sites',()=>{
  const w=new World('residents',3),i=w.people[0].pos
  w.built[i]=4
  for(let day=1;day<=3;day++){
    w.day=day
    for(let a of w.people)w.visit(a,i)
    assert.equal(w.metrics().settlements,day===3?1:0)
  }
  w.day=14;assert.equal(w.metrics().settlements,1)
  w.day=15;assert.equal(w.metrics().settlements,0)
  w.day=34;w.move(w.people[0]);assert.equal(w.people[0].home,-1)
})
test('local grain can reach a hungry resident even when donor acts last',()=>{
  const w=new World('pool',2),[a,b]=w.people,i=a.pos
  w.built[i]=4
  for(w.day=1;w.day<=3;w.day++){w.visit(a,i);w.visit(b,i)}
  a.food=0;b.food=12;b.social=1
  w.provision(2)
  assert.deepEqual([w.pooled,w.drawn,w.stores[i],a.hunger,b.food,w.ledger.eaten],[1,1,0,0,10,2])
  b.local=-1;w.provision(2)
  assert.equal(w.pooled,1)
})
test('running totals agree with independently counted food and stores',()=>{
  let w=new World()
  const sum=arr=>arr.reduce((x,y)=>x+y,0)
  for(let d=0;d<20;d++){
    advance(w,20)
    assert.equal(w.metrics().stock,sum(w.food))
    assert.equal(w.metrics().grain,sum(w.stores))
    assert.ok(w.stores.every((v,i)=>v<=w.built[i]))
    assert.deepEqual(w.audit(),[0,0])
  }
  assert.ok(w.drawn>0)
})
test('isolating agents preserves initial conditions but removes co-building',()=>{
  let a=new World('42',200,100,0),b=new World('42',200,100,0,{contacts:false})
  assert.deepEqual(a.people,b.people)
  assert.deepEqual(a.height,b.height)
  advance(a,200);advance(b,200)
  assert.ok(a.metrics().settlements>0&&a.trades>0&&a.gifts>0)
  assert.deepEqual([b.villages.length,b.metrics().settlements,b.trades,b.gifts],[0,0,0,0])
})
test('different renewal rates cannot shift the behavioral RNG in a static world',()=>{
  const a=new World('rng',1,0),b=new World('rng',1,150)
  for(const w of [a,b]){w.people=[];advance(w,20)}
  assert.equal(a.r(),b.r())
})
