import { Game, buildLevel } from '../src/sim.js'; import { think } from './bots.mjs';
for (const L of process.argv.slice(2).map(Number)) {
 const l=buildLevel(L); const G=new Game({level:L,up:{recruits:Math.round(L*.42),power:Math.round(L*.42)}}); let t=0,last=0,out=[];
 console.log('L',L,'par',l.par,'boss',l.boss&&Math.round(l.boss.hp), l.rows.map(r=>r.t+(r.t=='horde'?`:${r.kind}${r.n}x${r.hp.toFixed(1)}`:r.t=='crate'?':'+(r.reward.weapon||r.reward.n)+' '+r.hp.toFixed(0):'')).join(' '));
 while(G.state=='run'&&t<150){ if((t*60|0)%12==0)G.tx=think(G); G.update(1/60); for(const e of G.events) if(['lose','gain','boss','slam','crate','bossdead'].includes(e.type)) out.push(`${t.toFixed(0)}${e.type}${e.n||''}`); G.events.length=0;t+=1/60; if(t-last>3){last=t;out.push(`[${G.count} ${G.weapon} e${G.enemies.length}${G.boss?' B'+Math.round(G.boss.hp)+'@'+G.boss.z.toFixed(0):''}]`)} }
 console.log(out.join(' ').slice(0,2200),G.state);
}
