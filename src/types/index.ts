export const ADMIN_EMAIL = 'nicetj87@gmail.com';

export type ProjectCategory =
  | '전체 리모델링'
  | '거실 인테리어'
  | '주방 인테리어'
  | '침실 인테리어'
  | '욕실 인테리어'
  | '현관 및 수납 인테리어';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  '전체 리모델링',
  '거실 인테리어',
  '주방 인테리어',
  '침실 인테리어',
  '욕실 인테리어',
  '현관 및 수납 인테리어',
];

export type ConsultType =
  | '아파트 전체 리모델링'
  | '부분 인테리어'
  | '주방 인테리어'
  | '욕실 인테리어'
  | '기타 상담';

export const CONSULT_TYPES: ConsultType[] = [
  '아파트 전체 리모델링',
  '부분 인테리어',
  '주방 인테리어',
  '욕실 인테리어',
  '기타 상담',
];

export type ReservationStatus = '예약 대기' | '예약 확정' | '예약 취소' | '예약 변경 요청';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  phone: string;
  region: string;
  apartmentName: string;
  apartmentSize: string;
  role: 'user';
  privacyAgreed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InteriorProject {
  id: string;
  title: string;
  category: ProjectCategory;
  region: string;
  apartmentName: string;
  areaSize: string;
  scope: string;
  description: string;
  coverImage: string;
  beforeImages: string[];
  afterImages: string[];
  galleryImages: string[];
  isVisible: boolean;
  sortOrder: number;
  isArchiveFallback?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  reservationCode: string;
  userId: string;
  isGuest: boolean;
  slotId: string;
  lookupHash: string;
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  region: string;
  apartmentName: string;
  apartmentSize: string;
  consultType: ConsultType;
  notes: string;
  status: ReservationStatus;
  adminMemo: string;
  consentAgreed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestStatusRecord {
  reservationCode: string;
  maskedName: string;
  date: string;
  time: string;
  consultType: string;
  region: string;
  status: ReservationStatus;
  updatedAt?: unknown;
}

export interface GuestRequestRecord {
  id: string;
  reservationCode: string;
  lookupHash: string;
  requestType: '예약 취소' | '예약 변경 요청';
  reason: string;
  processed: boolean;
  createdAt?: unknown;
}

export interface SiteSettings {
  companyName: string;
  brandEn: string;
  logoUrl: string;
  heroImageUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutTitle: string;
  aboutDescription: string;
  aboutImageUrl: string;
  phone: string;
  email: string;
  address: string;
  serviceArea: string;
  naverBlogUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  privacyPolicy: string;
  termsOfService: string;
  updatedAt?: unknown;
}

export interface BusinessHours {
  availableDays: number[];
  startTime: string;
  endTime: string;
  intervalMinutes: 30 | 60;
  holidays: string[];
  updatedAt?: unknown;
}

export const DEFAULT_PRIVACY_POLICY = [
  'RENO INTERIOR(레노 인테리어) 개인정보 처리 안내',
  '',
  '1. 수집 목적: 인테리어 상담 예약 접수, 방문 실측 및 견적 안내, 예약 상태 조회 및 회원 관리.',
  '2. 수집 항목: 성명, 연락처, 이메일(선택), 거주 지역, 아파트명 및 평형, 상담 희망 일시 및 요청 내용.',
  '3. 보유 기간: 상담 완료 및 목적 달성 시까지 보관 후 안전하게 파기하며, 회원은 마이페이지에서 정보를 수정할 수 있습니다.',
  '4. 동의 거부 권리: 개인정보 수집에 동의하지 않으실 수 있으나, 필수 항목 미동의 시 상담 예약이 제한됩니다.',
].join('\n');

export const DEFAULT_TERMS_OF_SERVICE = [
  'RENO INTERIOR(레노 인테리어) 홈페이지 이용 안내',
  '',
  '1. 상담 예약: 홈페이지 접수 직후 상태는 예약 대기이며, 담당자의 일정 확인 및 승인 후 예약 확정으로 변경됩니다.',
  '2. 중복 예약 방지: 동일한 날짜와 시간에는 중복 접수가 불가하며, 취소 시 해당 시간대가 다시 열립니다.',
  '3. 일정 변경 및 취소: 회원 마이페이지 또는 비회원 예약 조회 화면을 통해 변경 및 취소를 요청하실 수 있습니다.',
  '4. 영업 지역: 대구광역시 및 경상북도 전역 아파트 인테리어·리모델링 상담을 지원합니다.',
].join('\n');

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  companyName: '레노 인테리어',
  brandEn: 'RENO INTERIOR',
  logoUrl: '',
  heroImageUrl: '/src/assets/images/hero_reno_living_1796777138983.jpg',
  heroTitle: '공간을 바꾸는 일, 삶을 바꾸는 시작.',
  heroSubtitle: '당신의 취향과 라이프스타일을 담아 오래 머물고 싶은 공간을 완성합니다.',
  heroPrimaryCta: '무료 인테리어 상담 예약',
  heroSecondaryCta: '시공 사례 보기',
  aboutTitle: '공간을 보는 안목, 완성도를 만드는 디테일.',
  aboutDescription:
    '레노 인테리어는 공간의 아름다움뿐 아니라 실제 생활의 편리함까지 생각합니다.\n\n고객의 취향과 라이프스타일을 세심하게 분석하고, 디자인 기획부터 시공과 마감까지 완성도 높은 주거공간을 만들어 갑니다.',
  aboutImageUrl: '/src/assets/images/brand_atelier_detail_1796777140065.jpg',
  phone: '',
  email: '',
  address: '대구 및 경북 전역 출장 실측 및 상담 운영',
  serviceArea: '대구 및 경북',
  naverBlogUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  privacyPolicy: DEFAULT_PRIVACY_POLICY,
  termsOfService: DEFAULT_TERMS_OF_SERVICE,
};

