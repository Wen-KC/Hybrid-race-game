module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a);
 // two thumbs on the pull: right drags the rope, left works the stick; never lifting the right thumb
 console.log(await ev(()=>{Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();drive(s=>s.i===2&&s.phase==='station'&&s.q.on&&!s.q.turn);Game.lift('A');Game.frame(1/60);const s=Game.s,e=document.getElementById('rope'),r=e.getBoundingClientRect(),P=(t,x,y)=>e.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true,cancelable:true}));
  const x0=r.left+r.width/2;let y=r.top+22,ph='down',n=0,pulls=0,aside=0,log=[];const t0=s.t,seen=new Set();P('pointerdown',x0,y);while(s.q.on&&n++<4000){const q=s.q;
   if(ph==='down'){y+=5;if(y>r.top+22+r.height*.66){ph='up';pulls++}}else if(ph==='up'){y-=9;if(y<=r.top+22){y=r.top+22;ph='down'}}
   P('pointermove',x0,y);Game.stick.y=ph==='down'&&q.box<1.6?-1:ph==='up'&&q.box>.7?1:0;Game.stick.x=0;
   if(q.pile>.5&&ph==='up'&&!q.drive){P('pointerup',x0,y);P('pointerdown',x0,y);P('pointermove',x0+30,y+2);P('pointermove',x0+70,y+4);aside++;P('pointerup',x0+70,y+4);P('pointerdown',x0,r.top+22);y=r.top+22;ph='down'}
   Game.frame(1/60);document.querySelectorAll('#toast p').forEach(e=>seen.add(e.textContent))}
  P('pointerup',x0,y);return JSON.stringify({ticks:n,pulls,aside,race:(s.t-t0).toFixed(0),len:s.q.len,faults:s.faults,seen:[...seen]})}));
 // the same with one press per pull
 console.log(await ev(()=>{const s=Game.s;const n0=drive(s=>s.q.len===1&&s.q.on&&!s.q.turn),t0=s.t,n=drive(s=>s.q.len===2);return 'computer, one length: '+n+' ticks, race '+(s.t-t0).toFixed(0)}));
 // championship gate, then a finished race
 await ev(()=>{document.getElementById('hold').click();document.getElementById('quit').click();document.getElementById('event-worlds').click()});await pic('gate');
 await ev(()=>{localStorage.setItem('x','1');Game.start({venue:'birmingham',format:'solo',division:'men',rdiv:'men',K:14,event:'city'});Game.shut();drive(()=>false)});await p.waitForTimeout(5400);await pic('end');await ev(()=>{document.getElementById('end').scrollTop=420});await pic('end2');
 console.log(await ev(()=>[document.getElementById('verdict').textContent,document.getElementById('rankTxt').innerText,document.getElementById('grew').hidden,document.getElementById('skills4').innerText].join(' | ')));
};
