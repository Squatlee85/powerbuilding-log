/* 프로그램 편집 레이어. program.js(원본 프로그램)는 건드리지 않고, 그 위에 사장님이 고친 내용을 덧씌운다.
   레이어 = {order:[uid]|null, ex:{uid:{dk,dr,dn,name,off,ps,aw}}, custom:{uid:{name,kind,kg,reps,sets,rest}}}
   layers[0] = 앞으로 계속(휴대폰에 저장), layers[1] = 오늘만(진행 중인 운동에 저장). 뒤 레이어가 이긴다.
   dk = 무게 단계(바벨 5kg, 케이블·머신 2.5kg, 덤벨은 있는 무게 한 칸), dr = 세트당 횟수, dn = 세트 수.
   ps = 세트 하나씩 고친 것 {세트id:{dk,dr,off}}. 세트id = 종류+그 종류 안 순번(warm0, top0, back2, acc1, test0, drop0).
        주차가 바뀌어도 같은 자리 세트에 같은 폭으로 붙는다(그 주 계획 + 고친 폭).
   aw = 직접 넣은 웜업 [{id:'aw…', kg, reps}]. 무게는 고정값이고 웜업은 가벼운 순서로 선다. */
window.PBX = (function(P){
  'use strict';
  var DB = [3,5,7,9,11,13,15,17,20,24,30,35];

  function uidOf(it){ return it.main ? 'm:' + it.main : 'n:' + it.name; }
  function isCustom(uid){ return uid.indexOf('c:') === 0; }
  function copy(o){ var r = {}; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r[k] = o[k]; return r; }
  function layer(L){
    L = L && typeof L === 'object' ? L : {};
    return {order:Array.isArray(L.order) ? L.order : null, ex:(L.ex && typeof L.ex === 'object') ? L.ex : {}, custom:(L.custom && typeof L.custom === 'object') ? L.custom : {}};
  }
  function baseItem(r, uid){
    var a = P.DAYS[r].items;
    for (var i=0;i<a.length;i++) if (uidOf(a[i]) === uid) return a[i];
    return null;
  }
  function baseName(r, uid){ var it = baseItem(r, uid); return it ? (it.main ? P.MAIN[it.main].name : it.name) : ''; }

  // ---------- order ----------
  function merge(order, cur){
    var out = [];
    order.forEach(function(u){ if (cur.indexOf(u) >= 0 && out.indexOf(u) < 0) out.push(u); });
    cur.forEach(function(u, i){
      if (out.indexOf(u) >= 0) return;
      var pos = 0;
      for (var j=i-1;j>=0;j--){ var k = out.indexOf(cur[j]); if (k >= 0){ pos = k + 1; break; } }
      out.splice(pos, 0, u);
    });
    return out;
  }
  function fullOrder(r, layers){
    var cur = P.DAYS[r].items.map(uidOf);
    layers.forEach(function(L){ Object.keys(L.custom).forEach(function(u){ if (cur.indexOf(u) < 0) cur.push(u); }); });
    layers.forEach(function(L){ if (L.order) cur = merge(L.order, cur); });
    return cur;
  }

  // ---------- mods ----------
  function modsOf(uid, layers){
    var m = {dk:0, dr:0, dn:0, name:null, off:false, ps:{}, aw:[], inP:false, inS:false};
    layers.forEach(function(L, li){
      var e = L.ex[uid]; if (!e) return;
      var any = false;
      ['dk','dr','dn'].forEach(function(f){ if (e[f]){ m[f] += e[f]; any = true; } });
      if (e.name){ m.name = e.name; any = true; }
      if (e.off){ m.off = true; any = true; }
      if (e.ps && typeof e.ps === 'object') Object.keys(e.ps).forEach(function(id){
        var q = e.ps[id]; if (!q || typeof q !== 'object') return;
        var t = m.ps[id] = m.ps[id] || {dk:0, dr:0, off:false};
        if (q.dk){ t.dk += q.dk; any = true; }
        if (q.dr){ t.dr += q.dr; any = true; }
        if (q.off){ t.off = true; any = true; }
      });
      if (Array.isArray(e.aw)) e.aw.forEach(function(a){
        if (a && a.id && typeof a.reps === 'number'){ m.aw.push({id:a.id, kg:(typeof a.kg === 'number' ? a.kg : null), reps:a.reps, li:li}); any = true; }
      });
      if (any){ if (li === 0) m.inP = true; else m.inS = true; }
    });
    return m;
  }
  function hasNums(m){
    if (m.dk || m.dr || m.dn || m.aw.length) return true;
    for (var k in m.ps) if (m.ps[k].dk || m.ps[k].dr || m.ps[k].off) return true;
    return false;
  }
  function customOf(uid, layers){
    for (var i=layers.length-1;i>=0;i--) if (layers[i].custom[uid]) return {c:layers[i].custom[uid], li:i};
    return null;
  }

  // ---------- entries for one day ----------
  function entries(r, w, v, layers, withOff){
    var out = [];
    fullOrder(r, layers).forEach(function(uid){
      var m = modsOf(uid, layers), it, cu = null;
      if (m.off && !withOff) return;
      if (isCustom(uid)){
        cu = customOf(uid, layers); if (!cu) return;
        it = {name:cu.c.name, kind:cu.c.kind, rest:cu.c.rest, custom:cu.c};
      } else {
        it = baseItem(r, uid); if (!it) return;
        if (it.wk && it.wk.indexOf(w) < 0) return;
        if (it.only && it.only !== v) return;
      }
      out.push({uid:uid, it:it, m:m, cl:cu ? cu.li : -1});
    });
    if (withOff) return out;
    // 슈퍼세트 짝이 빠지거나 떨어지면 혼자 하는 종목으로 바꾼다
    for (var i=0;i<out.length;i++){
      var ss = out[i].it.ss; if (!ss) continue;
      var L = ss.charAt(0), ok = ss.slice(-1) === '1' ? (out[i+1] && out[i+1].it.ss === L + '2') : (out[i-1] && out[i-1].it.ss === L + '1');
      if (!ok){ out[i].it = copy(out[i].it); delete out[i].it.ss; }
    }
    return out;
  }

  // ---------- weights ----------
  function stepKind(b){
    if (b.kind === 'bw') return 'bw';
    if (b.isMain || /바벨|스미스/.test(b.name)) return 'bar';
    if (/덤벨/.test(b.name)) return 'db';
    return 'cable';
  }
  function stepOf(kind){ return kind === 'bar' ? 5 : 2.5; }
  function nearest(kg){ var best = 0; for (var i=1;i<DB.length;i++) if (Math.abs(DB[i] - kg) < Math.abs(DB[best] - kg)) best = i; return best; }
  function shift(kind, kg, n){
    if (typeof kg !== 'number' || !n || kind === 'bw') return kg;
    if (kind === 'db') return DB[Math.max(0, Math.min(DB.length - 1, nearest(kg) + n))];
    var v = Math.round((kg + n * stepOf(kind)) * 10) / 10;
    return Math.max(kind === 'bar' ? 20 : 2.5, v);
  }
  function parse(w){
    var i = w.lastIndexOf('×');
    if (i < 0) return {kt:w, kg:null, reps:null};
    var k = w.slice(0, i), r = parseInt(w.slice(i + 1), 10);
    return {kt:k, kg:/^[\d.]+$/.test(k) ? parseFloat(k) : null, reps:isNaN(r) ? null : r};
  }
  function setW(c, kg, reps){
    var p = parse(c.w); if (p.reps == null) return c;
    var n = copy(c), kt = kg != null ? P.fmt(kg) : p.kt;
    n.w = kt + '×' + reps; n.reps = reps;
    return n;
  }
  // 세트에 id를 붙인다: 종류 + 그 종류 안 순번
  function ids(list){
    var n = {};
    return list.map(function(c){ var x = copy(c); n[x.cls] = n[x.cls] || 0; x.id = x.cls + (n[x.cls]++); return x; });
  }
  function chipIds(b){
    function f(list){ var n = {}; return list.map(function(c){ if (c.id) return c.id; n[c.cls] = n[c.cls] || 0; return c.cls + (n[c.cls]++); }); }
    return {warm:f(b.warm || []), sets:f(b.sets || [])};
  }
  function kgOf(c){ var p = parse(c.w); return p.kg != null ? p.kg : (/빈 봉/.test(p.kt) ? 20 : 0); }
  function applyNums(b, m){
    var kind = stepKind(b);
    var ns = b.sets.filter(function(c){ return c.cls !== 'drop'; }), dr = b.sets.filter(function(c){ return c.cls === 'drop'; });
    if (m.dn > 0){
      var last = ns[ns.length - 1];
      for (var k=0;k<m.dn;k++){
        var c = copy(last);
        if (c.cls === 'top' || c.cls === 'test'){ c.cls = 'back'; c.sub = '백오프'; }
        ns.push(c);
      }
    } else if (m.dn < 0) ns = ns.slice(0, Math.max(1, ns.length + m.dn));
    ns = ids(ns); dr = ids(dr);
    var Q = function(c){ return m.ps[c.id] || {dk:0, dr:0, off:false}; };
    var keep0 = ns[0];
    ns = ns.map(function(c){
      var p = parse(c.w), q = Q(c); if (p.reps == null) return c;
      var reps = Math.max(1, p.reps + ((m.dr && c.cls !== 'test') ? m.dr : 0) + (q.dr || 0)), dk = m.dk + (q.dk || 0);
      var n = setW(c, shift(kind, p.kg, dk), reps);
      if (dk && n.cls === 'test' && n.sub) n.sub = n.sub.split(' · ')[0];  // "지금 최고 무게" 같은 설명은 원래 무게 기준이라 뗀다
      return n;
    }).filter(function(c){ return !Q(c).off; });
    if (!ns.length) ns = [keep0];  // 본세트는 1개 이상
    dr = dr.map(function(c){
      var p = parse(c.w), q = Q(c); if (p.reps == null) return c;
      return setW(c, shift(kind, p.kg, m.dk + (q.dk || 0)), Math.max(1, p.reps + (q.dr || 0)));
    }).filter(function(c){ return !Q(c).off; });
    b.sets = ns.concat(dr);
    b.count = ns.length;
    var wm = [];
    ids(b.warm).forEach(function(c){
      var p = parse(c.w), q = Q(c), n = c;
      if (q.off) return;
      if (p.reps != null){
        var keep = kind === 'bar' && p.kg != null && p.kg <= 20, kg = keep ? p.kg : shift(kind, p.kg, m.dk);
        if (q.dk) kg = shift(kind, kg != null ? kg : (/빈 봉/.test(p.kt) && kind === 'bar' ? 20 : kg), q.dk);
        n = setW(c, kg, Math.max(1, p.reps + (q.dr || 0)));
      }
      if (!wm.length || wm[wm.length - 1].w !== n.w) wm.push(n);
    });
    m.aw.forEach(function(a){
      var kt = (a.kg == null || kind === 'bw') ? 'BW' : P.fmt(a.kg);
      wm.push({w:kt + '×' + a.reps, cls:'warm', reps:a.reps, id:a.id, added:true});
    });
    b.warm = wm.map(function(c, i){ return {c:c, i:i}; }).sort(function(x, y){ return (kgOf(x.c) - kgOf(y.c)) || (x.i - y.i); }).map(function(x){ return x.c; });
  }
  function group(labels){
    var out = [];
    labels.forEach(function(l){ var g = out[out.length - 1]; if (g && g.l === l) g.n++; else out.push({l:l, n:1}); });
    return out.map(function(g){ return g.l + (g.n > 1 ? ' ×' + g.n : ''); }).join(' · ');
  }
  function num(s){ return '<span class="num">' + s + '</span>'; }
  function rxOf(b, it, w, dl){
    var ns = b.sets.filter(function(c){ return c.cls !== 'drop'; }), drop = b.sets.filter(function(c){ return c.cls === 'drop'; })[0];
    var test = ns.filter(function(c){ return c.cls === 'test'; }), top = ns.filter(function(c){ return c.cls === 'top'; });
    var rest = ns.filter(function(c){ return c.cls !== 'test' && c.cls !== 'top'; }), parts = [];
    if (stepKind(b) === 'bw' && !test.length && !top.length){
      return '맨몸 ' + num(rest.map(function(c){ var p = parse(c.w); return p.reps == null ? c.w : p.reps; }).join(' · ')) + '회';
    }
    if (test.length) parts.push('단발 ' + num(test.map(function(c){ return parse(c.w).kt; }).join(' → ') + 'kg') + ' (RPE 9에서 멈춤)');
    if (top.length){ var tp = parse(top[0].w); parts.push('탑세트 ' + num(tp.kt + 'kg × ' + tp.reps) + (top[0].sub ? ' (' + top[0].sub.replace(/^탑 · /, '') + ')' : '')); }
    if (rest.length){
      var ps = rest.map(function(c){ return parse(c.w); }), same = ps.every(function(p){ return p.kt === ps[0].kt && p.reps != null; });
      var txt = same ? ps[0].kt + (/^[\d.]+$/.test(ps[0].kt) ? 'kg' : '') + ' × ' + ps.map(function(p){ return p.reps; }).join('·') : group(rest.map(function(c){ return c.w; }));
      var pre = (test.length || top.length) ? '백오프 ' : (rest[0].sub === '디로드' ? '디로드 ' : '');
      var rir = (!test.length && !top.length && it.rir) ? ' · RIR ' + ((w === 3 && dl) ? '3' : it.rir) : '';
      parts.push(pre + num(txt) + rir);
    }
    var s = parts.join(' → ');
    if (drop) s += ' · 마지막 세트 뒤 바로 ' + num(parse(drop.w).kt + 'kg') + ' 드랍';
    return s;
  }

  // ---------- build ----------
  var KINDNAME = {cmp:'복합', iso:'고립', bw:'맨몸'};
  function buildCustom(c){
    var o = {name:c.name, mus:'직접 추가 · ' + (KINDNAME[c.kind] || ''), kind:c.kind, restSec:c.rest, warm:[], sets:[], custom:true,
      rest:'세트 사이 ' + P.secText(c.rest)};
    var kt = c.kind === 'bw' ? 'BW' : P.fmt(c.kg);
    for (var i=0;i<c.sets;i++) o.sets.push({w:kt + '×' + c.reps, reps:c.reps, sub:'', cls:'acc'});
    o.count = c.sets;
    o.rx = c.kind === 'bw' ? '맨몸 ' + num(o.sets.map(function(){ return c.reps; }).join(' · ')) + '회' : num(group(o.sets.map(function(x){ return x.w; })));
    return o;
  }
  function buildEntry(e, r, w, dl, v){
    var b, m = e.m;
    if (e.cl >= 0){
      b = buildCustom(e.it.custom);
      if (m.aw.length || hasNums({dk:0, dr:0, dn:0, aw:[], ps:m.ps})){ applyNums(b, {dk:0, dr:0, dn:0, ps:m.ps, aw:m.aw}); b.rx = rxOf(b, e.it, w, dl); }
    } else {
      b = P.build(e.it, w, dl, v);
      b.orig = b.name;
      if (m.name && m.name !== b.name){ b.name = m.name; b.note = '원래 종목: ' + b.orig + '. 계획 숫자는 ' + b.orig + ' 기준입니다.'; b.tip = null; }
      if (hasNums(m)){
        applyNums(b, m); b.rx = rxOf(b, e.it, w, dl);
        var memo = '직접 고친 숫자입니다. 메모에 나오는 무게·횟수는 원래 프로그램 기준입니다.';
        if (b.tip) b.tip = memo + ' ' + b.tip; else if (b.note) b.note = memo + ' ' + b.note;
      }
    }
    b.uid = e.uid; b.edP = m.inP || e.cl === 0; b.edS = m.inS || e.cl === 1; b.added = e.cl >= 0;
    return b;
  }
  function plan(r, w, v, dl, layers){
    layers = (layers || []).map(layer);
    var es = entries(r, w, v, layers);
    var items = es.map(function(e){ return e.it; });
    var built = es.map(function(e){ return buildEntry(e, r, w, dl, v); });
    return {items:items, built:built, tm:P.dayTime(items, built), uids:es.map(function(e){ return e.uid; })};
  }
  function removed(r, w, v, layers){
    layers = (layers || []).map(layer);
    return entries(r, w, v, layers, true).filter(function(e){ return e.m.off; }).map(function(e){
      return {uid:e.uid, name:e.m.name || (e.cl >= 0 ? e.it.name : baseName(r, e.uid))};
    });
  }
  // 위·아래로 옮긴 결과 순서(전체 uid 목록). 슈퍼세트 짝은 같이 움직인다. 못 움직이면 null.
  function moved(r, w, v, layers, uid, dir){
    layers = (layers || []).map(layer);
    var es = entries(r, w, v, layers), units = [];
    es.forEach(function(e, i){
      var ss = e.it.ss;
      if (ss && ss.slice(-1) === '2' && units.length) units[units.length - 1].push(e.uid);
      else units.push([e.uid]);
    });
    var at = -1;
    units.forEach(function(u, i){ if (u.indexOf(uid) >= 0) at = i; });
    var to = at + dir;
    if (at < 0 || to < 0 || to >= units.length) return null;
    var order = fullOrder(r, layers), mine = units[at];
    order = order.filter(function(u){ return mine.indexOf(u) < 0; });
    var other = units[to], pos = dir < 0 ? order.indexOf(other[0]) : order.indexOf(other[other.length - 1]) + 1;
    Array.prototype.splice.apply(order, [pos, 0].concat(mine));
    return order;
  }
  function names(r, layers){
    layers = (layers || []).map(layer);
    return fullOrder(r, layers).map(function(uid){
      var m = modsOf(uid, layers);
      if (isCustom(uid)){ var cu = customOf(uid, layers); return cu ? cu.c.name : null; }
      return m.name || baseName(r, uid);
    }).filter(Boolean);
  }

  return {DB:DB, uidOf:uidOf, isCustom:isCustom, layer:layer, plan:plan, removed:removed, moved:moved, names:names,
    modsOf:function(uid, layers){ return modsOf(uid, (layers || []).map(layer)); }, customOf:function(uid, layers){ return customOf(uid, (layers || []).map(layer)); },
    baseName:baseName, stepKind:stepKind, stepOf:stepOf, shift:shift, build:buildEntry, chipIds:chipIds, parse:parse};
})(window.PB);