export const DEFAULT_BUSINESS_HOURS: BusinessHours = {
  availableDays: [1, 2, 3, 4, 5, 6],
  startTime: '10:00',
  endTime: '19:00',
  intervalMinutes: 60,
  holidays: [],
};

export const CURATED_ARCHIVE_PROJECTS: InteriorProject[] = [
  {
    id: 'archive-suseong-45',
    title: '수성구 범어동 45평형 미니멀 우드·트래버틴 전체 리모델링',
    category: '전체 리모델링',
    region: '대구 수성구',
    apartmentName: '범어동 주거단지',
    areaSize: '45평형 (148㎡)',
    scope: '전체 철거, 단열·창호, 무몰딩 도배/마이크로시멘트, 원목 마루, 맞춤 제작 가구 및 조명 설계',
    description:
      '오래된 구축 아파트의 복잡한 동선과 과도한 몰딩을 비워내고, 천연 오크 원목과 호닝 트래버틴 석재의 질감만으로 깊이 있는 주거 분위기를 완성한 전체 리모델링 사례입니다. 주방과 다이닝, 거실의 시선을 하나로 연결하여 채광이 공간 깊숙이 스며들도록 설계했습니다.',
    coverImage: '/src/assets/images/project_full_remodel_1796777140743.jpg',
    beforeImages: ['/src/assets/images/brand_atelier_detail_1796777140065.jpg'],
    afterImages: [
      '/src/assets/images/project_full_remodel_1796777140743.jpg',
      '/src/assets/images/hero_reno_living_1796777138983.jpg',
    ],
    galleryImages: [
      '/src/assets/images/hero_reno_living_1796777138983.jpg',
      '/src/assets/images/brand_atelier_detail_1796777140065.jpg',
    ],
    isVisible: true,
    sortOrder: 1,
    isArchiveFallback: true,
  },
  {
    id: 'archive-dalseo-kitchen',
    title: '대구 달서구 38평형 대면형 아일랜드 주방 인테리어',
    category: '주방 인테리어',
    region: '대구 달서구',
    apartmentName: '상인동 주거단지',
    areaSize: '38평형 (125㎡)',
    scope: '대면형 아일랜드 구조 변경, 천연 석재 상판, 히든 팬트리 도어, 매립 후드 및 간접 조명',
    description:
      '폐쇄적이었던 기존 ㄱ자 주방 구조를 철거하고 거실과 마주 보는 대면형 아일랜드로 재구성했습니다. 손잡이를 숨긴 매트 아이보리 도어와 내추럴 오크 키큰장을 배치해 생활가전과 수납을 깔끔하게 감추었으며, 조리 동선의 효율성을 극대화했습니다.',
    coverImage: '/src/assets/images/project_kitchen_atelier_1796777141465.jpg',
    beforeImages: [],
    afterImages: ['/src/assets/images/project_kitchen_atelier_1796777141465.jpg'],
    galleryImages: ['/src/assets/images/brand_atelier_detail_1796777140065.jpg'],
    isVisible: true,
    sortOrder: 2,
    isArchiveFallback: true,
  },
  {
    id: 'archive-gyeongsan-bedroom',
    title: '경북 경산시 34평형 침실 및 파우더룸 통합 설계',
    category: '침실 인테리어',
    region: '경북 경산시',
    apartmentName: '중산동 주거단지',
    areaSize: '34평형 (112㎡)',
    scope: '맞춤 원목 헤드보드, 간접 선형 조명, 유리 슬라이딩 드레스룸 도어, 라임워시 벽면 마감',
    description:
      '하루의 피로를 내려놓는 침실 본연의 휴식에 집중한 프로젝트입니다. 눈부심이 없는 간접 라인 조명을 원목 헤드보드 상단에 매립하고, 드레스룸과 욕실로 이어지는 동선에 우드 프레임 글라스 도어를 적용해 개방감과 프라이버시를 동시에 확보했습니다.',
    coverImage: '/src/assets/images/project_bedroom_suite_1796777142074.jpg',
    beforeImages: [],
    afterImages: ['/src/assets/images/project_bedroom_suite_1796777142074.jpg'],
    galleryImages: ['/src/assets/images/hero_reno_living_1796777138983.jpg'],
    isVisible: true,
    sortOrder: 3,
    isArchiveFallback: true,
  },
  {
    id: 'archive-junggu-bath',
    title: '대구 중구 42평형 포세린 라임스톤 호텔식 욕실',
    category: '욕실 인테리어',
    region: '대구 중구',
    apartmentName: '남산동 주거단지',
    areaSize: '42평형 (138㎡)',
    scope: '600×1200 대형 포세린 타일 졸리컷 시공, 플로팅 원목 하부장, 매립 수전 및 간접 거울',
    description:
      '타일 메지 노출을 최소화한 대형 라임스톤 타일과 정교한 졸리컷 마감으로 호텔 스파와 같은 차분한 욕실 환경을 구현했습니다. 습기에 강한 방수 처리 천연 무늬목 하부장과 벽 매립형 수전으로 시각적 군더더기를 덜어냈습니다.',
    coverImage: '/src/assets/images/project_bathroom_spa_1796777142840.jpg',
    beforeImages: [],
    afterImages: ['/src/assets/images/project_bathroom_spa_1796777142840.jpg'],
    galleryImages: ['/src/assets/images/brand_atelier_detail_1796777140065.jpg'],
    isVisible: true,
    sortOrder: 4,
    isArchiveFallback: true,
  },
];
