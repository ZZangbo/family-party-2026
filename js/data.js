/* ============================================================
   data.js — avatars, teams, game catalogue, question banks
   ============================================================ */

window.AVATARS = [
  { id: 'bear', emoji: '🐻', color: '#8C5A3B', name: '곰' },
  { id: 'polar', emoji: '🐻‍❄️', color: '#6E8CA0', name: '북극곰' },
  { id: 'rabbit', emoji: '🐰', color: '#D98CA0', name: '토끼' },
  { id: 'fox', emoji: '🦊', color: '#D2691E', name: '여우' },
  { id: 'cat', emoji: '🐱', color: '#C9A227', name: '고양이' },
  { id: 'dog', emoji: '🐶', color: '#B07C4A', name: '강아지' },
  { id: 'panda', emoji: '🐼', color: '#4A4A4A', name: '판다' },
  { id: 'koala', emoji: '🐨', color: '#7B8FA1', name: '코알라' },
  { id: 'tiger', emoji: '🐯', color: '#E08D2A', name: '호랑이' },
  { id: 'pig', emoji: '🐷', color: '#E59AB0', name: '돼지' },
  { id: 'frog', emoji: '🐸', color: '#4E9A51', name: '개구리' },
  { id: 'penguin', emoji: '🐧', color: '#2F4858', name: '펭귄' },
  { id: 'deer', emoji: '🦌', color: '#A0703C', name: '사슴' },
  { id: 'owl', emoji: '🦉', color: '#8A6D3B', name: '부엉이' },
  { id: 'hamster', emoji: '🐹', color: '#C98F6B', name: '햄스터' },
  { id: 'cow', emoji: '🐮', color: '#7A8B99', name: '송아지' },
  { id: 'monkey', emoji: '🐵', color: '#A9803F', name: '원숭이' },
  { id: 'chick', emoji: '🐥', color: '#E8C14B', name: '병아리' },
  { id: 'snowman', emoji: '⛄', color: '#5A8FA8', name: '눈사람' },
  { id: 'santa', emoji: '🎅', color: '#B22C3B', name: '산타' },
  { id: 'unicorn', emoji: '🦄', color: '#B07FD1', name: '유니콘' },
  { id: 'dino', emoji: '🦖', color: '#5E9B4E', name: '공룡' },
  { id: 'octo', emoji: '🐙', color: '#C15A7A', name: '문어' },
  { id: 'snail', emoji: '🐌', color: '#9A8A4F', name: '달팽이' }
];

window.TEAM_COLORS = ['#A63A4A', '#1F4D3A', '#C9A227', '#3E6B8A'];
window.TEAM_SOFT = ['#FBEEF1', '#EAF3EE', '#FBF4DE', '#EAF1F7'];

/* TV 홈: 이름 위주로 짧게 (설명은 한 줄만) */
window.GAMES_META = [
  { id: 'song', emoji: '🎵', name: '노래 맞추기', desc: '전주 1초부터', color: '#A63A4A' },
  { id: 'zoom', emoji: '🔍', name: '초근접 사진', desc: '5%부터 확대', color: '#1F4D3A' },
  { id: 'telepathy', emoji: '🧠', name: '텔레파시', desc: '같은 답이면 성공', color: '#C9A227' },
  { id: 'chosung', emoji: '🔤', name: '초성 퀴즈', desc: '힌트는 하나씩', color: '#3E6B8A' },
  { id: 'stopwatch', emoji: '⏱️', name: '인간 스톱워치', desc: '10초를 세어요', color: '#7B2231' },
  { id: 'liar', emoji: '🕵️', name: '라이어 게임', desc: '다른 단어를 찾아라', color: '#2C6A50' },
  { id: 'drawing', emoji: '🎨', name: '그림 퀴즈', desc: '15초 안에 그려요', color: '#A63A4A' },
  { id: 'roulette', emoji: '🎁', name: '막판 뒤집기', desc: '룰렛 한 번', color: '#C9A227' }
];

