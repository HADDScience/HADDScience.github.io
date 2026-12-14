import { omnisFetch } from "@/lib/omnis-fetch"
import { OMNIS_API_BASE as API } from "@/lib/site-env"

import { en } from "./en"
import { ko } from "./ko"
import { DEFAULT_LANG, type Lang } from "./index"
import type { NewsItem, Post, PostLocale, SiteContent } from "./types"

/**
 * 서버 전용 콘텐츠 로더.
 *
 * ★ 클라이언트 컴포넌트에서 임포트하지 말 것. 클라이언트에서 필요한 것(`localePath`,
 *   `AVAILABLE_LANGS`, 타입)은 `@/content` 에 있다.
 *
 * 기사는 Omnis 의 `/api/website/posts` 가 단일 출처다. 예전에는 `content/data/news/*.json`
 * 을 빌드 때 읽었는데(git 이 DB), 관리 화면이 Omnis 로 옮겨 가면서 저장소도 그쪽 DB 로
 * 갔다. 여기서는 30분 캐시로 읽고, 저장이 일어나면 Omnis 가 `/api/revalidate` 를 불러
 * 즉시 갈아 끼운다.
 */

/**
 * 기사 목록을 다시 받는 주기(초).
 *
 * 2026-09-23 까지 60초였다. 이 fetch 가 Omnis → Neon 을 부르는데, Neon 은 요청이 없으면
 * 5분 뒤 잠들고 깨어 있던 시간만큼 요금이 나온다(Launch 플랜, 월 기본료 없음). 60초면
 * 방문이 이어지는 내내 1분에 한 번 깨워 사실상 잠들지 못한다 — 그날 무료 한도(100
 * CU-시간)를 다 써서 Omnis 와 홈페이지가 함께 멈췄다(`mydocs/troubleshootings/
 * vercel-deploy-traps.md`).
 *
 * 저장 즉시 반영은 이 주기가 아니라 웹훅(`/api/revalidate` 가 `posts` 태그를 비운다)이
 * 맡으므로 주기를 늘려도 편집 결과가 늦게 뜨지 않는다. 이 주기가 실제로 쓰이는 것은
 * 웹훅이 실패했을 때의 안전망뿐이다 — 그때 늦어도 하루 안에는 맞춰진다.
 *
 * 2026-10-07 에 30분에서 하루로 늘렸다. 사람 방문은 하루 20~40쪽인데 Vercel 요청은 하루
 * 약 1.9만 건이다 — 나머지는 크롤러다. 크롤러가 수백 쪽을 돌 때마다 30분 지난 쪽은 전부
 * STALE 이라 다시 만들어졌고, 그때마다 함수 실행 · ISR 쓰기 · Omnis → Neon 깨우기가 따라왔다
 * (Hobby 의 ISR Writes · Active CPU 한도 100% 경고, Neon 과금).
 */
const POSTS_REVALIDATE_SECONDS = 24 * 60 * 60

/** 캐시 태그. `/api/revalidate` 가 이 이름으로 비운다. */
export const POSTS_TAG = "posts"

interface PostDto extends Omit<Post, "thumbnail" | "pinned"> {
  position: number
  pinned?: boolean
  thumbnail: string | null
  updatedAt: string
}

function fromDto(dto: PostDto): Post {
  return {
    id: dto.id,
    // 옛 응답에는 없다 — 그때는 전부 뉴스였다.
    category: dto.category === "library" ? "library" : "news",
    // 고정을 모르는 옛 Omnis 가 응답하면 없다. 그때는 고정되지 않은 것으로 본다 —
    // 사이트가 Omnis 보다 먼저 배포돼도 목록이 깨지지 않는다.
    pinned: dto.pinned === true,
    date: dto.date,
    sourceLang: dto.sourceLang,
    thumbnail: dto.thumbnail ?? "",
    externalHref: dto.externalHref,
    content: dto.content,
    ...(dto.deck ? { deck: dto.deck } : {}),
  }
}

