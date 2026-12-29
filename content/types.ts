import type { RecruitPeriod } from "@/lib/career-deadline"

export type Lang = "ko" | "en"

export interface NavChild {
  label: string
  href: string
}

export interface NavItem {
  label: string
  href: string
  children?: NavChild[]
}

/**
 * 약관·처리방침처럼 법적 효력이 있는 문서 한 편.
 *
 * 본문을 마크다운 문자열 하나로 두지 않고 절(節)로 쪼갠 이유는, 조항을 고칠 때 어디를
 * 고쳤는지 diff 에 드러나게 하려는 것이다. 이 문서들은 "언제 무엇이 바뀌었는가"가
 * 내용만큼 중요하다.
 */
export interface LegalDoc {
  /** 이 판이 효력을 갖는 날. `YYYY-MM-DD`. */
  effectiveFrom: string
  intro: string
  sections: LegalSection[]
}

export interface LegalSection {
  title: string
  paragraphs?: string[]
  list?: string[]
  /** 수집 항목·위탁처럼 줄과 칸으로 읽는 편이 나은 절. */
  table?: { head: string[]; rows: string[][] }
}

export interface HeroSlide {
  eyebrow?: string
  title: string[]
  description: string[]
  cta?: { label: string; href: string }
  image?: string
}

export interface Feature {
  index: string
  title: string
  description: string
}

export interface Stat {
  value: string
  suffix?: string
  label: string
}

export interface ProductVariant {
  id: string
  name: string
  form: string
  image: string
  /** 있으면 이미지 alt 로 쓴다. 없으면 `${name} ${form}`. 라벨에 용량이 들어가는 제품처럼 둘이 다를 때 쓴다. */
  imageAlt?: string
  storage: string
  sampleRequest: boolean
  sampleNote: string
}

export interface ProductFamily {
  id: string
  name: string
  eyebrow: string
  tagline: string
  heading: string
  description: string
  regulatory: string
  href: string
  variants: ProductVariant[]
  /** 있으면 이 제품 페이지에서 `productsPage.faq` 대신 쓴다. */
  faq?: { q: string; a: string }[]
  /** 있으면 이 제품 페이지의 하단 CTA 제목·문장을 `home.ctaBand` 대신 쓴다. */
  ctaBand?: { title: string; description: string }
}

/**
 * 기사 본문 블록.
 *
 * 아임웹 시절 기사는 본문이 통째로 카드뉴스 이미지였다(텍스트 0자). 그래서 스크린리더도
 * 검색엔진도 내용을 읽지 못했다. 앞으로 쓰는 글은 text 블록을 본문으로 삼고, 이미지는
 * 보조로 붙인다.
 *
 * text 블록은 자동 번역 대상이고, image 블록은 언어별로 직접 넣는다 — 카드뉴스처럼
 * 이미지 안에 글자가 박히는 경우가 있어 공용으로 쓸 수 없기 때문이다.
 */
export type PostBlock =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "quote"; text: string; cite?: string }
  | { type: "image"; src: string; alt: string; caption?: string }
  /**
   * 바깥 링크 목록. 언론 보도처럼 카드뉴스 안에 URL 을 박는 대신 여기에 둔다 — 화면낭독기와 검색엔진이
   * 읽고, 실제로 눌린다. 제목은 번역되고 항목(언론사 이름·URL)은 그대로 둔다.
   */
  | { type: "links"; title: string; items: { label: string; href: string }[] }
  /**
   * 유튜브 영상. 주소가 아니라 11자 영상 ID 를 저장하고 임베드 주소는 화면이 만든다(`lib/youtube.ts`).
   * `start` 는 시작 위치(초). title 만 번역되고 ID·시작 위치는 원문 그대로 간다.
   */
  | { type: "video"; provider: "youtube"; id: string; start?: number; title?: string }

