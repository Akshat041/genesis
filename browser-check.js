try{
  const check=(condition,name)=>{if(!condition)throw Error(name)}
  $('play').click()
  check(paused,'Pause')
  $('step').click()
  check(world.day===1,'Step')
  const expected=world.metrics()
  $('inspect').click()
  check(!$('individual').hidden,'Inspector')
  $('back').click()
  $('compare').click();$('pin').click();$('close').click()
  $('config').click()
  $('rain').value=0;$('apply').click()
  check(world.rain===0,'Environment')
  $('new').click();$('reset').click();$('step').click()
  check(JSON.stringify(expected)===JSON.stringify(world.metrics()),'Reset')
  check(pin.data.at(-1).day===1,'Pin')
  for(let b of document.querySelectorAll('[data-layer]')){
    b.click();view.draw(null,1);check(view.mode===b.dataset.layer,'Map layer')
  }
  $('compare').click()
  check($('summary').textContent.includes('Pinned'),'Comparison')
  $('close').click()
  for(let j=0;j<14;j++)$('step').click()
  check(entries.some(e=>e.title.includes('takes root')),'Settlement story')
  openStory(entries.find(e=>e.title.includes('takes root')))
  check(view.ping>=0&&view.zoom>1,'Locate event')
  $('return').click();$('inspect').click();$('step').click();view.draw(selected,.5,100)
  check(view.path.length===1&&view.tracking,'Follow trail')
  $('back').click()
  document.title='PASS'
  document.body.insertAdjacentHTML('afterbegin','<b>PASS · Browser smoke checks completed</b>')
}catch(error){
  document.body.textContent='FAIL · '+error.message
  document.title='FAIL'
  throw error
}
