/** 낱말 카드 목록 (docs/04-word-cards-design.md 4장). */

export type CardCategory = 'animal' | 'vehicle' | 'food' | 'number';
export type CardChoice = CardCategory | 'all';

export interface WordCard {
  /** 낱말이 아니라 이 이름으로 구분한다 (탈것 "배"와 과일 "배"가 겹치지 않게). */
  readonly id: string;
  readonly word: string;
  /** 카드를 위아래로 밀면 낱말 아래에 나오는 영어. 숫자 카드에는 없다. */
  readonly english: string | null;
  /** 숫자 카드의 앞면에 사진 대신 크게 쓰는 숫자. 사진 카드는 null. */
  readonly numeral: string | null;
  readonly category: CardCategory;
}

export interface CategoryInfo {
  readonly id: CardCategory;
  readonly title: string;
  /** 선택 화면 타일에 사진을 보여 줄 카드. 사진이 없는 분야는 null. */
  readonly coverId: string | null;
}

export const CARD_CATEGORIES: readonly CategoryInfo[] = [
  { id: 'animal', title: '동물', coverId: 'dog' },
  { id: 'vehicle', title: '탈것', coverId: 'bus' },
  { id: 'food', title: '과일·채소', coverId: 'apple' },
  { id: 'number', title: '숫자', coverId: null },
];

/** 마지막 카드 다음 화면의 글 */
export const FINISH_TEXT = '다 봤어요!';

type CardRow = readonly [id: string, word: string, english: string];

const ANIMALS: readonly CardRow[] = [
  ['dog', '강아지', 'dog'],
  ['cat', '고양이', 'cat'],
  ['rabbit', '토끼', 'rabbit'],
  ['bear', '곰', 'bear'],
  ['lion', '사자', 'lion'],
  ['tiger', '호랑이', 'tiger'],
  ['elephant', '코끼리', 'elephant'],
  ['giraffe', '기린', 'giraffe'],
  ['monkey', '원숭이', 'monkey'],
  ['panda', '판다', 'panda'],
  ['pig', '돼지', 'pig'],
  ['cow', '소', 'cow'],
  ['horse', '말', 'horse'],
  ['sheep', '양', 'sheep'],
  ['chicken', '닭', 'chicken'],
  ['duck', '오리', 'duck'],
  ['penguin', '펭귄', 'penguin'],
  ['turtle', '거북이', 'turtle'],
  ['fish', '물고기', 'fish'],
  ['butterfly', '나비', 'butterfly'],
  ['fox', '여우', 'fox'],
  ['deer', '사슴', 'deer'],
  ['chipmunk', '다람쥐', 'chipmunk'],
  ['hedgehog', '고슴도치', 'hedgehog'],
  ['hamster', '햄스터', 'hamster'],
  ['hippo', '하마', 'hippo'],
  ['rhino', '코뿔소', 'rhino'],
  ['zebra', '얼룩말', 'zebra'],
  ['camel', '낙타', 'camel'],
  ['kangaroo', '캥거루', 'kangaroo'],
  ['koala', '코알라', 'koala'],
  ['goat', '염소', 'goat'],
  ['gorilla', '고릴라', 'gorilla'],
  ['crocodile', '악어', 'crocodile'],
  ['frog', '개구리', 'frog'],
  ['whale', '고래', 'whale'],
  ['dolphin', '돌고래', 'dolphin'],
  ['shark', '상어', 'shark'],
  ['octopus', '문어', 'octopus'],
  ['crab', '게', 'crab'],
  ['snail', '달팽이', 'snail'],
  ['bee', '벌', 'bee'],
  ['ladybug', '무당벌레', 'ladybug'],
  ['dragonfly', '잠자리', 'dragonfly'],
  ['eagle', '독수리', 'eagle'],
  ['owl', '부엉이', 'owl'],
  ['ostrich', '타조', 'ostrich'],
  ['parrot', '앵무새', 'parrot'],
  ['peacock', '공작', 'peacock'],
  ['chick', '병아리', 'chick'],
];

const VEHICLES: readonly CardRow[] = [
  ['car', '자동차', 'car'],
  ['bus', '버스', 'bus'],
  ['taxi', '택시', 'taxi'],
  ['truck', '트럭', 'truck'],
  ['fire-truck', '소방차', 'fire truck'],
  ['police-car', '경찰차', 'police car'],
  ['ambulance', '구급차', 'ambulance'],
  ['excavator', '굴착기', 'excavator'],
  ['train', '기차', 'train'],
  ['subway', '지하철', 'subway'],
  ['airplane', '비행기', 'airplane'],
  ['helicopter', '헬리콥터', 'helicopter'],
  ['ship', '배', 'ship'],
  ['bicycle', '자전거', 'bicycle'],
  ['motorcycle', '오토바이', 'motorcycle'],
  ['stroller', '유모차', 'stroller'],
  ['kick-scooter', '킥보드', 'kick scooter'],
  ['spaceship', '우주선', 'spaceship'],
  ['wheelchair', '휠체어', 'wheelchair'],
  ['garbage-truck', '쓰레기차', 'garbage truck'],
  ['dump-truck', '덤프트럭', 'dump truck'],
  ['mixer-truck', '레미콘', 'mixer truck'],
  ['bulldozer', '불도저', 'bulldozer'],
  ['forklift', '지게차', 'forklift'],
  ['crane', '크레인', 'crane'],
  ['road-roller', '로드롤러', 'road roller'],
  ['tractor', '트랙터', 'tractor'],
  ['combine', '콤바인', 'combine harvester'],
  ['tow-truck', '견인차', 'tow truck'],
  ['ladder-truck', '사다리차', 'ladder truck'],
  ['school-bus', '스쿨버스', 'school bus'],
  ['double-decker-bus', '이층버스', 'double decker bus'],
  ['camper-van', '캠핑카', 'camper van'],
  ['convertible', '오픈카', 'convertible'],
  ['race-car', '경주차', 'race car'],
  ['snowplow', '제설차', 'snowplow'],
  ['steam-train', '증기기관차', 'steam train'],
  ['tram', '트램', 'tram'],
  ['monorail', '모노레일', 'monorail'],
  ['cable-car', '케이블카', 'cable car'],
  ['carriage', '마차', 'carriage'],
  ['sailboat', '돛단배', 'sailboat'],
  ['canoe', '카누', 'canoe'],
  ['motorboat', '모터보트', 'motorboat'],
  ['submarine', '잠수함', 'submarine'],
  ['hot-air-balloon', '열기구', 'hot air balloon'],
  ['airship', '비행선', 'airship'],
  ['rocket', '로켓', 'rocket'],
  ['snowmobile', '스노모빌', 'snowmobile'],
  ['skateboard', '스케이트보드', 'skateboard'],
];

