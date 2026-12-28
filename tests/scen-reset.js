// Graphics taken away and given back, and the switch between fingers and keys.
module.exports=async({p,pic,ctx})=>{
 await p.evaluate(()=>{const d0=window.drive;window.drive=f=>d0(s=>f(Game.s,Game.s.team[Game.s.me]));Game.start({venue:'birmingham',format:'solo',division:'men',K:8,event:'city'});Game.shut();drive((s,a)=>a.run===0&&a.dist>150)});
 await pic('before');const lum=()=>p.evaluate(()=>{const v=document.getElementById('view'),c=document.createElement('canvas');c.width=64;c.height=64;paint();const g=Game.w.r.getContext();return Game.w.r.info.render.triangles});console.log('triangles',await lum());
 await p.evaluate(()=>{window.X=Game.w.r.getContext().getExtension('WEBGL_lose_context');X.loseContext()});await p.waitForTimeout(200);console.log('lost:',await p.evaluate(()=>[Game.mode,document.getElementById('pNote').textContent,!!localStorage.getItem('hybrid-race.left-race')]));
 await p.evaluate(()=>{for(let i=0;i<5;i++)Game.frame(1/60)});await p.evaluate(()=>X.restoreContext());await p.waitForTimeout(1500);console.log('back:',await p.evaluate(()=>[Game.mode,document.getElementById('pNote').textContent]));
 await p.evaluate(()=>document.getElementById('resume').click());await pic('after');console.log('triangles',await lum(),await p.evaluate(()=>Game.mode));
 const st=()=>p.evaluate(()=>[document.documentElement.className,document.getElementById('stick').checkVisibility(),document.getElementById('tip').textContent]);
 await p.evaluate(()=>Game.frame(1/60));console.log('start',await st());await p.keyboard.down('KeyW');await p.evaluate(()=>{for(let i=0;i<30;i++)Game.frame(1/60)});console.log('key W',await st(),await p.evaluate(()=>Game.held.F));await p.keyboard.up('KeyW');
 await p.touchscreen.tap(200,300);await p.evaluate(()=>Game.frame(1/60));console.log('tap',await st());await p.mouse.move(100,300);await p.mouse.down();await p.mouse.up();await p.evaluate(()=>Game.frame(1/60));console.log('mouse',await st());
};
