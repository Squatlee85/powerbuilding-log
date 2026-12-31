/* 8주 파워빌딩 프로그램 데이터와 계산 (페이지 버전 V11과 같은 내용) */
window.PB = (function(){
  function R(n, kg, r){ var a=[]; for (var i=0;i<n;i++) a.push([kg,r]); return a; }
  var ALL7 = [0,1,2,3,4,5,6];

  var WEEKS = [
    {ph:'적응',     meta:'탑세트 RPE 7 (3개 남김)',            note:'메인 탑세트는 11월 기록과 사장님이 알려준 스쿼트 120×3에 맞췄습니다. 백오프와 보조 종목은 최근에 실제로 쓰던 무게로 하고, 같은 무게에서 세트마다 반복이 1개씩 줄어드는 게 정상입니다(적힌 숫자가 그렇게 돼 있습니다). 탑세트 RPE를 꼭 적어 주세요. 2주차 숫자가 맞는지 이걸로 판단합니다.'},
    {ph:'축적',     meta:'탑세트 RPE 7.5 (2~3개 남김)',          note:'전체 볼륨으로 올립니다. 백오프 세트 수가 늘어납니다.'},
    {ph:'축적 정점', meta:'탑세트 RPE 8 (2개 남김)',            note:'1블록에서 가장 무거운 주입니다. 탑세트는 2개 여유를 남기고 끝냅니다.'},
    {ph:'유지',     meta:'3주차 무게 · RPE 확인',    note:'3주차와 같은 숫자를 하면서 RPE가 3주차보다 내려가는지 봅니다. 이 주가 끝나면 CSV를 보내 주세요. 5주차부터 무게를 확정합니다.'},
    {ph:'강화',     meta:'탑세트 무게↑ 반복↓ · RPE 7.5~8', note:'탑세트 반복을 줄이고 무게를 올립니다. 벤치는 80kg 단발로 무게에 먼저 익숙해집니다.'},
    {ph:'강화',     meta:'탑세트 2~3회 · RPE 8~8.5 (1~2개 남김)', note:'이 주 탑세트 RPE로 8주차 테스트 무게를 정합니다. RPE를 꼭 적어 두세요.'},
    {ph:'강화 정점', meta:'탑세트 2회 · RPE 8~8.5',   note:'6주차 탑세트가 RPE 9를 넘었으면 이번 주는 6주차 숫자를 반복합니다. 탑세트가 RPE 8 이하로 쉬우면 카드에 적힌 대로 1개 더 합니다.'},
    {ph:'테스트',   meta:'단발 RPE 9까지',            note:'단발은 1개 더 할 수 있을 것 같은 무게에서 멈춥니다. 바가 느려지면 거기까지입니다. 데드 테스트는 쉬운 상태에서 하도록 등 루틴으로 옮겼습니다(바벨 로우 대신). 보조운동은 1세트씩 줄입니다.'}
  ];

  // Timing model (seconds). Rest never exceeds 90 s (user cap).
  // 12/4 사장님 결정: 탑세트를 하는 종목(메인 4 + 랫풀·스미스 인클라인·숄더 프레스·덤벨 인클라인)만 90초, 나머지는 전부 60초.
  var T = {
    spr: {bar:4, cmp:3.5, iso:2.5, bw:3},
    setup: {bar:20, cmp:10, iso:5, bw:5},
    side: 5, general: 120, warmGap: 60, warmLast: 90,
    restMain: 90,
    move: {bar:120, cmp:45, iso:45, bw:45, ss:60},
    ssHop: 15
  };

  // Main lifts per week: {top:[kg,reps,rpe], back:[kg,reps,sets], deload?:[kg,reps,sets]} | {test:[kg...], tnote:[...], back:[...]}
  var MAIN = {
    bench: {name:'바벨 플랫 벤치 프레스', mus:'가슴', warm:'press', tip0:'12/18에 70×6이 RPE 8.5였습니다(1RM 약 88kg, 1주차 82kg). 그날 백오프 첫 두 세트를 10·8개까지 밀어서 그 뒤가 5·6·5로 떨어졌고 인클라인도 10·6·3이 됐습니다. 그래서 백오프를 4세트로 줄였습니다. 더 할 수 있어도 적힌 횟수에서 멈추세요(2개 이상 남김).', weeks:[
      {top:[65,5,'7'],   back:[60,[8,7,6,6]]},
      {top:[65,6,'7.5'], back:[60,[8,7,7,6]]},
      {top:[75,3,'8'],   back:[60,[8,8,7,7]]},
      {top:[75,3,'7.5'], back:[60,[8,8,8,7]], deload:[55,5,3]},
      {top:[80,1,'7.5~8'], back:[65,[6,6,5,5]]},
      {top:[80,2,'8.5'], back:[65,[6,6,6,5]]},
      {top:[80,2,'8'],   back:[65,[7,6,6,5]], tip:'80×2가 RPE 8 이하로 쉬우면 3개까지'},
      {test:[80,85,90], tnote:['1차 · 지금 최고 무게','2차 · 첫 85','3차 · 85가 RPE 8.5 이하일 때만'], back:[60,5,2]}
    ]},
    row: {name:'바벨 로우', mus:'등', warm:'row', tip0:'1주차 110×8(RPE 8.5), 백오프 100×10×4를 했습니다(1RM 약 146kg). 처음 계획이 낮아서 2주차부터 다시 잡았습니다.', weeks:[
      {top:[95,8,'7'],    back:[90,[10,9,8]]},
      {top:[110,7,'7.5'], back:[100,[10,10,9,9]]},
      {top:[110,8,'8'],   back:[100,[11,10,10,9]]},
      {top:[110,8,'7.5'], back:[100,[11,10,10,9]], deload:[90,8,3]},
      {top:[115,6,'7.5'], back:[105,[8,8,7,7]]},
      {top:[115,7,'8'],   back:[105,[9,8,8,7]]},
      {top:[120,6,'8.5'], back:[105,[10,9,8,8]]}
    ]},
    squat: {name:'바벨 스쿼트', mus:'대퇴사두', warm:'squat', tip0:'1주차 110×3이 RPE 9였습니다(1RM 약 123kg). 처음에 잡은 130kg보다 낮아서 2주차부터 모든 주차를 5kg 내렸습니다. 웜업은 적힌 무게로 가볍게 하세요(1주차 웜업 100×5 때문에 백오프가 모자랐습니다).', weeks:[
      {top:[100,5,'7'],   back:[90,[8,7,6]]},
      {top:[100,5,'7.5'], back:[85,[8,7,7,6]]},
      {top:[105,4,'8'],   back:[90,[7,6,6,5]]},
      {top:[105,4,'7.5'], back:[90,[7,6,6,5]], deload:[80,5,3]},
      {top:[110,3,'8'],   back:[95,[6,5,5,4]]},
      {top:[115,2,'8.5'], back:[95,[6,6,5,5]]},
      {top:[115,2,'8'],   back:[100,[5,5,4,4]], tip:'115×2가 RPE 8 이하로 쉬우면 3개까지'},
      {test:[115,120,125], tnote:['1차','2차','3차 · 120이 RPE 8.5 이하일 때만'], back:[90,5,2]}
    ]},
    dead: {name:'데드리프트', mus:'햄스트링·둔근', warm:'dead2', tip0:'1주차 130×4가 RPE 9였습니다(1RM 약 150kg, 계획과 같음). 계획 무게대로 하면 RPE가 목표에 맞습니다. 웜업은 적힌 무게로 가볍게.', weeks:[
      {top:[120,5,'7'],   back:[110,[6,5,5]]},
      {top:[125,5,'7.5'], back:[110,[6,6,5]]},
      {top:[130,5,'8'],   back:[115,[6,5,5]]},
      {top:[130,5,'7.5'], back:[115,[6,5,5]], deload:[110,3,3]},
      {top:[135,3,'7.5'], back:[120,[5,4,4]]},
      {top:[140,3,'8'],   back:[120,[5,5,4]]},
      {top:[145,2,'8.5'], back:[125,[4,4,3]]}
    ]},
    deadT: {name:'데드리프트 (테스트)', mus:'햄스트링·둔근', warm:'dead', weeks:{7:
      {test:[140,150,155], tnote:['1차','2차 · 9월에 성공한 무게','3차 · 150이 RPE 8.5 이하일 때만'], back:[120,3,2]}
    }}
  };

  // D(kg, r, n): 같은 무게로 n세트, 반복은 세트마다 1개씩 줄어듦(r, r-1, r-2, r-2, ...). 90초 이하 휴식에서 실제로 나오는 모양.
  function D(kg, r, n){ var off = [0,1,2,2,3,3], a = []; for (var i=0;i<n;i++) a.push([kg, Math.max(1, r - off[i])]); return a; }
  function TOP(tk, tr, bk, br, n){ return [[tk, tr]].concat(D(bk, br, n)); }
  function SAME8(x){ return [x,x,x,x,x,x,x,x]; }
  var LAT_STD = [R(3,9,11),R(3,11,14),R(3,11,15),R(3,11,15),[[13,10],[13,9],[11,15]],[[13,11],[13,10],[11,15]],[[13,12],[13,12],[11,15]]];
  var LAT_HI  = [R(4,9,14),R(4,11,15),R(4,11,17),R(4,11,18),R(4,11,20),[[13,12],[13,12],[11,18],[11,18]],[[13,14],[13,14],[11,20],[11,20]]];
  var REAR    = [R(3,9,14),R(3,11,15),R(3,11,17),R(3,11,18),R(3,11,20),R(3,13,12),R(3,13,14)];
  var HLR     = [R(3,'BW',12),R(3,'BW',15),R(3,'BW',18),R(3,'BW',20),R(3,'발+3',12),R(3,'발+3',15),R(3,'발+5',12)];
  var FLY     = [D(25,10,3),D(25,11,3),D(25,12,3),D(25,12,3),D(30,8,3),D(30,9,3),D(30,10,3)];
  var FLY4    = [D(25,9,4),D(25,10,4),D(25,11,4),D(25,11,4),D(25,12,4),D(30,8,4),D(30,9,4)];
  var PUSHD   = [D(30,8,4),D(30,9,4),D(30,10,4),D(30,10,4),D(30,11,4),D(30,12,4),D(35,8,4)];
  var DBCURL  = [D(13,10,4),D(13,11,4),D(13,12,4),D(13,12,4),D(15,8,4),D(15,9,4),D(15,10,4)];
  var BBCURL4 = [D(25,10,4),D(25,11,4),D(25,12,4),D(25,12,4),D(30,7,4),D(30,8,4),D(30,9,4)];
  var TRIEXT4 = [D(20,10,4),D(20,11,4),D(20,12,4),D(20,12,4),D(24,7,4),D(24,8,4),D(24,9,4)];
  var PULL_WU = {pull:[[5,4,4],[5,4,4],[5,5,4],[5,5,4],[5,5,5],[5,5,5],[6,5,5],[5,5]], dl:[5,5],
    name:'풀 업', mus:'등', kind:'bw', rest:60, rir:'2~3', note:'웜업 겸 첫 종목입니다. 세트마다 2~3개 남기고 멈춥니다. 다음 종목 힘을 아끼려고 등 루틴보다 적게 합니다.'};

  // only:'we' = 주말 버전에만. weAdd:n = 주말 버전에서 n세트 추가(메인은 백오프). wdCut:n = 평일 버전에서 n세트 뺌.
  var DAYS = [
    {title:'등', items:[
      {pull:[[6,5,5,4],[7,6,5,4],[7,6,5,5],[7,6,5,5],[7,6,6,5],[8,7,6,5],[8,7,6,6],['최대',5,5]], dl:[5,5], weAdd:1,
        name:'풀 업', mus:'등', kind:'bw', rest:60, rir:'1~2', note:'가장 먼저 합니다. 등 루틴에서는 풀업이 본운동이라 세트마다 1~2개 남기고 멈춥니다. 11월 기록(8·6·5·4, 7·6·4·4)보다 조금 낮게 시작합니다. 주말 버전은 마지막 세트 반복으로 1세트 더.'},
      {main:'row', wk:ALL7, weAdd:1},
      {main:'deadT', wk:[7]},
      {name:'랫 풀 다운', mus:'등', kind:'cmp', drop:45, dropR:12, rest:90, rir:'1', weAdd:1, topRpe:['7','7.5','8','7.5','7.5','8','8.5','8'], warm:[[50,8],[60,5]],
        note:'8개월 동안 70kg×5~6에서 멈춰 있었고, 1주차도 70×5였습니다. 탑세트 70kg에서 반복을 늘립니다. 백오프는 60kg으로 10개 안팎(1주차처럼 70·65kg으로 하면 3·5개라 백오프로 운동량을 쌓는 목적과 다릅니다).',
        weeks:[TOP(65,5,60,10,3),TOP(70,5,60,10,3),TOP(70,5,60,11,3),TOP(70,5,60,11,3),TOP(70,6,60,12,3),TOP(70,6,60,12,3),TOP(70,7,65,10,3)]},
      {name:'머신 시티드 로우', mus:'등', kind:'cmp', rest:60, rir:'1', weAdd:1, note:'1주차 70kg은 5개, 62kg은 10개×3이었습니다. 62kg에서 반복을 늘리고 5주차에 70kg으로 갑니다.',
        weeks:[D(70,10,4),D(62,11,4),D(62,12,4),D(62,12,4),D(70,8,4),D(70,9,4),D(70,10,4)]},
      {name:'원암 덤벨 로우', mus:'등', kind:'cmp', side:true, rest:60, rir:'1', only:'we', note:'사장님이 덤벨 인클라인 로우 대신 넣은 종목입니다. 1주차 35kg×10·15였습니다. 35kg이 덤벨 최대라 반복으로 진행합니다. 반복은 팔당이고 양쪽을 다 하고 쉽니다.',
        weeks:[D(35,10,3),D(35,12,3),D(35,13,3),D(35,13,3),D(35,14,3),D(35,15,3),D(35,15,3)]},
      {name:'케이블 스트레이트 암 풀 다운', mus:'등', kind:'iso', drop:15, drop2:20, dropR:15, rest:60, rir:'1', weAdd:1, note:'10월에 20kg×15를 4세트 했습니다. 25kg으로 올려 시작합니다.',
        weeks:[D(25,12,3),D(25,13,3),D(25,14,3),D(25,14,3),D(30,10,3),D(30,11,3),D(30,12,3)]},
      {name:'덤벨 레터럴 레이즈', mus:'어깨 측면', kind:'iso', rest:60, ss:'A1', rir:'0~1', weeks:LAT_STD},
      {name:'덤벨 리어 델트 레이즈', mus:'어깨 후면', kind:'iso', rest:60, ss:'A2', rir:'0~1', weeks:REAR}
    ]},
    {title:'가슴·어깨·팔', items:[
      PULL_WU,
      {name:'스미스 머신 인클라인 벤치 프레스', mus:'가슴', kind:'cmp', rest:90, rir:'1~2', weAdd:1, topRpe:['7','7.5','8','7.5','8','8.5','8','8'], warm:[['빈 봉',10],[30,5]], warm2:[['빈 봉',10],[35,5]],
        note:'11/26에 50×3×2, 9/27에 50×4·40×10이었습니다. 45kg 탑세트에서 반복을 늘리고 5주차에 50kg으로 갑니다.',
        weeks:[TOP(45,4,40,9,3),TOP(45,5,40,10,3),TOP(45,6,40,10,3),TOP(45,6,40,10,3),TOP(50,3,40,11,3),TOP(50,4,40,11,3),TOP(50,4,40,12,3)]},
      {name:'머신 디클라인 벤치 프레스', mus:'가슴', kind:'cmp', rest:60, rir:'1', weAdd:1, note:'11월에 하던 60kg×9~10 그대로입니다. 5주차에 70kg으로 갑니다(10월 70×7).',
        weeks:[D(60,10,4),D(60,11,4),D(60,12,4),D(60,12,4),D(70,7,4),D(70,8,4),D(70,9,4)]},
      {name:'시티드 덤벨 숄더 프레스', mus:'어깨 측면', kind:'cmp', rest:90, rir:'1', weAdd:1, topRpe:['7.5','8','8','7.5','8','8.5','8','8'], warm:[[11,8]], warm2:[[13,6]],
        note:'11/24에 20kg×6·4였습니다. 20kg 탑세트에서 반복을 늘리고, 백오프는 15 → 17kg으로 올라갑니다.',
        weeks:[TOP(20,5,15,12,2),TOP(20,6,15,13,2),TOP(20,6,17,10,2),TOP(20,6,17,10,2),TOP(20,7,17,11,2),TOP(20,8,17,12,2),TOP(20,8,17,12,2)]},
      {name:'케이블 크로스오버 플라이', mus:'가슴', kind:'iso', drop:15, drop2:20, dropR:12, rest:60, rir:'0~1', weAdd:1, note:'11월 25kg×10·10·8 그대로입니다. 5주차 30kg이 없으면 25kg에서 반복을 2개 더.', weeks:FLY},
      {name:'덤벨 레터럴 레이즈', mus:'어깨 측면', kind:'iso', drop:9, dropR:15, rest:60, ss:'A1', rir:'0~1', note:'고반복 날입니다.', weeks:LAT_HI},
      {name:'덤벨 리어 델트 레이즈', mus:'어깨 후면', kind:'iso', rest:60, ss:'A2', rir:'0~1', weeks:REAR},
      {name:'케이블 트라이셉 푸시 다운', mus:'삼두', kind:'iso', drop:20, dropR:12, rest:60, ss:'B1', rir:'1', weAdd:1, note:'8월에 30kg×8~10을 했습니다. 7주차 35kg이 없으면 30kg에서 반복을 2개 더. 덤벨을 케이블 옆으로 들고 가서 컬과 번갈아 합니다.', weeks:PUSHD},
      {name:'덤벨 바이셉 컬', mus:'이두', kind:'iso', drop:9, drop2:11, dropR:10, rest:60, ss:'B2', rir:'1', weAdd:1, note:'8월 13kg×10 그대로 시작합니다.', weeks:DBCURL},
      {name:'행잉 레그 레이즈', mus:'복근', kind:'iso', rest:60, rir:'1', only:'we', note:'평일 버전에서는 뺍니다(탑세트 웜업이 늘어서 60분을 맞추려고). 내릴 때 3초. 5주차부터 발 사이에 덤벨(3kg → 5kg)을 낍니다.', weeks:HLR}
    ]},
    {title:'하체', items:[
      PULL_WU,
      {main:'squat'},
      {main:'dead', wk:ALL7},
      {name:'덤벨 런지', mus:'대퇴사두', kind:'cmp', side:true, rest:60, rir:'2', only:'we', note:'반복은 다리당입니다. 양쪽을 다 하고 쉽니다. 11/24에 20kg×10×2였습니다.',
        weeks:[D(20,12,3),D(24,9,3),D(24,10,3),D(24,10,3),D(24,11,3),D(24,12,3),D(30,8,3)]},
      {name:'레그 익스텐션', mus:'대퇴사두', kind:'iso', drop:40, drop2:50, dropR:15, rest:60, rir:'1', note:'9/13에 60×10이었습니다. 머신 5kg 단위 가정.',
        weeks:[D(60,10,4),D(60,11,4),D(60,12,4),D(60,12,4),D(70,8,4),D(70,9,4),D(70,10,4)]},
      {name:'라잉 레그 컬', mus:'햄스트링·둔근', kind:'iso', drop:30, dropR:12, rest:60, rir:'1', note:'9/13에 40×10, 50×5였습니다.',
        weeks:[D(40,10,4),D(40,11,4),D(40,12,4),D(40,12,4),D(45,10,4),D(45,11,4),D(50,8,4)]},
      {name:'카프 레이즈', mus:'종아리', kind:'iso', rest:60, rir:'1', note:'기록에 없던 종목입니다. 1주차에 15회에서 1개 남는 무게를 찾으면 그게 "기준"입니다. 매 반복 아래에서 2초 멈춥니다.',
        weeks:[R(4,'기준',15),R(4,'기준',15),R(4,'기준+5',12),R(4,'기준+5',15),R(4,'기준+10',12),R(4,'기준+10',15),R(4,'기준+15',12)]},
      {name:'행잉 레그 레이즈', mus:'복근', kind:'iso', rest:60, rir:'1', only:'we', note:'내릴 때 3초. 5주차부터 발 사이에 덤벨(3kg → 5kg)을 낍니다.', weeks:HLR},
      {name:'덤벨 레터럴 레이즈', mus:'어깨 측면', kind:'iso', rest:60, ss:'A1', rir:'0~1', only:'we', weeks:LAT_STD},
      {name:'덤벨 리어 델트 레이즈', mus:'어깨 후면', kind:'iso', rest:60, ss:'A2', rir:'0~1', only:'we', weeks:REAR}
    ]},
    // 12/31: 벤치 뒤에 힘이 떨어지지 않게 다시 짬. 백오프 4세트에서 멈추고, 벤치 사이에 덤벨 컬을 끼워 가슴이 쉬는 시간을 늘린다(12/12 슈퍼세트 날 백오프가 10·7·8로 덜 떨어졌음).
    // 주말 버전은 줄어든 벤치 세트 대신 머신 디클라인을 넣어 가슴 운동량을 지킨다.
    {title:'가슴', items:[
      PULL_WU,
      {main:'bench', rest:90, ss:'A1', note:'벤치 한 세트 뒤 바로 덤벨 컬을 하고 1분 30초 쉽니다. 컬은 가슴과 삼두를 쓰지 않아서 그동안 벤치 힘이 돌아옵니다.'},
      {name:'덤벨 바이셉 컬', mus:'이두', kind:'iso', rest:90, ss:'A2', rir:'1~2', note:'덤벨을 벤치 옆에 둡니다. 끝에 두면 시간이 모자라 빠지던 종목이라 앞으로 옮겼습니다.', weeks:DBCURL},
      {name:'덤벨 인클라인 벤치 프레스', mus:'가슴', kind:'cmp', rest:90, rir:'1~2', weAdd:1, topRpe:['7.5','8','8','7.5','8','8.5','8','8'], warm:[[15,8]], warm2:[[20,5]],
        note:'12/18에 24×5, 이어서 20×10·6·3이었습니다. 첫 백오프를 9개에서 멈춰 뒤 세트를 살립니다. 24×10을 RPE 8 이하로 하면 다음 번부터 30kg으로 갑니다.',
        weeks:[TOP(24,5,20,9,3),TOP(24,5,20,9,3),TOP(24,5,20,9,3),TOP(24,6,20,9,3),TOP(24,7,20,10,3),TOP(24,8,20,10,3),TOP(24,9,20,11,3)]},
      {name:'머신 디클라인 벤치 프레스', mus:'가슴', kind:'cmp', rest:60, rir:'1', only:'we', note:'지친 뒤에도 자세가 무너지지 않는 머신으로 가슴 운동량을 채웁니다. 벤치에서 줄인 세트를 여기로 옮겼습니다.',
        weeks:[D(60,10,3),D(60,10,3),D(60,10,3),D(60,11,3),D(60,12,3),D(70,7,3),D(70,8,3)]},
      {name:'라잉 덤벨 풀오버', mus:'등', kind:'cmp', rest:60, rir:'1', only:'we', note:'평일 버전에서는 뺍니다(등은 등 루틴에서 충분히 합니다). 11월 24kg×10~11 그대로 시작합니다.',
        weeks:[D(24,11,3),D(24,12,3),D(24,13,3),D(24,13,3),D(30,8,3),D(30,9,3),D(30,10,3)]},
      {name:'케이블 크로스오버 플라이', mus:'가슴', kind:'iso', drop:15, drop2:20, dropR:12, rest:60, rir:'0~1', note:'벤치와 인클라인 뒤라 가슴·어깨·팔 루틴보다 1개 적게 합니다.', weeks:FLY4},
      {name:'덤벨 트라이셉스 익스텐션', mus:'삼두', kind:'iso', drop:13, drop2:15, dropR:12, rest:60, rir:'1', note:'8월 20kg×10 그대로 시작합니다.', weeks:TRIEXT4},
      {name:'덤벨 레터럴 레이즈', mus:'어깨 측면', kind:'iso', rest:60, ss:'B1', rir:'0~1', weeks:LAT_STD},
      {name:'덤벨 리어 델트 레이즈', mus:'어깨 후면', kind:'iso', rest:60, ss:'B2', rir:'0~1', weeks:REAR}
    ]},
    // 바쁜 주에 등과 가슴을 하루에 몰아서 하는 날. 사장님이 12/12에 직접 한 구성(30세트 47분)을 뼈대로 했다: 풀업만 따로, 벤치부터 전부 바로 이어 하는 슈퍼세트, 고립 종목은 2세트.
    {title:'등·가슴', sub:true, covers:[0,3], items:[
      {pull:[[7,6,5,4],[7,6,5,4],[7,6,5,4],[7,6,5,5],[7,6,6,5],[8,7,6,5],[8,7,6,6],['최대',5,5]], dl:[5,5], name:'풀 업', mus:'등', kind:'bw', rest:60, rir:'1~2', note:'바쁜 주에 등과 가슴을 한 번에 끝내는 날입니다. 풀업만 따로 하고 벤치부터는 전부 슈퍼세트입니다.'},
      {main:'bench', rest:90, ss:'A1', wdCut:1, note:'로우와 바로 이어 하고 1분 30초 쉽니다. 로우용 바는 벤치 옆 바닥에 둡니다.'},
      {main:'row', rest:90, wk:ALL7, ss:'A2', wdCut:1},
      {name:'딥스', mus:'가슴', kind:'bw', rest:90, ss:'B1', rir:'1', weAdd:1, note:'12/12에 5·6·5개였습니다. 랫풀과 바로 이어 하고 1분 30초 쉽니다.',
        weeks:[[5,5,5],[6,5,5],[6,6,5],[6,6,6],[7,6,6],[7,7,6],[8,7,6]].map(function(a){ return a.map(function(n){ return ['BW',n]; }); })},
      {name:'랫 풀 다운', mus:'등', kind:'cmp', rest:90, ss:'B2', rir:'1', weAdd:1, topRpe:['7','7.5','8','7.5','7.5','8','8.5','8'], warm:[[50,8]],
        weeks:[TOP(65,5,60,10,2),TOP(70,5,60,10,2),TOP(70,6,60,10,2),TOP(70,6,60,11,2),TOP(70,7,60,12,2),TOP(70,7,60,12,2),TOP(70,8,65,10,2)]},
      {name:'라잉 덤벨 풀오버', mus:'등', kind:'cmp', rest:60, ss:'C1', rir:'1', weAdd:1, note:'12/12에 24kg×8·10이었습니다.', weeks:[D(24,10,2),D(24,10,2),D(24,11,2),D(24,12,2),D(24,13,2),D(30,8,2),D(30,9,2)]},
      {name:'케이블 스트레이트 암 풀 다운', mus:'등', kind:'iso', drop:15, dropR:12, rest:60, ss:'C2', rir:'1', weAdd:1, weeks:[D(20,12,2),D(20,13,2),D(20,14,2),D(20,15,2),D(25,11,2),D(25,12,2),D(25,13,2)]},
      {name:'덤벨 리어 델트 레이즈', mus:'어깨 후면', kind:'iso', rest:60, ss:'D1', rir:'0~1', weAdd:1, weeks:REAR.map(function(a){ return a.slice(0,2); })},
      {name:'덤벨 레터럴 레이즈', mus:'어깨 측면', kind:'iso', drop:7, dropR:15, rest:60, ss:'D2', rir:'0~1', weAdd:1, weeks:[R(2,9,14),R(2,11,14),R(2,11,15),R(2,11,16),R(2,11,17),R(2,11,18),R(2,11,20)]}
    ]}
  ];
  // 12/31 사장님 설명: 기본은 등 → 가슴 → 하체. 나머지 둘은 시간이 없는 주에 몰아서 하는 대체 루틴이고, covers에 적힌 차례를 대신한다.
  // 배열 자리(0~4)는 기록이 쓰는 번호라 바꾸지 않는다.
  var BASE = [0,3,2];
  DAYS[1].sub = true; DAYS[1].covers = [3];
  function coversOf(r){ var d = DAYS[r]; return d && d.covers ? d.covers : [r]; }
  function coveredIn(list, w){ var c = {}; list.forEach(function(s){ if (s.week === w) coversOf(s.routine).forEach(function(b){ c[b] = true; }); }); return c; }
  // list = 세트가 있는 운동(오래된 순). 이번 주차에 남은 것 중 가장 오래 쉰 루틴이 다음 차례. 셋 다 했으면 다음 주차.
  function nextFrom(list){
    if (!list.length) return {w:0, r:BASE[0]};
    var w = list[list.length-1].week, c = coveredIn(list, w), last = {};
    list.forEach(function(s, i){ coversOf(s.routine).forEach(function(b){ last[b] = i; }); });
    var rem = BASE.filter(function(b){ return !c[b]; });
    if (!rem.length){ w = Math.min(7, w+1); c = coveredIn(list, w); rem = BASE.filter(function(b){ return !c[b]; }); if (!rem.length) rem = BASE; }
    var best = rem[0];
    rem.forEach(function(b){ if ((last[b] == null ? -1 : last[b]) < (last[best] == null ? -1 : last[best])) best = b; });
    return {w:w, r:best};
  }
  var VDEF = ['wd','wd','we','we','we'];

  var MUSCLES = [
    {k:'가슴', aug:19.4, lo:18, hi:24},
    {k:'등', aug:30.2, lo:24, hi:32},
    {k:'어깨 측면', aug:6.8, lo:12, hi:18},
    {k:'어깨 후면', aug:8.0, lo:9, hi:15},
    {k:'이두', aug:4.0, lo:8, hi:12},
    {k:'삼두', aug:4.4, lo:6, hi:12},
    {k:'대퇴사두', aug:3.0, lo:10, hi:16},
    {k:'햄스트링·둔근', aug:3.2, lo:8, hi:14},
    {k:'종아리', aug:0, lo:4, hi:8},
    {k:'복근', aug:3.0, lo:4, hi:8}
  ];

  function r5(x){ return Math.max(20, Math.round(x/5)*5); }
  function fmt(x){ return typeof x === 'number' ? String(Math.round(x*10)/10) : String(x); }
  function secText(s){ return s % 60 === 0 ? (s/60)+'분' : (s > 60 ? Math.floor(s/60)+'분 '+(s%60)+'초' : s+'초'); }
  function warmups(kind, t){
    var a;
    if (kind === 'dead') a = [[60,5],[r5(t*0.6),3],[r5(t*0.75),2],[r5(t*0.9),1]];
    else if (kind === 'dead2') a = [[r5(t*0.6),3],[r5(t*0.8),2],[r5(t*0.9),1]];
    else if (kind === 'row') a = [[r5(t*0.5),8],[r5(t*0.7),5]];
    else a = [[20,10],[r5(t*0.5),5],[r5(t*0.7),3],[r5(t*0.85),1]];
    return a.filter(function(s,i){ return i === 0 || s[0] !== a[i-1][0]; });
  }
  function wchips(arr){ return arr.map(function(s){ return {w:fmt(s[0])+'×'+s[1], cls:'warm', reps:s[1]}; }); }
  function accWeek(it, w, deload){
    if (w === 3 && deload) return (it.topRpe ? [it.weeks[2][1], it.weeks[2][1]] : it.weeks[2].slice(0,2)).map(function(s){ return [s[0], typeof s[1]==='number' ? Math.max(5, s[1]-3) : s[1]]; });
    if (w === 7) return it.weeks[7] || it.weeks[6].slice(0, Math.max(2, it.weeks[6].length-1));
    return it.weeks[w];
  }
  function group(labels){
    var out = [];
    labels.forEach(function(l){ var g = out[out.length-1]; if (g && g.l === l) g.n++; else out.push({l:l, n:1}); });
    return out.map(function(g){ return g.l + (g.n > 1 ? ' ×'+g.n : ''); }).join(' · ');
  }
  function itemsFor(d, w, v){ return DAYS[d].items.filter(function(it){ return (!it.wk || it.wk.indexOf(w) >= 0) && (!it.only || it.only === v); }); }
  function delta(item, w, deload, v){
    if (w === 3 && deload) return 0;
    if (v === 'we') return w === 7 ? 0 : (item.weAdd || 0);
    return -(item.wdCut || 0);
  }
  function adjust(list, n){
    var a = list.slice();
    if (n > 0) for (var k=0;k<n;k++) a.push(a[a.length-1]);
    if (n < 0) a = a.slice(0, Math.max(2, a.length + n));
    return a;
  }

  // 교대 세트: 짝 사이에도 쉰다.
  function altText(ss, sec){ var L = ss.charAt(0), o = ss.slice(-1) === '1' ? '2' : '1'; return '교대: '+secText(sec)+' 쉬고 '+L+o+'로'; }
  function ssText(ss, sec){ var L = ss.charAt(0); return ss.slice(-1) === '1' ? '바로 '+L+'2로, 한 바퀴 뒤 '+secText(sec) : L+'1과 번갈아'; }
  function build(item, w, deload, v){
    var dv = delta(item, w, deload, v);
    var o = {warm:[], sets:[], rx:'', count:0};
    if (item.main){
      var m = MAIN[item.main], d = m.weeks[w];
      o.name = m.name; o.mus = m.mus; o.kind = 'bar'; o.isMain = true; o.rest = '세트 사이 '+secText(T.restMain);
      if (item.ss){ o.ss = item.ss; o.alt = !!item.alt; o.rest = item.alt ? altText(item.ss, T.restMain) : ssText(item.ss, T.restMain); }
      if (w === 3 && deload && d.deload){
        var dl = d.deload;
        o.warm = wchips(warmups(m.warm, dl[0]).slice(0, m.warm === 'row' ? 1 : 3));
        for (var i=0;i<dl[2];i++) o.sets.push({w:fmt(dl[0])+'×'+dl[1], reps:dl[1], sub:'디로드', cls:'back'});
        o.rx = '디로드 <span class="num">'+fmt(dl[0])+'kg × '+dl[1]+' × '+dl[2]+'</span> · RIR 3';
        o.count = dl[2];
      } else if (d.test){
        o.warm = wchips(warmups(m.warm, d.test[0]));
        d.test.forEach(function(kg, j){ o.sets.push({w:fmt(kg)+'×1', reps:1, sub:d.tnote[j], cls:'test'}); });
        var nb = Math.max(1, d.back[2] + dv);
        for (var k=0;k<nb;k++) o.sets.push({w:fmt(d.back[0])+'×'+d.back[1], reps:d.back[1], sub:'백오프', cls:'back'});
        o.rx = '단발 <span class="num">'+d.test.map(fmt).join(' → ')+'kg</span> (RPE 9에서 멈춤) → 백오프 <span class="num">'+fmt(d.back[0])+'kg × '+d.back[1]+' × '+nb+'</span>';
        o.count = 2 + nb;
      } else {
        o.warm = wchips(warmups(m.warm, d.top[0]));
        o.sets.push({w:fmt(d.top[0])+'×'+d.top[1], reps:d.top[1], sub:'탑 · RPE '+d.top[2], cls:'top'});
        var br = adjust(Array.isArray(d.back[1]) ? d.back[1] : R(d.back[2], 0, d.back[1]).map(function(x){ return x[1]; }), dv);
        var nb2 = br.length;
        br.forEach(function(rp){ o.sets.push({w:fmt(d.back[0])+'×'+rp, reps:rp, sub:'백오프', cls:'back'}); });
        o.rx = '탑세트 <span class="num">'+fmt(d.top[0])+'kg × '+d.top[1]+'</span> (RPE '+d.top[2]+') → 백오프 <span class="num">'+fmt(d.back[0])+'kg × '+br.join('·')+'</span>';
        o.tip = [item.note, m.tip0, d.tip].filter(Boolean).join(' ');
        o.count = 1 + nb2;
      }
      return o;
    }
    o.name = item.name; o.mus = item.mus; o.kind = item.kind; o.side = item.side; o.note = item.note; o.ss = item.ss; o.restSec = item.rest;
    o.alt = !!item.alt;
    o.rest = item.alt ? altText(item.ss, item.rest) : item.ss ? ssText(item.ss, item.rest) : '세트 사이 '+secText(item.rest);
    if (item.warm) o.warm = wchips((item.warm2 && w >= 4) ? item.warm2 : item.warm);
    if (item.pull){
      var p = (w === 3 && deload) ? (item.dl || [5,5]) : adjust(item.pull[w], dv);
      p.forEach(function(n){ o.sets.push({w:(n === '최대' ? '최대' : 'BW×'+n), reps:(n === '최대' ? 10 : n), sub:(n === '최대' ? '쉬고 신선할 때' : ''), cls:'acc'}); });
      o.rx = '맨몸 <span class="num">'+p.join(' · ')+'</span>회';
      o.count = p.length;
      return o;
    }
    var sets = adjust(accWeek(item, w, deload), dv);
    var topOn = !!item.topRpe && !(w === 3 && deload);
    sets.forEach(function(s, k){
      var isTop = topOn && k === 0;
      o.sets.push({w:fmt(s[0])+'×'+s[1], reps:s[1], sub:isTop ? '탑 · RPE '+item.topRpe[w] : (topOn ? '백오프' : ''), cls:isTop ? 'top' : (topOn ? 'back' : 'acc')});
    });
    if (topOn){
      o.isTop = true;
      o.rx = '탑세트 <span class="num">'+fmt(sets[0][0])+'kg × '+sets[0][1]+'</span> (RPE '+item.topRpe[w]+') → 백오프 <span class="num">'+group(sets.slice(1).map(function(x){ return fmt(x[0])+'×'+x[1]; }))+'</span>';
    } else {
      o.rx = '<span class="num">'+group(o.sets.map(function(c){ return c.w; }))+'</span> · RIR '+((w === 3 && deload) ? '3' : item.rir);
    }
    o.count = sets.length;
    if (item.drop != null && w >= 1 && w <= 6 && !(w === 3 && deload)){
      var dk = (item.drop2 != null && w >= 4) ? item.drop2 : item.drop, dr = item.dropR || 12;
      o.sets.push({w:fmt(dk)+'×'+dr, reps:dr, sub:'드랍 · 실패 직전', cls:'drop'});
      o.rx += ' · 마지막 세트 뒤 바로 <span class="num">'+fmt(dk)+'kg</span> 드랍';
    }
    return o;
  }

  // ---- timing ----
  function work(b, reps){ var t = T.setup[b.kind] + reps*T.spr[b.kind]; return b.side ? t*2 + T.side : t; }
  function restOf(b){ return b.isMain ? T.restMain : b.restSec; }
  function solo(b, first){
    var t = {warm:0, work:0, rest:0, move: first ? 0 : T.move[b.kind]};
    b.warm.forEach(function(c, i){ t.warm += work(b, c.reps) + (i === b.warm.length-1 ? T.warmLast : T.warmGap); });
    b.sets.forEach(function(c, i){ t.work += work(b, c.reps); if (i < b.sets.length-1 && b.sets[i+1].cls !== 'drop') t.rest += restOf(b); });
    return t;
  }
  function pair(a, b, first, rest, alt){
    if (alt) return altPair(a, b, first);
    var t = {warm:0, work:0, rest:0, move: first ? 0 : T.move.ss};
    var wl = a.warm.length + b.warm.length, wi = 0;
    [a, b].forEach(function(x){ x.warm.forEach(function(c){ wi++; t.warm += work(x, c.reps) + (wi === wl ? T.warmLast : T.warmGap); }); });
    var nd = function(c){ return c.cls !== 'drop'; };
    var am = a.sets.filter(nd), bm = b.sets.filter(nd), n = Math.max(am.length, bm.length);
    for (var i=0;i<n;i++){
      if (am[i]) t.work += work(a, am[i].reps);
      if (am[i] && bm[i]) t.move += T.ssHop;
      if (bm[i]) t.work += work(b, bm[i].reps);
      if (i < n-1) t.rest += rest;
    }
    a.sets.forEach(function(c){ if (c.cls === 'drop') t.work += work(a, c.reps); });
    b.sets.forEach(function(c){ if (c.cls === 'drop') t.work += work(b, c.reps); });
    return t;
  }
  // 교대 세트: 두 종목 웜업을 먼저 하고, A → 쉬고 → B → 쉬고 → A. 쉬는 시간은 방금 한 종목 기준.
  function altPair(a, b, first){
    var t = {warm:0, work:0, rest:0, move: first ? 0 : T.move[a.kind === 'bar' || b.kind === 'bar' ? 'bar' : a.kind]};
    var wl = a.warm.length + b.warm.length, wi = 0;
    [a, b].forEach(function(x){ x.warm.forEach(function(c){ wi++; t.warm += work(x, c.reps) + (wi === wl ? T.warmLast : T.warmGap); }); });
    var seq = [], nd = function(c){ return c.cls !== 'drop'; }, am = a.sets.filter(nd), bm = b.sets.filter(nd), n = Math.max(am.length, bm.length);
    for (var i=0;i<n;i++){ if (am[i]) seq.push([a, am[i]]); if (bm[i]) seq.push([b, bm[i]]); }
    seq.forEach(function(s, i){ t.work += work(s[0], s[1].reps); if (i < seq.length-1) t.rest += restOf(s[0]); });
    a.sets.forEach(function(c){ if (c.cls === 'drop') t.work += work(a, c.reps); });
    b.sets.forEach(function(c){ if (c.cls === 'drop') t.work += work(b, c.reps); });
    return t;
  }
  function dayTime(items, built){
    var tot = {general:T.general, warm:0, work:0, rest:0, move:0}, per = [];
    for (var i=0;i<built.length;i++){
      var it = items[i], t;
      if (it.ss && it.ss.slice(-1) === '1' && built[i+1]){
        t = pair(built[i], built[i+1], i === 0, it.rest, it.alt);
        per[i] = {t:t, L:it.ss.charAt(0)}; per[i+1] = {pairOf:i};
        i++;
      } else { t = solo(built[i], i === 0); per[i] = {t:t}; }
      tot.warm += t.warm; tot.work += t.work; tot.rest += t.rest; tot.move += t.move;
    }
    return {tot:tot, per:per};
  }
  function mins(s){ return Math.round(s/60); }
  function secsOf(t){ return t.warm + t.work + t.rest + t.move; }
  function minParts(tot){
    var p = {general:mins(tot.general), warm:mins(tot.warm), work:mins(tot.work), rest:mins(tot.rest), move:mins(tot.move)};
    p.all = p.general + p.warm + p.work + p.rest + p.move;
    return p;
  }
  function timeOf(d, w, deload, v){
    var items = itemsFor(d, w, v);
    return dayTime(items, items.map(function(it){ return build(it, w, deload, v); }));
  }
  function weekVolume(w, deload, vs){
    var v = {}, warm = 0;
    BASE.forEach(function(d){ itemsFor(d, w, vs[d]).forEach(function(it){ var b = build(it, w, deload, vs[d]); v[b.mus] = (v[b.mus]||0) + b.count; warm += b.warm.length; }); });
    var total = 0; Object.keys(v).forEach(function(k){ total += v[k]; });
    return {v:v, total:total, warm:warm};
  }


  return {BASE:BASE, nextFrom:nextFrom, coveredIn:coveredIn, WEEKS:WEEKS, DAYS:DAYS, VDEF:VDEF, MUSCLES:MUSCLES, MAIN:MAIN, T:T, build:build, itemsFor:itemsFor, timeOf:timeOf, dayTime:dayTime,
    minParts:minParts, weekVolume:weekVolume, fmt:fmt, secText:secText, mins:mins, secsOf:secsOf};
})();
