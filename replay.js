const {World}=require('./engine')
const assert=require('node:assert/strict')
const input=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'))
for(let run of [input.current,input.pin].filter(Boolean)){
  assert.equal(run.model,2,"Requires GENESIS model 2 data. Use the original release for older exports.")
  const {seed,count,rain,fertility}=run.initial
  const w=new World(seed,count,rain,fertility)
  let index=0
  for(let point of run.data){
    while(w.day<point.day){
      while(run.changes[index]?.day===w.day+1){
        const change=run.changes[index++]
        w.rain=change.rain;w.fertility=change.fertility
      }
      w.tick()
    }
    assert.deepEqual(w.metrics(),point)
  }
  assert.deepEqual(w.audit(),[0,0])
  console.log('Verified',seed,w.metrics())
}
