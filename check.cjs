const {chromium}=require('playwright'),fs=require('fs'),esbuild=require('esbuild'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1100,height:660}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto('file://'+process.cwd()+'/index.html')
 await p.evaluate(()=>window.ready);await p.waitForTimeout(650)
 await p.screenshot({path:'/tmp/menu.png'})
 await p.click('#audio')
 await p.click('#start')
 await p.waitForTimeout(500)
 await p.screenshot({path:'/tmp/start.png'})
 await p.keyboard.press('Escape')
 await p.waitForSelector('#start:visible')
 const pausedStats=await p.textContent('#stats')
 await p.setViewportSize({width:1200,height:630})
 await p.click('#full')
 await p.waitForFunction(()=>!!document.fullscreenElement)
 await p.click('#full')
 await p.waitForFunction(()=>!document.fullscreenElement)
 await p.waitForTimeout(200)
 assert.equal(await p.textContent('#stats'),pausedStats)
 assert.ok(await p.evaluate(()=>{
  const canvas=document.querySelector('canvas:not([hidden]) + canvas')
  if(!canvas||canvas.hidden)return false
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  return data.some((v,i)=>i%4===0&&v>180)
 }))
 await p.screenshot({path:'/tmp/paused.png'})
 await p.click('#start')
 await p.waitForSelector('#hud:visible')
 assert.equal(await p.locator('canvas + canvas').isVisible(),false)
 await p.setViewportSize({width:1100,height:660})
 await p.setViewportSize({width:900,height:560})
 await p.keyboard.press('Tab')
 await p.waitForSelector('#slots')
 assert.equal(await p.locator('#slots section').count(),12)
 await p.screenshot({path:'/tmp/inventory.png'})
 await p.keyboard.press('j')
 await p.waitForSelector('#paper')
 await p.screenshot({path:'/tmp/journal.png'})
 await p.keyboard.press('Space')
 await p.keyboard.press('k')
 await p.waitForFunction(()=>localStorage.getItem('lastlight.shift.v1'))
 await p.reload()
 await p.click('#resume')
 await p.waitForSelector('#hud:visible')
 await p.route('https://shift.test/',route=>route.fulfill({body:'<html></html>',contentType:'text/html'}))
 await p.goto('https://shift.test/')
 const code=fs.readFileSync('game.js','utf8').split('let last=performance.now()')[0]+`
 lock=()=>{}
 $('#classic').click()
 function step(n,...k){keys.clear();k.forEach(c=>keys.add('Key'+c));while(n--&&state==='game')update(.05);keys.clear()}
 const use=()=>window.onkeydown({code:'KeyE'})
 step(45,'W');use();step(22,'D','W');use()
 step(6,'A');step(28,'W');use();step(14,'W')
 window.entry=[player.x,player.z,keeper.hint()]
 for(let i=0;i<4;i++){window.onkeydown({code:'KeyR'});step(92)}

 window.level=keeper.floor;use()
 window.path=[player.x,player.z,fuel,tower]
 step(2520);render()
 window.travel=()=>{
 $('#classic').click();const trip=[]
 for(let i=1;i<=3;i++){
  reset();use()
  if(i===2)step(18,'D')
  if(i===3){step(17,'W');step(18,'A')}
  step(i===1?74:i===3?78:80,'W')
  if(i===1)render()
  use()
  trip.push(ports.indexOf(port))
  step(80,'W');use();trip.push(!crates[i-1].visible)
  step(80,'S');use();step(i===1?74:i===3?78:80,'W');use()
  trip.push(!sailing&&port===ports[0])
 }
 reset();use();step(64,'W');render()
 return trip
 }
 window.atmos=()=>{
  reset();step(1);atmosphere()
  const lit=torch.visible
  window.onkeydown({code:'KeyF'});atmosphere()
  const off=!torch.visible
  audio();thunderAt=0;step(1)
  const strike=bolt.visible
  $('#flashes').checked=false;step(1)
  const safe=!bolt.visible
  transmission('Проверка');step(1)
  const radio=!$('#radio').hidden
  use();step(62,'W')
  return [lit,off,strike,safe,radio,uniforms.deep.value.w>0,sound]
 }
 window.rooms=()=>{
  reset();step(1)
  function pose(x,z,a,p){
   player.set(7+x,3.72,z);yaw=a;pitch=p;step(1)
  }
  function pull(x,y){
   const before=keeper.hint()
   keeper.begin();const moving=keeper.busy
   look(x,y);keeper.release();step(1)
   return [before,moving]
  }
  pose(0,5.5,0,-.25)
  const door=pull(160,0)
  step(18,'W')
  const entry=keeper.inside()
  pose(0,2.33,0,0)
  const gallery=scene.getObjectByName('Gallery')
  gallery.updateWorldMatrix(true,true)
  const rim=new T.Box3()
  gallery.traverse(o=>{
   if(!o.isMesh||o.material.name!=='Brass')return
   const vertices=o.geometry.attributes.position
   for(let j=0;j<vertices.count;j++){
    const pt=new V().fromBufferAttribute(vertices,j).applyMatrix4(o.matrixWorld)
    if(Math.hypot(pt.x-7,pt.z)<1.3)rim.expandByPoint(pt)
   }
  })
  if(rim.isEmpty()||!rim.containsPoint(beam.position))throw Error('Lamp alignment')
  function clearance(){
   if(Math.hypot(cam.position.x-7,cam.position.z)<1.45&&cam.position.y+.45>rim.min.y)
    throw Error('Insufficient lamp clearance')
  }
  function checkSpiral(dir){
   keeper.climb(dir,yaw,pitch)
   for(let i=0;i<11;i++){step(1);clearance()}
   for(let i=0;i<68;i++){
    const before=player.clone()
    step(1)
    clearance()
    const motion=player.clone().sub(before).setY(0).normalize()
    const view=cam.getWorldDirection(new V()).setY(0).normalize()
    if(view.dot(motion)<.99)throw Error('Stair camera misaligned: '+dir+' frame '+i)
   }
   for(let i=0;i<13;i++){step(1);clearance()}
  }
  for(let i=0;i<4;i++)checkSpiral(1)
  const up=keeper.floor
  for(let i=0;i<4;i++)checkSpiral(-1)
  const down=keeper.floor
  keeper.climb(1,yaw,pitch);step(92)
  player.set(7.63,7.27,-1.88);yaw=0;pitch=-.08;step(1)
  const handle=keeper.hint()
  keeper.begin()
  for(let [x,y] of [[40,40],[-40,40],[-40,-40],[40,-40]])look(x,y)
  keeper.release();step(1)
  const reserve=fuel
  player.set(7,7.27,2.33);keeper.climb(-1,0,0);step(92)
  pose(1.78,0,Math.PI/2,0)
  const lever=pull(0,120)
  pose(2.2,2.37,0,-.9)
  const crate=keeper.hint()
  keeper.begin()
  const held=keeper.busy
  look(0,-280);step(12)
  keeper.rotate(true);look(42,16);step(4)
  keeper.release();step(40)
  pose(0,-1.8,0,-.83)
  const drawer=pull(0,150)
  pose(-1.73,-1.41,.71,-.28)
  step(35);render()
  return {door,entry,up,down,lever,crate,held,drawer,reserve,handle}
 }
 window.viewRoom=()=>{
  player.set(7,3.72,2.33);yaw=0;pitch=-.07
  keeper.climb(1,0,0);step(92)
  keeper.climb(1,0,0);step(92)
  yaw=-.79;pitch=-.26;step(36);render()
 }
 const key=code=>window.onkeydown({code,preventDefault(){}})
 function stand(x,z,a=0,p=-.1){
  player.set(x,3.72+keeper.floor*3.55,z);yaw=a;pitch=p;step(1)
 }
 function level(dir){
  stand(7,2.33);key(dir>0?'KeyR':'KeyC');step(92)
 }
 window.previewCan=()=>{
  stop('lost');$('#start').click();player.set(4.3,3.72,12.48);yaw=0;pitch=-.62;step(1);render()
 }
 window.firstShift=()=>{
  stop('lost');$('#start').click()
  step(45,'W');use();step(22,'D','W');use()
  step(6,'A');step(28,'W');use();step(14,'W')
  key('KeyR');step(92);stand(7,-1.8,0,-.83);use()
  level(-1);key('KeyC');step(1)
  step(28,'W','A');step(13,'W');use()
  step(31,'D');use();use()
  key('KeyK')
  const saved=readSave()
  if(!saved)throw Error('No saved shift')
  reset();restoreShift(saved)
  step(28,'S');step(14,'A');step(5,'S');render()
  return [s.power,s.running,s.installed,s.below,Math.round(s.tank),s.cans]
 }
 window.testWatch=()=>{key('KeyT')}
 window.testNight=()=>{
  key('Space');key('KeyR');step(1)
  key('Space');step(1);key('Space');step(1)
  if(s.power||!s.trip)throw Error('Missing outage')
  key('KeyC');step(28,'D','W');step(13,'W');use()
  step(28,'S');step(20,'A');step(5,'S');key('KeyR')
  step(24,'W');step(4);render()
  return [s.trip,s.power,s.below,watcher.visible]
 }
 window.completeShift=()=>{
  step(42);level(1);level(1);level(1)
  stand(7,-1.9);use()
  level(-1);stand(5.05,.3);use()
  const won=state
  $('#start').click();key('KeyF');s.battery=.002;step(1)
  const empty=!torchOn;key('KeyB')
  advanceTime(1200);s.dark=149.98;step(1)
  return [won,empty,s.cells,state]
 }
 window.test=()=>{
 step(3000);let lost=state
 $('#classic').click()
 for(let i=0;i<10000&&state==='game';i++){
 if(!night){tower=true;fuel=44}
 if(foes.length)angle=foes[0].a
 step(1)
 }
 return [lost,state,hp]
 }
 })()`
 await p.setContent(fs.readFileSync('index.html','utf8').split('<script>')[0])
 await p.addScriptTag({content:esbuild.buildSync({stdin:{contents:code,resolveDir:process.cwd()},loader:{'.glb':'binary'},bundle:true,write:false}).outputFiles[0].text})
 await p.evaluate(()=>window.ready)
 console.log(await p.evaluate(()=>[window.entry,window.level,window.path]),errors)
 assert.deepEqual(await p.evaluate(()=>window.path.slice(2)),[44,true])
 await p.screenshot({path:'/tmp/night.png'})
 const result=await p.evaluate(()=>window.test())
 const trip=await p.evaluate(()=>window.travel())
 console.log(result,trip,errors)
 await p.screenshot({path:'/tmp/trip.png'})
 assert.deepEqual(await p.evaluate(()=>window.atmos()),Array(7).fill(true))
 const rooms=await p.evaluate(()=>window.rooms())
 console.log(rooms,errors)
 await p.screenshot({path:'/tmp/desk.png'})
 await p.evaluate(()=>window.viewRoom())
 await p.screenshot({path:'/tmp/room.png'})
 await p.evaluate(()=>window.previewCan())
 await p.screenshot({path:'/tmp/jerrycan.png'})
 const restored=await p.evaluate(()=>window.firstShift())
 console.log('restored',restored)
 await p.screenshot({path:'/tmp/cellar.png'})
 assert.deepEqual(restored,[true,true,true,true,480,0])
 await p.evaluate(()=>window.testWatch())
 await p.screenshot({path:'/tmp/watch.png'})
 const outage=await p.evaluate(()=>window.testNight())
 console.log('outage',outage)
 await p.screenshot({path:'/tmp/observer.png'})
 assert.deepEqual(outage,[true,true,false,true])
 const shift=await p.evaluate(()=>window.completeShift())
 console.log('shift',shift)
 assert.deepEqual(shift,['won',true,1,'lost'])
 assert.equal(rooms.reserve,32)
 assert.ok(rooms.door[1]&&rooms.entry&&rooms.up===4&&rooms.down===0&&rooms.lever[1]&&rooms.held&&rooms.drawer[1])
 assert.deepEqual(trip,[1,true,true,2,true,true,3,true,true])
 assert.deepEqual(result,['lost','won',5]);assert.equal(errors.length,0)
 }finally{await b.close()}
})()