/* ---------------- 텔레파시 ---------------- */
window.TELEPATHY_TEAM = [
  { q: '우리 가족이 가장 좋아하는 야식은?', choices: ['치킨', '피자', '떡볶이', '라면', '족발·보쌈', '햄버거'] },
  { q: '연말에 우리 가족이 가장 자주 보는 것은?', choices: ['영화', '드라마', '예능', '유튜브', '뉴스', '스포츠'] },
  { q: '우리 집 냉장고에 항상 있는 것은?', choices: ['우유', '계란', '김치', '라면', '아이스크림', '과일'] },
  { q: '우리 가족이 가장 자주 먹는 과일은?', choices: ['귤', '사과', '딸기', '포도', '바나나', '수박'] },
  { q: '우리 가족이 가장 좋아하는 계절은?', choices: ['봄', '여름', '가을', '겨울'] },
  { q: '잠들기 전 우리 가족이 가장 많이 하는 것은?', choices: ['핸드폰 보기', '책 읽기', '이야기하기', '음악 듣기', '영상 보기'] },
  { q: '우리 가족이 함께 가장 많이 하는 놀이는?', choices: ['보드게임', '카드게임', '모바일게임', 'TV게임', '운동', '산책'] },
  { q: '우리 가족 외식에서 가장 자주 나오는 메뉴는?', choices: ['한식', '중식', '일식', '양식', '분식', '치킨'] },
  { q: '우리 집에서 가장 좋아하는 간식은?', choices: ['과자', '빵', '초콜릿', '젤리', '아이스크림', '떡'] },
  { q: '우리 가족이 꼽는 최고의 여행지는?', choices: ['제주', '부산', '강릉', '일본', '동남아', '유럽'] },
  { q: '우리 집 거실에서 가장 자주 나는 소리는?', choices: ['TV 소리', '웃음', '잔소리', '노래', '게임 소리', '조용함'] },
  { q: '우리 가족이 가장 좋아하는 겨울 간식은?', choices: ['붕어빵', '호떡', '군밤', '고구마', '어묵', '따뜻한 코코아'] }
];

window.TELEPATHY_MAJORITY = [
  { q: '겨울 하면 가장 먼저 떠오르는 것은?', choices: ['붕어빵', '눈사람', '크리스마스', '귤', '목도리', '따뜻한 방'] },
  { q: '연말 파티에 꼭 있어야 하는 것은?', choices: ['케이크', '선물', '게임', '노래', '사진', '맛있는 음식'] },
  { q: '이 중 가장 무서운 것은?', choices: ['귀신', '벌레', '어둠', '높은 곳', '번개', '주사'] },
  { q: '지금 이 자리에서 가장 먹고 싶은 것은?', choices: ['치킨', '피자', '떡볶이', '아이스크림', '케이크', '과자'] },
  { q: '눈이 많이 오면 가장 먼저 하고 싶은 것은?', choices: ['눈사람 만들기', '눈싸움', '눈밭 걷기', '사진 찍기', '집에서 안 나가기', '눈 치우기'] },
  { q: '산타에게 가장 받고 싶은 선물은?', choices: ['게임기', '자전거', '책', '옷', '현금', '여행'] },
  { q: '노래방에 가면 첫 곡으로 부를 것 같은 것은?', choices: ['신나는 댄스곡', '슬픈 발라드', '트로트', '동요', '랩', '응원가'] },
  { q: '이 중에서 가장 오래 걸리는 것은?', choices: ['이불 밖으로 나오기', '숙제하기', '아침에 일어나기', '양치하기', '밥 먹기', '잠들기'] },
  { q: '이 중 가장 값이 비쌀 것 같은 것은?', choices: ['자전거', '스마트폰', '텔레비전', '커피 한 잔', '아이스크림', '책'] },
  { q: '우리 집에서 가장 싸우기 쉬운 주제는?', choices: ['TV 채널', '청소', '숙제', '메뉴 정하기', '핸드폰 시간', '잠자리'] },
  { q: '눈사람이 가장 아쉬워할 것은?', choices: ['여름', '햇빛', '따뜻한 방', '수영', '아이스크림', '해변'] },
  { q: '가족 여행에서 가장 먼저 하는 것은?', choices: ['사진 찍기', '맛집 찾기', '짐 풀기', '산책', '낮잠', '쇼핑'] }
];

