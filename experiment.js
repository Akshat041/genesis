// Matched terrain and founders. Suppress births in both arms to isolate social
// organization from the demographic effect of switching off reproduction.
const {World}=require('./engine')
const assert=require('node:assert/strict')
const rows=[]
for(const seed of ['1859','42','delta','641','reef']){
  for(const mode of ['standard','no attraction','no contact']){
    const w=new World(seed,200,100,0,{contacts:mode!=='no contact',attraction:mode!=='no attraction'})
    for(let day=1;day<=200;day++)w.tick()
    assert.deepEqual(w.audit(),[0,0])
    const {pop,settlements,trades,gifts,withdrawals}=w.metrics()
    rows.push({seed,mode,pop,settlements,sites:w.villages.length,trades,gifts,withdrawals})
  }
}
console.table(rows)
