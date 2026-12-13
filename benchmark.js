const {World}=require('./engine')
const assert=require('node:assert/strict')
for(let count of [200,1000,5000,10000]){
  let start=performance.now(),w=new World('1859',count),ready=performance.now()
  for(let i=0;i<60;i++)w.tick()
  let done=performance.now()
  assert.deepEqual(w.audit(),[0,0])
  console.log({count,setupMs:Math.round(ready-start),daysPerSecond:+(60000/(done-ready)).toFixed(1),survivorsAndNewborns:w.people.length})
}