/* ---------------- 초성 퀴즈 (초성은 정답의 첫 글자들에서 자동 계산해 검증함: tools/chosung.py) ---------------- */
window.CHOSUNG = [
  // c: 초성 / a: 정답 목록(첫 번째가 대표) / h: 힌트 / tier: kid(아주 쉬움)·all(쉬움)

  { c: 'ㅅㄱ', a: ['사과'], h: ['빨간색 과일이에요', '동글동글해요', '아삭아삭 소리가 나요'], tier: 'all' },
  { c: 'ㅂㄴㄴ', a: ['바나나'], h: ['노란색 과일이에요', '길쭉길쭉해요', '원숭이가 좋아해요'], tier: 'kid' },
  { c: 'ㅅㅂ', a: ['수박'], h: ['여름에 먹는 큰 과일이에요', '속이 빨간색이에요', '씨가 많아요'], tier: 'kid' },
  { c: 'ㄸㄱ', a: ['딸기'], h: ['빨간색 작은 과일이에요', '겉에 씨가 콕콕 박혀 있어요', '우유랑 먹으면 맛있어요'], tier: 'kid' },
  { c: 'ㅍㄷ', a: ['포도'], h: ['알갱이가 모여 있어요', '보라색이에요', '송이째 달려 있어요'], tier: 'kid' },
  { c: 'ㄱㄱ', a: ['감귤', '귤'], h: ['겨울에 먹는 과일이에요', '껍질을 벗겨 먹어요', '작고 동글동글해요'], tier: 'all' },
  { c: 'ㅂㅅㅇ', a: ['복숭아'], h: ['여름 과일이에요', '분홍색이에요', '겉에 솜털이 있어요'], tier: 'all' },
  { c: 'ㅊㅇ', a: ['참외'], h: ['노란색이에요', '여름 과일이에요', '아삭아삭해요'], tier: 'all' },
  { c: 'ㅊㄹ', a: ['체리'], h: ['빨간색 작고 동그란 과일이에요', '꼭지가 두 개 붙어 있어요', '케이크 위에 올려요'], tier: 'all' },
  { c: 'ㅇㅇㅅㅋㄹ', a: ['아이스크림'], h: ['차가운 간식이에요', '콘 위에 담겨 있어요', '여름에 먹어요'], tier: 'kid' },
  { c: 'ㅂㅇㅃ', a: ['붕어빵'], h: ['겨울 길거리 간식이에요', '팥이 들어 있어요', '물고기 모양이에요'], tier: 'kid' },
  { c: 'ㅍㅈ', a: ['피자'], h: ['둥글고 납작해요', '치즈가 쭉 늘어나요', '조각으로 잘라 먹어요'], tier: 'kid' },
  { c: 'ㅎㅂㄱ', a: ['햄버거'], h: ['빵 사이에 고기가 있어요', '손으로 잡고 먹어요', '감자튀김과 함께 먹어요'], tier: 'kid' },
  { c: 'ㄸㅂㅇ', a: ['떡볶이'], h: ['빨간 양념이에요', '길쭉한 떡이 들어 있어요', '매콤해요'], tier: 'kid' },
  { c: 'ㄱㅂ', a: ['김밥'], h: ['밥을 말아요', '김으로 싸요', '소풍 갈 때 먹어요'], tier: 'all' },
  { c: 'ㄹㅁ', a: ['라면'], h: ['면 요리예요', '뜨거운 물을 부어요', '3분이면 익어요'], tier: 'kid' },
  { c: 'ㄱㅈ', a: ['과자'], h: ['봉지에 들어 있어요', '바삭바삭해요', '간식으로 먹어요'], tier: 'kid' },
  { c: 'ㅊㅋㄹ', a: ['초콜릿'], h: ['달콤해요', '갈색이에요', '사탕처럼 녹여 먹어요'], tier: 'all' },
  { c: 'ㅅㅌ', a: ['사탕'], h: ['알록달록해요', '종이에 싸여 있어요', '입에 넣고 녹여요'], tier: 'kid' },
  { c: 'ㅋㅇㅋ', a: ['케이크'], h: ['생일에 먹어요', '촛불을 꽂아요', '크림이 발라져 있어요'], tier: 'all' },
  { c: 'ㅇㅇ', a: ['우유'], h: ['소가 줘요', '하얀색이에요', '아침에 마셔요'], tier: 'kid' },
  { c: 'ㅈㅅ', a: ['주스'], h: ['과일로 만들어요', '컵에 따라 마셔요', '시원해요'], tier: 'all' },
  { c: 'ㅍㅋ', a: ['팝콘'], h: ['옥수수로 만들어요', '영화 볼 때 먹어요', '펑펑 튀어요'], tier: 'all' },
  { c: 'ㅌㄲ', a: ['토끼'], h: ['귀가 아주 길어요', '당근을 좋아해요', '깡총깡총 뛰어요'], tier: 'kid' },
  { c: 'ㄱㅇㅇ', a: ['고양이'], h: ['야옹 하고 울어요', '쥐를 잡아요', '수염이 있어요'], tier: 'kid' },
  { c: 'ㄱㅇㅈ', a: ['강아지'], h: ['멍멍 짖어요', '꼬리를 흔들어요', '산책을 좋아해요'], tier: 'kid' },
  { c: 'ㅋㄲㄹ', a: ['코끼리'], h: ['코가 길어요', '몸집이 아주 커요', '귀가 넓적해요'], tier: 'kid' },
  { c: 'ㅎㄹㅇ', a: ['호랑이'], h: ['어흥 하고 울어요', '줄무늬가 있어요', '산속에서 살아요'], tier: 'kid' },
  { c: 'ㄱㄹ', a: ['기린'], h: ['목이 아주 길어요', '노란 몸에 갈색 무늬가 있어요', '높은 나뭇잎을 먹어요'], tier: 'all' },
  { c: 'ㅇㅅㅇ', a: ['원숭이'], h: ['바나나를 좋아해요', '나무를 잘 타요', '꼬리가 길어요'], tier: 'kid' },
  { c: 'ㅍㄱ', a: ['펭귄'], h: ['남극에 살아요', '걸음이 뒤뚱뒤뚱해요', '물속을 잘 헤엄쳐요'], tier: 'all' },
  { c: 'ㅅㅈ', a: ['사자'], h: ['갈기가 멋있어요', '힘이 아주 세요', '동물원에서 볼 수 있어요'], tier: 'all' },
  { c: 'ㄱㅂㅇ', a: ['거북이'], h: ['등딱지가 있어요', '걸음이 아주 느려요', '오래오래 살아요'], tier: 'kid' },
  { c: 'ㄱㄱㄹ', a: ['개구리'], h: ['개굴개굴 울어요', '연못에 살아요', '깡충깡충 뛰어요'], tier: 'kid' },
  { c: 'ㄷㄹㅈ', a: ['다람쥐'], h: ['도토리를 좋아해요', '꼬리가 복슬복슬해요', '나무를 잘 타요'], tier: 'all' },
  { c: 'ㅂㅇㄹ', a: ['병아리'], h: ['삐약삐약 울어요', '노란색이에요', '알에서 태어나요'], tier: 'kid' },
  { c: 'ㅇㅍ', a: ['연필'], h: ['글씨를 써요', '나무로 만들어요', '깎아서 써요'], tier: 'all' },
  { c: 'ㅈㅇㄱ', a: ['지우개'], h: ['연필로 쓴 글씨를 지워요', '네모난 고무예요', '필통에 들어 있어요'], tier: 'all' },
  { c: 'ㄱㅂ', a: ['가방'], h: ['학교에 들고 가요', '어깨에 메요', '책이 들어 있어요'], tier: 'kid' },
  { c: 'ㅊㅅ', a: ['책상'], h: ['앉아서 공부해요', '다리가 있어요', '교실에 있어요'], tier: 'all' },
  { c: 'ㅇㅈ', a: ['의자'], h: ['앉는 곳이에요', '다리가 네 개예요', '책상 앞에 있어요'], tier: 'kid' },
  { c: 'ㅊㅍ', a: ['칠판'], h: ['분필로 글씨를 써요', '교실 앞에 있어요', '색이 검어요'], tier: 'all' },
  { c: 'ㅇㅅ', a: ['우산'], h: ['비 올 때 써요', '펼쳐서 들어요', '손잡이가 있어요'], tier: 'kid' },
  { c: 'ㅅㅂ', a: ['신발'], h: ['발에 신어요', '두 개가 한 켤레예요', '밖에 나갈 때 신어요'], tier: 'kid' },
  { c: 'ㅁㅈ', a: ['모자'], h: ['머리에 써요', '햇빛을 가려 줘요', '겨울에 쓰면 따뜻해요'], tier: 'kid' },
  { c: 'ㅇㄱ', a: ['안경'], h: ['눈에 써요', '잘 보이게 해줘요', '렌즈가 들어 있어요'], tier: 'all' },
  { c: 'ㅌㄹㅂㅈ', a: ['텔레비전', '티비'], h: ['거실에 있어요', '리모컨으로 켜요', '드라마를 봐요'], tier: 'all' },
  { c: 'ㅎㄷㅍ', a: ['핸드폰'], h: ['전화를 걸 수 있어요', '주머니에 넣어 다녀요', '배터리를 충전해요'], tier: 'all' },
  { c: 'ㅈㅈㄱ', a: ['자전거'], h: ['바퀴가 두 개예요', '페달을 밟아요', '탈 때 헬멧을 써요'], tier: 'all' },
  { c: 'ㅅㄱ', a: ['시계'], h: ['시간을 알려줘요', '손목에 차기도 해요', '째깍째깍 소리가 나요'], tier: 'all' },
  { c: 'ㄷㅅㄱ', a: ['도서관'], h: ['책을 읽는 곳이에요', '조용히 해야 해요', '책을 빌려 와요'], tier: 'all' },
  { c: 'ㅇㄷㅈ', a: ['운동장'], h: ['학교에 있어요', '넓은 땅이에요', '뛰어놀 수 있어요'], tier: 'all' },
  { c: 'ㅂㄴ', a: ['비누'], h: ['손을 씻을 때 써요', '거품이 나요', '욕실에 있어요'], tier: 'all' },
  { c: 'ㅊㄱㄱ', a: ['축구공'], h: ['발로 차요', '골대에 넣어요', '동그랗고 검고 하얘요'], tier: 'kid' },
  { c: 'ㅈㄴㄱ', a: ['줄넘기'], h: ['줄을 돌려요', '그 줄을 뛰어넘어요', '운동장에서 해요'], tier: 'all' },
  { c: 'ㄱㄴ', a: ['그네'], h: ['앞뒤로 흔들려요', '놀이터에 있어요', '두 줄에 매달려 있어요'], tier: 'kid' },
  { c: 'ㅁㄲㄹㅌ', a: ['미끄럼틀'], h: ['놀이터에 있어요', '올라갔다가 내려와요', '쭉 미끄러져요'], tier: 'all' },
  { c: 'ㅁㅈㄱ', a: ['무지개'], h: ['비가 그친 뒤에 보여요', '일곱 가지 색이에요', '하늘에 떠요'], tier: 'kid' },
  { c: 'ㄴㅅㄹ', a: ['눈사람'], h: ['겨울에 눈으로 만들어요', '당근 코를 달아요', '햇빛에 녹아요'], tier: 'kid' },
  { c: 'ㅋㄹㅅㅁㅅ', a: ['크리스마스'], h: ['12월 25일이에요', '트리를 꾸며요', '선물을 주고받아요'], tier: 'kid' },
  { c: 'ㅅㅌ', a: ['산타', '산타클로스'], h: ['12월에 옵니다', '빨간 옷을 입어요', '선물을 나눠줘요'], tier: 'kid' },
  { c: 'ㅂㅎ', a: ['방학'], h: ['학교를 안 가요', '여름과 겨울에 있어요', '아이들이 기다려요'], tier: 'kid' },
];

