// Produce optional offline bundles from the same scripts used by Pages.
const fs=require('node:fs')
const read=name=>fs.readFileSync(name,'utf8')
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
for(let file of ['engine.js','map.js','app.js']){
  html=html.replace('<script src="'+file+'"></script>',()=>'<script>'+read(file)+'</script>')
}
fs.writeFileSync('GENESIS.html',html.replace('<!doctype html>','<!doctype html>\n<!--'+read('LICENSE')+'-->'))
fs.writeFileSync('browser-test.html',html.replace('</html>','<script>'+read('browser-check.js')+'</script></html>'))
