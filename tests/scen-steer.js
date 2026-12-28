module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),log=async t=>console.log(t,await ev(()=>{const s=Game.s,a=s.team[s.me];return `${a.where} dist ${a.dist.toFixed(1)} d ${a.d.toFixed(2)} hd ${a.hd.toFixed(2)} view ${a.view.toFixed(2)} speed ${a.speed.toFixed(2)} | ${document.getElementById('seg').innerText.replace(/\n/g,' / ')} | ${document.getElementById('tip').textContent}`}));
 await ev(()=>{Object.defineProperty(window,'S0',{get:()=>Sim.C})});const go=(x,y,n)=>ev(([x,y,n])=>{Game.stick.x=x;Game.stick.y=y;for(let i=0;i<n;i++)Game.frame(1/60)},[x,y,n]);
 await ev(()=>document.getElementById('toCamp').click());await pic('camp');
 await ev(()=>document.getElementById('toRoam').click());await pic('tour');
 await ev(()=>{Game.shut();for(let i=0;i<260;i++)Game.frame(1/60)});await go(0,1,150);await log('straight');await pic('run');
 await go(-.7,.8,26);await log('up left');await pic('left');await go(0,1,50);await log('let go');await pic('back');
 await go(.7,.8,26);await log('up right');await pic('right');await go(0,1,40);
 await go(0,0,30);await go(-1,0,34);await log('spin on the spot');await pic('spin');await go(-1,0,34);await log('turned round');await go(0,0,20);await pic('round');await go(0,1,60);await log('run the other way');await pic('other');
 await go(1,0,66);await go(0,1,60);await log('and back');
 await ev(()=>{Game.gaze.id=9;Game.gaze.x=1.5;});await go(0,1,20);await pic('look');await ev(()=>{Game.gaze.id=null});await go(0,1,90);await log('gaze gone '+await ev(()=>Game.gaze.x));
 // first person
 await ev(()=>document.getElementById('view3').click());await go(0,1,30);await pic('f-run');await go(-.7,.8,22);await pic('f-left');await go(0,1,30);
 // into the hall through whatever arch comes
 console.log('to arch',await ev(()=>{let n=0;const s=Game.s,a=s.team[s.me],L=S0.L;function S1(){}while(a.where==='track'&&n++<4000){const near=Math.min(...['in','out'].map(k=>{const g=S0.arch[k],w=((g.s-(S0.sOut+a.dist))%L+L)%L;return w}));Game.stick.y=1;Game.stick.x=near<9?-S0.side:a.d<.4?.4*S0.side:0;Game.frame(1/60)}Game.stick.x=0;return n+' '+a.where}));await log('in');await pic('f-zone');await ev(()=>document.getElementById('view3').click());await go(0,.6,20);await pic('zone');await go(-.8,.6,25);await pic('zone-left');await go(0,0,20);
 // walk to a ring by turning only
 console.log(await ev(()=>{const s=Game.s,a=s.team[s.me];let n=0;while(!(s.dr.at>=0)&&n++<6000){const m=Sim.markOf(s,0,a),w=S0.way('m0',a.x,a.z),d=Math.hypot(m.x-a.x,m.z-a.z),q=d<3?m:w,t=Sim.wrap(Math.atan2(q.x-a.x,-(q.z-a.z))-a.view);Game.stick.x=Math.max(-1,Math.min(1,t*2));Game.stick.y=Math.abs(t)<.7?(d<2?.5:1):0;Game.frame(1/60)}Game.stick.x=Game.stick.y=0;for(let i=0;i<20;i++)Game.frame(1/60);return n+' ticks to the ring, at '+s.dr.at}));await log('ring');await pic('ring');
 await ev(()=>{Game.press('A');Game.frame(1/60);Game.lift('A');Game.shut();for(let i=0;i<30;i++)Game.frame(1/60)});await log('set');await pic('set');
 console.log(await ev(()=>{const n=drive(s=>s.phase!=='station');Game.lift('A');for(let i=0;i<40;i++)Game.frame(1/60);return n+' sets '+Game.s.dr.sets}));await log('after');await pic('after');
 await ev(()=>document.getElementById('hold').click());await pic('pause');console.log(await ev(()=>[document.getElementById('pHead').textContent,document.getElementById('pNote').textContent,document.getElementById('steerNote').textContent].join(' | ')));
 await ev(()=>document.getElementById('quit').click());console.log('camp shown',await ev(()=>!document.getElementById('camp').hidden));
};