/* ---------------- 라이어 단어 ---------------- */
window.LIAR_PAIRS = [
  { a: '떡볶이', b: '라면' },
  { a: '피자', b: '햄버거' },
  { a: '눈사람', b: '산타' },
  { a: '아이스크림', b: '빙수' },
  { a: '강아지', b: '고양이' },
  { a: '치킨', b: '삼겹살' },
  { a: '축구', b: '야구' },
  { a: '커피', b: '녹차' },
  { a: '학교', b: '학원' },
  { a: '겨울', b: '가을' },
  { a: '크리스마스', b: '새해' },
  { a: '붕어빵', b: '호떡' },
  { a: '놀이공원', b: '수족관' },
  { a: '핸드폰', b: '태블릿' },
  { a: '노래방', b: 'PC방' },
  { a: '김밥', b: '주먹밥' },
  { a: '자전거', b: '킥보드' },
  { a: '목도리', b: '장갑' },
  { a: '트리', b: '화환' },
  { a: '사탕', b: '초콜릿' },
  { a: '설날', b: '추석' },
  { a: '바다', b: '산' },
  { a: '고구마', b: '감자' }
];

/* ---------------- 그림 주제 ---------------- */
window.DRAW_PROMPTS = [
  '산타 할아버지', '눈사람', '루돌프', '크리스마스 트리', '선물 상자', '붕어빵',
  '강아지', '고양이', '자전거', '피자', '아이스크림', '축구공', '우산', '자동차'
];

