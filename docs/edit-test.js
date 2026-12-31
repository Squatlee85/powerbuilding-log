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
ok(b.sets[0].w === '75×5' && b.sets[1].w === '65×10' && b.sets[b.sets.length-1].w === '50×12' && b.warm[0].w === '55×8', 'lat +5');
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
// move pair B(레터럴+리어) up
ord = X.moved(3,0,'wd',[{}],'n:덤벨 리어 델트 레이즈',-1);
pl = X.plan(3,0,'wd',false,[{order:ord}]);
console.log('pair up:', pl.built.map(b=>(b.ss||'')+b.name).join(' / '));
{ const nm = pl.built.map(b=>(b.ss||'')+b.name), a1 = nm.indexOf('B1덤벨 레터럴 레이즈'), a2 = nm.indexOf('B2덤벨 리어 델트 레이즈');
  ok(a1 >= 0 && a2 === a1 + 1 && a2 < nm.indexOf('덤벨 트라이셉스 익스텐션'), 'pair moved as unit'); }
ok(X.moved(3,0,'wd',[{}],'n:풀 업',-1) === null, 'top cannot move up');
// 9) layering: prog dk 1 + sess dk 1 = 2 steps
b = find(X.plan(2,0,'we',false,[{ex:{'m:squat':{dk:1}}},{ex:{'m:squat':{dk:1}}}]), '바벨 스쿼트');
ok(b.sets[0].w === '110×5' && b.edP && b.edS, 'layer sum '+b.sets[0].w);
// 10) deload & test week robustness with edits on all items
for (let r=0;r<5;r++){ const ex = {}; P.DAYS[r].items.forEach(it=>{ ex[X.uidOf(it)] = {dk:-3, dr:2, dn:2}; });
  for (let w=0;w<8;w++) for (const v of ['wd','we']) for (const dl of [false,true]) {
    try { const p = X.plan(r,w,v,dl,[{ex}]); p.built.forEach(b=>{ if (!b.sets.length) throw new Error('no sets '+b.name); if (/NaN|undefined/.test(b.rx + b.sets.map(c=>c.w).join())) throw new Error('bad '+b.name+' '+b.rx); }); pass++; }
    catch(e){ fail++; console.log('FAIL robust', r, w, v, dl, e.message); }
  } }
// stale uid in order / ex ignored
pl = X.plan(0,0,'wd',false,[{order:['n:없는 종목','n:랫 풀 다운'], ex:{'n:없는 종목':{dk:1}}}]);
ok(pl.built.length === P.itemsFor(0,0,'wd').length && pl.built.every(b=>b.name !== '없는 종목'), 'stale order');
b = find(X.plan(3,0,'wd',false,[{ex:{'m:bench':{dk:1}}}]), '바벨 플랫 벤치 프레스'); ok(b.warm[0].w === '20×10', 'empty bar kept '+b.warm.map(c=>c.w));