/** `2026.11.21` → `20261121`. 형식이 다르면 빈 문자열 — 날짜를 모르는 글은 맨 뒤로 간다. */
function dateKey(date: string): string {
  const m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(date.trim())
  return m ? `${m[1]}${m[2].padStart(2, "0")}${m[3].padStart(2, "0")}` : ""
}

/**
 * 뉴스는 **게시 날짜 최신순**으로 세운다(2026-12-14).
 *
 * 그전에는 Omnis 가 내려 준 순서(`[pinned desc, position asc, id desc]`)를 그대로 그렸다.
 * `position` 은 「저장한 순서」라, 옛 글(2026.11.21)을 나중에 올리면 그보다 새 글(12.11)
 * 위에 앉았다. 사람이 날짜를 보고 읽는 목록이라 날짜를 기준으로 삼는다.
 *
 * - 고정 글은 지금처럼 맨 위. 고정 글이 여럿이면 그 안에서도 날짜순.
 * - 같은 날짜면 최근에 저장한 글(`updatedAt`)이 위.
 * - 하드:라이브러리는 바꾸지 않는다 — Omnis 순서(`position`) 그대로다.
 *   사람이 일부러 위로 올린 글이 있어서다(`mydocs/tech/content-storage.md`).
 *
 * 뉴스와 라이브러리를 섞은 배열의 앞뒤는 의미가 없다. 쓰는 곳마다 목록별로 거른다.
 */
