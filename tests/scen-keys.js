module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),run=n=>ev(n=>{for(let i=0;i<n;i++)Game.frame(1/60)},n),st=async t=>console.log(t,await ev(()=>{const a=Game.s.team[0];return `${a.where} hd ${a.hd.toFixed(2)} view ${a.view.toFixed(2)} speed ${a.speed.toFixed(2)} gaze ${Game.gaze.x.toFixed(2)} | ${document.getElementById('tip').textContent}`}));
 await ev(()=>{Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'})});await pic('card');await ev(()=>{Game.shut();for(let i=0;i<260;i++)Game.frame(1/60)});
 await p.keyboard.down('ArrowUp');await run(100);await st('up');await p.keyboard.down('ArrowLeft');await run(24);await st('up and left');await pic('kleft');await p.keyboard.up('ArrowLeft');await run(50);await st('let go');
 await p.keyboard.up('ArrowUp');await run(30);await p.keyboard.down('ArrowRight');await run(62);await st('right on the spot');await pic('kspin');await p.keyboard.up('ArrowRight');
 // drag to look
 await p.mouse.move(700,250);await p.mouse.down();await p.mouse.move(900,250,{steps:5});await run(20);await st('dragging');await pic('kdrag');await p.mouse.up();await run(140);await st('drag gone');
 // steering all yours: a bend is not followed
 await ev(()=>Game.setHelp(false));await p.keyboard.down('ArrowUp');await run(200);await st('no help');await pic('kfree');await ev(()=>Game.setHelp(true));await run(90);await st('help again');await p.keyboard.up('ArrowUp');
 console.log(await ev(()=>{let n=drive(s=>s.i===1&&s.team[0].where==='zone'&&s.team[0].lap);return n}));await run(1);await ev(()=>Game.shut());await p.keyboard.down('KeyW');await p.keyboard.down('KeyD');await run(18);await st('zone, turning right');await pic('kzone');await p.keyboard.up('KeyD');await run(40);await st('straight on');await run(130);await st('help brings you round');await pic('kzone2');await p.keyboard.up('KeyW');
};