/* ---------------- 초근접 사진 퀴즈 (img/zoom/*.jpg · 정답/허용답) ---------------- */
window.ZOOM_PUZZLES = [
  { id: 'apple', name: '사과', src: 'img/zoom/apple.jpg', answers: ['사과', 'apple'], focus: [50, 45] },
  { id: 'banana', name: '바나나', src: 'img/zoom/banana.jpg', answers: ['바나나', 'banana'], focus: [55, 35] },
  { id: 'strawberry', name: '딸기', src: 'img/zoom/strawberry.jpg', answers: ['딸기', 'strawberry'], focus: [50, 50] },
  { id: 'watermelon', name: '수박', src: 'img/zoom/watermelon.jpg', answers: ['수박', 'watermelon'], focus: [50, 40] },
  { id: 'pizza', name: '피자', src: 'img/zoom/pizza.jpg', answers: ['피자', 'pizza'], focus: [50, 50] },
  { id: 'hamburger', name: '햄버거', src: 'img/zoom/hamburger.jpg', answers: ['햄버거', '버거', 'hamburger'], focus: [50, 50] },
  { id: 'icecream', name: '아이스크림', src: 'img/zoom/icecream.jpg', answers: ['아이스크림', 'ice cream'], focus: [50, 40] },
  { id: 'dog', name: '강아지', src: 'img/zoom/dog.jpg', answers: ['강아지', '개', 'dog', 'puppy'], focus: [50, 45] },
  { id: 'cat', name: '고양이', src: 'img/zoom/cat.jpg', answers: ['고양이', 'cat'], focus: [60, 70] },
  { id: 'bicycle', name: '자전거', src: 'img/zoom/bicycle.jpg', answers: ['자전거', 'bicycle', 'bike'], focus: [45, 60] },
  { id: 'carrot', name: '당근', src: 'img/zoom/carrot.jpg', answers: ['당근', 'carrot'], focus: [50, 45] },
  { id: 'soccer', name: '축구공', src: 'img/zoom/soccer.jpg', answers: ['축구공', '축구', '공', 'soccer ball', 'football'], focus: [50, 50] }
];

