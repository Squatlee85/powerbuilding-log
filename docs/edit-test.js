// node docs/edit-test.js .   (프로그램 편집 레이어 검사)
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = process.argv[2];
const ctx = {window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir,'program.js'),'utf8'), ctx);
ctx.PB = ctx.window.PB;
vm.runInContext(fs.readFileSync(path.join(dir,'custom.js'),'utf8'), ctx);
const P = ctx.window.PB, X = ctx.window.PBX;
let fail = 0, pass = 0;
function ok(c, msg){ if (c) pass++; else { fail++; console.log('FAIL', msg); } }
const J = JSON.stringify;
// 1) no edits == base program for every week/routine/version/deload
for (let w=0;w<8;w++) for (let r=0;r<4;r++) for (const v of ['wd','we']) for (const dl of (w===3?[false,true]:[false])){
  const items = P.itemsFor(r,w,v), base = items.map(it=>P.build(it,w,dl,v));
  const pl = X.plan(r,w,v,dl,[]), pl2 = X.plan(r,w,v,dl,[{},{}]);
  const strip = b => { const o = Object.assign({}, b); delete o.uid; delete o.edP; delete o.edS; delete o.added; delete o.orig; return o; };
  ok(J(pl.built.map(strip)) === J(base), `identity w${w} r${r} ${v} ${dl}`);
  ok(J(pl2.built.map(strip)) === J(base), `identity2 w${w} r${r} ${v} ${dl}`);
  ok(J(pl.tm) === J(P.dayTime(items, base)), `time w${w} r${r} ${v} ${dl}`);
}
const find = (pl, name) => pl.built.find(b => b.name === name);
// 2) lat pulldown +2 steps (cable 2.5) = +5kg incl. drop and warm-up
let L = {ex:{'n:랫 풀 다운':{dk:2}}};
let b = find(X.plan(0,1,'wd',false,[L]), '랫 풀 다운');
console.log('lat W2 +5:', b.sets.map(c=>c.w).join(' '), '| warm', b.warm.map(c=>c.w).join(' '), '|', b.rx);
ok(b.sets[0].w === '70×6' && b.sets[1].w === '65×10' && b.sets[b.sets.length-1].w === '50×12' && b.warm[0].w === '50×6', 'lat +5');
ok(b.edP && !b.edS, 'lat flags');
// 3) bench sets +1, reps -1, kg +1 (bar 5)
L = {ex:{'m:bench':{dk:1, dr:-1, dn:1}}};
b = find(X.plan(3,0,'wd',false,[L]), '바벨 플랫 벤치 프레스');
console.log('bench W1:', b.sets.map(c=>c.w+'/'+c.cls).join(' '), '|', b.rx, '| warm', b.warm.map(c=>c.w).join(' '));
ok(b.sets.length === 6 && b.sets[0].w === '70×4' && b.sets[1].w === '65×7' && b.sets[5].w === '65×5', 'bench nums');
// 4) DB curl +1 step: 13->15, drop 9->11 (W2)
L = {ex:{'n:덤벨 바이셉 컬':{dk:1}}};
b = find(X.plan(1,1,'wd',false,[L]), '덤벨 바이셉 컬');
console.log('curl:', b.sets.map(c=>c.w).join(' '));
ok(b.sets[0].w === '15×11' && b.sets[4].w === '11×10', 'db step');
// 5) sets -10 keeps 1 set + drop
L = {ex:{'n:덤벨 바이셉 컬':{dn:-10}}};
b = find(X.plan(1,1,'wd',false,[L]), '덤벨 바이셉 컬');
ok(b.sets.length === 2 && b.sets[1].cls === 'drop' && b.count === 1, 'min 1 set');
// 6) delete A1 lateral in routine 0 -> rear delt becomes solo
L = {ex:{'n:덤벨 레터럴 레이즈':{off:true}}};
let pl = X.plan(0,0,'wd',false,[L]);
b = find(pl, '덤벨 리어 델트 레이즈');
ok(!find(pl,'덤벨 레터럴 레이즈') && !b.ss && b.rest === '세트 사이 1분', 'ss strip: '+b.rest);
ok(X.removed(0,0,'wd',[L]).length === 1 && X.removed(0,0,'wd',[L])[0].name === '덤벨 레터럴 레이즈', 'removed list');
// 7) rename
L = {ex:{'n:랫 풀 다운':{name:'머신 랫 풀 다운'}}};
pl = X.plan(0,0,'wd',false,[L]); b = find(pl, '머신 랫 풀 다운');
ok(b && /원래 종목: 랫 풀 다운/.test(b.note) && b.sets[0].w === '65×5', 'rename');
ok(X.names(0,[L]).indexOf('머신 랫 풀 다운') >= 0 && X.names(0,[L]).indexOf('랫 풀 다운') < 0, 'names');
// 8) custom item + session layer + order
const C = {custom:{'c:1':{name:'딥스', kind:'bw', kg:null, reps:10, sets:3, rest:60}}};
pl = X.plan(3,0,'wd',false,[{}, C]);
b = pl.built[pl.built.length-1];
ok(b.name === '딥스' && b.sets.length === 3 && b.sets[0].w === 'BW×10' && b.edS && b.added, 'custom sess');
console.log('custom rx:', b.rx, '| mins', P.minParts(pl.tm.tot).all, 'vs base', P.minParts(P.timeOf(3,0,false,'wd').tot).all);
// move custom up past superset pair B (바벨 컬+익스텐션) as unit
let ord = X.moved(3,0,'wd',[{}, C],'c:1',-1);
pl = X.plan(3,0,'wd',false,[{}, Object.assign({}, C, {order:ord})]);
console.log('order after up:', pl.built.map(b=>b.name).join(' / '));
ok(pl.built[pl.built.length-3].name === '딥스' && pl.built[pl.built.length-1].ss === 'B2', 'move past pair');
// move pair B up
ord = X.moved(3,0,'wd',[{}],'n:덤벨 트라이셉스 익스텐션',-1);
pl = X.plan(3,0,'wd',false,[{order:ord}]);
console.log('pair up:', pl.built.map(b=>(b.ss||'')+b.name).join(' / '));
ok(pl.built[pl.built.length-2].ss === 'A1', 'pair moved as unit');
ok(X.moved(3,0,'wd',[{}],'n:풀 업',-1) === null, 'top cannot move up');
// 9) layering: prog dk 1 + sess dk 1 = 2 steps
b = find(X.plan(2,0,'we',false,[{ex:{'m:squat':{dk:1}}},{ex:{'m:squat':{dk:1}}}]), '바벨 스쿼트');
ok(b.sets[0].w === '110×5' && b.edP && b.edS, 'layer sum '+b.sets[0].w);
// 10) deload & test week robustness with edits on all items
for (let r=0;r<4;r++){ const ex = {}; P.DAYS[r].items.forEach(it=>{ ex[X.uidOf(it)] = {dk:-3, dr:2, dn:2}; });
  for (let w=0;w<8;w++) for (const v of ['wd','we']) for (const dl of [false,true]) {
    try { const p = X.plan(r,w,v,dl,[{ex}]); p.built.forEach(b=>{ if (!b.sets.length) throw new Error('no sets '+b.name); if (/NaN|undefined/.test(b.rx + b.sets.map(c=>c.w).join())) throw new Error('bad '+b.name+' '+b.rx); }); pass++; }
    catch(e){ fail++; console.log('FAIL robust', r, w, v, dl, e.message); }
  } }
// stale uid in order / ex ignored
pl = X.plan(0,0,'wd',false,[{order:['n:없는 종목','n:랫 풀 다운'], ex:{'n:없는 종목':{dk:1}}}]);
ok(pl.built.length === P.itemsFor(0,0,'wd').length && pl.built.every(b=>b.name !== '없는 종목'), 'stale order');
b = find(X.plan(3,0,'wd',false,[{ex:{'m:bench':{dk:1}}}]), '바벨 플랫 벤치 프레스'); ok(b.warm[0].w === '20×10', 'empty bar kept '+b.warm.map(c=>c.w));
console.log(`pass ${pass} fail ${fail}`);