export interface PostLocale {
  title: string
  /** 목록 카드 · 검색 · OG 설명에 쓰는 한두 문장. */
  summary: string
  blocks: PostBlock[]
  /**
   * 이 언어 전용 썸네일. 카드뉴스처럼 그림 안에 글자가 있으면 언어마다 다르다.
   * 없으면 `Post.thumbnail`(언어 공통)을 쓴다.
   */
  thumbnail?: string
  /**
   * 이 번역이 만들어진 원문의 해시. 원문이 바뀌면 값이 달라지고, CI 의 번역 스크립트가
   * 그 차이를 보고 다시 번역한다. 원문 로케일에는 없다.
   */
  translatedFrom?: string
  /**
   * 사람이 직접 손댄 번역. 자동 번역이 덮어쓰지 않는다.
   * 관리자 페이지에서 원문이 아닌 언어를 편집하면 켜진다.
   */
  manual?: boolean
}

/**
 * 기사 한 건. `content/data/news/<id>.json` 한 파일이 이 모양이다.
 * 모든 언어를 한 파일에 담아 원문과 번역이 항상 같은 커밋에서 움직이게 한다.
 */
export interface Post {
  id: string
  /** 어느 목록의 글인가. 뉴스와 하드:라이브러리가 같은 표를 쓰고 화면만 갈린다. */
  category: "news" | "library"
  /**
   * 목록 맨 위에 고정한 글. 카드에 `ui.pinned` 배지와 강조 테두리가 붙는다.
   *
   * 순서를 옮기는 대신 상태를 따로 두는 이유: 그러면 고정을 풀었을 때 원래 자리로
   * 그대로 돌아간다. 목록 순서는 Omnis 가 고정 글을 앞에 두고 내려보낸다.
   */
  pinned: boolean
  /** 표시용 날짜 문자열. `2026.07.08` */
  date: string
  /** 번역 원본 언어. 번역 스크립트가 이 언어를 읽어 나머지를 채운다. */
  sourceLang: Lang
  /** 목록 카드 썸네일. 언어 공통이다. */
  thumbnail: string
  /** 본문을 아직 옮기지 않은 글은 아임웹 원문으로 보낸다. 옮기면 null 로 바꾼다. */
  externalHref: string | null
  content: Partial<Record<Lang, PostLocale>>
  /**
   * 카드뉴스 편집기로 만든 글이면 그 원본 덱. 본문 이미지 블록은 이 덱을 브라우저에서
   * 렌더한 결과물이고, 다시 편집할 때는 이미지가 아니라 이 덱을 연다.
   * 일반 글에는 없다.
   */
  deck?: CardDeck
}

/* ------------------------------------------------------------ 카드뉴스 */

/**
 * 카드뉴스 덱. 스킬 `hadd-cardnews` 의 deck.json 과 같은 모양이다 — 그쪽 렌더 스크립트
 * (`scripts/build_cardnews.py`)가 디자인의 원본이고, 웹 편집기는 그것을 브라우저에서
 * 그대로 그린다. 둘이 어긋나면 스크립트 쪽이 정답이다.
 *
 * 텍스트 안의 `<b>강조</b>` 만 마크업으로 살려 둔다(파란 볼드). 다른 마크업은 없다.
 */
export interface CardDeck {
  /** 표지 하단 핸들. `@haddscience` */
  handle: string
  cards: Card[]
}

/** 사진 박스의 종횡비. 정사각 캔버스 안에서 이 셋 밖의 비율은 쓰지 않는다. */
export type CardImageRatio = "16/9" | "16/10" | "4/3" | "1/1" | "3/4"

export interface CardImage {
  /** 사이트 경로. `/news/<id>/src-01.webp` */
  src: string
  /** 종횡비 박스. 레이아웃마다 기본값이 다르다. */
  ratio?: CardImageRatio
  /** 초점. CSS object-position 값. `center` · `top` · `50% 30%` */
  pos?: string
  /**
   * 상자 폭(카드 안쪽 폭 대비 %). 기본 100. 글이 길어 넘치면 사진을 작게 넣는다 —
   * 옛 카드뉴스가 그렇게 풀었다. 잘라내는 것보다 낫다.
   */
  width?: 100 | 80 | 65 | 50
}