// ---------- 11) 세트 하나씩 (ps) · 직접 넣은 웜업 (aw) ----------
// bench W1 base: warm 20×10 35×5 50×3 60×1? 확인 출력
let bb = find(X.plan(3,0,'wd',false,[]), '바벨 플랫 벤치 프레스');
console.log('bench base:', bb.warm.map(c=>c.w).join(' '), '|', bb.sets.map(c=>c.w+'/'+c.cls).join(' '));
const ids0 = X.chipIds(bb);
ok(J(ids0.warm) === J(bb.warm.map((c,i)=>'warm'+i)) && ids0.sets[0] === 'top0' && ids0.sets[1] === 'back0', 'chipIds base '+J(ids0));
// back-off 2 +5kg, back-off 3 off, top reps +1
L = {ex:{'m:bench':{ps:{back1:{dk:1}, back2:{off:true}, top0:{dr:1}}}}};
b = find(X.plan(3,0,'wd',false,[L]), '바벨 플랫 벤치 프레스');
console.log('bench ps:', b.sets.map(c=>c.w+'/'+c.id).join(' '), '|', b.rx);
ok(b.sets.length === bb.sets.length - 1, 'ps off count');
ok(b.sets[0].reps === bb.sets[0].reps + 1 && b.sets[0].w.split('×')[0] === bb.sets[0].w.split('×')[0], 'ps top reps');
ok(+b.sets[2].w.split('×')[0] === +bb.sets[2].w.split('×')[0] + 5 && b.sets[2].id === 'back1', 'ps back1 +5');
ok(b.sets.every(c=>c.id !== 'back2'), 'ps back2 gone');
ok(b.count === bb.count - 1 && b.edP, 'ps count/flag');
// same edit carries to W3 relative to that week's plan
let b3 = find(X.plan(3,2,'wd',false,[]), '바벨 플랫 벤치 프레스'), e3 = find(X.plan(3,2,'wd',false,[L]), '바벨 플랫 벤치 프레스');
ok(+e3.sets.find(c=>c.id==='back1').w.split('×')[0] === +b3.sets[2].w.split('×')[0] + 5, 'ps carries to W3');
// warm-up: delete warm0 (empty bar), add 45×3 -> sorted by kg
L = {ex:{'m:bench':{ps:{warm0:{off:true}}, aw:[{id:'aw1', kg:45, reps:3}]}}};
b = find(X.plan(3,0,'wd',false,[L]), '바벨 플랫 벤치 프레스');
console.log('bench warm edit:', b.warm.map(c=>c.w+'/'+c.id).join(' '));
ok(b.warm.every(c=>c.id !== 'warm0') && b.warm.some(c=>c.id === 'aw1' && c.w === '45×3'), 'aw add/off');
ok(b.warm.every((c,i,a)=> i === 0 || X.parse(a[i-1].w).kg <= X.parse(c.w).kg), 'warm sorted');
ok(b.sets.length === bb.sets.length, 'warm edit leaves sets');
// empty bar (smith incline '빈 봉') +1 step -> 25
L = {ex:{'n:스미스 머신 인클라인 벤치 프레스':{ps:{warm0:{dk:1}}}}};
b = find(X.plan(1,0,'wd',false,[L]), '스미스 머신 인클라인 벤치 프레스');
console.log('smith warm:', b.warm.map(c=>c.w).join(' '));
ok(b.warm[0].w === '25×10', 'empty bar +5 '+b.warm[0].w);
// cannot remove every work set
L = {ex:{'n:덤벨 바이셉 컬':{ps:{acc0:{off:true},acc1:{off:true},acc2:{off:true},acc3:{off:true},acc4:{off:true},acc5:{off:true}}}}};
b = find(X.plan(1,1,'wd',false,[L]), '덤벨 바이셉 컬');
ok(b.sets.filter(c=>c.cls !== 'drop').length === 1, 'keep 1 work set');
// drop set off, drop kg +1
L = {ex:{'n:덤벨 바이셉 컬':{ps:{drop0:{off:true}}}}};
b = find(X.plan(1,1,'wd',false,[L]), '덤벨 바이셉 컬');
ok(b.sets.every(c=>c.cls !== 'drop') && !/드랍/.test(b.rx), 'drop off');
// dn + then edit the added set
L = {ex:{'m:squat':{dn:1, ps:{back4:{dr:-2}}}}};
let sq0 = find(X.plan(2,0,'wd',false,[]), '바벨 스쿼트');
b = find(X.plan(2,0,'wd',false,[L]), '바벨 스쿼트');
console.log('squat base:', sq0.sets.map(c=>c.w).join(' '), '| dn+ps:', b.sets.map(c=>c.w+'/'+c.id).join(' '));
const lastS = b.sets[b.sets.length-1];
ok(b.sets.length === sq0.sets.length + 1 && lastS.id === 'back'+(sq0.sets.length-1) , 'dn added id '+lastS.id);
// session layer: today-only delete stacks on prog edit
b = find(X.plan(3,0,'wd',false,[{ex:{'m:bench':{ps:{back1:{dk:1}}}}},{ex:{'m:bench':{ps:{back1:{dk:1}, back0:{off:true}}}}}]), '바벨 플랫 벤치 프레스');
ok(b.edP && b.edS && +b.sets.find(c=>c.id==='back1').w.split('×')[0] === +bb.sets[2].w.split('×')[0] + 10 && !b.sets.some(c=>c.id==='back0'), 'ps layers');
// custom item per-set + added warm-up
const C2 = {custom:{'c:9':{name:'케이블 컬', kind:'iso', kg:30, reps:12, sets:3, rest:60}}, ex:{'c:9':{ps:{acc2:{dk:-1}}, aw:[{id:'awx', kg:20, reps:10}]}}};
pl = X.plan(3,0,'wd',false,[C2]); b = pl.built[pl.built.length-1];
console.log('custom ps:', b.warm.map(c=>c.w).join(' '), '|', b.sets.map(c=>c.w).join(' '), '|', b.rx);
ok(b.warm.length === 1 && b.warm[0].w === '20×10' && b.sets[2].w === '27.5×12' && b.sets[0].w === '30×12', 'custom ps');
// bw: added warm-up shows BW
L = {ex:{'n:풀 업':{aw:[{id:'awp', kg:null, reps:3}]}}};
b = find(X.plan(3,0,'wd',false,[L]), '풀 업');
ok(b.warm.length >= 1 && b.warm.some(c=>c.w === 'BW×3'), 'bw warm add '+b.warm.map(c=>c.w));
// robustness: per-set edits on every set of every item across all weeks
for (let r=0;r<5;r++){ const ex = {};
  P.DAYS[r].items.forEach(it=>{ const ps = {}; ['warm','top','back','acc','test','drop'].forEach(k=>{ for (let i=0;i<7;i++) ps[k+i] = {dk:(i%3)-1, dr:(i%2) ? 1 : -1, off:i===2}; }); ex[X.uidOf(it)] = {ps, aw:[{id:'aw1',kg:30,reps:5}], dn:1}; });
  for (let w=0;w<8;w++) for (const v of ['wd','we']) for (const dl of [false,true]) {
    try { const p = X.plan(r,w,v,dl,[{ex}]); p.built.forEach(b=>{ if (!b.sets.filter(c=>c.cls!=='drop').length) throw new Error('no sets '+b.name); if (/NaN|undefined/.test(b.rx + b.sets.concat(b.warm).map(c=>c.w).join())) throw new Error('bad '+b.name+' '+b.rx); const ci = X.chipIds(b); if (new Set(ci.warm.concat(ci.sets)).size !== ci.warm.length + ci.sets.length) throw new Error('dup id '+b.name); }); if (!(p.tm.tot.work > 0)) throw new Error('time'); pass++; }
    catch(e){ fail++; console.log('FAIL robust ps', r, w, v, dl, e.message); }
  } }
