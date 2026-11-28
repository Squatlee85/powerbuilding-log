(function(){
  'use strict';
  var P = window.PB;
  var KEY = 'pb8log:v1';
  var APPVER = '1.3.0';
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
  function load(){
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.sessions)) return s; } catch(e){}
    return {v:1, sessions:[], active:null};
  }
  var S = load();
  function save(){
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch(e){ toast('저장하지 못했습니다. 저장 공간을 확인하세요.'); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){});

  function byId(id){ for (var i=0;i<S.sessions.length;i++) if (S.sessions[i].id === id) return S.sessions[i]; return null; }
  function active(){ return S.active ? byId(S.active) : null; }
  function nSets(s){ return Object.keys(s.sets).length; }
  function lastLogged(){ for (var i=S.sessions.length-1;i>=0;i--) if (nSets(S.sessions[i])) return S.sessions[i]; return null; }
  function nextUp(){
    var l = lastLogged();
    if (!l) return {w:0, r:0};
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
  function plan(w, r, v, dl){
    var items = P.itemsFor(r, w, v);
    var built = items.map(function(it){ return P.build(it, w, dl, v); });
    return {items:items, built:built, tm:P.dayTime(items, built)};
  }
  function minutes(w, r, v, dl){ return P.minParts(P.timeOf(r, w, dl, v).tot).all; }
  function parseW(w){
    var i = w.lastIndexOf('×');
    if (i < 0) return {kgText:w, kg:null, reps:null};
    var k = w.slice(0, i), r = parseInt(w.slice(i+1), 10);
    return {kgText:k, kg:/^[\d.]+$/.test(k) ? parseFloat(k) : null, reps:isNaN(r) ? null : r};
  }
  function stepKind(b){
    if (b.kind === 'bw') return 'bw';
    if (b.isMain || /바벨|스미스/.test(b.name)) return 'bar';
    if (/덤벨/.test(b.name)) return 'db';
    return 'cable';
  }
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
    if (it.ss && it.ss.slice(-1) === '1'){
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
  function chipHtml(c, name, k, rec, live){
    var label = c.w, sub = c.sub || '', cls = 'chip ' + c.cls;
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
  function workoutHtml(pl, sess){
    return '<ol class="list">' + pl.built.map(function(b, i){
      var it = pl.items[i], live = !!sess;
      var rec = function(k){ return sess ? sess.sets[b.name+'|'+k] : null; };
      var tags = (b.isMain ? '<span class="tag main">메인</span>' : '') + (b.isTop ? '<span class="tag main">탑세트</span>' : '') + (b.ss ? '<span class="tag ss">슈퍼세트 '+b.ss+'</span>' : '') + (it.only ? '<span class="tag we">주말만</span>' : '');
      var pm = pl.tm.per[i];
      var minsTxt = pm.pairOf !== undefined ? '' : P.mins(P.secsOf(pm.t)) + '분';
      var warm = b.warm.length ? '<div class="row"><span class="rl">웜업</span>' + b.warm.map(function(c, j){ return chipHtml(c, b.name, 'w'+j, rec('w'+j), live); }).join('') + '</div>' : '';
      var main = '<div class="row">' + (b.warm.length ? '<span class="rl">본세트</span>' : '') + b.sets.map(function(c, j){ return chipHtml(c, b.name, 's'+j, rec('s'+j), live); }).join('') + '</div>';
      var last = lastFor(b.name, sess && sess.id);
      var lastH = last ? '<div class="last">지난번 '+esc(last.date)+' · <span class="num">'+esc(last.txt)+'</span></div>' : '';
      var notes = [b.tip, b.note].filter(Boolean);
      var noteH = notes.length ? '<details><summary>메모</summary>'+notes.map(esc).join('<br>')+'</details>' : '';
      var allDone = sess && b.sets.every(function(c, j){ return c.cls === 'drop' || rec('s'+j); });
      var cls = 'ex' + (it.ss ? (it.ss.slice(-1) === '1' ? ' ss1' : ' ss2') : '') + (allDone ? ' done' : '');
      return '<li class="'+cls+'"><div class="top"><span class="idx">'+(b.ss ? b.ss : i+1)+'</span><div style="min-width:0;flex:1"><div class="name">'+esc(b.name)+tags+'</div>'+
        '<div class="rx">'+b.rx+'</div><div class="rest">휴식 '+esc(b.rest)+' · '+esc(b.mus)+'</div></div>'+(minsTxt ? '<span class="mins">'+minsTxt+'</span>' : '')+'</div>'+
        lastH + warm + main + noteH + '</li>';
    }).join('') + '</ol>';
  }
  function weekInfo(w, dl){
    var wk = P.WEEKS[w];
    return '<div class="weekline"><b>'+(w+1)+'주차 · '+esc(dl ? '디로드' : wk.ph)+'</b> <span class="muted">'+esc(dl ? '세트 약 2/3 · RIR 3' : wk.meta)+'</span></div>'+
      '<div class="muted" style="font-size:.86rem">'+esc(dl ? '메인은 가벼운 무게로 3세트, 보조는 3주차 무게로 2세트만 하고 반복을 3개씩 줄입니다.' : wk.note)+'</div>';
  }
  function verSeg(w, r, v, dl){
    return '<div class="seg" role="group" aria-label="평일·주말 버전">'+
      '<button type="button" data-act="ver" data-v="wd" aria-pressed="'+(v === 'wd')+'">평일 버전 <small>'+minutes(w, r, 'wd', dl)+'분</small></button>'+
      '<button type="button" data-act="ver" data-v="we" aria-pressed="'+(v === 'we')+'">주말 버전 <small>'+minutes(w, r, 'we', dl)+'분</small></button></div>';
  }
  function mainSets(b){ return b.sets.filter(function(c){ return c.cls !== 'drop'; }); }
  function countOf(pl){ var n = 0, warm = 0; pl.built.forEach(function(b){ n += mainSets(b).length; warm += b.warm.length; }); return {n:n, warm:warm}; }

  function renderToday(){
    var s = active();
    if (s){
      var pl = plan(s.week, s.routine, s.ver, s.dl), c = countOf(pl), done = 0;
      pl.built.forEach(function(b){ b.sets.forEach(function(x, j){ if (x.cls !== 'drop' && s.sets[b.name+'|s'+j]) done++; }); });
      $('barTitle').textContent = 'W'+(s.week+1)+' · '+(s.routine+1)+' '+P.DAYS[s.routine].title;
      return '<div class="card next"><div class="lab">진행 중 · '+esc(dlabel(s.start))+' 시작</div>'+
        '<div class="big">'+(s.routine+1)+' '+esc(P.DAYS[s.routine].title)+' <span class="muted" style="font-size:1rem">'+(s.ver === 'wd' ? '평일' : '주말')+' 버전</span></div>'+
        '<div class="sum"><span>본세트 <b>'+done+'</b> / '+c.n+'</span><span>예상 <b>'+P.minParts(pl.tm.tot).all+'</b>분</span></div>'+
        verSeg(s.week, s.routine, s.ver, s.dl)+
        '<div class="muted" style="font-size:.82rem">세트 칸을 누르면 무게·횟수·RPE를 적습니다. 저장하면 휴식 타이머가 시작됩니다.</div>'+
        '<button type="button" class="btn primary block" data-act="finish">운동 끝</button></div>'+
        '<div class="card">'+weekInfo(s.week, s.dl)+'</div>'+
        workoutHtml(pl, s);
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
      workoutHtml(pl2, null);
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
        '<small>'+(s.ver === 'wd' ? '평일' : '주말')+' 버전'+(s.dl ? ' · 디로드' : '')+' · '+duration(s)+'분'+(s.id === S.active ? ' · 진행 중' : '')+'</small></span><span class="n">'+nSets(s)+'세트</span></button>';
    }).join('');
    return '<div class="sum"><span>운동 <b>'+S.sessions.length+'</b>회</span><span>기록한 세트 <b>'+total+'</b>개</span></div><div class="hist">'+rows+'</div>';
  }
  function histDetail(s){
    var by = [], idx = {};
    sortedRecs(s).forEach(function(x){ if (!(x.ex in idx)){ idx[x.ex] = by.length; by.push({ex:x.ex, list:[]}); } by[idx[x.ex]].list.push(x); });
    var body = by.map(function(g){
      return '<div class="dx">'+esc(g.ex)+'</div>' + g.list.map(function(x){
        return '<div><span class="muted">'+esc(TYPE[x.t] || '')+'</span> <span class="ds">'+esc(recLabel(x))+'</span>'+(x.rpe != null ? ' · RPE '+x.rpe : '')+(x.plan && x.plan !== recLabel(x) ? ' <span class="muted">(계획 '+esc(x.plan)+')</span>' : '')+'</div>';
      }).join('');
    }).join('') || '<div class="muted">기록한 세트가 없습니다.</div>';
    var canResume = s.id !== S.active && !S.active;
    return '<button type="button" class="btn" data-act="hback">← 목록</button>'+
      '<div class="card"><h2>'+esc(dlabel(s.start))+' · W'+(s.week+1)+' '+(s.routine+1)+' '+esc(P.DAYS[s.routine].title)+'</h2>'+
      '<div class="sum"><span>'+(s.ver === 'wd' ? '평일' : '주말')+' 버전'+(s.dl ? ' · 디로드' : '')+'</span><span><b>'+nSets(s)+'</b>세트</span><span><b>'+duration(s)+'</b>분</span></div>'+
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
      '<li>보조: 풀업(등 루틴)·스미스·인클라인 덤벨·런지 1분 30초, 랫풀·로우·디클라인·숄더 프레스·풀오버 1분 15초, 고립·웜업 겸 풀업 1분.</li>'+
      '<li>슈퍼세트: A1 → 바로 A2 → 쉬기. A1을 저장하면 타이머 없이 바로 A2로 갑니다.</li>'+
      '<li>웜업 세트 사이 1분, 마지막 웜업 뒤 1분 30초.</li></ul></div>'+
      '<div class="card"><h3>진행</h3><ul>'+
      '<li>탑세트가 목표 RPE보다 1 이상 무거웠으면 다음 주는 같은 숫자를 한 번 더.</li>'+
      '<li>탑세트가 목표보다 1 이상 가벼웠으면 다음 주 탑세트를 5kg 올립니다(덤벨은 다음 무게).</li>'+
      '<li>드랍세트(점선 칸): 그 종목 마지막 세트를 저장하면 타이머 없이 바로 드랍 무게로 내려 실패 직전까지 합니다. 고립 종목과 랫풀에만 있고, 1주차·디로드·테스트 주에는 없습니다.</li>'+
      '<li>백오프와 보조는 같은 무게에서 세트마다 1개씩 줄어드는 숫자로 적혀 있습니다. 첫 세트는 1~2개 남기고, 마지막 세트는 0~1개 남기는 강도입니다.</li>'+
      '<li>보조는 다 못 채우면 다음 주 같은 숫자 반복, 3개 이상 남을 만큼 쉬우면 다음 주 숫자로 넘어가도 됩니다.</li></ul></div>'+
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
      '<div class="card"><h3>홈 화면에 설치</h3><ul>'+
      '<li>아이폰: Safari로 이 주소를 열고 공유 버튼 → "홈 화면에 추가".</li>'+
      '<li>안드로이드: Chrome 메뉴 → "앱 설치" 또는 "홈 화면에 추가".</li>'+
      '<li>한 번 열어 두면 전파가 없어도 동작합니다.</li>'+
      '<li>휴식 끝 알림음은 무음 모드에서는 안 들릴 수 있습니다. 화면은 운동 중에 켜진 채로 둡니다(지원하는 기기에서).</li></ul></div>'+
      '<div class="card"><h3>기록 전체 지우기</h3><div class="muted" style="font-size:.86rem;margin-bottom:8px">되돌릴 수 없습니다. 먼저 백업을 저장하세요.</div><button type="button" class="btn danger block" data-act="wipe">전체 지우기</button></div>'+
      '<div class="muted" style="font-size:.8rem;text-align:center">파워빌딩 8주 기록 · v'+APPVER+'</div>';
  }

  function render(){
    var html = ui.tab === 'today' ? renderToday() : ui.tab === 'history' ? renderHistory() : ui.tab === 'guide' ? renderGuide() : renderSettings();
    $('view').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-tab') === ui.tab ? 'true' : 'false'); });
    var f = $('impFile'); if (f) f.addEventListener('change', importFile);
    tickOnce();
  }

  // ---------- editor sheet ----------
  var ed = null;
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
    var pl = plan(s.week, s.routine, s.ver, s.dl), f = findChip(pl, name, k);
    if (!f) return;
    var p = parseW(f.c.w), rec = s.sets[name+'|'+k], kind = stepKind(f.b);
    ed = {name:name, k:k, pl:pl, f:f, kind:kind, kgText:(kind === 'bw' ? 'BW' : p.kgText), warm:k.charAt(0) === 'w', exists:!!rec,
      kg: rec ? rec.kg : p.kg, reps: rec ? rec.reps : p.reps, rpe: rec ? rec.rpe : null};
    renderSheet();
    $('sheetBg').hidden = false; $('sheet').hidden = false;
  }
  function renderSheet(){
    var j = +ed.k.slice(1), lab = ed.warm ? '웜업 '+(j+1)+'/'+ed.f.n : (ed.f.c.cls === 'drop' ? '드랍 · 쉬지 않고 실패 직전까지' : ((ed.f.c.sub ? ed.f.c.sub + ' · ' : '') + (j+1)+'/'+ed.f.n+'세트'));
    var hint = ed.kind === 'bw' ? '맨몸이면 비워 두세요' : (ed.kind === 'db' ? '덤벨 무게 단위로 이동' : (ed.kind === 'bar' ? '5kg 단위' : '2.5kg 단위'));
    if (ed.kind !== 'bw' && ed.kgText && !/^[\d.]+$/.test(ed.kgText)) hint = '계획 "'+ed.kgText+'": 실제 kg를 넣으세요';
    var rpe = ed.warm ? '' : '<div><div class="step-l"><span>RPE (몇 개 더 할 수 있었나)</span><span>선택</span></div><div class="rpes">'+
      RPES.map(function(x){ return '<button type="button" data-ed="rpe" data-x="'+x+'" aria-pressed="'+(ed.rpe === x)+'">'+x+'<small>'+RPEHINT[x]+'</small></button>'; }).join('')+'</div></div>';
    $('sheet').innerHTML = '<h2 id="shTitle">'+esc(ed.name)+'</h2><div class="plan">'+esc(lab)+' · 계획 <b>'+esc(ed.f.c.w)+'</b></div>'+
      '<div><div class="step-l"><span>무게 (kg)</span><span>'+esc(hint)+'</span></div><div class="step"><button type="button" data-ed="kg" data-d="-1" aria-label="무게 내리기">−</button>'+
      '<input id="edKg" type="text" inputmode="decimal" autocomplete="off" value="'+(ed.kg != null ? fmtKg(ed.kg) : '')+'" placeholder="'+esc(ed.kind === 'bw' ? 'BW' : (ed.kgText || ''))+'" aria-label="무게">'+
      '<button type="button" data-ed="kg" data-d="1" aria-label="무게 올리기">+</button></div></div>'+
      '<div><div class="step-l"><span>횟수</span><span>'+(ed.f.c.w === '최대' ? '쉬고 신선할 때 최대' : '못 들었으면 0')+'</span></div><div class="step"><button type="button" data-ed="r" data-d="-1" aria-label="횟수 내리기">−</button>'+
      '<input id="edReps" type="text" inputmode="numeric" autocomplete="off" value="'+(ed.reps != null ? ed.reps : '')+'" aria-label="횟수">'+
      '<button type="button" data-ed="r" data-d="1" aria-label="횟수 올리기">+</button></div></div>'+
      rpe+
      '<div class="btns"><button type="button" class="btn" data-ed="close">닫기</button><button type="button" class="btn primary" data-ed="save">저장</button></div>'+
      (ed.exists ? '<button type="button" class="btn danger block" data-ed="del">이 세트 기록 지우기</button>' : '');
  }
  function readInputs(){
    var kv = $('edKg').value.trim().replace(',', '.'), rv = $('edReps').value.trim();
    ed.kg = kv === '' ? null : (isNaN(parseFloat(kv)) ? ed.kg : parseFloat(kv));
    ed.reps = rv === '' ? null : (isNaN(parseInt(rv, 10)) ? ed.reps : parseInt(rv, 10));
  }
  function closeSheet(){ ed = null; $('sheet').hidden = true; $('sheetBg').hidden = true; }
  $('sheet').addEventListener('click', function(e){
    var t = e.target.closest('[data-ed]'); if (!t || !ed) return;
    var a = t.getAttribute('data-ed');
    if (a === 'close'){ closeSheet(); return; }
    readInputs();
    if (a === 'kg'){ ed.kg = stepKg(ed.kind, ed.kg, +t.getAttribute('data-d')); $('edKg').value = ed.kg != null ? fmtKg(ed.kg) : ''; return; }
    if (a === 'r'){ ed.reps = Math.max(0, (ed.reps || 0) + (+t.getAttribute('data-d'))); $('edReps').value = ed.reps; return; }
    if (a === 'rpe'){ var x = +t.getAttribute('data-x'); ed.rpe = ed.rpe === x ? null : x; renderSheet(); return; }
    var s = active(); if (!s){ closeSheet(); return; }
    var key = ed.name+'|'+ed.k;
    if (a === 'del'){ delete s.sets[key]; save(); closeSheet(); render(); return; }
    if (a === 'save'){
      if (ed.reps == null){ toast('횟수를 넣어 주세요'); return; }
      var kgVal = $('edKg').value.trim();
      if (kgVal !== '' && isNaN(parseFloat(kgVal.replace(',', '.')))){ toast('무게는 숫자로 넣어 주세요'); return; }
      s.sets[key] = {ex:ed.name, t:ed.f.c.cls, plan:ed.f.c.w, kg:ed.kg, kgText:(ed.kg == null ? (ed.kind === 'bw' ? 'BW' : ed.kgText) : ''), reps:ed.reps, rpe:ed.warm ? null : ed.rpe, at:Date.now()};
      save();
      var fresh = !ed.exists, sec = restAfter(ed.pl, ed.f.i, ed.k), nm = ed.name, keepEd = ed;
      closeSheet(); render();
      if (fresh){
        if (sec > 0) startRest(sec, nm);
        else { var nx = keepEd.f.b.sets[+keepEd.k.slice(1)+1]; toast(keepEd.k.charAt(0) === 's' && nx && nx.cls === 'drop' ? '바로 드랍: '+nx.w.split('×')[0]+'kg' : '바로 짝 종목으로'); }
      }
    }
  });
  $('sheetBg').addEventListener('click', closeSheet);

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
    $('restLabel').textContent = left > 0 ? '휴식 · '+rest.label : '휴식 끝 · 다음 세트';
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
        if (!confirm('백업의 운동 '+d.sessions.length+'회로 지금 기록을 바꿀까요? 지금 기록은 사라집니다.')) return;
        S = {v:1, sessions:d.sessions, active:(d.active && d.sessions.some(function(s){ return s.id === d.active; })) ? d.active : null};
        save(); var nu = nextUp(); ui.w = nu.w; ui.r = nu.r; render(); toast('불러왔습니다');
      } catch(err){ toast('백업 파일을 읽지 못했습니다'); }
    };
    rd.readAsText(f);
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
    if (a === 'wk'){ ui.w = +t.getAttribute('data-w'); if (ui.w !== 3) ui.dl = false; render(); return; }
    if (a === 'rt'){ ui.r = +t.getAttribute('data-r'); render(); return; }
    if (a === 'dl'){ ui.dl = t.getAttribute('data-dl') === '1'; render(); return; }
    if (a === 'ver'){
      var v = t.getAttribute('data-v');
      if (s){ s.ver = v; save(); } else ui.v = v;
      render(); return;
    }
    if (a === 'start'){ startSession(); return; }
    if (a === 'finish'){ finishSession(); return; }
    if (a === 'hopen'){ ui.hist = t.getAttribute('data-id'); render(); window.scrollTo(0, 0); return; }
    if (a === 'hback'){ ui.hist = null; render(); return; }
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
    if (a === 'wipe'){
      if (confirm('모든 기록을 지울까요? 되돌릴 수 없습니다.') && confirm('정말 지울까요?')){
        S = {v:1, sessions:[], active:null}; save(); stopRest(); wake(false); ui.w = 0; ui.r = 0; render(); toast('모두 지웠습니다');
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
  window.PBAPP = {state:function(){ return S; }, ui:ui, csv:toCsv};
})();