export type CardStat = { value: string; unit?: string; label: string }
export type CardListItem = { title: string; desc?: string; emoji?: string }

/**
 * 카드 오른쪽 위 손그림 표시. 기사 페이지(HTML 카드)에서는 연필로 그리듯 한 번 그려지고,
 * 구운 PNG·편집기 미리보기에서는 다 그려진 정지 상태다. 제품 강조용 — 한 덱에 한두 장만.
 */
export type CardDoodleKind = "circle" | "arrow" | "star"

/**
 * 사진 속 한 곳을 짚는 낙서 하나. 좌표·크기는 카드(1080) 기준 %.
 * 동그라미는 상자에 맞춰 타원으로 늘어난다. 배열 순서대로 그려진다.
 */
export interface CardDoodleMark {
  kind: CardDoodleKind
  x: number
  y: number
  w: number
  h?: number
  /** 도(°). 화살표 방향을 돌릴 때. 화살표 기본 방향은 왼쪽 아래 → 오른쪽 위. */
  rotate?: number
}

/** 문자열이면 카드 오른쪽 위 기본 자리, 배열이면 정한 자리에 그린다. */
export type CardDoodle = CardDoodleKind | CardDoodleMark[]

export type Card = { doodle?: CardDoodle } & (
  | {
      type: "cover"
      title: string
      cta: string
      /** 비우면 덱의 handle 을 쓴다. */
      handle?: string
      /** 제목이 길면(특히 영문) 한 단 작게. */
      titleSize?: "sm"
    }
  | {
      type: "quote"
      badge: string
      quote: string
      attrib: string
      image?: CardImage
      /** 인용문이 길면 한 단 작게. */
      quoteSize?: "sm"
    }
  | {
      type: "chapter"
      layout: "standard"
      badge: string
      headline: string
      headlineSize?: "sm" | "lg"
      subtitle?: string
      image?: CardImage
      body: string
      footnote?: string
    }
  | {
      type: "chapter"
      layout: "image-top"
      badge: string
      headline: string
      subtitle?: string
      image?: CardImage
      body: string
      footnote?: string
    }
  | {
      type: "chapter"
      layout: "split"
      badge: string
      headline: string
      subtitle?: string
      image?: CardImage
      /** 상장·공문처럼 잘리면 안 되는 이미지는 contain. 기본 cover. */
      imageFit?: "cover" | "contain"
      body: string
      footnote?: string
    }
  | {
      type: "chapter"
      layout: "overlay"
      badge: string
      headline: string
      image?: CardImage
      body: string
      footnote?: string
    }
  | {
      type: "chapter"
      layout: "text"
      badge: string
      headline: string
      body: string
      footnote?: string
    }
  | {
      type: "chapter"
      layout: "stat"
      badge: string
      headline: string
      /** 1~3개. 하나면 크게, 여럿이면 나란히. */
      stats: CardStat[]
      body?: string
    }
  | {
      type: "chapter"
      layout: "list"
      badge: string
      headline: string
      marker: "number" | "bullet" | "emoji"
      items: CardListItem[]
    }
)

export type ChapterLayout = Extract<Card, { type: "chapter" }>["layout"]

/** 목록에서 쓰는 표시용 모델. Post 에서 언어 하나를 골라 만든다. */
export interface NewsItem {
  id: string
  date: string
  title: string
  image: string
  href: string
  /** 목록 카드에 보여줄 한두 문장. 없으면 제목만 나온다. */
  summary?: string
  /** 사이트 안에 상세 페이지가 있는가. 없으면 `href` 가 아임웹 원문을 가리킨다. */
  hasArticle: boolean
  /** 고정한 글. 카드가 강조되고 배지가 붙는다. */
  pinned: boolean
}