// garbage ps/aw ignored
pl = X.plan(3,0,'wd',false,[{ex:{'m:bench':{ps:{zzz:{dk:3}, back0:null}, aw:[null, {id:'q'}, 5]}}}]);
b = find(pl, '바벨 플랫 벤치 프레스'); ok(b.sets.length === bb.sets.length && b.warm.length === bb.warm.length, 'garbage ignored');
// 12) 다음 차례: 기본 등(0) → 가슴(3) → 하체(2), 대체 루틴 1 = 가슴, 4 = 등+가슴
const nx = l => { const n = P.nextFrom(l.map(([week,routine])=>({week,routine}))); return n.w + ',' + n.r; };
const H = [[0,0],[0,2],[0,3],[1,0],[1,2],[1,0],[1,3],[2,2],[2,0]];
ok(nx([]) === '0,0', 'next empty');
ok(nx([[0,0]]) === '0,3' && nx([[0,0],[0,3]]) === '0,2' && nx([[0,0],[0,3],[0,2]]) === '1,0', 'next cycle');
ok(nx(H) === '2,3', 'next: 하체·등 한 주차엔 가슴');
ok(nx(H.concat([[2,3]])) === '3,2', 'next week: 가장 오래 쉰 하체');
ok(nx(H.concat([[2,1]])) === '3,2', '가슴·어깨·팔이 가슴 차례를 대신');
ok(nx([[1,2],[2,4]]) === '2,2' && nx([[2,4],[2,2]]) === '3,0', '등·가슴이 두 차례를 대신');
ok(nx([[7,0],[7,3],[7,2]]) === '7,0', 'last week stays');
console.log(`pass ${pass} fail ${fail}`);