function orderPosts(dtos: PostDto[]): PostDto[] {
  const news = dtos.filter((d) => d.category !== "library")
  const library = dtos.filter((d) => d.category === "library")
  news.sort(
    (a, b) =>
      Number(b.pinned === true) - Number(a.pinned === true) ||
      dateKey(b.date).localeCompare(dateKey(a.date)) ||
      (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")
  )
  return [...news, ...library]
}

/**
 * 목록 순서대로 기사 전체. 뉴스는 날짜 최신순(고정 글 먼저), 라이브러리는 Omnis 순서.
 *
 * Omnis 가 응답하지 않으면 빈 목록을 돌려준다. 뉴스 한 섹션 때문에 회사 홈페이지 전체가
 * 500 으로 죽는 것보다 뉴스가 잠시 비는 편이 낫다. 실패 응답은 캐시되지 않으므로
 * 다음 요청이 다시 시도한다. 빌드 때도 같다 — 기사 페이지는 요청 시점에 만들어진다.
 *
 * **답이 없는 것과 늦는 것을 구별해야 한다.** 이 호출은 빌드가 361쪽을 만드는 재료라,
 * 타임아웃이 없으면 한 건이 매달린 채 빌드 전체가 45분 한도까지 간다 — `omnisFetch` 가
 * 10초에 끊고 한 번 더 시도한다.
 */
export async function listPosts(): Promise<Post[]> {
  try {
    const res = await omnisFetch(`${API}/posts`, {
      next: { revalidate: POSTS_REVALIDATE_SECONDS, tags: [POSTS_TAG] },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const dtos = (await res.json()) as PostDto[]
    return orderPosts(dtos).map(fromDto)
  } catch (err) {
    console.error(`[content] 기사 목록을 받지 못했다 (${API}):`, err instanceof Error ? err.message : err)
    return []
  }
}

export async function getPost(id: string): Promise<Post | undefined> {
  return (await listPosts()).find((p) => p.id === id)
}

/** 뉴스 글만. 하드:라이브러리는 같은 표에 있지만 다른 화면이다. */
export async function listNews(): Promise<Post[]> {
  return (await listPosts()).filter((p) => p.category !== "library")
}

/** 하드:라이브러리 글만. */
export async function listLibrary(): Promise<Post[]> {
  return (await listPosts()).filter((p) => p.category === "library")
}

/** 해당 언어의 본문. 없으면 원본 언어로 대체한다(번역이 아직 없을 수 있다). */
export function getPostLocale(post: Post, lang: Lang): PostLocale | undefined {
  return post.content[lang] ?? post.content[post.sourceLang]
}

/** 사이트 안에 상세 페이지를 만들 수 있는가 — 본문 블록이 있어야 한다. */
export function hasArticle(post: Post, lang: Lang): boolean {
  return (getPostLocale(post, lang)?.blocks.length ?? 0) > 0
}

/**
 * 글의 원문 주소를 쓸 수 있는지 판정한다. 쓸 수 없으면 `null`.
 *
 * 2026-09-18 까지는 옮기지 않은 글을 아임웹 기본 주소(haddscience.imweb.me)로 보내는 다리가
 * 여기 있었다. 같은 날 글을 전부 옮겼고 아임웹은 해지했으므로 그 주소는 이제 없는 곳이다.
 * 남은 것은 **막는 일**이다 — 옛 원문 주소는 우리 도메인(`haddscience.com/news/?bmode=view&idx=…`)
 * 이나 아임웹을 가리키므로, 링크를 걸면 자기 사이트로 되돌아오거나 죽은 곳으로 보낸다.
 * 언론사 기사처럼 밖을 가리키는 주소만 그대로 쓴다.
 */
export function externalArticleHref(href: string): string | null {
  if (/^https?:\/\/(www\.)?haddscience\.com\//.test(href)) return null
  if (/^https?:\/\/[^/]*imweb\.me\//.test(href)) return null
  return href
}

/** Post → 목록 카드용 NewsItem. 라이브러리 글은 `/library/<id>` 로 보낸다. */
function toNewsItem(post: Post, lang: Lang): NewsItem {
  const locale = getPostLocale(post, lang)
  const article = hasArticle(post, lang)
  return {
    id: post.id,
    date: post.date,
    title: locale?.title ?? post.id,
    // 언어 전용 썸네일이 있으면 그것(영문 카드뉴스의 첫 장), 없으면 공통.
    image: locale?.thumbnail || post.thumbnail,
    summary: locale?.summary || undefined,
    hasArticle: article,
    pinned: post.pinned,
    // 본문이 있으면 사이트 안으로. 본문이 없는 글은 쓸 수 있는 원문 주소가 있을 때만 밖으로 보낸다.
    href:
      (article ? null : post.externalHref ? externalArticleHref(post.externalHref) : null) ??
      `/${post.category === "library" ? "library" : "news"}/${post.id}`,
  }
}

const dictionaries: Record<Lang, SiteContent> = { ko, en }

export async function getContent(lang: Lang): Promise<SiteContent> {
  const base = dictionaries[lang] ?? dictionaries[DEFAULT_LANG]
  const posts = await listPosts()
  const items = (category: Post["category"]) =>
    posts.filter((p) => (p.category === "library") === (category === "library")).map((p) => toNewsItem(p, lang))
  return {
    ...base,
    news: { ...base.news, items: items("news") },
    library: { ...base.library, items: items("library") },
  }
}

/**
 * 기사 상세의 이전/다음 글.
 *
 * 목록 순서는 최신순이므로 배열의 앞이 "다음(최신) 글", 뒤가 "이전 글"이다.
 * 본문이 없는 글은 상세 페이지가 없으므로 건너뛴다 — 넣으면 404 로 간다.
 */
export async function getArticleNeighbors(
  id: string,
  lang: Lang
): Promise<{ prev?: Post; next?: Post }> {
  const all = await listPosts()
  const self = all.find((p) => p.id === id)
  const sameList = all.filter((p) => (p.category === "library") === (self?.category === "library"))
  const articles = sameList.filter((p) => hasArticle(p, lang))
  const i = articles.findIndex((p) => p.id === id)
  if (i < 0) return {}
  return { next: articles[i - 1], prev: articles[i + 1] }
}