/**
 * 하드:라이브러리 항목. 2026-09-18 부터 뉴스와 같은 모양을 쓴다 — 아임웹에 있던 글 103건을
 * 옮겨 오면서 사진과 상세 페이지가 생겼고, 목록 카드·쪽나누기도 뉴스와 같은 것을 쓴다.
 */
export type LibraryItem = NewsItem

export interface TeamMember {
  role: string
  name: string
  specialty: string
  /** 소개 문단. 없으면 카드에 전문 분야까지만 보인다. */
  bio?: string
  /** haddscience.com/Team 의 인물 사진. scripts/fetch-team-photos.mjs 가 가져온다. */
  photo: string
}

export interface OfficeLocation {
  kind: string
  name: string
  address: string
  /**
   * 지도 검색어. 좌표가 아니라 질의문으로 두는 이유는 API 키 없이 쓰는
   * 임베드가 질의 기반이고, 주소가 바뀌면 이 문자열만 고치면 되기 때문이다.
   */
  mapQuery: string
}

/**
 * 채용 공고 한 건. 공고가 드물고(2026-11 기준 하나) 법적 문구가 섞이므로 Omnis 가 아니라
 * 코드에 둔다 — 고친 내용이 커밋과 리뷰를 거친다.
 *
 * 공고 문구의 근거는 그 공고의 신청 서류다. 서류에 없는 조건(급여 · 마감일 등)을 지어 넣지 않는다.
 */
export interface JobPosting extends RecruitPeriod {
  /** 주소에 쓰는 이름. `/career/<slug>` */
  slug: string
  title: string
  /** 목록 카드와 상세 머리말에 쓰는 한두 문장. */
  summary: string
  /** 목록 필터의 값. `career.fields` · `career.types` 의 value 중 하나. */
  field: string
  type: string
  /**
   * 모집 기간 표시. 마감 시각(`closesAt`)과 같은 날을 사람이 읽는 꼴로 적는다.
   * 마감된 공고는 목록에 남되 지원서를 받지 않는다 — 판단은 `lib/career-deadline.ts`.
   */
  periodLabel: string
  /**
   * 하는 일의 갈래. 상세에 목록으로 보이고, 지원서의 「관심 있는 일」 선택지가 된다.
   * value 는 지원서에 실려 가는 값이라 언어와 상관없이 같아야 한다.
   */
  tracks: { value: string; label: string }[]
  tags: string[]
  /** 상세 오른쪽 요약 카드. 순서대로 보인다. */
  facts: { label: string; value: string }[]
  /**
   * 일하게 될 곳 사진. 상세의 첫 절 다음에 캐러셀로 보인다. `src` 는 `public/` 기준 경로.
   * `fit: "contain"` 은 잘리면 안 되는 사진(비율이 4:3 이 아닌 원본을 그대로 쓰는 경우)에 쓴다.
   */
  photos?: { src: string; alt: string; caption: string; fit?: "cover" | "contain" }[]
  /** 첫 절 다음에 「하는 일」(tracks)이 들어가고, 나머지 절이 그 뒤에 온다. */
  sections: { title: string; paragraphs?: string[]; list?: string[] }[]
  /** 전형 단계. `detail` 은 날짜처럼 단계 아래에 작게 붙는 말. */
  steps: { label: string; detail?: string }[]
  notes: string[]
}

