const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
test('controller with simulated DOM pins, resets, and exports replayable observations',()=>{
  const context=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})
  const ids=new Map()
  const element=()=>({dataset:{},children:[],clientHeight:720,clientWidth:1280,value:'pop',
    classList:{toggle(){},remove(){}},getContext:()=>context,close(){this.open=false},showModal(){this.open=true}})
  const document={createElement:element,querySelectorAll:()=>[],getElementById(id){
    if(!ids.has(id))ids.set(id,element())
    return ids.get(id)
  }}
  const env={window:{addEventListener(){}},document,devicePixelRatio:1,performance,requestAnimationFrame(){},assert}
  for(let name of ['engine','map','app'])vm.runInNewContext(fs.readFileSync(name+'.js','utf8'),env)
  let data=vm.runInNewContext(`
    $('play').onclick()
    assert.ok(paused)
    for(let j=0;j<11;j++)$('step').onclick()
    inspect();$('back').onclick()
    $('compare').onclick();$('pin').onclick();$('dialog').close()
    $('new').onclick();$('reset').onclick()
    $('config').onclick();$('rain').value=10;$('fertility').value=150;$('apply').onclick()
    for(let j=0;j<16;j++)$('step').onclick()
    $('compare').onclick()
    assert.match($('summary').innerHTML,/Pinned · Day 11/)
    assert.equal(world.day,16)
    $('target').value=19
    $('runTo').onsubmit({preventDefault(){}})
    speed=100
    for(let t=1;t<6;t++)frame(last+100)
    assert.equal(world.day,19)
    assert.ok(paused)
    for(let mode of ['terrain','homes','food']){view.mode=mode;view.draw(null,1)}
    JSON.stringify({current:record(),pin})
  `,env)
  const dir=fs.mkdtempSync(join(tmpdir(),'genesis-')),file=join(dir,'run.json')
  try{
    fs.writeFileSync(file,data)
    assert.match(execFileSync(process.execPath,['replay.js',file],{encoding:'utf8'}),/Verified/)
  }finally{fs.rmSync(dir,{recursive:true})}
})
test('field journal and camera preserve model 2 observations across 500 days',()=>{
  const control=require('./example.json').pin
  const engine=fs.readFileSync('engine.js','utf8')
  const app=fs.readFileSync('app.js','utf8')
  const map=fs.readFileSync('map.js','utf8')
  const ctx={assert,control}
  vm.runInNewContext(engine+'\n'+map+'\nlet selected,world=new World(),view={path:[]},fmt=String;\n'+
    app.slice(app.indexOf('let entries='),app.indexOf('function storyHTML'))+`
    logStory('start','start')
    selected=world.people[0]
    for(let i=1;i<=500;i++){
      advance()
      if(i%5===0)assert.equal(JSON.stringify(world.metrics()),JSON.stringify(control.data[i/5]))
      if(i===15){
        assert.ok(entries.some(e=>e.title.includes('takes root')&&world.built[e.site]))
        assert.ok(entries.some(e=>e.title==='A new generation'))
        assert.ok(entries.some(e=>e.title==='The first barter'))
        assert.equal(view.path.length,12)
      }
    }
    assert.ok(entries.length<=60)
    assert.ok(world.audit().every(x=>x===0))
  `,ctx)
})