/* ---------------- 노래 목록 ----------------
   yt: 유튜브 영상 ID (0:00 인트로부터 재생)
   era: 1990s · 2000s · 2010s · 2020s · pop · carol · kids
   from: 인트로가 무음/멘트인 곡은 곡이 시작하는 초 (기본 0)
   모두 실제 재생을 확인한 곡만 넣는다 (tools/yt_check.html 로 검증)
------------------------------------------------ */
window.SONGS = [
  // 2020년대 K-POP · 10대 인기곡
  { t: 'Hype Boy', a: 'NewJeans', era: '2020s', yt: '11cta61wi0g' },
  { t: 'Ditto', a: 'NewJeans', era: '2020s', yt: 'pSUydWEqKwE' },
  { t: 'OMG', a: 'NewJeans', era: '2020s', yt: '_ZAgIHmHLdc' },
  { t: 'Super Shy', a: 'NewJeans', era: '2020s', yt: 'ArmDp-zijuc' },
  { t: 'LOVE DIVE', a: 'IVE', era: '2020s', yt: 'Y8JFxS1HlDo' },
  { t: 'After LIKE', a: 'IVE', era: '2020s', yt: 'F0B7HDiY-10' },
  { t: 'I AM', a: 'IVE', era: '2020s', yt: '6ZUIwj3FgUY' },
  { t: '해야 (HEYA)', a: 'IVE', era: '2020s', yt: '07EzMbVH3QE' },
  { t: 'Supernova', a: 'aespa', era: '2020s', yt: 'phuiiNCxRMg' },
  { t: 'Next Level', a: 'aespa', era: '2020s', yt: '4TWR90KJl84' },
  { t: 'Whiplash', a: 'aespa', era: '2020s', yt: 'jWQx2f-CErU' },
  { t: 'UNFORGIVEN', a: 'LE SSERAFIM', era: '2020s', yt: 'UBURTj20HXI' },
  { t: 'ANTIFRAGILE', a: 'LE SSERAFIM', era: '2020s', yt: 'pyf8cbqyfPs' },
  { t: 'EASY', a: 'LE SSERAFIM', era: '2020s', yt: 'bNKXxwOQYB8' },
  { t: 'CRAZY', a: 'LE SSERAFIM', era: '2020s', yt: 'n6B5gQXlB-0' },
  { t: 'TOMBOY', a: '(여자)아이들', era: '2020s', yt: 'Jh4QFaPmdss' },
  { t: '퀸카 (Queencard)', a: '(여자)아이들', era: '2020s', yt: '7HDeem-JaSY' },
  { t: 'Magnetic', a: 'ILLIT', era: '2020s', yt: 'Vk5-c_v4gMU' },
  { t: '첫 만남은 계획대로 되지 않아', a: 'TWS', era: '2020s', yt: 'hVAc1Vf2ITU' },
  { t: 'Get A Guitar', a: 'RIIZE', era: '2020s', yt: 'iUw3LPM7OBU' },
  { t: 'Boom Boom Bass', a: 'RIIZE', era: '2020s', yt: '78lNnCitcBM' },
  { t: '고민중독 (T.B.H)', a: 'QWER', era: '2020s', yt: 'ImuWa3SJulY' },
  { t: 'Welcome to the Show', a: 'DAY6', era: '2020s', yt: 'RowlrvmyFEk' },
  { t: '에잇 (eight)', a: 'IU', era: '2020s', yt: 'TgOu00Mf3kI' },
  { t: 'Celebrity', a: 'IU', era: '2020s', yt: '0-q1KafFCLU' },
  { t: 'Love wins all', a: 'IU', era: '2020s', yt: 'JleoAppaxi0' },
  { t: 'Dynamite', a: '방탄소년단', era: '2020s', yt: 'gdZLi9oWNZg' },
  { t: 'Butter', a: '방탄소년단', era: '2020s', yt: 'WMweEpGlu_U' },
  { t: 'Seven (feat. Latto)', a: '정국', era: '2020s', yt: 'QU9c0053UAU' },
  { t: 'Standing Next to You', a: '정국', era: '2020s', yt: 'UNo0TG9LwwI' },
  { t: 'How You Like That', a: 'BLACKPINK', era: '2020s', yt: 'ioNng23DkIM' },
  { t: 'Pink Venom', a: 'BLACKPINK', era: '2020s', yt: 'gQlMMD8auMs' },
  { t: 'Shut Down', a: 'BLACKPINK', era: '2020s', yt: 'POe9SOEKotk' },
  { t: 'APT.', a: 'ROSÉ & Bruno Mars', era: '2020s', yt: 'ekr2nIex040' },
  { t: '꽃 (FLOWER)', a: 'JISOO', era: '2020s', yt: 'YudHcBIxlYw' },
  { t: '봄여름가을겨울 (Still Life)', a: 'BIGBANG', era: '2020s', yt: 'eN5mG_yMDiM' },
  { t: 'The Feels', a: 'TWICE', era: '2020s', yt: 'f5_wn8mexmM' },
  { t: '神메뉴 (God’s Menu)', a: 'Stray Kids', era: '2020s', yt: 'TQTlCHxyuu8' },
  { t: 'Chk Chk Boom', a: 'Stray Kids', era: '2020s', yt: '0P0aQreFs8w' },
  { t: 'Bite Me', a: 'ENHYPEN', era: '2020s', yt: 'wXFLzODIdUI' },
  { t: 'HOT', a: 'SEVENTEEN', era: '2020s', yt: 'gRnuFC4Ualw' },
  { t: 'Candy', a: 'NCT DREAM', era: '2020s', yt: 'zuoSn3ObMz4' },
  { t: 'Sticky', a: 'KISS OF LIFE', era: '2020s', yt: 'IajeQM00yfE' },
  { t: 'Love Lee', a: 'AKMU', era: '2020s', yt: 'EIz09kLzN9k' },
  { t: '소나기', a: 'ECLIPSE (선재 업고 튀어 OST)', era: '2020s', yt: 'fBB4MaBybyg' },
  { t: '입춘', a: '한로로', era: '2020s', yt: 'pNi9PjmbUrI' },
  { t: 'Sugar Rush Ride', a: 'TOMORROW X TOGETHER', era: '2020s', yt: 'P9tKTxbgdkk' },
  // 2010년대 가요
  { t: '강남스타일', a: '싸이', era: '2010s', yt: '9bZkp7q19f0' },
  { t: '벚꽃 엔딩', a: '버스커버스커', era: '2010s', yt: 'tXV7dfvSefo' },
  { t: '으르렁 (Growl)', a: 'EXO', era: '2010s', yt: 'I3dezFzsNss' },
  { t: 'TT', a: 'TWICE', era: '2010s', yt: 'ePpPVE-GGJw' },
  { t: '뱅뱅뱅 (BANG BANG BANG)', a: 'BIGBANG', era: '2010s', yt: '2ips2mM7Zqw' },
  { t: '좋은 날 (Good Day)', a: 'IU', era: '2010s', yt: 'jeqdYqsrsA0' },
  { t: '사랑을 했다 (LOVE SCENARIO)', a: 'iKON', era: '2010s', yt: 'vecSVX1QYbQ' },
  { t: '봄날 (Spring Day)', a: '방탄소년단', era: '2010s', yt: 'xEeFrLSkMm8' },
  { t: '아주 NICE', a: 'SEVENTEEN', era: '2010s', yt: 'J-wFp43XOrA' },
  { t: '예뻤어', a: 'DAY6', era: '2010s', yt: 'BS7tz2rAOSA' },
  { t: '한 페이지가 될 수 있게', a: 'DAY6', era: '2010s', yt: 'vnS_jn2uibs' },
  { t: '주저하는 연인들을 위해', a: '잔나비', era: '2010s', yt: 'GpQ222I1ULc' },
  { t: '빨간 맛 (Red Flavor)', a: 'Red Velvet', era: '2010s', yt: 'WyiIGEHQP8o' },
  { t: '뚜두뚜두 (DDU-DU DDU-DU)', a: 'BLACKPINK', era: '2010s', yt: 'IHNzOHi8sJs' },
  // 2000년대 가요
  { t: 'Gee', a: '소녀시대', era: '2000s', yt: 'U7mPqycQ0tQ' },
  { t: '거짓말 (LIES)', a: 'BIGBANG', era: '2000s', yt: '2Cv3phvP8Ro' },
  { t: '하루하루 (HARU HARU)', a: 'BIGBANG', era: '2000s', yt: '8OAQ6RuYFGE' },
  { t: '남자를 몰라', a: '버즈', era: '2000s', yt: 'lnoY6MxJGao' },
  { t: '내 사람', a: 'SG워너비', era: '2000s', yt: 'G5hbOrbfSRY' },
  { t: 'Tell Me', a: '원더걸스', era: '2000s', yt: '3vVHy0XoIN4' },
  { t: 'Nobody', a: '원더걸스', era: '2000s', yt: 'QZBn1e9pr2Q' },
  { t: '쏘리 쏘리 (SORRY, SORRY)', a: '슈퍼주니어', era: '2000s', yt: 'x6QA3m58DQw' },
  // 90년대 가요
  { t: '서른 즈음에', a: '김광석', era: '1990s', yt: 'L7lED8RtdAI' },
  { t: '난 알아요', a: '서태지와 아이들', era: '1990s', yt: 'OEDHEzs5kyk' },
  { t: '아주 오래된 연인들', a: '015B', era: '1990s', yt: 'S_S0jKvsP50' },
  { t: '그것만이 내 세상', a: '들국화', era: '1990s', yt: 'Kg3N7EnVRd0' },
  { t: '내 사랑 내 곁에', a: '김현식', era: '1990s', yt: 'iJ6ThgYyhSs' },
  // 레전드 팝송 (한국에서 유명한 곡)
  { t: 'Billie Jean', a: 'Michael Jackson', era: 'pop', yt: 'Zi_XLOBDo_Y' },
  { t: 'Beat It', a: 'Michael Jackson', era: 'pop', yt: 'oRdxUFDoQe0' },
  { t: 'Bohemian Rhapsody', a: 'Queen', era: 'pop', yt: 'fJ9rUzIMcZQ' },
  { t: 'We Are The Champions', a: 'Queen', era: 'pop', yt: '04854XqcfCY' },
  { t: 'Wonderwall', a: 'Oasis', era: 'pop', yt: 'bx1Bh8ZvH84' },
  { t: 'Don’t Look Back in Anger', a: 'Oasis', era: 'pop', yt: 'r8OipmKFDeM' },
  { t: 'All I Want for Christmas Is You', a: 'Mariah Carey', era: 'pop,carol', yt: 'yXQViqx6GMY' },
  { t: 'Last Christmas', a: 'Wham!', era: 'pop,carol', yt: 'E8gmARGvPlI' },
  { t: 'Take On Me', a: 'a-ha', era: 'pop', yt: 'djV11Xbc914' },
  { t: 'I Want It That Way', a: 'Backstreet Boys', era: 'pop', yt: '4fndeDfaWCg' },
  { t: '...Baby One More Time', a: 'Britney Spears', era: 'pop', yt: 'C-u5WLJ9Yk4' },
  { t: 'Dancing Queen', a: 'ABBA', era: 'pop', yt: 'xFrGuyw1V8s' },
  { t: 'Viva La Vida', a: 'Coldplay', era: 'pop', yt: 'dvgZkm1xWPE' },
  { t: 'Bad Romance', a: 'Lady Gaga', era: 'pop', yt: 'qrO4YZeyl0I' },
  { t: 'Shape of You', a: 'Ed Sheeran', era: 'pop', yt: 'JGwWNGJdvx8' },
  { t: 'Uptown Funk', a: 'Mark Ronson ft. Bruno Mars', era: 'pop', yt: 'OPf0YbXqDm0' },
  { t: 'Blinding Lights', a: 'The Weeknd', era: 'pop', yt: '4NRXx6U8ABQ' },
  { t: 'I Will Always Love You', a: 'Whitney Houston', era: 'pop', yt: '3JWTaaS7LdU' },
  { t: 'Rolling in the Deep', a: 'Adele', era: 'pop', yt: 'rYEDA3JcQqw' },
  { t: 'Never Gonna Give You Up', a: 'Rick Astley', era: 'pop', yt: 'dQw4w9WgXcQ' },
  // 크리스마스 캐럴
  { t: 'Jingle Bell Rock', a: 'Bobby Helms', era: 'carol', yt: 'ZnDmmiiFSUU' },
  { t: 'Rockin’ Around the Christmas Tree', a: 'Brenda Lee', era: 'carol', yt: 'TFsZy9t-qDc' },
  { t: 'Feliz Navidad', a: 'José Feliciano', era: 'carol', yt: 'N8NcQzMQN_U' },
  // 동요·OST
  { t: '아기상어', a: '핑크퐁', era: 'kids', yt: '761ae_KDg_Q' },
  { t: '곰 세 마리', a: '핑크퐁', era: 'kids', yt: 'L6_y2KvGNts' },
  { t: 'Let It Go', a: 'Idina Menzel (겨울왕국)', era: 'kids', yt: 'YVVTZgwYwVo' },
];

/* era: 쉼표로 여러 필터에 넣을 수 있다 (예: 'pop,carol') */
window.SONG_ERAS = [
  { id: 'all', label: '전체 섞어서' },
  { id: '2020s', label: '2020년대 K-POP · 10대' },
  { id: '2010s', label: '2010년대 가요' },
  { id: '2000s', label: '2000년대 가요' },
  { id: '1990s', label: '90년대 가요' },
  { id: 'pop', label: '레전드 팝송' },
  { id: 'carol', label: '크리스마스 캐럴' },
  { id: 'kids', label: '동요·OST' }
];