export interface SiteContent {
  meta: {
    lang: Lang
    title: string
    description: string
    /**
     * 검색 키워드. 구글은 `<meta keywords>` 를 무시하지만 네이버는 여전히 읽는다.
     * 여기 적는 말은 **화면 카피에도 실제로 있어야 한다** — 본문에 없는 단어를
     * 키워드에만 적어 두면 근거 없는 신호가 되고, 그 검색어로 잡히지도 않는다.
     */
    keywords: string[]
    /** OG 이미지 대체 텍스트. 이미지 자체는 `public/og/hadd-og.png`. */
    ogImageAlt: string
  }
  company: {
    nameKo: string
    nameEn: string
    slogan: string
    ceo: string
    businessNumber: string
    tel: string
    fax: string
    email: string
    ceoEmail: string
    workingTime: string
    locations: OfficeLocation[]
  }
  nav: NavItem[]
  navCta: string
  /** 컴포넌트 크롬 문자열 — 라벨, aria-label, 배지 등. */
  ui: {
    menu: string
    languageSelect: string
    languageNotReady: string
    pagination: string
    prevPage: string
    nextPage: string
    viewDetail: string
    storage: string
    intendedUse: string
    sampleAvailable: string
    sampleUnavailable: string
    /** 고정한 기사 카드의 배지. 한글·영문이 같은 말이다(브랜드 표기). */
    pinned: string
    mainLine: string
    fax: string
    inquirySubjectPrefix: string
  }
  legal: {
    breadcrumb: string
    effectiveLabel: string
    privacy: LegalDoc
    terms: LegalDoc
  }
  home: {
    heroSlides: HeroSlide[]
    stats: Stat[]
    productSection: { eyebrow: string; title: string; heading: string; cta: string }
    newsSection: { eyebrow: string; title: string; description: string; cta: string }
    aboutSection: { eyebrow: string; title: string; body: string[]; cta: string }
    /**
     * 랜딩 첫 화면의 고정 배경 위로 올라오는 패널들.
     * 히어로는 heroSlides[0] 을 그대로 쓰고, 아래 둘은 이 스테이지 전용 카피다.
     */
    stage: {
      vision: { eyebrow: string; title: string[]; body: string[] }
      lineup: { eyebrow: string; title: string; description: string }
      scrollHint: string
    }
    partners: { eyebrow: string; title: string; description: string }
    ctaBand: { tag: string; title: string; description: string; cta: string }
  }
  about: {
    pageTitle: string
    breadcrumb: string
    headline: string
    lead: string[]
    story: { title: string; body: string[] }
    whatWeDo: { title: string; items: Feature[] }
    team: { title: string; quote: string; cta: string }
    culture: { title: string; values: string[] }
    cta: { title: string; description: string; label: string }
  }
  team: {
    pageTitle: string
    breadcrumb: string
    headline: string[]
    intro: string[]
    members: TeamMember[]
  }
  location: {
    pageTitle: string
    breadcrumb: string
    headline: string
    mapNote: string
    directions: string
    /** 길찾기 링크로 내보낼 지도 서비스. 한국 사용자는 카카오·네이버를 더 많이 쓴다. */
    mapProviders: { id: "google" | "kakao" | "naver"; label: string }[]
  }
  products: ProductFamily[]
  productsPage: {
    pageTitle: string
    breadcrumb: string
    sampleCta: string
    inquiryCta: string
    imageNote: string
    faqTitle: string
    faq: { q: string; a: string }[]
  }
  news: {
    pageTitle: string
    breadcrumb: string
    headline: string
    description: string
    /** 기사 상세의 이전/다음 글 · 원문 링크 라벨 */
    prevPost: string
    nextPost: string
    backToList: string
    readOriginal: string
    items: NewsItem[]
  }
  library: {
    pageTitle: string
    breadcrumb: string
    headline: string
    disclaimer: string
    items: LibraryItem[]
  }
  contact: {
    pageTitle: string
    breadcrumb: string
    headline: string
    description: string
    form: {
      name: string
      namePlaceholder: string
      organization: string
      organizationPlaceholder: string
      email: string
      emailPlaceholder: string
      phone: string
      phonePlaceholder: string
      topic: string
      topicOptions: { value: string; label: string }[]
      message: string
      messagePlaceholder: string
      consent: string
      submit: string
      submitting: string
      successTitle: string
      successBody: string
      reset: string
      required: string
      invalidEmail: string
      tooLong: string
      /** 접수에 실패했을 때. 문의를 잃지 않도록 메일 되돌림을 함께 띄운다. */
      failTitle: string
      failBody: string
      failMailto: string
      rateLimited: string
    }
  }
  career: {
    pageTitle: string
    breadcrumb: string
    headline: string
    description: string
    list: {
      searchLabel: string
      searchPlaceholder: string
      fieldLabel: string
      typeLabel: string
      all: string
      /** `{n}` 자리에 공고 수가 들어간다. */
      count: string
      empty: string
      reset: string
      open: string
      closed: string
    }
    fields: { value: string; label: string }[]
    types: { value: string; label: string }[]
    detail: {
      summaryTitle: string
      photosTitle: string
      /** 사진 캐러셀의 버튼 · 점 · 위치 안내. `{n}` · `{total}` 자리에 숫자가 들어간다. */
      carousel: { label: string; prev: string; next: string; goTo: string; position: string }
      tracksTitle: string
      tracksNote: string
      periodTitle: string
      /** 카운트다운 앞말과 단위. `마감까지` + `{d}일 {h}시간 {m}분 {s}초` */
      countdownLabel: string
      units: { days: string; hours: string; minutes: string; seconds: string }
      stepsTitle: string
      notesTitle: string
      applyCta: string
      backToList: string
      closedNotice: string
    }
    form: {
      title: string
      description: string
      name: string
      department: string
      departmentPlaceholder: string
      studentId: string
      studentIdPlaceholder: string
      grade: string
      gradeOptions: { value: string; label: string }[]
      gradePlaceholder: string
      graduation: string
      graduationPlaceholder: string
      phone: string
      phonePlaceholder: string
      email: string
      emailPlaceholder: string
      resume: string
      resumeHint: string
      portfolio: string
      portfolioHint: string
      portfolioFile: string
      portfolioUrl: string
      portfolioUrlPlaceholder: string
      motivation: string
      motivationPlaceholder: string
      interests: string
      interestsHint: string
      /** `{n}` · `{max}` 자리에 글자 수가 들어간다. */
      charCount: string
      consentTitle: string
      consentTable: { head: string[]; rows: string[][] }
      consentRefusal: string
      /**
       * 지원자가 본 동의 안내의 판. 옴니스에 지원서와 함께 저장된다(계약 2절 `consentVersion`).
       * 위 동의 안내 문구를 고치면 이 값도 바꾼다.
       */
      consentVersion: string
      consent: string
      submit: string
      submitting: string
      successTitle: string
      successBody: string
      required: string
      invalidEmail: string
      invalidPhone: string
      invalidStudentId: string
      invalidUrl: string
      notPdf: string
      tooLarge: string
      /** 포트폴리오는 상한이 다르다(30MB). */
      portfolioTooLarge: string
      tooLong: string
      failTitle: string
      failBody: string
      /**
       * 메일 되돌림에서는 지원자가 이력서를 직접 붙여야 한다. 제출 버튼 옆과 되돌림 화면에 굵게 보인다.
       * 접수 경로가 생겨 메일 되돌림이 예외가 되면 문구를 바꾼다.
       */
      attachNotice: string
      /** 파일을 올리는 동안 보이는 제목 · 안내 */
      uploadingTitle: string
      uploadingHint: string
      /** 완료 화면의 「접수 번호」 */
      receiptLabel: string
      /** 완료 화면 — 옴니스가 접수 확인 메일을 보냈다는 안내(접수 번호가 있을 때만) */
      receiptMail: string
      failMailto: string
      rateLimited: string
      reset: string
      mailSubjectPrefix: string
      mailAttachNote: string
    }
    jobs: JobPosting[]
  }
  footer: {
    tagline: string
    columns: { title: string; links: NavChild[] }[]
    legal: string[]
    copyright: string
    terms: string
    privacy: string
  }
}
