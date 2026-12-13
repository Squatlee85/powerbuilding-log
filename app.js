(function(){
  'use strict';
  var P = window.PB, X = window.PBX;
  var KEY = 'pb8log:v1';
  var APPVER = '1.7.2';
  // 앱 파일이 덜 받아진 상태면 아무것도 읽거나 쓰지 않는다(기록 보호)
  if (!P || !X){
    var v0 = document.getElementById('view');
    if (v0) v0.innerHTML = '<div class="card"><h3>앱 파일을 다 받지 못했습니다</h3><div class="muted">기록은 그대로 있습니다. 앱을 완전히 닫았다가 다시 열어 주세요.</div></div>';
    return;
  }
  var DB = [3,5,7,9,11,13,15,17,20,24,30,35];
  var RPES = [6,7,7.5,8,8.5,9,9.5,10];
  var RPEHINT = {6:'4개+ 남음', 7:'3개 남음', 7.5:'2~3개', 8:'2개 남음', 8.5:'1~2개', 9:'1개 남음', 9.5:'0~1개', 10:'한계'};
  var TYPE = {warm:'웜업', top:'탑', back:'백오프', test:'테스트', acc:'일반', drop:'드랍'};
  var DOW = ['일','월','화','수','목','금','토'];

  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function fmtKg(x){ return String(Math.round(x * 10) / 10); }
  function dlabel(ts){ var d = new Date(ts); return (d.getMonth()+1)+'/'+d.getDate()+'('+DOW[d.getDay()]+')'; }
  function clock(sec){
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = sec%60;
    return h ? h+':'+pad(m)+':'+pad(s) : m+':'+pad(s);
  }

  // ---------- storage (this device only) ----------
  // 기록 보호
  //  ① 새 버전이 처음 열릴 때, 백업 불러오기·전체 지우기·보관본 되돌리기 직전에 그때 기록을 보관본으로 남긴다(최근 5개).
  //  ② 기록을 읽지 못하면 원본을 지우지 않고 보관본으로 옮긴다. 옮기지도 못하면 저장을 멈춘다.
  //  ③ 저장 공간이 모자라면 오래된 보관본부터 비우고 기록 본체를 저장한다.
  var SNAP = 'pb8log:snap:', SNAPMAX = 5, frozen = false, loadNote = null;
  function snapTime(k){ return +k.slice(k.lastIndexOf(':') + 1) || 0; }
  function snapKeys(){
    var a = [];
    try { for (var i=0;i<localStorage.length;i++){ var k = localStorage.key(i); if (k && k.indexOf(SNAP) === 0) a.push(k); } } catch(e){}
    return a.sort(function(x, y){ return snapTime(x) - snapTime(y); });
  }
  function snapshot(why, raw){
    try {
      if (raw == null) raw = localStorage.getItem(KEY);
      if (!raw) return false;
      try { var pd = JSON.parse(raw); if (pd && Array.isArray(pd.sessions) && !pd.sessions.length) return true; } catch(e){}  // 운동이 하나도 없으면 남길 것이 없다
      var ks = snapKeys();
      if (ks.length && localStorage.getItem(ks[ks.length - 1]) === raw) return true;  // 바로 전 보관본과 같으면 또 만들지 않는다
      localStorage.setItem(SNAP + why.replace(/:/g, '') + ':' + Date.now(), raw);
      ks = snapKeys().filter(function(k){ return k.indexOf(SNAP + '읽기 실패:') !== 0; });  // 읽지 못한 원본은 자동으로 지우지 않는다
      while (ks.length > SNAPMAX) localStorage.removeItem(ks.shift());
      return true;
    } catch(e){ return false; }
  }
  function progOf(p){ var a = []; for (var i=0;i<P.DAYS.length;i++) a.push(X.layer(Array.isArray(p) ? p[i] : null)); return a; }
  function load(){
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch(e){}
    if (raw){
      try { var s = JSON.parse(raw); if (s && Array.isArray(s.sessions)){ s.prog = progOf(s.prog); return s; } } catch(e){}
      if (snapshot('읽기 실패', raw)) loadNote = '저장된 기록을 읽지 못해 원본을 아래 보관본으로 옮겨 두었습니다. 지우지 말고 Claude에게 알려 주세요.';
      else { frozen = true; loadNote = '저장된 기록을 읽지 못했습니다. 원본을 지키려고 저장을 멈췄습니다. Claude에게 알려 주세요.'; }
    }
    return {v:1, sessions:[], active:null, prog:progOf(null)};
  }
  var S = load();
  function save(){
    if (frozen){ toast('기록 보호 중이라 저장하지 않았습니다. 설정 탭을 보세요.'); return; }
    var data = JSON.stringify(S);
    try { localStorage.setItem(KEY, data); return; } catch(e){}
    var ks = snapKeys();
    while (ks.length){ try { localStorage.removeItem(ks.shift()); localStorage.setItem(KEY, data); return; } catch(e2){} }
    toast('저장하지 못했습니다. 저장 공간을 확인하세요.');
  }
  // ---------- 업데이트 때 한 번만 하는 정리 ----------
  // 1.6.2 (12/4, 2주차 숫자 조정): 사장님이 앱에서 고친 것 중 이번에 프로그램에 직접 넣은 것을 지운다.
  //  · 랫풀 웜업 50×8·60×5와 탑세트 70kg은 이제 기본값이다. 고친 폭을 남겨 두면 5kg이 한 번 더 붙는다.
  //  · 직접 추가한 "원암 덤벨 로유"는 기본 종목 "원암 덤벨 로우"(35kg)로 바뀌었다. 지난 기록의 종목 이름도 고쳐서 "지난번"이 이어지게 한다.
  //  기록의 무게·횟수·RPE·시각은 건드리지 않는다. 이 정리 바로 앞에 "업데이트 전" 보관본이 남는다. 정확히 같은 편집일 때만 지운다.
  function verLt(a, b){ a = String(a || '0').split('.').map(Number); b = b.split('.').map(Number); for (var i=0;i<3;i++){ if ((a[i]||0) !== (b[i]||0)) return (a[i]||0) < (b[i]||0); } return false; }
  function migrate(prev){
    if (!verLt(prev, '1.6.2')) return;
    try {
      var p0 = S.prog[0], lat = p0.ex['n:랫 풀 다운'];
      if (lat){
        var ps = lat.ps || {};
        if (ps.top0 && ps.top0.dk === 2 && !ps.top0.dr && !ps.top0.off) delete ps.top0;
        if (ps.warm0 && ps.warm0.dk === 2 && ps.warm0.dr === 2 && !ps.warm0.off) delete ps.warm0;
        if (Array.isArray(lat.aw)) lat.aw = lat.aw.filter(function(a){ return !(a && a.kg === 60 && a.reps === 5); });
        if (lat.ps && !Object.keys(lat.ps).length) delete lat.ps;
        if (lat.aw && !lat.aw.length) delete lat.aw;
        if (!Object.keys(lat).length) delete p0.ex['n:랫 풀 다운'];
      }
      Object.keys(p0.custom).forEach(function(u){
        if (!p0.custom[u] || p0.custom[u].name !== '원암 덤벨 로유') return;
        delete p0.custom[u]; delete p0.ex[u];
        if (p0.order) p0.order = p0.order.filter(function(x){ return x !== u; });
      });
      var OLD = '원암 덤벨 로유', NEW = '원암 덤벨 로우';
      S.sessions.forEach(function(s){
        [s.sets, s.skip].forEach(function(m){
          if (!m) return;
          Object.keys(m).forEach(function(k){
            if (k.indexOf(OLD + '|') !== 0) return;
            var nk = NEW + k.slice(OLD.length);
            if (m[nk] !== undefined) return;
            m[nk] = m[k]; delete m[k];
            if (m[nk] && typeof m[nk] === 'object' && m[nk].ex === OLD) m[nk].ex = NEW;
          });
        });
      });
    } catch(e){}
  }
  if (S.appver !== APPVER){
    snapshot((S.appver ? 'v' + S.appver : '이전 버전') + ' → v' + APPVER + ' 업데이트 전');
    if (!frozen) migrate(S.appver);
    S.appver = APPVER;
    if (!frozen && localStorage.getItem(KEY) != null) save();
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});

  function byId(id){ for (var i=0;i<S.sessions.length;i++) if (S.sessions[i].id === id) return S.sessions[i]; return null; }
  function active(){ return S.active ? byId(S.active) : null; }
  function nSets(s){ return Object.keys(s.sets).length; }
  function lastLogged(){ for (var i=S.sessions.length-1;i>=0;i--) if (nSets(S.sessions[i])) return S.sessions[i]; return null; }
  function nextUp(){
    var l = lastLogged();
    if (!l) return {w:0, r:0};
    var sd = P.DAYS[l.routine];
    if (sd && sd.special) return {w:l.week, r:sd.next};   // 특별 루틴은 그 차례(1 등)를 대신한다
    return {w: l.routine === 3 ? Math.min(7, l.week+1) : l.week, r: (l.routine+1) % 4};
  }
  function doneIn(w){
    var d = {};
    S.sessions.forEach(function(s){ if (s.week === w && nSets(s)) d[s.routine] = true; });
    return d;
  }

  var nu0 = nextUp(), dow = new Date().getDay();
  var ui = {tab:'today', w:nu0.w, r:nu0.r, v:(dow === 0 || dow === 6) ? 'we' : 'wd', dl:false, hist:null};

  // ---------- program helpers ----------
  // 프로그램 = program.js 원본 + 앞으로 계속 편집(S.prog) + 오늘만 편집(진행 중 운동의 mods)
  function layersOf(r, sess){ var a = [S.prog[r]]; if (sess && sess.mods) a.push(sess.mods); return a; }
  function plan(w, r, v, dl, sess){ return X.plan(r, w, v, dl, layersOf(r, sess)); }
  function minutes(w, r, v, dl, sess){ return P.minParts(plan(w, r, v, dl, sess).tm.tot).all; }
  function parseW(w){
    var i = w.lastIndexOf('×');
    if (i < 0) return {kgText:w, kg:null, reps:null};
    var k = w.slice(0, i), r = parseInt(w.slice(i+1), 10);
    return {kgText:k, kg:/^[\d.]+$/.test(k) ? parseFloat(k) : null, reps:isNaN(r) ? null : r};
  }
  function stepKind(b){ return X.stepKind(b); }
  function stepKg(kind, kg, dir){
    if (kind === 'db'){
      if (kg == null) return dir > 0 ? DB[0] : null;
      if (dir > 0){ for (var i=0;i<DB.length;i++) if (DB[i] > kg + 1e-9) return DB[i]; return kg; }
      for (var j=DB.length-1;j>=0;j--) if (DB[j] < kg - 1e-9) return DB[j];
      return kg;
    }
    var st = kind === 'bar' ? 5 : (kind === 'bw' ? 2.5 : 2.5);
    var v = (kg || 0) + dir * st;
    if (v <= 0) return kind === 'bw' ? null : 0;
    return v;
  }
  function restAfter(pl, i, k){
    var it = pl.items[i], b = pl.built[i];
    if (k.charAt(0) === 'w'){ var j = +k.slice(1); return j === b.warm.length-1 ? P.T.warmLast : P.T.warmGap; }
    var jj = +k.slice(1);
    if (b.sets[jj+1] && b.sets[jj+1].cls === 'drop') return 0;
    if (it.ss && it.ss.slice(-1) === '1' && b.sets[jj] && b.sets[jj].cls === 'drop') return 0;
    if (it.ss && it.ss.slice(-1) === '1' && !it.alt){
      var partner = pl.built[i+1], j2 = jj;
      if (partner && partner.sets[j2]) return 0;
    }
    return b.isMain ? P.T.restMain : (it.rest || 60);
  }
  function recLabel(x){ return (x.kg != null ? fmtKg(x.kg) : (x.kgText || '')) + '×' + x.reps; }
  function group(labels){
    var out = [];
    labels.forEach(function(l){ var g = out[out.length-1]; if (g && g.l === l) g.n++; else out.push({l:l, n:1}); });
    return out.map(function(g){ return g.l + (g.n > 1 ? ' ×'+g.n : ''); }).join(' · ');
  }
  function lastFor(name, exclude){
    for (var i=S.sessions.length-1;i>=0;i--){
      var s = S.sessions[i];
      if (s.id === exclude) continue;
      var recs = Object.keys(s.sets).map(function(k){ return s.sets[k]; })
        .filter(function(x){ return x.ex === name && x.t !== 'warm'; })
        .sort(function(a, b){ return a.at - b.at; });
      if (recs.length) return {date:dlabel(recs[0].at), txt:group(recs.map(function(x){ return recLabel(x) + (x.rpe != null ? ' @'+x.rpe : ''); }))};
    }
    return null;
  }

  // ---------- rendering ----------
  function chipHtml(c, name, k, rec, live, mark){
    var label = c.w, sub = c.sub || '', cls = 'chip ' + c.cls + (mark || '');
    if (rec){
      label = recLabel(rec);
      sub = rec.rpe != null ? 'RPE '+rec.rpe : (c.sub || '');
      cls += ' on';
      var p = parseW(c.w);
      if (p.reps != null && rec.reps < p.reps) cls += ' miss';
    }
    return '<button type="button" class="'+cls+'" data-act="chip" data-name="'+esc(name)+'" data-k="'+k+'"'+(live ? '' : ' aria-disabled="true"')+'>'+
      '<span class="w">'+esc(label)+'</span>'+(sub ? '<span class="s">'+esc(sub)+'</span>' : '')+'</button>';
  }
  function workoutHtml(pl, sess, cx){
    var off = X.removed(cx.r, cx.w, cx.v, layersOf(cx.r, sess));
    return '<ol class="list">' + pl.built.map(function(b, i){
      var it = pl.items[i], live = !!sess;
      var rec = function(k){ return sess ? sess.sets[b.name+'|'+k] : null; };
      var mark = function(k){ var key = b.name+'|'+k; return (cx.nk === key ? ' nx' : '') + (sess && sess.skip && sess.skip[key] && !sess.sets[key] ? ' skip' : ''); };
      var tags = (b.isMain ? '<span class="tag main">메인</span>' : '') + (b.isTop ? '<span class="tag main">탑세트</span>' : '') + (b.ss ? '<span class="tag ss">'+(b.alt ? '교대 ' : '슈퍼세트 ')+b.ss+'</span>' : '') + (it.only ? '<span class="tag we">주말만</span>' : '') +
        (b.added ? '<span class="tag ed">직접 추가</span>' : (b.edP ? '<span class="tag ed">수정됨</span>' : '')) + (b.edS ? '<span class="tag ed">오늘만</span>' : '');
      var pm = pl.tm.per[i];
      var minsTxt = pm.pairOf !== undefined ? '' : P.mins(P.secsOf(pm.t)) + '분';
      var warm = b.warm.length ? '<div class="row"><span class="rl">웜업</span>' + b.warm.map(function(c, j){ return chipHtml(c, b.name, 'w'+j, rec('w'+j), live, mark('w'+j)); }).join('') + '</div>' : '';
      var main = '<div class="row">' + (b.warm.length ? '<span class="rl">본세트</span>' : '') + b.sets.map(function(c, j){ return chipHtml(c, b.name, 's'+j, rec('s'+j), live, mark('s'+j)); }).join('') + '</div>';
      var last = lastFor(b.name, sess && sess.id);
      var lastH = last ? '<div class="last">지난번 '+esc(last.date)+' · <span class="num">'+esc(last.txt)+'</span></div>' : '';
      var notes = [b.tip, b.note].filter(Boolean);
      var noteH = notes.length ? '<details><summary>메모</summary>'+notes.map(esc).join('<br>')+'</details>' : '';
      var allDone = sess && b.sets.every(function(c, j){ return c.cls === 'drop' || rec('s'+j); });
      var cls = 'ex' + (it.ss ? (it.ss.slice(-1) === '1' ? ' ss1' : ' ss2') : '') + (allDone ? ' done' : '');
      return '<li class="'+cls+'"><div class="top"><span class="idx">'+(b.ss ? b.ss : i+1)+'</span><div style="min-width:0;flex:1"><div class="name">'+esc(b.name)+tags+'</div>'+
        '<div class="rx">'+b.rx+'</div><div class="rest">휴식 '+esc(b.rest)+' · '+esc(b.mus)+'</div></div>'+
        '<span class="tr">'+(minsTxt ? '<span class="mins">'+minsTxt+'</span>' : '')+'<button type="button" class="edbtn" data-act="pe" data-uid="'+esc(b.uid)+'" aria-label="'+esc(b.name)+' 편집">편집</button></span></div>'+
        lastH + warm + main + noteH + '</li>';
    }).join('') + '</ol>' +
      '<div class="btns"><button type="button" class="btn" data-act="padd">+ 종목 추가</button>'+
      (off.length ? '<button type="button" class="btn" data-act="poff">뺀 종목 '+off.length+'개</button>' : '<span></span>')+'</div>';
  }
  function weekLine(w, dl){
    var wk = P.WEEKS[w];
    return '<div class="weekline"><b>'+(w+1)+'주차 · '+esc(dl ? '디로드' : wk.ph)+'</b> <span class="muted">'+esc(dl ? '세트 약 2/3 · RIR 3' : wk.meta)+'</span></div>';
  }
  function weekNote(w, dl){ return dl ? '메인은 가벼운 무게로 3세트, 보조는 3주차 무게로 2세트만 하고 반복을 3개씩 줄입니다.' : P.WEEKS[w].note; }
  function weekInfo(w, dl){ return weekLine(w, dl) + '<div class="muted" style="font-size:.86rem">'+esc(weekNote(w, dl))+'</div>'; }
  function verSeg(w, r, v, dl, sess){
    return '<div class="seg" role="group" aria-label="평일·주말 버전">'+
      '<button type="button" data-act="ver" data-v="wd" aria-pressed="'+(v === 'wd')+'">평일 버전 <small>'+minutes(w, r, 'wd', dl, sess)+'분</small></button>'+
      '<button type="button" data-act="ver" data-v="we" aria-pressed="'+(v === 'we')+'">주말 버전 <small>'+minutes(w, r, 'we', dl, sess)+'분</small></button></div>';
  }
  function mainSets(b){ return b.sets.filter(function(c){ return c.cls !== 'drop'; }); }
  function countOf(pl){ var n = 0, warm = 0; pl.built.forEach(function(b){ n += mainSets(b).length; warm += b.warm.length; }); return {n:n, warm:warm}; }

  // ---------- 지금 할 세트 ----------
  // 순서: 종목 순서대로 웜업 → 본세트. 슈퍼세트는 두 종목 웜업을 먼저 하고 세트를 번갈아 한다.
  // 드랍은 바로 앞 세트에 붙여 한 묶음으로 다룬다(restAfter와 같은 흐름).
  function seqOf(pl){
    var out = [], B = pl.built;
    function add(i, k){ var b = B[i], c = (k.charAt(0) === 'w' ? b.warm : b.sets)[+k.slice(1)]; out.push({i:i, k:k, b:b, c:c, key:b.name+'|'+k}); }
    function groups(b){ var g = []; b.sets.forEach(function(c, j){ if (c.cls === 'drop' && g.length) g[g.length-1].push(j); else g.push([j]); }); return g; }
    function one(i){ B[i].warm.forEach(function(c, j){ add(i, 'w'+j); }); B[i].sets.forEach(function(c, j){ add(i, 's'+j); }); }
    for (var i=0;i<B.length;i++){
      var ss = pl.items[i].ss;
      if (!(ss && ss.slice(-1) === '1' && B[i+1])){ one(i); continue; }
      var a = i, b = i+1, ga = groups(B[a]), gb = groups(B[b]);
      B[a].warm.forEach(function(c, j){ add(a, 'w'+j); });
      B[b].warm.forEach(function(c, j){ add(b, 'w'+j); });
      for (var g=0;g<Math.max(ga.length, gb.length);g++){
        (ga[g] || []).forEach(function(j){ add(a, 's'+j); });
        (gb[g] || []).forEach(function(j){ add(b, 's'+j); });
      }
      i++;
    }
    return out;
  }
  // 가장 최근에 기록(또는 건너뛰기)한 세트 뒤에서, 아직 안 한 첫 세트. 없으면 앞쪽에서 다시 찾는다.
  function nextSet(s, pl){
    var q = seqOf(pl), sk = s.skip || {}, last = -1, at = 0;
    q.forEach(function(x, n){ var r = s.sets[x.key], t = r ? r.at : (+sk[x.key] || 0); if (t > at){ at = t; last = n; } });
    function open(x){ return !s.sets[x.key] && !sk[x.key]; }
    for (var n=last+1;n<q.length;n++) if (open(q[n])) return q[n];
    for (n=0;n<=last;n++) if (open(q[n])) return q[n];
    return null;
  }
  function lastSame(key, t, exclude){
    for (var i=S.sessions.length-1;i>=0;i--){
      var s = S.sessions[i], r = s.sets[key];
      if (s.id !== exclude && r && r.t === t) return r;
    }
    return null;
  }
  function setLab(x){
    var b = x.b, j = +x.k.slice(1);
    if (x.k.charAt(0) === 'w') return '웜업 '+(j+1)+'/'+b.warm.length;
    if (x.c.cls === 'drop') return '드랍 · 쉬지 않고 실패 직전까지';
    var n = b.sets.slice(0, j+1).filter(function(c){ return c.cls !== 'drop'; }).length;
    return (x.c.sub ? x.c.sub + ' · ' : '') + n+'/'+mainSets(b).length+'세트';
  }
  function nextLabel(x){ return '다음 · '+x.b.name+' '+x.c.w+(x.k.charAt(0) === 'w' ? ' 웜업' : (x.c.cls === 'drop' ? ' 드랍' : '')); }
  // 카드의 무게·횟수(계획값에서 시작, 다음 세트가 바뀌면 다시 계획값)
  function curFor(s, x){
    var u = ui.cur;
    if (u && u.sid === s.id && u.key === x.key && u.plan === x.c.w) return u;
    var p = parseW(x.c.w), kind = stepKind(x.b), last = lastSame(x.key, x.c.cls, s.id);
    ui.cur = {sid:s.id, key:x.key, plan:x.c.w, kind:kind, kgText:(kind === 'bw' ? 'BW' : p.kgText), kg:(kind === 'bw' ? null : p.kg),
      reps:(p.reps != null ? p.reps : (last ? last.reps : (x.c.reps || null)))};
    return ui.cur;
  }
  function kgShow(u){ return u.kg != null ? fmtKg(u.kg) : (u.kgText || '—'); }
  function repsShow(u){ return u.reps != null ? String(u.reps) : '—'; }
  function nowCard(s, pl, x){
    if (!x){
      ui.cur = null;
      var nsk = seqOf(pl).filter(function(y){ return !s.sets[y.key] && s.skip && s.skip[y.key]; }).length;
      return '<div class="card now"><div class="lab">지금 할 세트</div><div class="nm">모든 세트를 기록했습니다</div>'+
        (nsk ? '<div class="muted" style="font-size:.84rem">건너뛴 세트 '+nsk+'개는 아래 목록에서 그 칸을 눌러 기록할 수 있습니다.</div>' : '')+
        '<button type="button" class="btn primary block" data-act="finish">운동 끝</button></div>';
    }
    var u = curFor(s, x), cls = x.c.cls, warm = x.k.charAt(0) === 'w', noRpe = warm || cls === 'drop', firm = cls === 'top' || cls === 'test';
    var last = lastSame(x.key, cls, s.id), b = x.b;
    var openEd = ' data-act="chip" data-name="'+esc(b.name)+'" data-k="'+x.k+'"';
    var box = function(act, id, val, label, unit){
      return '<div><div class="step-l"><span>'+label+'</span><span>'+unit+'</span></div><div class="step sm">'+
        '<button type="button" data-act="'+act+'" data-d="-1" aria-label="'+label+' 내리기">−</button>'+
        '<button type="button" class="val num" id="'+id+'"'+openEd+' aria-label="'+label+' 직접 입력">'+esc(val)+'</button>'+
        '<button type="button" data-act="'+act+'" data-d="1" aria-label="'+label+' 올리기">+</button></div></div>';
    };
    var kgUnit = u.kind === 'db' ? '덤벨 단위' : (u.kind === 'bar' ? '5kg' : '2.5kg');
    var steps = '<div class="nstep'+(u.kind === 'bw' ? ' one' : '')+'">'+(u.kind === 'bw' ? '' : box('nkg', 'nKg', kgShow(u), '무게', kgUnit))+box('nreps', 'nReps', repsShow(u), '횟수', '못 들었으면 0')+'</div>';
    var rpe = noRpe ? '' : '<div><div class="step-l"><span>'+(firm ? '<b>RPE를 누르면 바로 저장</b>' : 'RPE를 누르면 그 값으로 저장')+'</span><span>'+(firm ? '' : '선택')+'</span></div><div class="rpes">'+
      RPES.map(function(r){ return '<button type="button" data-act="nrpe" data-x="'+r+'">'+r+'<small>'+RPEHINT[r]+'</small></button>'; }).join('')+'</div></div>';
    return '<div class="card now" data-cls="'+cls+'">'+
      '<div class="now-h"><span class="lab">지금 할 세트</span><span class="kind">'+esc(setLab(x))+'</span></div>'+
      '<div class="nm">'+esc(b.name)+(b.ss ? '<span class="tag ss">'+(b.alt ? '교대 ' : '슈퍼세트 ')+b.ss+'</span>' : '')+'</div>'+
      '<div class="pl">계획 <b class="num">'+esc(x.c.w)+'</b>'+(last ? ' · 지난번 <span class="num">'+esc(recLabel(last) + (last.rpe != null ? ' @'+last.rpe : ''))+'</span> <span class="muted">'+esc(dlabel(last.at))+'</span>' : '')+'</div>'+
      steps + rpe +
      '<div class="btns"><button type="button" class="btn" data-act="nskip">건너뛰기</button>'+
      '<button type="button" class="btn'+(firm ? '' : ' primary')+'" data-act="ndone">'+(firm ? 'RPE 없이 완료' : '완료')+'</button></div></div>';
  }
  function makeRec(o, old){
    var nr = {ex:o.ex, t:o.t, plan:o.plan, kg:o.kg, kgText:(o.kg == null ? o.kgText : ''), reps:o.reps, rpe:o.rpe, at:Date.now()};
    if (old){ nr.at = old.at; nr.t = old.t; nr.plan = old.plan; nr.ex = old.ex; if (recLabel(old) !== recLabel(nr) || old.rpe !== nr.rpe) nr.fixed = Date.now(); else if (old.fixed) nr.fixed = old.fixed; }
    return nr;
  }
  // 새 세트를 적은 뒤: 휴식 시작(다음 세트 이름과 함께), 드랍·짝 종목은 바로 이어 하라고 알림
  function afterLog(s, pl, f){
    var sec = restAfter(pl, f.i, f.k), nx = nextSet(s, pl);
    render();
    if (!nx){ stopRest(); toast('모든 세트를 기록했습니다'); return; }
    if (sec > 0){ startRest(sec, nextLabel(nx)); return; }
    var d = f.b.sets[+f.k.slice(1)+1];
    toast(f.k.charAt(0) === 's' && d && d.cls === 'drop' ? '바로 드랍: '+d.w.split('×')[0]+'kg' : '바로 짝 종목으로');
  }
  function logNow(rpe){
    var s = active(); if (!s) return;
    var pl = plan(s.week, s.routine, s.ver, s.dl, s), x = nextSet(s, pl), u = ui.cur;
    if (!x || !u || u.key !== x.key){ render(); return; }
    if (u.reps == null){ toast('횟수를 넣어 주세요'); return; }
    var noRpe = x.k.charAt(0) === 'w' || x.c.cls === 'drop';
    s.sets[x.key] = makeRec({ex:x.b.name, t:x.c.cls, plan:x.c.w, kg:u.kg, kgText:u.kgText, reps:u.reps, rpe:noRpe ? null : rpe}, null);
    if (s.skip) delete s.skip[x.key];
    ui.cur = null; save();
    afterLog(s, pl, x);
  }
  function skipNow(){
    var s = active(); if (!s) return;
    var x = nextSet(s, plan(s.week, s.routine, s.ver, s.dl, s)); if (!x) return;
    s.skip = s.skip || {}; s.skip[x.key] = Date.now(); ui.cur = null; save(); render();
    toast('건너뛰었습니다. 목록에서 그 칸을 누르면 다시 적을 수 있습니다');
  }

  function renderToday(){
    var s = active();
    if (s){
      var pl = plan(s.week, s.routine, s.ver, s.dl, s), c = countOf(pl), done = 0, nx = nextSet(s, pl);
      pl.built.forEach(function(b){ b.sets.forEach(function(x, j){ if (x.cls !== 'drop' && s.sets[b.name+'|s'+j]) done++; }); });
      if (rest) rest.label = nx ? nextLabel(nx) : '모든 세트를 기록했습니다';
      $('barTitle').textContent = 'W'+(s.week+1)+' · '+(s.routine+1)+' '+P.DAYS[s.routine].title;
      return nowCard(s, pl, nx)+
        '<div class="card next"><div class="lab">진행 중 · '+esc(dlabel(s.start))+' 시작</div>'+
        '<div class="big">'+(s.routine+1)+' '+esc(P.DAYS[s.routine].title)+' <span class="muted" style="font-size:1rem">'+(s.ver === 'wd' ? '평일' : '주말')+' 버전</span></div>'+
        '<div class="sum"><span>본세트 <b>'+done+'</b> / '+c.n+'</span><span>예상 <b>'+P.minParts(pl.tm.tot).all+'</b>분</span></div>'+
        verSeg(s.week, s.routine, s.ver, s.dl, s)+
        weekLine(s.week, s.dl)+
        '<details class="fold"><summary>이번 주 설명</summary>'+esc(weekNote(s.week, s.dl))+'</details>'+
        '<details class="fold"><summary>사용법</summary>맨 위 카드가 지금 할 세트입니다. 계획대로 했으면 완료를 한 번 누르면 저장되고 휴식이 시작됩니다. 본세트는 RPE 버튼을 누르면 그 RPE로 바로 저장됩니다. '+
          '무게·횟수가 계획과 다르면 −/+로 맞추거나 숫자를 눌러 직접 넣습니다. 다른 세트를 적거나 고치려면 아래 목록의 세트 칸을 누릅니다. 세트·웜업을 더하거나 빼려면 종목 카드의 편집을 누르세요.</details>'+
        '<button type="button" class="btn block" data-act="finish">운동 끝</button></div>'+
        workoutHtml(pl, s, {w:s.week, r:s.routine, v:s.ver, nk:nx ? nx.key : null});
    }
    $('barTitle').textContent = '파워빌딩 8주';
    var w = ui.w, r = ui.r, v = ui.v, dl = (w === 3 && ui.dl), nu = nextUp(), done = doneIn(w);
    var pl2 = plan(w, r, v, dl), c2 = countOf(pl2);
    var weeks = P.WEEKS.map(function(wk, i){ return '<button type="button" data-act="wk" data-w="'+i+'" aria-pressed="'+(i === w)+'">W'+(i+1)+'</button>'; }).join('');
    var days = P.DAYS.map(function(d, i){
      var tag = done[i] ? '✓ 함' : (nu.w === w && nu.r === i ? '다음 차례' : '');
      return '<button type="button" data-act="rt" data-r="'+i+'" aria-pressed="'+(i === r)+'"'+(nu.w === w && nu.r === i ? ' class="next-r"' : '')+'>'+(i+1)+' '+esc(d.title)+'<span>'+tag+'&nbsp;</span></button>';
    }).join('');
    var isNext = (nu.w === w && nu.r === r);
    var dlSeg = w === 3 ? '<div class="seg" role="group" aria-label="4주차 방식"><button type="button" data-act="dl" data-dl="0" aria-pressed="'+(!ui.dl)+'">유지 (기본)</button><button type="button" data-act="dl" data-dl="1" aria-pressed="'+ui.dl+'">디로드</button></div>' : '';
    return '<div class="card next"><div class="lab">'+(isNext ? '다음 차례' : '직접 고름')+'</div>'+
      '<div class="big"><span class="num">W'+(w+1)+'</span> · '+(r+1)+' '+esc(P.DAYS[r].title)+'</div>'+
      verSeg(w, r, v, dl)+
      '<div class="sum"><span>본세트 <b>'+c2.n+'</b>개</span><span>웜업 <b>'+c2.warm+'</b>개</span><span>예상 <b>'+P.minParts(pl2.tm.tot).all+'</b>분</span></div>'+
      '<button type="button" class="btn primary block" data-act="start">운동 시작</button></div>'+
      '<div class="card pick"><div class="lab">주차·루틴 바꾸기</div><div class="weeks">'+weeks+'</div><div class="days">'+days+'</div>'+dlSeg+'</div>'+
      '<div class="card">'+weekInfo(w, dl)+'</div>'+
      workoutHtml(pl2, null, {w:w, r:r, v:v});
  }

  function sortedRecs(s){ return Object.keys(s.sets).map(function(k){ return s.sets[k]; }).sort(function(a, b){ return a.at - b.at; }); }
  function duration(s){
    var recs = sortedRecs(s), end = s.end || (recs.length ? recs[recs.length-1].at : s.start);
    return Math.round((end - s.start) / 60000);
  }
  function renderHistory(){
    $('barTitle').textContent = '기록';
    if (ui.hist){
      var s = byId(ui.hist);
      if (s) return histDetail(s);
      ui.hist = null;
    }
    if (!S.sessions.length) return '<div class="card"><h2>아직 기록이 없습니다</h2><div class="muted">오늘 탭에서 운동을 시작하고 세트를 적으면 여기에 쌓입니다.</div></div>';
    var total = 0; S.sessions.forEach(function(s){ total += nSets(s); });
    var rows = S.sessions.slice().reverse().map(function(s){
      return '<button type="button" class="hrow" data-act="hopen" data-id="'+esc(s.id)+'"><span><b>'+esc(dlabel(s.start))+' · W'+(s.week+1)+' '+(s.routine+1)+' '+esc(P.DAYS[s.routine].title)+'</b>'+
        '<small>'+(s.ver === 'wd' ? '평일' : '주말')+' 버전'+(s.dl ? ' · 디로드' : '')+(s.src === 'flick' ? ' · 플릭에서 넣음' : '')+' · '+duration(s)+'분'+(s.id === S.active ? ' · 진행 중' : '')+'</small></span><span class="n">'+nSets(s)+'세트</span></button>';
    }).join('');
    return '<div class="sum"><span>운동 <b>'+S.sessions.length+'</b>회</span><span>기록한 세트 <b>'+total+'</b>개</span></div><div class="hist">'+rows+'</div>';
  }
  function keyedRecs(s){ return Object.keys(s.sets).map(function(k){ return {k:k, x:s.sets[k]}; }).sort(function(a, b){ return a.x.at - b.x.at; }); }
  function histDetail(s){
    var by = [], idx = {};
    keyedRecs(s).forEach(function(r){ var x = r.x; if (!(x.ex in idx)){ idx[x.ex] = by.length; by.push({ex:x.ex, list:[]}); } by[idx[x.ex]].list.push(r); });
    var body = by.map(function(g){
      return '<div class="dx">'+esc(g.ex)+'</div>' + g.list.map(function(r){
        var x = r.x;
        return '<button type="button" class="hrec" data-act="hrec" data-id="'+esc(s.id)+'" data-k="'+esc(r.k)+'"><span><span class="muted">'+esc(TYPE[x.t] || '')+'</span> <span class="ds">'+esc(recLabel(x))+'</span>'+(x.rpe != null ? ' · RPE '+x.rpe : '')+
          (x.plan && x.plan !== recLabel(x) ? ' <span class="muted">(계획 '+esc(x.plan)+')</span>' : '')+(x.fixed ? ' <span class="muted">· 고침</span>' : '')+'</span><span class="pen" aria-hidden="true">고치기</span></button>';
      }).join('');
    }).join('') || '<div class="muted">기록한 세트가 없습니다.</div>';
    var canResume = s.id !== S.active && !S.active;
    return '<button type="button" class="btn" data-act="hback">← 목록</button>'+
      '<div class="card"><h2>'+esc(dlabel(s.start))+' · W'+(s.week+1)+' '+(s.routine+1)+' '+esc(P.DAYS[s.routine].title)+'</h2>'+
      '<div class="sum"><span>'+(s.ver === 'wd' ? '평일' : '주말')+' 버전'+(s.dl ? ' · 디로드' : '')+(s.src === 'flick' ? ' · 플릭에서 넣음' : '')+'</span><span><b>'+nSets(s)+'</b>세트</span><span><b>'+duration(s)+'</b>분</span></div>'+
      (nSets(s) ? '<div class="muted" style="font-size:.8rem;margin-bottom:6px">잘못 적은 세트를 누르면 무게·횟수·RPE를 고치거나 지울 수 있습니다.</div>' : '')+
      '<div class="det">'+body+'</div></div>'+
      '<div class="btns">'+(canResume ? '<button type="button" class="btn" data-act="hresume" data-id="'+esc(s.id)+'">이어서 기록</button>' : '<span></span>')+
      '<button type="button" class="btn danger" data-act="hdel" data-id="'+esc(s.id)+'">이 기록 지우기</button></div>';
  }

  function renderGuide(){
    $('barTitle').textContent = '가이드';
    return '<div class="card"><h3>RPE·RIR 읽는 법</h3><p style="margin:0 0 8px;font-size:.9rem">RPE는 그 세트가 얼마나 힘들었는지 10점으로 적는 숫자입니다. 세트가 끝나자마자 "몇 개 더 할 수 있었나"로 정합니다.</p>'+
      '<table class="rpe"><tbody><tr><td>RPE 10</td><td>더는 못 함</td></tr><tr><td>RPE 9</td><td>1개 더 할 수 있었음</td></tr><tr><td>RPE 8</td><td>2개 더 (RIR 2)</td></tr><tr><td>RPE 7</td><td>3개 더 (RIR 3)</td></tr><tr><td>RPE 6 이하</td><td>4개 이상 남음</td></tr></tbody></table>'+
      '<p style="margin:8px 0 0;font-size:.86rem" class="muted">탑세트 칸의 "RPE 7"은 3개 남을 무게라는 뜻입니다. 실제로 느낀 RPE를 적으면 다음 주 무게를 맞출 때 씁니다.</p></div>'+
      '<div class="card"><h3>순서대로 돌리기</h3><ul>'+
      '<li>1 등 → 2 가슴·어깨·팔 → 3 하체 → 4 가슴 → 다시 1. 요일이 아니라 지난번 다음 차례를 합니다. 앱이 다음 차례를 알아서 띄웁니다.</li>'+
      '<li>4개를 한 바퀴 돌면 한 주차가 끝납니다.</li>'+
      '<li>60분 이내면 평일 버전, 70~80분이 되면 주말 버전. 메인 탑세트는 두 버전이 같습니다.</li>'+
      '<li>사흘 연속 운동은 피합니다. 이틀 연속은 괜찮습니다.</li></ul></div>'+
      '<div class="card"><h3>휴식 (최대 1분 30초)</h3><ul>'+
      '<li>메인 종목: 탑세트·백오프·테스트 모두 1분 30초.</li>'+
      '<li>보조 중 탑세트를 하는 종목(랫풀·스미스 인클라인·숄더 프레스·덤벨 인클라인): 1분 30초.</li>'+
      '<li>나머지 보조 종목은 전부 1분.</li>'+
      '<li>슈퍼세트: A1 → 바로 A2 → 쉬기. A1을 저장하면 타이머 없이 바로 A2로 갑니다.</li>'+
      '<li>교대(특별 루틴): A1 → 쉬고 → A2 → 쉬고 → A1. 세트마다 타이머가 돕니다.</li>'+
      '<li>웜업 세트 사이 1분, 마지막 웜업 뒤 1분 30초.</li></ul></div>'+
      '<div class="card"><h3>진행</h3><ul>'+
      '<li>탑세트가 목표 RPE보다 1 이상 무거웠으면 다음 주는 같은 숫자를 한 번 더.</li>'+
      '<li>탑세트가 목표보다 1 이상 가벼웠으면 다음 주 탑세트를 5kg 올립니다(덤벨은 다음 무게).</li>'+
      '<li>드랍세트(점선 칸): 그 종목 마지막 세트를 저장하면 타이머 없이 바로 드랍 무게로 내려 실패 직전까지 합니다. 고립 종목과 랫풀에만 있고, 1주차·디로드·테스트 주에는 없습니다.</li>'+
      '<li>백오프와 보조는 같은 무게에서 세트마다 1개씩 줄어드는 숫자로 적혀 있습니다. 첫 세트는 1~2개 남기고, 마지막 세트는 0~1개 남기는 강도입니다.</li>'+
      '<li>보조는 다 못 채우면 다음 주 같은 숫자 반복, 3개 이상 남을 만큼 쉬우면 다음 주 숫자로 넘어가도 됩니다.</li></ul></div>'+
      '<div class="card"><h3>프로그램 고치기</h3><ul>'+
      '<li>종목 카드 오른쪽 위 편집: 세트를 하나 눌러 그 세트 무게·횟수를 고치거나 빼고, "+ 웜업" "+ 본세트"로 세트를 더합니다. 모든 세트를 한꺼번에 바꾸는 무게·횟수·세트 수, 종목 이름(다른 기구로 바꾸기), 순서, 빼기도 여기서 합니다.</li>'+
      '<li>세트 하나를 "앞으로 계속"으로 고치면 남은 주차에도 같은 자리 세트에 같은 폭으로 붙습니다(예: 백오프 2번째 +5kg). 직접 넣은 웜업은 적은 무게 그대로 갑니다.</li>'+
      '<li>무게는 바벨 5kg, 케이블·머신 2.5kg, 덤벨은 있는 무게로 한 칸씩 움직입니다. 남은 주차 전부 같은 폭으로 바뀌어서 주차마다 오르는 흐름은 그대로입니다.</li>'+
      '<li>운동 중에는 "앞으로 계속"과 "오늘만"을 고릅니다. 기구가 비어 있지 않을 때처럼 그날만 바꿀 때는 오늘만.</li>'+
      '<li>목록 맨 아래 "+ 종목 추가"로 새 종목을 넣고, "뺀 종목"에서 뺀 종목을 다시 넣습니다.</li>'+
      '<li>설정 탭에서 고친 내용을 보고 한 번에 되돌릴 수 있습니다. 고친 내용도 백업 파일에 들어갑니다.</li></ul></div>'+
      '<div class="card"><h3>실패 금지</h3><ul>'+
      '<li>탑세트에서 목표 반복을 못 채울 것 같으면 거기서 끝냅니다. 0회 시도는 하지 않습니다.</li>'+
      '<li>탑세트 반복이 모자랐으면 그날 백오프는 5kg 내립니다.</li>'+
      '<li>백오프가 목표보다 2개 이상 모자라면 남은 백오프는 5kg 내립니다. 실패로 치지 않습니다.</li></ul></div>'+
      '<div class="card"><h3>4주차 디로드 신호 (2개 이상이면 디로드)</h3><ul>'+
      '<li>탑세트 RPE가 2주 연속 목표보다 1 이상 높았다</li><li>6시간 미만으로 잔 날이 그 주에 3일 이상</li><li>아침 안정 심박이 평소보다 5회 이상 높은 날이 이어진다</li><li>관절 통증이 있다</li></ul></div>';
  }

  function renderSettings(){
    $('barTitle').textContent = '설정';
    var total = 0; S.sessions.forEach(function(s){ total += nSets(s); });
    return '<div class="card"><h3>기록 보내기·백업</h3><ul style="margin-bottom:10px">'+
      '<li>기록은 이 휴대폰 안에만 저장됩니다. 지금 운동 '+S.sessions.length+'회, 세트 '+total+'개.</li>'+
      '<li>2주마다 CSV를 Claude 대화에 올리면 다음 2주 숫자를 맞춥니다.</li>'+
      '<li>휴대폰을 바꾸거나 앱을 지우기 전에는 백업 파일을 저장하세요.</li></ul>'+
      '<div class="btns"><button type="button" class="btn primary" data-act="exp-csv">CSV 내보내기</button><button type="button" class="btn" data-act="exp-json">백업 저장</button></div>'+
      '<label class="btn block" style="margin-top:8px;cursor:pointer">백업 불러오기<input type="file" id="impFile" accept="application/json,.json" hidden></label></div>'+
      flickCard()+progCard()+snapCard()+
      '<div class="card"><h3>홈 화면에 설치</h3><ul>'+
      '<li>아이폰: Safari로 이 주소를 열고 공유 버튼 → "홈 화면에 추가".</li>'+
      '<li>안드로이드: Chrome 메뉴 → "앱 설치" 또는 "홈 화면에 추가".</li>'+
      '<li>한 번 열어 두면 전파가 없어도 동작합니다.</li>'+
      '<li>휴식 끝 알림음은 무음 모드에서는 안 들릴 수 있습니다. 화면은 운동 중에 켜진 채로 둡니다(지원하는 기기에서).</li></ul></div>'+
      '<div class="card"><h3>기록 전체 지우기</h3><div class="muted" style="font-size:.86rem;margin-bottom:8px">되돌릴 수 없습니다. 먼저 백업을 저장하세요.</div><button type="button" class="btn danger block" data-act="wipe">전체 지우기</button></div>'+
      '<div class="muted" style="font-size:.8rem;text-align:center">파워빌딩 8주 기록 · v'+APPVER+'</div>';
  }

  function snapCard(){
    var rows = snapKeys().reverse().map(function(k){
      var why = k.slice(SNAP.length, k.lastIndexOf(':')), raw = localStorage.getItem(k), d = null, n = '';
      try { d = JSON.parse(raw); } catch(e){}
      if (d && Array.isArray(d.sessions)){ var sets = 0; d.sessions.forEach(function(x){ sets += Object.keys(x.sets || {}).length; }); n = '운동 '+d.sessions.length+'회 · 세트 '+sets+'개'; }
      else n = '앱이 읽을 수 없는 원본';
      var tm = new Date(snapTime(k));
      return '<div class="offrow"><span><b>'+esc(dlabel(tm)+' '+pad(tm.getHours())+':'+pad(tm.getMinutes()))+'</b> · '+esc(why)+'<br><span class="muted" style="font-size:.82rem">'+esc(n)+'</span></span>'+
        (d && Array.isArray(d.sessions) ? '<button type="button" class="btn" data-act="snap-restore" data-k="'+esc(k)+'">되돌리기</button>' : '<button type="button" class="btn" data-act="snap-file" data-k="'+esc(k)+'">파일로 저장</button>')+'</div>';
    });
    return '<div class="card"><h3>기록 보관본</h3>'+
      (loadNote ? '<div class="plan" style="color:var(--top);font-weight:600;margin-bottom:8px">'+esc(loadNote)+'</div>' : '')+
      '<div class="muted" style="font-size:.86rem;margin-bottom:8px">앱이 새 버전으로 바뀔 때, 백업을 불러오거나 전체를 지우기 전에 그때 기록을 이 휴대폰 안에 자동으로 남깁니다(최근 '+SNAPMAX+'개). 홈 화면 아이콘을 지우거나 휴대폰을 바꾸면 이것도 사라지니 백업 파일은 따로 저장하세요.</div>'+
      (rows.length ? rows.join('') : '<div class="muted" style="font-size:.86rem">아직 보관본이 없습니다.</div>')+'</div>';
  }
  function progCard(){
    var lines = [];
    S.prog.forEach(function(L, r){
      var ex = Object.keys(L.ex), n = {kg:0, sets:0, ps:0, name:0, off:0}, add = Object.keys(L.custom).length;
      ex.forEach(function(u){ var e = L.ex[u]; if (e.dk || e.dr) n.kg++; if (e.dn) n.sets++; if (e.ps || e.aw) n.ps++; if (e.name) n.name++; if (e.off) n.off++; });
      var parts = [];
      if (n.kg) parts.push('무게·횟수 '+n.kg);
      if (n.sets) parts.push('세트 수 '+n.sets);
      if (n.ps) parts.push('세트별·웜업 '+n.ps);
      if (n.name) parts.push('종목 교체 '+n.name);
      if (n.off) parts.push('뺌 '+n.off);
      if (add) parts.push('추가 '+add);
      if (L.order) parts.push('순서 바꿈');
      if (parts.length) lines.push('<li>'+(r+1)+' '+esc(P.DAYS[r].title)+': '+parts.join(' · ')+'</li>');
    });
    return '<div class="card"><h3>프로그램 편집</h3>'+
      (lines.length ? '<ul style="margin-bottom:10px">'+lines.join('')+'</ul><button type="button" class="btn danger block" data-act="preset">편집 전부 되돌리기</button>'
        : '<div class="muted" style="font-size:.86rem">아직 고친 것이 없습니다. 오늘 탭의 종목 카드에서 편집을 누르면 무게·횟수·세트·종목을 바꿀 수 있습니다.</div>')+'</div>';
  }

  function render(){
    var html = ui.tab === 'today' ? renderToday() : ui.tab === 'history' ? renderHistory() : ui.tab === 'guide' ? renderGuide() : renderSettings();
    $('view').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-tab') === ui.tab ? 'true' : 'false'); });
    var f = $('impFile'); if (f) f.addEventListener('change', importFile);
    var ft = $('flTxt'); if (ft) ft.addEventListener('input', function(){ ui.flTxt = ft.value; });
    tickOnce();
  }

  // ---------- editor sheet ----------
  var ed = null, pe = null;
  function findChip(pl, name, k){
    for (var i=0;i<pl.built.length;i++) if (pl.built[i].name === name){
      var b = pl.built[i], arr = k.charAt(0) === 'w' ? b.warm : b.sets, c = arr[+k.slice(1)];
      if (c) return {i:i, b:b, c:c, n:arr.filter(function(x){ return x.cls !== 'drop'; }).length};
    }
    return null;
  }
  function openEditor(name, k){
    var s = active();
    if (!s){ toast('운동 시작을 누르면 기록할 수 있습니다'); return; }
    var pl = plan(s.week, s.routine, s.ver, s.dl, s), f = findChip(pl, name, k);
    if (!f) return;
    var p = parseW(f.c.w), rec = s.sets[name+'|'+k], kind = stepKind(f.b), u = ui.cur;
    var cu = !rec && u && u.sid === s.id && u.key === name+'|'+k && u.plan === f.c.w ? u : null;  // 카드에서 맞춘 숫자를 이어받는다
    ed = {name:name, k:k, pl:pl, f:f, kind:kind, kgText:(kind === 'bw' ? 'BW' : p.kgText), warm:k.charAt(0) === 'w', exists:!!rec,
      skipped:!rec && !!(s.skip && s.skip[name+'|'+k]),
      kg: rec ? rec.kg : (cu ? cu.kg : p.kg), reps: rec ? rec.reps : (cu ? cu.reps : p.reps), rpe: rec ? rec.rpe : null};
    renderSheet();
    $('sheetBg').hidden = false; $('sheet').hidden = false;
  }
  function openRecEditor(sid, key){
    var s = byId(sid); if (!s) return;
    var rec = s.sets[key]; if (!rec) return;
    var k = key.slice(key.lastIndexOf('|') + 1), b = null;
    try { b = plan(s.week, s.routine, s.ver, s.dl, s).built.filter(function(x){ return x.name === rec.ex; })[0]; } catch(e){}
    var kind = b ? stepKind(b) : (rec.kgText === 'BW' ? 'bw' : (/데드|스쿼트/.test(rec.ex) ? 'bar' : stepKind({name:rec.ex})));
    var same = keyedRecs(s).filter(function(r){ return r.x.ex === rec.ex && (r.x.t === 'warm') === (rec.t === 'warm'); });
    var nth = same.map(function(r){ return r.k; }).indexOf(key) + 1;
    ed = {sid:sid, name:rec.ex, k:k, key:key, kind:kind, kgText:(kind === 'bw' ? 'BW' : (rec.kgText || '')), warm:rec.t === 'warm', exists:true,
      f:{c:{w:rec.plan || '', cls:rec.t, sub:''}}, kg:rec.kg, reps:rec.reps, rpe:rec.rpe,
      lab:'저장한 기록 고치기 · '+(rec.t === 'warm' ? '웜업 '+nth+'번째' : nth+'번째 세트 · '+(TYPE[rec.t] || ''))+' · '+dlabel(rec.at)};
    renderSheet();
    $('sheetBg').hidden = false; $('sheet').hidden = false;
  }
  function renderSheet(){
    var j = +ed.k.slice(1), lab = ed.lab ? ed.lab : ed.warm ? '웜업 '+(j+1)+'/'+ed.f.n : (ed.f.c.cls === 'drop' ? '드랍 · 쉬지 않고 실패 직전까지' : ((ed.f.c.sub ? ed.f.c.sub + ' · ' : '') + (j+1)+'/'+ed.f.n+'세트'));
    var hint = ed.kind === 'bw' ? '맨몸이면 비워 두세요' : (ed.kind === 'db' ? '덤벨 무게 단위로 이동' : (ed.kind === 'bar' ? '5kg 단위' : '2.5kg 단위'));
    if (ed.kind !== 'bw' && ed.kgText && !/^[\d.]+$/.test(ed.kgText)) hint = '계획 "'+ed.kgText+'": 실제 kg를 넣으세요';
    var rpe = ed.warm ? '' : '<div><div class="step-l"><span>RPE (몇 개 더 할 수 있었나)</span><span>선택</span></div><div class="rpes">'+
      RPES.map(function(x){ return '<button type="button" data-ed="rpe" data-x="'+x+'" aria-pressed="'+(ed.rpe === x)+'">'+x+'<small>'+RPEHINT[x]+'</small></button>'; }).join('')+'</div></div>';
    $('sheet').innerHTML = '<h2 id="shTitle">'+esc(ed.name)+'</h2><div class="plan">'+esc(lab)+(ed.f.c.w ? ' · 계획 <b>'+esc(ed.f.c.w)+'</b>' : '')+'</div>'+
      '<div><div class="step-l"><span>무게 (kg)</span><span>'+esc(hint)+'</span></div><div class="step"><button type="button" data-ed="kg" data-d="-1" aria-label="무게 내리기">−</button>'+
      '<input id="edKg" type="text" inputmode="decimal" autocomplete="off" value="'+(ed.kg != null ? fmtKg(ed.kg) : '')+'" placeholder="'+esc(ed.kind === 'bw' ? 'BW' : (ed.kgText || ''))+'" aria-label="무게">'+
      '<button type="button" data-ed="kg" data-d="1" aria-label="무게 올리기">+</button></div></div>'+
      '<div><div class="step-l"><span>횟수</span><span>'+(ed.f.c.w === '최대' ? '쉬고 신선할 때 최대' : '못 들었으면 0')+'</span></div><div class="step"><button type="button" data-ed="r" data-d="-1" aria-label="횟수 내리기">−</button>'+
      '<input id="edReps" type="text" inputmode="numeric" autocomplete="off" value="'+(ed.reps != null ? ed.reps : '')+'" aria-label="횟수">'+
      '<button type="button" data-ed="r" data-d="1" aria-label="횟수 올리기">+</button></div></div>'+
      rpe+
      '<div class="btns"><button type="button" class="btn" data-ed="close">닫기</button><button type="button" class="btn primary" data-ed="save">저장</button></div>'+
      (ed.exists ? '<button type="button" class="btn danger block" data-ed="del">이 세트 기록 지우기</button>' : '')+
      (ed.skipped ? '<button type="button" class="btn block" data-ed="unskip">건너뛰기 취소 (지금 할 세트로 되돌리기)</button>' : '');
  }
  function readInputs(){
    var kv = $('edKg').value.trim().replace(',', '.'), rv = $('edReps').value.trim();
    ed.kg = kv === '' ? null : (isNaN(parseFloat(kv)) ? ed.kg : parseFloat(kv));
    ed.reps = rv === '' ? null : (isNaN(parseInt(rv, 10)) ? ed.reps : parseInt(rv, 10));
  }
  function closeSheet(){ ed = null; pe = null; $('sheet').hidden = true; $('sheetBg').hidden = true; }
  $('sheet').addEventListener('click', function(e){
    var t = e.target.closest('[data-ed]'); if (!t || !ed) return;
    var a = t.getAttribute('data-ed');
    if (a === 'close'){ closeSheet(); return; }
    readInputs();
    if (a === 'kg'){ ed.kg = stepKg(ed.kind, ed.kg, +t.getAttribute('data-d')); $('edKg').value = ed.kg != null ? fmtKg(ed.kg) : ''; return; }
    if (a === 'r'){ ed.reps = Math.max(0, (ed.reps || 0) + (+t.getAttribute('data-d'))); $('edReps').value = ed.reps; return; }
    if (a === 'rpe'){ var x = +t.getAttribute('data-x'); ed.rpe = ed.rpe === x ? null : x; renderSheet(); return; }
    var s = ed.sid ? byId(ed.sid) : active(); if (!s){ closeSheet(); return; }
    var key = ed.key || (ed.name+'|'+ed.k), old = s.sets[key];
    if (a === 'del'){
      var fromHist = !!ed.sid;
      if (fromHist && !confirm('이 세트 기록을 지울까요?')) return;
      delete s.sets[key]; save(); closeSheet(); render(); if (fromHist) toast('지웠습니다'); return;
    }
    if (a === 'unskip'){ if (s.skip) delete s.skip[key]; save(); closeSheet(); render(); return; }
    if (a === 'save'){
      if (ed.reps == null){ toast('횟수를 넣어 주세요'); return; }
      var kgVal = $('edKg').value.trim();
      if (kgVal !== '' && isNaN(parseFloat(kgVal.replace(',', '.')))){ toast('무게는 숫자로 넣어 주세요'); return; }
      s.sets[key] = makeRec({ex:ed.name, t:ed.f.c.cls, plan:ed.f.c.w, kg:ed.kg, kgText:(ed.kind === 'bw' ? 'BW' : ed.kgText), reps:ed.reps, rpe:ed.warm ? null : ed.rpe}, old);
      if (!ed.sid && s.skip) delete s.skip[key];
      save();
      if (ed.sid){ closeSheet(); render(); toast('고쳤습니다'); return; }
      var fresh = !ed.exists, pl0 = ed.pl, f0 = {i:ed.f.i, k:ed.k, b:ed.f.b};
      closeSheet();
      if (fresh) afterLog(s, pl0, f0); else render();
    }
  });
  $('sheetBg').addEventListener('click', closeSheet);

  // ---------- program edit sheet (종목 편집·추가·뺀 종목) ----------
  var KINDS = [['cmp','복합'],['iso','고립'],['bw','맨몸']], RESTS = [60,75,90];
  function clone(o){ return JSON.parse(JSON.stringify(o || {})); }
  function showSheet(){ $('sheetBg').hidden = false; $('sheet').hidden = false; $('sheet').scrollTop = 0; }
  function peCtx(){
    var s = active();
    return s ? {w:s.week, r:s.routine, v:s.ver, dl:s.dl, sess:s} : {w:ui.w, r:ui.r, v:ui.v, dl:(ui.w === 3 && ui.dl), sess:null};
  }
  function liveLayer(which){
    var c = pe.c;
    if (which === 's' && c.sess){ c.sess.mods = X.layer(c.sess.mods); return c.sess.mods; }
    S.prog[c.r] = X.layer(S.prog[c.r]); return S.prog[c.r];
  }
  function cleanEx(L, uid){
    var e = L.ex[uid]; if (!e) return;
    if (e.ps){ Object.keys(e.ps).forEach(function(id){ var q = e.ps[id]; if (!q || (!q.dk && !q.dr && !q.off)) delete e.ps[id]; }); if (!Object.keys(e.ps).length) delete e.ps; }
    if (e.aw && (!Array.isArray(e.aw) || !e.aw.length)) delete e.aw;
    if (!e.dk && !e.dr && !e.dn && !e.name && !e.off && !e.ps && !e.aw) delete L.ex[uid];
  }
  function curName(){
    if (pe.mode === 'custom') return pe.uid ? pe.d0.name : null;
    return pe.m0.name || pe.base;
  }
  function nameTaken(nm){
    var mine = curName();
    return nm !== mine && X.names(pe.c.r, layersOf(pe.c.r, pe.c.sess)).indexOf(nm) >= 0;
  }
  // 오늘 기록을 고친 계획의 같은 세트(id)로 옮긴다. 빠지는 세트의 기록은 lost.
  function planB(list){ var c = pe.c, pl = X.plan(c.r, c.w, c.v, c.dl, list); return pl.built[pl.uids.indexOf(pe.uid)] || null; }
  function recMoves(from, ob, nb){
    var s = pe.c.sess, out = {moves:[], lost:[]}; if (!s || !from) return out;
    var oi = ob ? X.chipIds(ob) : {warm:[], sets:[]}, ni = nb ? X.chipIds(nb) : null, to = nb ? nb.name : from;
    Object.keys(s.sets).forEach(function(k){
      if (k.indexOf(from + '|') !== 0) return;
      var sk = k.slice(from.length + 1), w = sk.charAt(0) === 'w', id = (w ? oi.warm : oi.sets)[+sk.slice(1)];
      if (!ni || id == null){ out.moves.push([k, to + '|' + sk, true]); return; }
      var nj = (w ? ni.warm : ni.sets).indexOf(id);
      if (nj < 0) out.lost.push(k); else out.moves.push([k, to + '|' + (w ? 'w' : 's') + nj]);
    });
    return out;
  }
  function applyMoves(mv, toName){
    var s = pe.c.sess; if (!s) return;
    var got = {}, odd = [];
    mv.moves.forEach(function(p){ var x = s.sets[p[0]]; if (p[2]) odd.push([p[1], x]); else got[p[1]] = x; });
    mv.moves.forEach(function(p){ delete s.sets[p[0]]; });
    mv.lost.forEach(function(k){ delete s.sets[k]; });
    odd.forEach(function(o, i){ var k = o[0]; if (got[k] || s.sets[k]) k = k.slice(0, k.lastIndexOf('|') + 1) + 'x' + Date.now().toString(36) + i; got[k] = o[1]; });
    Object.keys(got).forEach(function(k){ if (toName) got[k].ex = toName; s.sets[k] = got[k]; });
  }
  function lostOk(mv){ return !mv.lost.length || confirm('빼는 세트에 오늘 기록이 '+mv.lost.length+'개 있습니다. 그 기록도 지우고 저장할까요?'); }
  function recsOf(name){ var s = pe.c.sess; return s ? Object.keys(s.sets).filter(function(k){ return k.indexOf(name + '|') === 0; }).length : 0; }

  // 편집 초안을 레이어 사본에 적용한다(미리보기·저장 공용)
  function draftLayers(){
    var c = pe.c, prog = X.layer(clone(S.prog[c.r])), sess = c.sess ? X.layer(clone(c.sess.mods)) : null, T;
    if (pe.mode === 'custom'){
      T = (pe.li === 1 && sess) ? sess : prog;
      if (pe.uid) T.custom[pe.uid] = clone(pe.d);
    } else {
      T = (pe.scope === 's' && sess) ? sess : prog;
      var e = T.ex[pe.uid] = T.ex[pe.uid] || {};
      ['dk','dr','dn'].forEach(function(f){ var v = (e[f] || 0) + (pe[f] - pe.m0[f]); if (v) e[f] = v; else delete e[f]; });
      var nm = pe.name.trim();
      if (nm && nm !== curName()){
        if (T === prog){ if (nm === pe.base) delete e.name; else e.name = nm; if (sess && sess.ex[pe.uid]) delete sess.ex[pe.uid].name; }
        else { var pn = (prog.ex[pe.uid] && prog.ex[pe.uid].name) || pe.base; if (nm === pn) delete e.name; else e.name = nm; }
      }
    }
    if (pe.uid){ setDraft(T, prog, sess); cleanEx(prog, pe.uid); if (sess) cleanEx(sess, pe.uid); }
    return {prog:prog, sess:sess, list:sess ? [prog, sess] : [prog]};
  }
  // 세트 하나씩 고친 초안: 바뀐 폭만 고른 레이어에 더한다. 직접 넣은 웜업은 들어 있는 레이어에서 고친다.
  function setDraft(T, prog, sess){
    var uid = pe.uid, e = T.ex[uid] = T.ex[uid] || {}, all = {};
    Object.keys(pe.ps).concat(Object.keys(pe.ps0)).forEach(function(id){ all[id] = 1; });
    Object.keys(all).forEach(function(id){
      var a = pe.ps[id] || {}, z = pe.ps0[id] || {};
      e.ps = e.ps || {};
      var q = e.ps[id] = e.ps[id] || {};
      ['dk','dr'].forEach(function(f){ var v = (q[f] || 0) + ((a[f] || 0) - (z[f] || 0)); if (v) q[f] = v; else delete q[f]; });
      if (a.off && !z.off) q.off = true;
      if (!a.off && z.off) [prog, sess].forEach(function(L){ var x = L && L.ex[uid]; if (x && x.ps && x.ps[id]) delete x.ps[id].off; });
    });
    var keep = {}; pe.aw.forEach(function(a){ keep[a.id] = a; });
    [prog, sess].forEach(function(L){
      var x = L && L.ex[uid]; if (!x || !Array.isArray(x.aw)) return;
      x.aw = x.aw.filter(function(a){ return a && keep[a.id]; }).map(function(a){ return {id:a.id, kg:keep[a.id].kg, reps:keep[a.id].reps}; });
    });
    pe.aw.forEach(function(a){ if (a.li == null){ e.aw = Array.isArray(e.aw) ? e.aw : []; e.aw.push({id:a.id, kg:a.kg, reps:a.reps}); } });
  }
  function draftB(){ return planB(draftLayers().list); }
  function chipsOf(b){
    var ci = X.chipIds(b);
    return b.warm.map(function(c, j){ return {c:c, id:ci.warm[j], warm:true, j:j}; }).concat(b.sets.map(function(c, j){ return {c:c, id:ci.sets[j], warm:false, j:j}; }));
  }
  function selChip(b){ b = b || draftB(); if (!b || !pe.sel) return null; return chipsOf(b).filter(function(x){ return x.id === pe.sel; })[0] || null; }
  function isAw(id){ return pe.aw.some(function(a){ return a.id === id; }); }
  function setSection(){
    if (!pe.uid) return '';
    var b = draftB(); if (!b) return '';
    var kind = stepKind(b), all = chipsOf(b);
    var chip = function(x){
      var c = x.c, sub = c.added ? '직접 넣음' : (c.sub || '');
      return '<button type="button" class="chip '+c.cls+(pe.sel === x.id ? ' sel' : '')+'" data-pe="sel" data-x="'+esc(x.id)+'" aria-pressed="'+(pe.sel === x.id)+'"><span class="w">'+esc(c.w)+'</span>'+(sub ? '<span class="s">'+esc(sub)+'</span>' : '')+'</button>';
    };
    var warm = all.filter(function(x){ return x.warm; }).map(chip).join(''), sets = all.filter(function(x){ return !x.warm; }).map(chip).join('');
    var offN = Object.keys(pe.ps).filter(function(id){ return pe.ps[id].off; }).length;
    var x = selChip(b), panel = '';
    if (pe.sel && !x) pe.sel = null;
    if (x){
      var c = x.c, p = X.parse(c.w), aw = isAw(x.id);
      var lab = x.warm ? '웜업 '+(x.j+1)+'번째' : (c.cls === 'drop' ? '드랍' : (x.j+1)+'번째 세트'+(c.cls === 'acc' ? '' : ' · '+TYPE[c.cls]));
      var where = aw ? '고정 무게' : (pe.mode === 'custom' ? '이 세트만' : (pe.scope === 's' && pe.c.sess ? '오늘 이 세트만' : '이 세트만 · 남은 주차도 같은 자리'));
      var unit = kind === 'db' ? '덤벨 한 칸씩' : (kind === 'bar' ? '5kg씩' : '2.5kg씩');
      panel = '<div class="setp"><div class="lab">고른 세트 · '+esc(lab)+' · '+esc(c.w)+'</div>'+
        ((kind === 'bw' || p.reps == null) ? '' : stepper('skg', p.kt + (/^[\d.]+$/.test(p.kt) ? 'kg' : ''), '무게', unit + ' · ' + where))+
        (p.reps == null ? '' : stepper('sreps', p.reps + '회', '횟수', where))+
        '<button type="button" class="btn danger block" data-pe="soff">'+(aw ? '이 웜업 지우기' : '이 세트 빼기')+'</button></div>';
    }
    return '<div class="pv"><div class="lab">'+(pe.c.w + 1)+'주차 계획 · 세트를 누르면 하나씩 고칩니다</div>'+
      (warm ? '<div class="row"><span class="rl">웜업</span>'+warm+'</div>' : '')+
      '<div class="row">'+(warm ? '<span class="rl">본세트</span>' : '')+sets+'</div><div>'+b.rx+'</div>'+
      '<div class="btns"><button type="button" class="btn" data-pe="warmadd">+ 웜업</button><button type="button" class="btn" data-pe="setadd">+ 본세트</button></div>'+
      (offN ? '<button type="button" class="btn block" data-pe="sback">뺀 세트 '+offN+'개 되돌리기</button>' : '')+
      panel+'</div>';
  }
  function deltaTxt(kind, n){
    if (!n) return '그대로';
    if (kind === 'db') return (n > 0 ? '+' : '') + n + '칸';
    var kg = n * X.stepOf(kind);
    return (kg > 0 ? '+' : '') + fmtKg(kg) + 'kg';
  }
  function signed(n, unit){ return n ? (n > 0 ? '+' : '') + n + unit : '그대로'; }
  function stepper(key, val, label, hint){
    return '<div><div class="step-l"><span>'+label+'</span><span>'+esc(hint)+'</span></div><div class="step">'+
      '<button type="button" data-pe="'+key+'" data-d="-1" aria-label="'+label+' 줄이기">−</button><div class="val num">'+esc(val)+'</div>'+
      '<button type="button" data-pe="'+key+'" data-d="1" aria-label="'+label+' 늘리기">+</button></div></div>';
  }
  function scopeSeg(){
    if (!pe.c.sess) return '<div class="plan">지금 고치면 앞으로 계속 적용됩니다. 운동을 시작한 뒤에는 "오늘만"도 고를 수 있습니다.</div>';
    return '<div><div class="step-l"><span>적용</span><span>'+(pe.scope === 's' ? '이번 운동에만' : '이 루틴을 할 때마다')+'</span></div><div class="seg" role="group" aria-label="적용 범위">'+
      '<button type="button" data-pe="scope" data-x="p" aria-pressed="'+(pe.scope === 'p')+'">앞으로 계속</button>'+
      '<button type="button" data-pe="scope" data-x="s" aria-pressed="'+(pe.scope === 's')+'">오늘만</button></div></div>';
  }
  function orderBox(){
    var c = pe.c, pl = plan(c.w, c.r, c.v, c.dl, c.sess), at = pl.uids.indexOf(pe.uid);
    return '<div><div class="step-l"><span>순서</span><span>지금 '+(at + 1)+'번째 / '+pl.uids.length+'개</span></div>'+
      '<div class="btns"><button type="button" class="btn" data-pe="mv" data-d="-1">↑ 위로</button><button type="button" class="btn" data-pe="mv" data-d="1">↓ 아래로</button></div></div>';
  }
  function renderPE(){
    var c = pe.c, h = '';
    if (pe.mode === 'off'){
      var off = X.removed(c.r, c.w, c.v, layersOf(c.r, c.sess));
      h = '<h2 id="shTitle">뺀 종목</h2>' + (off.length ? off.map(function(o){
        return '<div class="offrow"><span>'+esc(o.name)+'</span><button type="button" class="btn" data-pe="back" data-uid="'+esc(o.uid)+'">다시 넣기</button></div>';
      }).join('') : '<div class="plan">뺀 종목이 없습니다.</div>') + '<button type="button" class="btn block" data-pe="close">닫기</button>';
    } else if (pe.mode === 'base'){
      var b = draftB(), kind = b ? stepKind(b) : 'cable';
      h = '<h2 id="shTitle">종목 편집</h2>' + (pe.name.trim() !== pe.base ? '<div class="plan">원래 종목: '+esc(pe.base)+'</div>' : '') + scopeSeg() +
        '<div><div class="step-l"><span>종목 이름</span><span>다른 기구로 바꿀 때</span></div><input id="peName" class="txt" type="text" autocomplete="off" value="'+esc(pe.name)+'" aria-label="종목 이름"></div>' +
        setSection() +
        '<div class="lab">모든 세트 한꺼번에</div>' +
        (kind === 'bw' ? '' : stepper('dk', deltaTxt(kind, pe.dk), '무게', kind === 'db' ? '있는 덤벨로 한 칸씩 · 전 주차' : (kind === 'bar' ? '5kg씩 · 전 주차' : '2.5kg씩 · 전 주차'))) +
        stepper('dr', signed(pe.dr, '회'), '횟수', '세트마다') +
        stepper('dn', signed(pe.dn, '세트'), '세트 수', '맨 끝 세트를 늘리거나 줄임') +
        '<div class="btns"><button type="button" class="btn" data-pe="close">닫기</button><button type="button" class="btn primary" data-pe="save">저장</button></div>' +
        orderBox() +
        '<div class="btns"><button type="button" class="btn" data-pe="reset">원래대로</button><button type="button" class="btn danger" data-pe="off">이 종목 빼기</button></div>';
    } else {
      var d = pe.d, adding = !pe.uid;
      h = '<h2 id="shTitle">'+(adding ? '종목 추가' : '직접 추가한 종목')+'</h2>' + (adding ? scopeSeg() : '<div class="plan">'+(pe.li === 1 ? '오늘만 넣은 종목입니다.' : '앞으로 계속 들어가는 종목입니다.')+'</div>') +
        '<div><div class="step-l"><span>종목 이름</span><span>예: 딥스, 케이블 컬</span></div><input id="peName" class="txt" type="text" autocomplete="off" value="'+esc(d.name)+'" aria-label="종목 이름"></div>' +
        '<div><div class="step-l"><span>종류</span><span>예상 시간 계산에 씁니다</span></div><div class="seg s3" role="group" aria-label="종류">'+KINDS.map(function(k){ return '<button type="button" data-pe="kind" data-x="'+k[0]+'" aria-pressed="'+(d.kind === k[0])+'">'+k[1]+'</button>'; }).join('')+'</div></div>' +
        (d.kind === 'bw' ? '' : '<div><div class="step-l"><span>무게 (kg)</span><span>세트 모두 같은 무게</span></div><div class="step"><button type="button" data-pe="ckg" data-d="-1" aria-label="무게 내리기">−</button>'+
          '<input id="peKg" type="text" inputmode="decimal" autocomplete="off" value="'+(d.kg != null ? fmtKg(d.kg) : '')+'" aria-label="무게"><button type="button" data-pe="ckg" data-d="1" aria-label="무게 올리기">+</button></div></div>') +
        stepper('creps', d.reps + '회', '횟수', '세트마다') +
        stepper('csets', d.sets + '세트', '세트 수', '1~10') +
        '<div><div class="step-l"><span>휴식</span><span>최대 1분 30초</span></div><div class="seg s3" role="group" aria-label="휴식">'+RESTS.map(function(x){ return '<button type="button" data-pe="rest" data-x="'+x+'" aria-pressed="'+(d.rest === x)+'">'+P.secText(x)+'</button>'; }).join('')+'</div></div>' +
        ((adding || (d.kind !== 'bw' && !(d.kg > 0))) ? '' : setSection()) +
        '<div class="btns"><button type="button" class="btn" data-pe="close">닫기</button><button type="button" class="btn primary" data-pe="save">'+(adding ? '추가' : '저장')+'</button></div>' +
        (adding ? '' : orderBox() + '<button type="button" class="btn danger block" data-pe="del">이 종목 지우기</button>');
    }
    $('sheet').innerHTML = h;
  }
  function openPE(uid){
    var c = peCtx(), L = layersOf(c.r, c.sess);
    if (X.isCustom(uid)){
      var cu = X.customOf(uid, L); if (!cu) return;
      var mc = X.modsOf(uid, L);
      pe = {mode:'custom', uid:uid, c:c, li:cu.li, d:clone(cu.c), d0:clone(cu.c), ps:clone(mc.ps), ps0:clone(mc.ps), aw:clone(mc.aw), sel:null};
    } else {
      var m = X.modsOf(uid, L), base = X.baseName(c.r, uid);
      pe = {mode:'base', uid:uid, c:c, scope:'p', m0:m, dk:m.dk, dr:m.dr, dn:m.dn, name:m.name || base, base:base, ps:clone(m.ps), ps0:clone(m.ps), aw:clone(m.aw), sel:null};
    }
    renderPE(); showSheet();
  }
  function openAdd(){ pe = {mode:'custom', uid:null, c:peCtx(), scope:'p', d:{name:'', kind:'iso', kg:null, reps:10, sets:3, rest:60}}; renderPE(); showSheet(); }
  function openOff(){ pe = {mode:'off', c:peCtx()}; renderPE(); showSheet(); }
  function readPE(){
    var n = $('peName'); if (n){ if (pe.mode === 'custom') pe.d.name = n.value; else pe.name = n.value; }
    var k = $('peKg');
    if (k && pe.mode === 'custom'){ var kv = k.value.trim().replace(',', '.'); pe.d.kg = kv === '' ? null : (isNaN(parseFloat(kv)) ? pe.d.kg : parseFloat(kv)); }
  }
  function done(msg){ save(); closeSheet(); render(); if (msg) toast(msg); }
  $('sheet').addEventListener('click', function(e){
    var t = e.target.closest('[data-pe]'); if (!t || !pe) return;
    var a = t.getAttribute('data-pe'), dd = +t.getAttribute('data-d'), c = pe.c;
    if (a === 'close'){ closeSheet(); return; }
    readPE();
    if (a === 'scope'){ pe.scope = t.getAttribute('data-x'); renderPE(); return; }
    // ---- 세트 하나씩 ----
    if (a === 'sel'){ var sx = t.getAttribute('data-x'); pe.sel = pe.sel === sx ? null : sx; renderPE(); return; }
    if (a === 'skg' || a === 'sreps'){
      var b0 = draftB(), x0 = selChip(b0); if (!x0) return;
      var aw0 = pe.aw.filter(function(q){ return q.id === pe.sel; })[0], kind0 = stepKind(b0);
      if (aw0){
        if (a === 'sreps') aw0.reps = Math.max(1, Math.min(50, aw0.reps + dd));
        else {
          var nk = stepKg(kind0, aw0.kg, dd);
          if (nk == null || !(nk > 0) || (kind0 === 'bar' && nk < 20)){ toast('더 내릴 수 없습니다'); return; }
          aw0.kg = nk;
        }
      } else {
        var f0 = a === 'skg' ? 'dk' : 'dr', q0 = pe.ps[pe.sel] = pe.ps[pe.sel] || {dk:0, dr:0, off:false};
        if (Math.abs((q0[f0] || 0) + dd) > 20){ toast(dd < 0 ? '더 내릴 수 없습니다' : '더 올릴 수 없습니다'); return; }
        q0[f0] = (q0[f0] || 0) + dd;
        var x1 = selChip();
        if (!x1 || x1.c.w === x0.c.w){ q0[f0] -= dd; toast(dd < 0 ? '더 내릴 수 없습니다' : '더 올릴 수 없습니다'); return; }
      }
      renderPE(); return;
    }
    if (a === 'soff'){
      var b1 = draftB(), x2 = selChip(b1); if (!x2) return;
      if (isAw(x2.id)) pe.aw = pe.aw.filter(function(q){ return q.id !== x2.id; });
      else {
        if (!x2.warm && x2.c.cls !== 'drop' && b1.sets.filter(function(q){ return q.cls !== 'drop'; }).length <= 1){ toast('본세트는 1개 이상 남깁니다'); return; }
        (pe.ps[x2.id] = pe.ps[x2.id] || {dk:0, dr:0, off:false}).off = true;
      }
      pe.sel = null; renderPE(); return;
    }
    if (a === 'sback'){ Object.keys(pe.ps).forEach(function(id){ pe.ps[id].off = false; }); renderPE(); return; }
    if (a === 'warmadd'){
      var b2 = draftB(); if (!b2) return;
      // 기본값: 웜업 사다리(첫 본세트까지)에서 가장 크게 뛰는 곳의 가운데. 웜업이 없으면 첫 본세트의 절반.
      var kind2 = stepKind(b2), first = b2.sets.filter(function(q){ return q.cls !== 'drop'; })[0], fk = first ? X.parse(first.w).kg : null, wk = null;
      var kgv = function(c){ var pp = X.parse(c.w); return pp.kg != null ? pp.kg : (/빈 봉/.test(pp.kt) ? 20 : null); };
      var lad = b2.warm.map(kgv).filter(function(v){ return v != null; }), want = (fk || 20) * 0.5;
      if (fk != null && lad.length){
        lad.push(fk); var gi = 0;
        for (var li2=1;li2<lad.length;li2++) if (lad[li2] - lad[li2-1] > lad[gi+1] - lad[gi]) gi = li2 - 1;
        want = (lad[gi] + lad[gi+1]) / 2;
      }
      if (kind2 === 'db') wk = X.DB.reduce(function(bst, v){ return Math.abs(v - want) < Math.abs(bst - want) ? v : bst; }, X.DB[0]);
      else if (kind2 !== 'bw'){ var st = X.stepOf(kind2); wk = Math.max(kind2 === 'bar' ? 20 : st, Math.round(want / st) * st); }
      var nid = 'aw' + Date.now().toString(36);
      pe.aw.push({id:nid, kg:wk, reps:5}); pe.sel = nid; renderPE(); toast('웜업을 넣었습니다. 무게·횟수를 맞추세요'); return;
    }
    if (a === 'setadd'){
      if (pe.mode === 'custom'){ if (pe.d.sets >= 10){ toast('10세트까지입니다'); return; } pe.d.sets++; }
      else { if (pe.dn >= 5){ toast('세트는 5개까지 더할 수 있습니다'); return; } pe.dn++; }
      var ns3 = chipsOf(draftB()).filter(function(q){ return !q.warm && q.c.cls !== 'drop'; });
      pe.sel = ns3.length ? ns3[ns3.length - 1].id : null; renderPE(); return;
    }
    if (a === 'dk' || a === 'dr' || a === 'dn'){
      var lim = {dk:20, dr:10, dn:5}[a]; pe[a] = Math.max(-lim, Math.min(lim, pe[a] + dd)); renderPE(); return;
    }
    if (a === 'kind'){ pe.d.kind = t.getAttribute('data-x'); renderPE(); return; }
    if (a === 'rest'){ pe.d.rest = +t.getAttribute('data-x'); renderPE(); return; }
    if (a === 'creps'){ pe.d.reps = Math.max(1, Math.min(50, pe.d.reps + dd)); renderPE(); return; }
    if (a === 'csets'){ pe.d.sets = Math.max(1, Math.min(10, pe.d.sets + dd)); renderPE(); return; }
    if (a === 'ckg'){ pe.d.kg = stepKg(stepKind({name:pe.d.name, kind:pe.d.kind}), pe.d.kg, dd); renderPE(); return; }
    if (a === 'back'){
      var bu = t.getAttribute('data-uid');
      [S.prog[c.r], c.sess && c.sess.mods].forEach(function(L){ if (L && L.ex && L.ex[bu]){ delete L.ex[bu].off; cleanEx(X.layer(L), bu); } });
      save(); render();
      if (!X.removed(c.r, c.w, c.v, layersOf(c.r, c.sess)).length){ closeSheet(); toast('다시 넣었습니다'); } else renderPE();
      return;
    }
    if (a === 'mv'){
      var L0 = layersOf(c.r, c.sess), ord = X.moved(c.r, c.w, c.v, L0, pe.uid, dd);
      if (!ord){ toast(dd < 0 ? '맨 위입니다' : '맨 아래입니다'); return; }
      var which = pe.mode === 'custom' ? (pe.li === 1 ? 's' : 'p') : pe.scope;
      liveLayer(which).order = ord;
      if (which === 'p' && c.sess && c.sess.mods && c.sess.mods.order) c.sess.mods.order = ord;
      save(); render(); renderPE(); return;
    }
    if (pe.mode === 'base'){
      if (a === 'save'){
        var nm = pe.name.trim();
        if (!nm){ toast('종목 이름을 넣어 주세요'); return; }
        if (nameTaken(nm)){ toast('이 루틴에 같은 이름의 종목이 있습니다'); return; }
        var from = curName(), dl2 = draftLayers(), mv = recMoves(from, planB(layersOf(c.r, c.sess)), planB(dl2.list));
        if (!lostOk(mv)) return;
        S.prog[c.r] = dl2.prog; if (c.sess) c.sess.mods = dl2.sess;
        applyMoves(mv, (planB(dl2.list) || {}).name);
        done(pe.scope === 's' && c.sess ? '오늘 운동에만 바꿨습니다' : '앞으로 계속 바뀝니다');
        return;
      }
      if (a === 'reset'){
        var rp = X.layer(clone(S.prog[c.r])), rs = c.sess ? X.layer(clone(c.sess.mods)) : null;
        delete rp.ex[pe.uid]; if (rs) delete rs.ex[pe.uid];
        var rl = rs ? [rp, rs] : [rp], mvr = recMoves(curName(), planB(layersOf(c.r, c.sess)), planB(rl));
        if (!lostOk(mvr)) return;
        S.prog[c.r] = rp; if (c.sess) c.sess.mods = rs;
        applyMoves(mvr, (planB(rl) || {}).name);
        done('원래 프로그램대로 돌렸습니다'); return;
      }
      if (a === 'off'){
        var nr = recsOf(curName());
        if (nr && !confirm('오늘 기록한 세트 '+nr+'개는 기록 탭에 남습니다. 이 종목을 뺄까요?')) return;
        var T = liveLayer(pe.scope); T.ex[pe.uid] = T.ex[pe.uid] || {}; T.ex[pe.uid].off = true;
        done(pe.scope === 's' && c.sess ? '오늘만 뺐습니다' : '뺐습니다. 목록 아래 "뺀 종목"에서 다시 넣을 수 있습니다'); return;
      }
      return;
    }
    if (pe.mode === 'custom'){
      var d = pe.d;
      if (a === 'save'){
        d.name = d.name.trim();
        if (!d.name){ toast('종목 이름을 넣어 주세요'); return; }
        if (nameTaken(d.name)){ toast('이 루틴에 같은 이름의 종목이 있습니다'); return; }
        if (d.kind !== 'bw' && (d.kg == null || !(d.kg > 0))){ toast('무게를 넣어 주세요'); return; }
        if (d.kind === 'bw') d.kg = null;
        if (!pe.uid){
          var uid = 'c:' + Date.now().toString(36);
          liveLayer(pe.scope).custom[uid] = d;
          done(d.name + ' 추가했습니다' + (pe.scope === 's' && c.sess ? ' (오늘만)' : ''));
        } else {
          var dl3 = draftLayers(), mv3 = recMoves(pe.d0.name, planB(layersOf(c.r, c.sess)), planB(dl3.list));
          if (!lostOk(mv3)) return;
          S.prog[c.r] = dl3.prog; if (c.sess) c.sess.mods = dl3.sess;
          applyMoves(mv3, d.name);
          done('저장했습니다');
        }
        return;
      }
      if (a === 'del'){
        var nr2 = recsOf(pe.d0.name);
        if (!confirm(pe.d0.name + '을(를) 지울까요?' + (nr2 ? ' 오늘 기록한 세트 '+nr2+'개는 기록 탭에 남습니다.' : ''))) return;
        var CL = liveLayer(pe.li === 1 ? 's' : 'p'); delete CL.custom[pe.uid]; delete CL.ex[pe.uid];
        done('지웠습니다'); return;
      }
    }
  });

  // ---------- rest timer ----------
  var rest = null, timer = null;
  function startRest(sec, label){
    rest = {end:Date.now() + sec*1000, total:sec, label:label, beeped:false};
    $('restbar').hidden = false; $('restbar').classList.remove('over');
    tickOnce(); ensureTick();
  }
  function stopRest(){ rest = null; $('restbar').hidden = true; $('restbar').classList.remove('over'); }
  function ensureTick(){ if (!timer) timer = setInterval(tickOnce, 250); }
  function tickOnce(){
    var a = active();
    $('barRight').textContent = a ? clock((Date.now() - a.start) / 1000) : '';
    if (!rest){ if (!a && timer){ clearInterval(timer); timer = null; } return; }
    var left = (rest.end - Date.now()) / 1000;
    $('restLabel').textContent = left > 0 ? '휴식' : '휴식 끝';
    var rn = $('restNext'); if (rn) rn.textContent = rest.label || '';
    $('restClock').textContent = (left < 0 ? '+' : '') + clock(Math.abs(left) + (left > 0 ? 0.999 : 0));
    $('restProg').style.width = Math.min(100, Math.max(0, 100 - left / rest.total * 100)) + '%';
    if (left <= 0 && !rest.beeped){ rest.beeped = true; $('restbar').classList.add('over'); beep(); }
  }
  $('restPlus').addEventListener('click', function(){
    if (!rest) return;
    var now = Date.now();
    if (rest.end < now){ rest.end = now; rest.beeped = false; $('restbar').classList.remove('over'); }
    rest.end += 15000; rest.total = Math.max(rest.total, (rest.end - now) / 1000); tickOnce();
  });
  $('restSkip').addEventListener('click', stopRest);

  // iOS: 알림음 때문에 소리 장치를 켜면 기본값이 '재생'이라 다른 앱 음악이 멈춘다.
  // 'ambient'로 두면 음악 위에 섞여 나온다(대신 무음 모드에서는 알림음이 안 난다). iOS 16.4+.
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch(e){}
  var actx = null;
  function unlockAudio(){
    try {
      if (!actx){ var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
      if (actx && actx.state === 'suspended') actx.resume();
    } catch(e){}
  }
  document.addEventListener('pointerdown', unlockAudio, {passive:true});
  function beep(){
    try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch(e){}
    if (!actx) return;
    try {
      [0, 0.35].forEach(function(t0){
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + t0;
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.3);
      });
    } catch(e){}
  }

  // ---------- screen wake ----------
  var wl = null;
  function wake(on){
    if (!('wakeLock' in navigator)) return;
    if (on){ navigator.wakeLock.request('screen').then(function(l){ wl = l; }).catch(function(){}); }
    else if (wl){ wl.release().catch(function(){}); wl = null; }
  }
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'visible'){ if (active()) wake(true); tickOnce(); }
  });

  // ---------- session actions ----------
  function startSession(){
    if (active()){ ui.tab = 'today'; render(); return; }
    var s = {id:'s'+Date.now(), week:ui.w, routine:ui.r, ver:ui.v, dl:(ui.w === 3 && ui.dl), start:Date.now(), end:null, sets:{}};
    S.sessions.push(s); S.active = s.id; save();
    wake(true); ensureTick(); render(); window.scrollTo(0, 0);
  }
  function finishSession(){
    var s = active(); if (!s) return;
    var n = nSets(s);
    if (!n){
      if (!confirm('기록한 세트가 없습니다. 이 운동을 지울까요?')) return;
      S.sessions = S.sessions.filter(function(x){ return x !== s; });
    } else {
      if (!confirm('운동을 마칠까요? 기록한 세트 '+n+'개')) return;
      s.end = Date.now();
    }
    S.active = null; save(); stopRest(); wake(false);
    var nu = nextUp(); ui.w = nu.w; ui.r = nu.r; ui.dl = false;
    render(); window.scrollTo(0, 0);
    toast(n ? '저장했습니다. 다음은 W'+(nu.w+1)+' · '+(nu.r+1)+' '+P.DAYS[nu.r].title : '지웠습니다');
  }

  // ---------- files ----------
  function stamp(){ var d = new Date(); return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate()); }
  function saveFile(name, text, mime){
    var blob = new Blob([text], {type:mime}), file = null;
    try { file = new File([blob], name, {type:mime}); } catch(e){}
    if (file && navigator.canShare && navigator.canShare({files:[file]})){
      navigator.share({files:[file], title:name}).catch(function(){});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function csvCell(v){ v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(){
    var rows = [['Date','Week','Routine','Version','Exercise','Set type','Plan','Weight(kg)','Reps','RPE']];
    S.sessions.forEach(function(s){
      sortedRecs(s).forEach(function(x){
        var d = new Date(x.at);
        rows.push([d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes()),
          'W'+(s.week+1)+(s.dl ? ' 디로드' : ''), (s.routine+1)+' '+P.DAYS[s.routine].title, s.ver === 'wd' ? '평일' : '주말',
          x.ex, TYPE[x.t] || '', x.plan, x.kg != null ? x.kg : (x.kgText || '-'), x.reps, x.rpe != null ? x.rpe : '']);
      });
    });
    return '﻿' + rows.map(function(r){ return r.map(csvCell).join(','); }).join('\n');
  }
  function importFile(e){
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function(){
      try {
        var d = JSON.parse(rd.result);
        if (!d || !Array.isArray(d.sessions)) throw new Error('형식');
        if (!confirm('백업의 운동 '+d.sessions.length+'회와 프로그램 편집으로 지금 것을 바꿀까요? 지금 기록은 설정의 "기록 보관본"에 하나 남겨 둡니다.')) return;
        snapshot('백업 불러오기 전'); frozen = false; loadNote = null;
        S = {v:1, appver:APPVER, sessions:d.sessions, active:(d.active && d.sessions.some(function(s){ return s.id === d.active; })) ? d.active : null, prog:progOf(d.prog)};
        save(); var nu = nextUp(); ui.w = nu.w; ui.r = nu.r; render(); toast('불러왔습니다');
      } catch(err){ toast('백업 파일을 읽지 못했습니다'); }
    };
    rd.readAsText(f);
  }

  // ---------- 플릭 기록 넣기 (1.7.2) ----------
  // 플릭에서 공유한 운동 글을 읽어 기록 하나로 더한다. 지금 기록은 건드리지 않고, 넣기 전에 보관본을 남긴다.
  // 글에는 시각·웜업 표시·RPE가 없다. 시각은 그날 12시부터 운동 시간만큼 고르게 나눈 값이다(src:'flick'로 표시).
  // 웜업은 "프로그램에 웜업이 있는 종목에서, 그날 가장 무거운 세트보다 앞에 있는 더 가벼운 세트"로 짐작하고, 화면에서 눌러 고칠 수 있다.
  var FL_SET = /^(\d+)\s*[.)]\s*(?:([\d.]+)\s*kg\s*[xX×*]\s*)?(\d+)\s*(?:렙|회|reps?)?$/i;
  function parseFlick(txt){
    var L = String(txt || '').split(/\r?\n/).map(function(x){ return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var out = {date:null, title:'', min:null, ex:[]}, cur = null;
    L.forEach(function(x, i){
      var m;
      if (!out.date && (m = (x.match(/(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/) || x.match(/^(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/)))){
        out.date = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0); return;
      }
      if (/볼륨|횟수\s*:/.test(x)){
        var h = x.match(/(\d+)\s*시간/), mm = x.match(/(\d+)\s*분/);
        if (h || mm) out.min = (h ? +h[1] * 60 : 0) + (mm ? +mm[1] : 0);
        return;
      }
      if ((m = x.match(FL_SET))){ if (cur && +m[3] > 0) cur.sets.push({kg:m[2] != null ? +m[2] : null, reps:+m[3]}); return; }
      if (L[i+1] && FL_SET.test(L[i+1])){
        cur = null; out.ex.forEach(function(e){ if (e.name === x) cur = e; });
        if (!cur){ cur = {name:x, sets:[]}; out.ex.push(cur); }
        return;
      }
      if (!out.title && !out.ex.length) out.title = x;
    });
    out.ex = out.ex.filter(function(e){ return e.sets.length; });
    return out;
  }
  function flickNames(){
    var warm = {}, top = {};
    for (var r=0;r<P.DAYS.length;r++) for (var w=0;w<P.WEEKS.length;w++){
      X.plan(r, w, 'we', false, [S.prog[r]]).built.forEach(function(b){
        if (b.warm.length) warm[b.name] = true;
        if (b.sets[0] && b.sets[0].cls === 'top') top[b.name] = true;
      });
    }
    return {warm:warm, top:top};
  }
  function classifyFlick(f){
    var nm = flickNames();
    f.ex.forEach(function(e){
      var max = null, first = -1;
      e.sets.forEach(function(c, j){ if (c.kg != null && (max == null || c.kg > max)){ max = c.kg; first = j; } });
      e.top = !!nm.top[e.name];
      e.sets.forEach(function(c, j){ c.warm = !!(nm.warm[e.name] && j < first && c.kg != null && c.kg < max); });
    });
  }
  // 기본 자리: 그 날짜 바로 앞 운동의 다음 주차, 종목 이름이 가장 많이 겹치는 루틴, 요일로 평일·주말
  function flickGuess(f){
    var t = f.date.getTime(), prev = null;
    S.sessions.forEach(function(s){ if (nSets(s) && s.start < t && (!prev || s.start > prev.start)) prev = s; });
    var w = 0;
    if (prev) w = (!P.DAYS[prev.routine].special && prev.routine === 3) ? Math.min(7, prev.week + 1) : prev.week;
    var names = {}, best = 0, bn = -1;
    f.ex.forEach(function(e){ names[e.name] = true; });
    for (var r=0;r<P.DAYS.length;r++){
      var n = 0;
      X.plan(r, w, 'we', false, [S.prog[r]]).built.forEach(function(b){ if (names[b.name]) n++; });
      if (n > bn){ bn = n; best = r; }
    }
    var d = f.date.getDay();
    return {w:w, r:best, v:(d === 0 || d === 6) ? 'we' : 'wd'};
  }
  function flickRecs(f){
    var out = [];
    f.ex.forEach(function(e){
      var wi = 0, si = 0;
      e.sets.forEach(function(c){
        var t = c.warm ? 'warm' : (e.top ? (si === 0 ? 'top' : 'back') : 'acc');
        var k = c.warm ? 'w' + (wi++) : 's' + (si++);
        out.push({key:e.name + '|' + k, r:{ex:e.name, t:t, plan:'', kg:c.kg, kgText:(c.kg == null ? 'BW' : ''), reps:c.reps, rpe:null}});
      });
    });
    return out;
  }
  function flickRead(){
    var f = parseFlick(ui.flTxt);
    if (!f.date){ toast('날짜 줄을 찾지 못했습니다 (예: 2026년 12월 12일)'); return; }
    if (!f.ex.length){ toast('종목과 세트를 찾지 못했습니다'); return; }
    classifyFlick(f);
    var g = flickGuess(f); f.w = g.w; f.r = g.r; f.v = g.v;
    ui.fl = f; render();
  }
  function flickCard(){
    var f = ui.fl, head = '<div class="card" id="flCard"><h3>플릭 기록 넣기</h3>';
    if (!f) return head + '<div class="muted" style="font-size:.86rem;margin-bottom:8px">플릭에서 공유한 운동 글을 그대로 붙여 넣으면 이 앱 기록에 하나 더합니다. 지금 기록은 그대로 둡니다.</div>'+
      '<textarea id="flTxt" rows="6" placeholder="2026년 12월 12일&#10;바벨 로우&#10;1. 60kg X 10렙">'+esc(ui.flTxt || '')+'</textarea>'+
      '<button type="button" class="btn primary block" data-act="fl-read" style="margin-top:8px">읽어 보기</button></div>';
    var recs = flickRecs(f), nw = recs.filter(function(x){ return x.r.t === 'warm'; }).length;
    var weeks = P.WEEKS.map(function(wk, i){ return '<button type="button" data-act="fl-w" data-w="'+i+'" aria-pressed="'+(i === f.w)+'">W'+(i+1)+'</button>'; }).join('');
    var days = P.DAYS.map(function(d, i){ return '<button type="button" data-act="fl-r" data-r="'+i+'" aria-pressed="'+(i === f.r)+'">'+(i+1)+' '+esc(d.title)+'<span>&nbsp;</span></button>'; }).join('');
    var vseg = '<div class="seg" role="group" aria-label="평일·주말 버전"><button type="button" data-act="fl-v" data-v="wd" aria-pressed="'+(f.v === 'wd')+'">평일 버전</button><button type="button" data-act="fl-v" data-v="we" aria-pressed="'+(f.v === 'we')+'">주말 버전</button></div>';
    var list = f.ex.map(function(e, i){
      var si = 0;
      return '<div class="dx">'+esc(e.name)+'</div><div class="row">'+e.sets.map(function(c, j){
        var cls = c.warm ? 'warm' : (e.top ? (si++ === 0 ? 'top' : 'back') : 'acc');
        return '<button type="button" class="chip '+cls+'" data-act="fl-tog" data-i="'+i+'" data-j="'+j+'"><span class="w">'+esc((c.kg != null ? fmtKg(c.kg) : 'BW')+'×'+c.reps)+'</span><span class="s">'+(c.warm ? '웜업' : '본세트')+'</span></button>';
      }).join('')+'</div>';
    }).join('');
    return head + '<div class="sum" style="margin-bottom:8px"><span><b>'+esc(dlabel(f.date.getTime()))+'</b>'+(f.title ? ' '+esc(f.title) : '')+'</span><span>본세트 <b>'+(recs.length - nw)+'</b></span><span>웜업 <b>'+nw+'</b></span><span><b>'+(f.min || Math.round(recs.length * 1.5))+'</b>분'+(f.min ? '' : ' (짐작)')+'</span></div>'+
      '<div class="lab">기록 목록에 붙일 주차·루틴</div><div class="weeks">'+weeks+'</div><div class="days" style="margin-top:4px">'+days+'</div><div style="margin-top:4px">'+vseg+'</div>'+
      '<div class="muted" style="font-size:.8rem;margin:10px 0 2px">세트를 누르면 웜업 ↔ 본세트가 바뀝니다. 탑세트 종목은 첫 본세트가 탑세트로 들어갑니다.</div>'+
      '<div class="det">'+list+'</div>'+
      '<div class="btns" style="margin-top:10px"><button type="button" class="btn" data-act="fl-cancel">취소</button><button type="button" class="btn primary" data-act="fl-save">기록에 넣기</button></div></div>';
  }
  function flickSave(){
    var f = ui.fl; if (!f) return;
    if (frozen){ toast('기록 보호 중이라 넣지 않았습니다. 설정 탭을 보세요.'); return; }
    var t0 = f.date.getTime(), day = f.date.toDateString();
    var same = S.sessions.filter(function(s){ return new Date(s.start).toDateString() === day; });
    if (same.some(function(s){ return s.src === 'flick'; })){ toast('그날 플릭 기록은 이미 넣었습니다. 다시 넣으려면 기록 탭에서 먼저 지우세요'); return; }
    if (same.length && !confirm('그날 이 앱에 적은 운동이 이미 '+same.length+'개 있습니다. 그래도 더할까요?')) return;
    var recs = flickRecs(f), min = f.min || Math.round(recs.length * 1.5), step = min * 60000 / recs.length;
    var s = {id:'f'+t0, week:f.w, routine:f.r, ver:f.v, dl:false, start:t0, end:t0 + min * 60000, sets:{}, src:'flick'};
    recs.forEach(function(x, i){ x.r.at = t0 + Math.round(step * (i + 1)); s.sets[x.key] = x.r; });
    snapshot('플릭 기록 넣기 전');
    var at = S.sessions.length;
    for (var i=0;i<S.sessions.length;i++) if (S.sessions[i].start > t0){ at = i; break; }
    S.sessions.splice(at, 0, s);   // 날짜 순서 자리에 넣는다. 다음 차례는 가장 늦은 운동으로 정해진다
    save();
    ui.fl = null; ui.flTxt = ''; ui.tab = 'history'; ui.hist = s.id;
    if (!active()){ var nu = nextUp(); ui.w = nu.w; ui.r = nu.r; }
    render(); window.scrollTo(0, 0);
    toast('기록에 넣었습니다 · '+recs.length+'세트');
  }

  // ---------- toast ----------
  var toastT = null;
  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function(){ t.hidden = true; }, 2600);
  }

  // ---------- events ----------
  $('view').addEventListener('click', function(e){
    var t = e.target.closest('[data-act]'); if (!t) return;
    var a = t.getAttribute('data-act'), s = active();
    if (a === 'chip'){ openEditor(t.getAttribute('data-name'), t.getAttribute('data-k')); return; }
    if (a === 'nkg' || a === 'nreps'){
      var u = ui.cur, d = +t.getAttribute('data-d'); if (!u) return;
      if (a === 'nkg') u.kg = stepKg(u.kind, u.kg != null ? u.kg : (u.kind === 'bar' && /빈 봉/.test(u.kgText) ? 20 : null), d);
      else u.reps = Math.max(0, (u.reps || 0) + d);
      var el = $(a === 'nkg' ? 'nKg' : 'nReps'); if (el) el.textContent = a === 'nkg' ? kgShow(u) : repsShow(u);
      return;
    }
    if (a === 'nrpe' || a === 'ndone' || a === 'nskip'){
      if (Date.now() < (ui.lock || 0)) return;  // 연속 두 번 눌러 다음 세트까지 적히는 일을 막는다
      ui.lock = Date.now() + 700;
      if (a === 'nskip') skipNow(); else logNow(a === 'nrpe' ? +t.getAttribute('data-x') : null);
      return;
    }
    if (a === 'pe'){ openPE(t.getAttribute('data-uid')); return; }
    if (a === 'padd'){ openAdd(); return; }
    if (a === 'poff'){ openOff(); return; }
    if (a === 'preset'){
      if (confirm('직접 고친 프로그램을 모두 지우고 원래 프로그램으로 돌릴까요? 기록은 그대로 남습니다. 진행 중인 운동의 "오늘만" 편집은 그대로 둡니다.')){
        S.prog = progOf(null); save(); render(); toast('원래 프로그램으로 돌렸습니다');
      }
      return;
    }
    if (a === 'wk'){ ui.w = +t.getAttribute('data-w'); if (ui.w !== 3) ui.dl = false; render(); return; }
    if (a === 'rt'){ ui.r = +t.getAttribute('data-r'); render(); return; }
    if (a === 'dl'){ ui.dl = t.getAttribute('data-dl') === '1'; render(); return; }
    if (a === 'ver'){
      var v = t.getAttribute('data-v');
      if (s){ s.ver = v; save(); } else ui.v = v;
      render(); return;
    }
    if (a === 'fl-read'){ var tx = $('flTxt'); if (tx) ui.flTxt = tx.value; flickRead(); return; }
    if (a === 'fl-cancel'){ ui.fl = null; render(); return; }
    if (a === 'fl-save'){ flickSave(); return; }
    if (ui.fl && (a === 'fl-w' || a === 'fl-r' || a === 'fl-v' || a === 'fl-tog')){
      if (a === 'fl-w') ui.fl.w = +t.getAttribute('data-w');
      if (a === 'fl-r') ui.fl.r = +t.getAttribute('data-r');
      if (a === 'fl-v') ui.fl.v = t.getAttribute('data-v');
      if (a === 'fl-tog'){ var fc = ui.fl.ex[+t.getAttribute('data-i')].sets[+t.getAttribute('data-j')]; fc.warm = !fc.warm; }
      render(); return;
    }
    if (a === 'start'){ startSession(); return; }
    if (a === 'finish'){ finishSession(); return; }
    if (a === 'hopen'){ ui.hist = t.getAttribute('data-id'); render(); window.scrollTo(0, 0); return; }
    if (a === 'hback'){ ui.hist = null; render(); return; }
    if (a === 'hrec'){ openRecEditor(t.getAttribute('data-id'), t.getAttribute('data-k')); return; }
    if (a === 'hresume'){
      var r = byId(t.getAttribute('data-id'));
      if (r && !S.active){ r.end = null; S.active = r.id; save(); ui.hist = null; ui.tab = 'today'; wake(true); ensureTick(); render(); window.scrollTo(0, 0); }
      return;
    }
    if (a === 'hdel'){
      var id = t.getAttribute('data-id'), h = byId(id);
      if (h && confirm(dlabel(h.start)+' 기록('+nSets(h)+'세트)을 지울까요? 되돌릴 수 없습니다.')){
        S.sessions = S.sessions.filter(function(x){ return x.id !== id; });
        if (S.active === id){ S.active = null; stopRest(); wake(false); }
        save(); ui.hist = null; render();
      }
      return;
    }
    if (a === 'exp-csv'){ saveFile('pb8-log-'+stamp()+'.csv', toCsv(), 'text/csv'); return; }
    if (a === 'exp-json'){ saveFile('pb8-backup-'+stamp()+'.json', JSON.stringify(S), 'application/json'); return; }
    if (a === 'snap-file'){ var fr = localStorage.getItem(t.getAttribute('data-k')); if (fr) saveFile('pb8-snapshot-'+stamp()+'.json', fr, 'application/json'); return; }
    if (a === 'snap-restore'){
      var sk = t.getAttribute('data-k'), sr = localStorage.getItem(sk), sd = null;
      try { sd = JSON.parse(sr); } catch(e2){}
      if (!sd || !Array.isArray(sd.sessions)){ toast('이 보관본은 앱이 읽을 수 없습니다. 파일로 저장해 Claude에게 보내 주세요'); return; }
      if (!confirm('이 보관본(운동 '+sd.sessions.length+'회)으로 되돌릴까요? 지금 기록도 보관본으로 하나 남겨 둡니다.')) return;
      if (!frozen) snapshot('되돌리기 전');
      frozen = false; loadNote = null;
      S = {v:1, appver:APPVER, sessions:sd.sessions, active:(sd.active && sd.sessions.some(function(x){ return x.id === sd.active; })) ? sd.active : null, prog:progOf(sd.prog)};
      save(); stopRest(); if (active()){ wake(true); ensureTick(); } else wake(false);
      var nu2 = nextUp(); ui.w = nu2.w; ui.r = nu2.r; ui.hist = null; render(); toast('되돌렸습니다');
      return;
    }
    if (a === 'wipe'){
      if (confirm('모든 기록을 지울까요? 지우기 직전 기록은 설정의 "기록 보관본"에 하나 남습니다.') && confirm('정말 지울까요?')){
        snapshot('전체 지우기 전');
        S = {v:1, appver:APPVER, sessions:[], active:null, prog:S.prog}; save(); stopRest(); wake(false); ui.w = 0; ui.r = 0; render(); toast('모두 지웠습니다');
      }
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function(b){
    b.addEventListener('click', function(){ ui.tab = b.getAttribute('data-tab'); if (ui.tab !== 'history') ui.hist = null; render(); window.scrollTo(0, 0); });
  });

  // ---------- service worker (offline + updates) ----------
  if ('serviceWorker' in navigator && location.protocol !== 'file:'){
    var hadCtrl = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function(){});
    navigator.serviceWorker.addEventListener('controllerchange', function(){ if (hadCtrl) $('update').hidden = false; hadCtrl = true; });
    $('updateBtn').addEventListener('click', function(){ location.reload(); });
  }

  if (active()){ wake(true); ensureTick(); }
  render();
  window.PBAPP = {state:function(){ return S; }, ui:ui, csv:toCsv, seq:seqOf, next:nextSet, plan:plan, parseFlick:parseFlick};
})();
