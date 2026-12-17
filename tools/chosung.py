#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""초성 퀴즈 데이터를 만들고 검증한다.

1) 아래 퀴즈 목록에서 각 정답의 초성을 계산해 data.js 에 넣을 JS 블록을 출력한다.
2) js/data.js 의 CHOSUNG 배열을 파싱해 초성과 정답이 모두 맞는지 전수 검사한다.

사용: python3 tools/chosung.py build > /tmp/chosung.js
      python3 tools/chosung.py check
"""
import re
import sys

CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
       'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']


def choseong(word):
    out = []
    for ch in word:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            out.append(CHO[(code - 0xAC00) // 588])
        elif ch == ' ':
            continue
        else:
            raise ValueError('한글이 아닌 글자: %r in %r' % (ch, word))
    return ''.join(out)


# (정답, [추가 정답], tier, [힌트3])
QUIZ = [
    ('눈사람', [], 'kid', ['겨울에 눈으로 만드는 사람', '당근 코를 달아요', '햇빛에 녹아요']),
    ('붕어빵', [], 'kid', ['겨울 길거리 간식', '팥이 들어 있어요', '붕어 모양이에요']),
    ('산타', ['산타클로스'], 'kid', ['12월에 옵니다', '빨간 옷을 입어요', '선물을 나눠줘요']),
    ('루돌프', [], 'kid', ['코가 빨개요', '썰매를 끌어요', '사슴 친구예요']),
    ('크리스마스', [], 'kid', ['12월 25일', '트리를 꾸며요', '선물을 주고받아요']),
    ('곰세마리', ['곰 세 마리'], 'kid', ['아이들이 부르는 동요', '가족이 셋', '뚱뚱해요']),
    ('토끼', [], 'kid', ['귀가 아주 길어요', '당근을 좋아해요', '깡총깡총 뛰어요']),
    ('호랑이', [], 'kid', ['어흥!', '줄무늬가 있어요', '산속의 왕']),
    ('무지개', [], 'kid', ['비가 그친 뒤에 보여요', '일곱 가지 색', '하늘에 떠요']),
    ('아이스크림', [], 'kid', ['차가운 간식', '콘에 담겨 있어요', '여름에 먹어요']),
    ('피카츄', [], 'kid', ['노란색이에요', '전기를 내뿜어요', '포켓몬이에요']),
    ('아기상어', [], 'kid', ['바다에 살아요', '동요로 유명해요', '상어 가족']),
    ('바나나', [], 'kid', ['노란색 과일', '원숭이가 좋아해요', '길쭉해요']),
    ('수박', [], 'kid', ['여름 과일', '빨간 속', '씨가 많아요']),
    ('코끼리', [], 'kid', ['코가 길어요', '아주 커요', '귀가 넓어요']),
    ('스파이더맨', [], 'kid', ['거미줄을 쏴요', '영화 주인공', '빨간 옷']),
    ('고양이', [], 'kid', ['야옹', '쥐를 잡아요', '수염이 있어요']),
    ('축구공', [], 'kid', ['발로 차요', '골대에 넣어요', '동그랗고 검고 하얘요']),
    ('김밥', [], 'all', ['밥을 말아요', '김으로 싸요', '소풍 갈 때 먹어요']),
    ('된장찌개', [], 'all', ['국이에요', '콩으로 만들어요', '밥과 함께 먹어요']),
    ('지도', [], 'all', ['길을 알려줘요', '종이로 만들어요', '여행할 때 봐요']),
    ('한강', [], 'all', ['서울에 있어요', '다리가 많아요', '자전거를 타요']),
    ('커피', [], 'all', ['아침에 마셔요', '카페인이 있어요', '검은색이에요']),
    ('핸드폰', [], 'all', ['항상 들고 다녀요', '문자를 보내요', '배터리가 필요해요']),
    ('자전거', [], 'all', ['바퀴가 두 개', '페달을 밟아요', '헬멧을 써요']),
    ('다이어트', [], 'all', ['살을 빼는 일', '연초에 결심해요', '운동과 식단']),
    ('이불', [], 'all', ['잘 때 덮어요', '겨울에 좋아요', '아침에 정리해요']),
    ('생일', [], 'all', ['축하받는 날', '케이크를 먹어요', '선물을 받아요']),
    ('모자', [], 'all', ['머리에 써요', '겨울에 좋아요', '귀마개와 함께']),
    ('텔레비전', ['티비'], 'all', ['거실에 있어요', '리모컨으로 켜요', '드라마를 봐요']),
    ('안경', [], 'all', ['눈에 써요', '잘 보이게 해줘요', '렌즈를 끼기도 해요']),
    ('자동차', [], 'all', ['바퀴가 네 개', '운전면허가 필요해요', '주차를 해야 해요']),
    ('우산', [], 'all', ['비 올 때 써요', '펼쳐서 들어요', '손잡이가 있어요']),
    ('사과', [], 'all', ['빨간 과일', '하루에 하나면 의사가 필요 없다고 해요', '동그랗고 단단해요']),
    ('주사', [], 'kid', ['병원에서 놀라요', '아파요', '바늘로 놓아요']),
    ('방학', [], 'kid', ['학교를 안 가요', '여름과 겨울에 있어요', '아이들이 기다려요']),
    ('로또', [], 'adult', ['번호 여섯 개', '1등이 꿈이에요', '복권이에요']),
    ('월급', [], 'adult', ['한 달에 한 번', '통장에 들어와요', '회사가 줘요']),
    ('회식', [], 'adult', ['회사 사람들과', '저녁에 모여요', '술을 마시기도 해요']),
    ('명절', [], 'adult', ['설과 추석', '가족이 모여요', '차례를 지내요']),
]

HEAD = """window.CHOSUNG = [
  // c: 초성 / a: 정답 목록(첫 번째가 대표) / h: 힌트 / tier: kid·all·adult
"""


def build():
    out = [HEAD]
    for answer, extra, tier, hints in QUIZ:
        c = choseong(answer)
        a = [answer] + extra
        a_js = ', '.join("'%s'" % x for x in a)
        h_js = ', '.join("'%s'" % x for x in hints)
        out.append("  { c: '%s', a: [%s], h: [%s], tier: '%s' }," % (c, a_js, h_js, tier))
    out.append('];')
    print('\n'.join(out))


def check():
    with open('js/data.js', encoding='utf-8') as f:
        src = f.read()
    block = re.search(r'window\.CHOSUNG = \[(.*?)\n\];', src, re.S)
    if not block:
        print('CHOSUNG 배열을 찾지 못했습니다'); return 1
    rows = re.findall(r"\{ c: '([^']*)', a: \[(.*?)\], h: \[(.*?)\], tier: '(\w+)' \}", block.group(1))
    if not rows:
        print('행을 파싱하지 못했습니다'); return 1
    bad = 0
    seen = set()
    notes = []
    for c, a_js, h_js, tier in rows:
        answers = re.findall(r"'([^']*)'", a_js)
        hints = re.findall(r"'([^']*)'", h_js)
        want = choseong(answers[0])
        problems = []
        if c != want:
            problems.append('초성 %s != %s' % (c, want))
        for alt in answers[1:]:
            if choseong(alt) != c:
                # 같은 뜻의 다른 표기(예: 산타/산타클로스)는 초성이 달라도 정답으로 인정한다.
                notes.append('%s 의 다른 표기 %r (초성 %s)' % (answers[0], alt, choseong(alt)))
        if not hints or len(hints) < 2:
            problems.append('힌트 부족')
        for h in hints:
            if answers[0] in h:
                problems.append('힌트에 정답 포함: %r' % h)
        if answers[0] in seen:
            problems.append('중복 정답')
        seen.add(answers[0])
        if problems:
            bad += 1
            print('✗ %-8s %s → %s' % (c, answers[0], '; '.join(problems)))
    for n in notes:
        print('ⓘ', n)
    print('검사 %d개 · 문제 %d개' % (len(rows), bad))
    return 1 if bad else 0


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'build'
    if cmd == 'build':
        build()
    else:
        sys.exit(check())