const FOODS: readonly CardRow[] = [
  ['apple', '사과', 'apple'],
  ['banana', '바나나', 'banana'],
  ['strawberry', '딸기', 'strawberry'],
  ['grape', '포도', 'grape'],
  ['watermelon', '수박', 'watermelon'],
  ['tangerine', '귤', 'tangerine'],
  ['peach', '복숭아', 'peach'],
  ['korean-melon', '참외', 'Korean melon'],
  ['tomato', '토마토', 'tomato'],
  ['carrot', '당근', 'carrot'],
  ['cucumber', '오이', 'cucumber'],
  ['potato', '감자', 'potato'],
  ['sweet-potato', '고구마', 'sweet potato'],
  ['onion', '양파', 'onion'],
  ['pumpkin', '호박', 'pumpkin'],
  ['corn', '옥수수', 'corn'],
  ['napa-cabbage', '배추', 'napa cabbage'],
  ['orange', '오렌지', 'orange'],
  ['lemon', '레몬', 'lemon'],
  ['kiwi', '키위', 'kiwi'],
  ['pineapple', '파인애플', 'pineapple'],
  ['mango', '망고', 'mango'],
  ['cherry', '체리', 'cherry'],
  ['blueberry', '블루베리', 'blueberry'],
  ['plum', '자두', 'plum'],
  ['persimmon', '감', 'persimmon'],
  ['melon', '멜론', 'melon'],
  ['coconut', '코코넛', 'coconut'],
  ['pomegranate', '석류', 'pomegranate'],
  ['fig', '무화과', 'fig'],
  ['apricot', '살구', 'apricot'],
  ['dragon-fruit', '용과', 'dragon fruit'],
  ['avocado', '아보카도', 'avocado'],
  ['raspberry', '산딸기', 'raspberry'],
  ['grapefruit', '자몽', 'grapefruit'],
  ['radish', '무', 'radish'],
  ['garlic', '마늘', 'garlic'],
  ['green-onion', '대파', 'green onion'],
  ['chili', '고추', 'chili pepper'],
  ['bell-pepper', '파프리카', 'bell pepper'],
  ['eggplant', '가지', 'eggplant'],
  ['lettuce', '상추', 'lettuce'],
  ['spinach', '시금치', 'spinach'],
  ['cabbage', '양배추', 'cabbage'],
  ['broccoli', '브로콜리', 'broccoli'],
  ['mushroom', '버섯', 'mushroom'],
  ['pea', '완두콩', 'pea'],
  ['bean-sprout', '콩나물', 'bean sprout'],
  ['zucchini', '애호박', 'zucchini'],
  ['ginger', '생강', 'ginger'],
];

const NUMBERS: ReadonlyArray<readonly [id: string, numeral: string, word: string]> = [
  ['one', '1', '일'],
  ['two', '2', '이'],
  ['three', '3', '삼'],
  ['four', '4', '사'],
  ['five', '5', '오'],
  ['six', '6', '육'],
  ['seven', '7', '칠'],
  ['eight', '8', '팔'],
  ['nine', '9', '구'],
  ['ten', '10', '십'],
];

function toCards(category: CardCategory, rows: readonly CardRow[]): readonly WordCard[] {
  return rows.map(([id, word, english]) => ({ id, word, english, category, numeral: null }));
}

export const WORD_CARDS: readonly WordCard[] = [
  ...toCards('animal', ANIMALS),
  ...toCards('vehicle', VEHICLES),
  ...toCards('food', FOODS),
  ...NUMBERS.map(([id, numeral, word]): WordCard => ({
    id,
    word,
    numeral,
    english: null,
    category: 'number',
  })),
];

/** 카드 화면이 Jua 글꼴로 그리는 모든 글자 (글꼴 미리 받기, 빠진 글자 검사용) */
export const CARD_FONT_TEXT = [
  ...WORD_CARDS.flatMap(({ word, english, numeral }) => [word, english ?? '', numeral ?? '']),
  FINISH_TEXT,
].join('');

/** 카드 사진의 주소 (정사각형 WebP). 출처는 credits.json에 있다. */
export function cardPhotoUrl(id: string): string {
  return `${import.meta.env.BASE_URL}cards/${id}.webp`;
}

export function cardsIn(choice: CardChoice): readonly WordCard[] {
  return choice === 'all' ? WORD_CARDS : WORD_CARDS.filter(({ category }) => category === choice);
}
