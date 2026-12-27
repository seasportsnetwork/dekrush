import fs from 'fs';
import { LEVELS, UPGRADES, upCost } from '../src/sim.js'; import { play, SK } from './bots.mjs';
const up={recruits:0,power:0,armor:0,loot:0}; let coins=0; const T=[], log=[];
for(let L=1;L<=LEVELS;L++){
  const boss=L%8===0||L%8===4, target=Math.max(.6,.97-(L-1)*.0085)-(boss?.06:0);
  let lo=Math.log(.12),hi=Math.log(3),wr,win=0,lose=0;
  for(let i=0;i<7;i++){const m=(lo+hi)/2,tune=Math.exp(m);let w=0,c=0,lc=0,n=28;for(let k=0;k<n;k++){const r=play({level:L,up,tune},SK.average);if(r.won){w++;c+=r.coins}else lc+=r.coins}wr=w/n;win=c/Math.max(1,w);lose=lc/Math.max(1,n-w);if(wr>=target)lo=m;else hi=m}
  T.push(+Math.exp(lo).toFixed(3)); log.push(`${L}:${T.at(-1)}(${wr.toFixed(2)})`);
  coins+=win+lose*.6;
  for(;;){const o=Object.keys(UPGRADES).filter(u=>up[u]<UPGRADES[u].max).sort((a,b)=>upCost(a,up[a])-upCost(b,up[b]))[0];if(!o||upCost(o,up[o])>coins)break;coins-=upCost(o,up[o]);up[o]++}
}
fs.writeFileSync('src/tune.js','export const TUNE = '+JSON.stringify(T)+';\n');console.log(log.join(' '),JSON.stringify(up));