<template>
  <div class="x-home" ref="homeRef">
    <!-- 水波纹保留，但改用视口固定背景模式：不抓取整页 DOM 纹理，图片多也不卡、封面正常显示 -->
    <HeroWater
      :hero="homeRef"
      :target="homePaintRef"
      background-only
      :ambient-interval-ms="6000"
    />
    <div class="x-home-paint" ref="homePaintRef">
    <div class="x-hero-bg" aria-hidden="true">
      <div class="x-blob x-blob-1"></div>
      <div class="x-blob x-blob-2"></div>
      <div class="x-grid-overlay"></div>
    </div>

    <!-- ===== 布局商店 ===== -->
    <section id="list" class="xidx-section xls-store" ref="listRef">
      <div class="x-section-head">
        <div class="x-section-label">布局商店</div>
        <h1 class="x-section-title">布局商店</h1>
        <p class="x-section-desc">
          主题布局 · .xly 布局包 · 网页直接下载
          <span class="xls-intro-meta">
            共 {{ layouts.length }} 个布局 · {{ authorCount }} 位作者
            <template v-if="updatedAt"> · 索引更新于 {{ updatedAt }}</template>
          </span>
        </p>
      </div>

      <div v-if="!index" class="xidx-empty">
        <p v-if="indexLoading">布局索引加载中…</p>
        <template v-else>
          <p>布局索引暂时无法获取，请稍后重试。</p>
          <button
            v-if="indexFailed"
            type="button"
            class="x-btn x-btn-glass"
            @click="retryIndex"
          >
            重试
          </button>
        </template>
      </div>

      <template v-else>
        <!-- 扩展商店首页 banner（home.yaml，仅保留布局条目） -->
        <div
          v-if="banners.length"
          class="xls-banners"
          @mouseenter="bannerPaused = true"
          @mouseleave="bannerPaused = false"
        >
          <div class="xls-banner-viewport">
            <div
              class="xls-banner-track"
              :style="{ transform: `translateX(-${bannerIndex * 100}%)` }"
            >
              <a
                v-for="(b, i) in banners"
                :key="b.item?.id || i"
                class="xls-banner"
                :href="`#layout-${b.item?.id || ''}`"
                @click="bannerIndex = i"
              >
                <img :src="b.image" :alt="b.title" loading="lazy" />
                <div class="xls-banner-overlay">
                  <span v-if="b.badge" class="xls-banner-badge">{{ b.badge }}</span>
                  <h3>{{ b.title }}</h3>
                  <p>{{ b.subtitle }}</p>
                </div>
              </a>
            </div>
          </div>
          <div v-if="banners.length > 1" class="xls-banner-dots">
            <button
              v-for="(b, i) in banners"
              :key="(b.item?.id || 'banner') + i"
              type="button"
              class="xls-banner-dot"
              :class="{ 'x-active': bannerIndex === i }"
              :aria-label="`切换到第 ${i + 1} 张横幅`"
              @click="bannerIndex = i"
            ></button>
          </div>
        </div>

        <div v-if="tags.length > 1" class="xidx-tabs" role="tablist">
          <button
            v-for="t in tags"
            :key="t.key"
            class="xidx-tab"
            :class="{ 'x-active': activeTag === t.key }"
            role="tab"
            :aria-selected="activeTag === t.key"
            @click="activeTag = t.key"
          >
            {{ t.label }}
            <span class="xidx-tab-count">{{ t.count }}</span>
          </button>
        </div>

        <!-- 扩展商店首页分区（home.yaml，仅布局分区） + 全部布局 -->
        <template v-for="section in visibleSections" :key="section.key">
          <div class="xls-section-head">
            <h3 class="xls-section-title">{{ section.title }}</h3>
            <p v-if="section.subtitle" class="xls-section-desc">{{ section.subtitle }}</p>
          </div>

          <div v-if="section.layouts.length" class="xls-grid">
            <article
              v-for="(l, i) in section.layouts"
              :key="l.id"
              :id="`layout-${l.id}`"
              class="x-glass-card xls-card"
              :style="{ '--i': i }"
              @mousemove="spotlightMove"
            >
              <a
                v-if="latestDownload(l)"
                class="xls-cover"
                :href="latestDownload(l).url"
                target="_blank"
                rel="noopener"
                :aria-label="`下载 ${l.name} .xly`"
              >
                <img
                  v-if="previewImage(l)"
                  :src="previewImage(l)"
                  :alt="l.name"
                  loading="lazy"
                  @error="($event.target as HTMLImageElement).style.display = 'none'"
                />
                <span v-else class="xls-cover-fallback">{{ layoutIcon(l) }}</span>
                <span class="xls-cover-badge">布局</span>
                <span class="xls-cover-version">{{ displayVersion(l.currentVersion) }}</span>
              </a>
              <div v-else class="xls-cover">
                <img
                  v-if="previewImage(l)"
                  :src="previewImage(l)"
                  :alt="l.name"
                  loading="lazy"
                />
                <span v-else class="xls-cover-fallback">{{ layoutIcon(l) }}</span>
                <span class="xls-cover-badge">布局</span>
                <span class="xls-cover-version">{{ displayVersion(l.currentVersion) }}</span>
              </div>
              <div class="xls-body">
                <div class="xls-title-line">
                  <h3 class="xls-name">{{ l.name }}</h3>
                  <span v-if="l.author" class="xls-author">@{{ l.author }}</span>
                </div>
                <p class="xls-desc">{{ l.description }}</p>
                <div class="xidx-card-meta">
                  <span v-if="latestDownload(l)">📦 {{ latestDownload(l).size ?? '.xly' }}</span>
                  <span v-if="l.appVersion">⬆️ 需要 {{ l.appVersion }}+</span>
                  <span v-if="l.requiresSchemes && l.requiresSchemes.length">🔗 需启用方案</span>
                </div>
                <div v-if="l.tags && l.tags.length" class="xidx-card-tags">
                  <span v-for="t in l.tags" :key="t" class="x-tag">{{ t }}</span>
                </div>
                <div class="xls-foot">
                  <a v-if="l.repo" :href="l.repo" target="_blank" rel="noopener" class="xidx-link">源码 →</a>
                  <a
                    v-if="latestDownload(l)"
                    :href="latestDownload(l).url"
                    target="_blank"
                    rel="noopener"
                    class="xidx-download-btn"
                  >下载 .xly</a>
                </div>
              </div>
            </article>
          </div>
          <div v-else class="xidx-empty">
            <p>该分类下暂时没有布局。</p>
          </div>
        </template>
      </template>
    </section>

    <!-- ===== 安装 ===== -->
    <section class="xidx-section" ref="installRef">
      <div class="x-section-head">
        <div class="x-section-label">安装布局</div>
        <h2 class="x-section-title">下载 .xly，导入即可使用</h2>
        <p class="x-section-desc">网页直接下载布局包，手机端在布局管理中导入并应用</p>
      </div>

      <div class="xidx-steps">
        <div class="x-glass-card xidx-step" style="--i: 0" @mousemove="spotlightMove">
          <span class="xidx-step-num">1</span>
          <div>
            <h4>下载 .xly 布局包</h4>
            <p>在上方卡片点击「下载 .xly」，保存布局包到手机；也可以在扩展商店 → 布局中直接下载</p>
          </div>
        </div>
        <div class="x-glass-card xidx-step" style="--i: 1" @mousemove="spotlightMove">
          <span class="xidx-step-num">2</span>
          <div>
            <h4>在布局管理中导入</h4>
            <p>打开设置 → 布局管理 → 右上角 ⋮ → 从文件导入布局，选择刚下载的 .xly 文件</p>
          </div>
        </div>
        <div class="x-glass-card xidx-step" style="--i: 2" @mousemove="spotlightMove">
          <span class="xidx-step-num">3</span>
          <div>
            <h4>应用布局</h4>
            <p>在布局管理列表中找到刚导入的布局，点击「应用」即可切换到新布局</p>
          </div>
        </div>
      </div>

      <div class="xidx-more">
        <a href="/features/keyboard-config-v2" class="x-btn x-btn-glass">键盘配置文档</a>
        <a href="/features/extension-store" class="x-btn x-btn-glass">扩展商店文档</a>
      </div>
    </section>

    <div class="x-footer-gap"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useImmersivePage, spotlightMove } from '../immersive'
import { useStoreIndex } from '../composables/storeIndex'
import HeroWater from './HeroWater.vue'

const homeRef = ref<HTMLElement | null>(null)
const homePaintRef = ref<HTMLElement | null>(null)

useImmersivePage()

const {
  index,
  loading: indexLoading,
  failed: indexFailed,
  retry: retryIndex
} = useStoreIndex('layoutIndex', '/layouts/index.yaml')
const { index: home } = useStoreIndex('storeHome', '/home.yaml')
const layouts = computed<any[]>(() => index.value?.layouts ?? [])
const updatedAt = computed(() => index.value?.updated_at ?? '')
const authorCount = computed(
  () => new Set(layouts.value.map((l) => l.author).filter(Boolean)).size
)

const layoutMap = computed(() => new Map(layouts.value.map((l) => [l.id, l])))

/** 扩展商店首页横幅：仅保留指向布局的条目 */
const banners = computed<any[]>(() =>
  (home.value?.banners ?? []).filter((b: any) => {
    const type = String(b?.item?.type ?? '').trim().toLowerCase()
    return !type || type === 'layout'
  })
)

const bannerIndex = ref(0)
const bannerPaused = ref(false)
let bannerTimer: number | undefined

watch(
  () => banners.value.length,
  () => {
    bannerIndex.value = 0
  }
)

/** 扩展商店首页分区：解析 home.yaml 的布局区块（items 引用布局索引，query 支持 tag/limit） */
const homeSections = computed(() => {
  const list: Array<{
    key: string
    title: string
    subtitle: string
    layouts: any[]
  }> = []
  for (const section of home.value?.sections ?? []) {
    const query = section?.query ?? null
    const type = String(section?.type || query?.type || '').trim().toLowerCase()
    if (type && type !== 'layout') continue
    let entries: any[] = []
    if (Array.isArray(section?.items) && section.items.length) {
      entries = section.items
        .map((id: string) => layoutMap.value.get(id))
        .filter(Boolean)
    } else if (query) {
      let all = layouts.value
      if (query.tag) all = all.filter((l) => (l.tags ?? []).includes(query.tag))
      if (query.limit && query.limit > 0) all = all.slice(0, query.limit)
      entries = all
    }
    if (!entries.length) continue
    list.push({
      key: `home-${section?.id || list.length}`,
      title: section?.title || '布局推荐',
      subtitle: section?.subtitle || '',
      layouts: entries,
    })
  }
  return list
})

const activeTag = ref('all')

/** 分类筛选：排除 xime_index 这类仅内部使用的英文技术 tag；「布局」是所有项共有的类型，不单列 */
const tags = computed(() => {
  const count = new Map<string, number>()
  for (const l of layouts.value) {
    for (const tag of l.tags ?? []) {
      if (tag === '布局' || /^[a-z0-9_]+$/.test(tag)) continue
      count.set(tag, (count.get(tag) ?? 0) + 1)
    }
  }
  const list = [{ key: 'all', label: '全部', count: layouts.value.length }]
  const sorted = [...count.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')
  )
  for (const [tag, n] of sorted) list.push({ key: tag, label: tag, count: n })
  return list
})

const filteredLayouts = computed(() =>
  activeTag.value === 'all'
    ? layouts.value
    : layouts.value.filter((l) => (l.tags ?? []).includes(activeTag.value))
)

/** 首页分区已展示的布局 id，全部布局区不再重复渲染 */
const homeListedIds = computed(
  () => new Set(homeSections.value.flatMap((s) => s.layouts.map((l: any) => l.id)))
)

const remainingLayouts = computed(() =>
  filteredLayouts.value.filter((l) => !homeListedIds.value.has(l.id))
)

/** 展示分区：全部标签时先首页推荐再补全其余布局；选中标签时只显示筛选结果 */
const visibleSections = computed(() => {
  if (activeTag.value !== 'all') {
    return [
      {
        key: 'filtered-layouts',
        title: activeTag.value,
        subtitle: `主题「${activeTag.value}」布局`,
        layouts: filteredLayouts.value,
      },
    ]
  }
  const list = [...homeSections.value]
  if (remainingLayouts.value.length) {
    list.push({
      key: 'all-layouts',
      title: '全部布局',
      subtitle: '更多主题布局，下载 .xly 后导入布局管理',
      layouts: remainingLayouts.value,
    })
  }
  return list
})

function layoutIcon(l: any): string {
  if (/五笔|wubi/i.test(l.name + l.id)) return '五'
  if (/数字/.test(l.name)) return '数'
  return l.name?.charAt(0) ?? '键'
}

function latestDownload(l: any) {
  const urls = l.versions?.[0]?.downloadUrl ?? []
  return urls.find((d: any) => /\.xly(\?|$)/i.test(d.url ?? '')) ?? urls[0]
}

function previewImage(l: any): string | null {
  return l?.cover || l?.screenshots?.[0] || null
}

/** 版本号展示：纯数字开头补 v 前缀，master / v1.0 等原样展示 */
function displayVersion(v?: string): string {
  if (!v) return '—'
  return /^\d/.test(v) ? `v${v}` : v
}

const listRef = ref<HTMLElement | null>(null)
const installRef = ref<HTMLElement | null>(null)
let sectionObserver: IntersectionObserver | null = null

onMounted(() => {
  sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('x-visible')
          sectionObserver?.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.05, rootMargin: '0px 0px -30px 0px' }
  )

  if (listRef.value) sectionObserver.observe(listRef.value)
  if (installRef.value) sectionObserver.observe(installRef.value)

  if (banners.value.length > 1) {
    bannerTimer = window.setInterval(() => {
      if (bannerPaused.value || banners.value.length < 2) return
      bannerIndex.value = (bannerIndex.value + 1) % banners.value.length
    }, 5000)
  }
})

onUnmounted(() => {
  sectionObserver?.disconnect()
  if (bannerTimer !== undefined) window.clearInterval(bannerTimer)
})
</script>

<style scoped>
.xls-store {
  padding-top: calc(var(--vp-nav-height, 64px) + 2.6rem);
}
.xls-intro-meta {
  display: block;
  margin-top: 0.5rem;
  font-size: 0.82rem;
  color: var(--x-text-2);
  opacity: 0.78;
}
.xls-banners {
  max-width: 760px;
  margin: 0 auto 2.2rem;
}
.xls-banner-viewport {
  overflow: hidden;
  border-radius: 18px;
  border: 1px solid var(--x-line);
  background: rgba(255, 255, 255, 0.04);
}
.xls-banner-track {
  display: flex;
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.xls-banner {
  position: relative;
  flex: 0 0 100%;
  display: block;
  aspect-ratio: 4 / 3;
  text-decoration: none;
  color: #fff;
  overflow: hidden;
}
.xls-banner img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.xls-banner-overlay {
  position: absolute;
  inset: auto 0 0 0;
  padding: 1.1rem 1.3rem 1.2rem;
  background: linear-gradient(180deg, transparent, rgba(4, 6, 14, 0.82));
}
.xls-banner-badge {
  display: inline-block;
  margin-bottom: 0.4rem;
  padding: 0.16rem 0.6rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba(168, 143, 240, 0.85);
  color: #fff;
}
.xls-banner-overlay h3 {
  margin: 0 0 0.2rem;
  font-size: clamp(1.2rem, 2vw, 1.6rem);
  font-weight: 800;
  color: #fff;
}
.xls-banner-overlay p {
  margin: 0;
  font-size: 0.86rem;
  color: rgba(255, 255, 255, 0.8);
}
.xls-banner-dots {
  display: flex;
  justify-content: center;
  gap: 0.4rem;
  margin-top: 0.7rem;
}
.xls-banner-dot {
  width: 7px;
  height: 7px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.24);
  cursor: pointer;
  transition: width 0.25s ease, background-color 0.25s ease;
}
.xls-banner-dot.x-active {
  width: 18px;
  background: var(--x-brand);
}
.xls-section-head {
  text-align: center;
  margin: 2rem 0 1rem;
}
.xls-section-head:first-of-type {
  margin-top: 0;
}
.xls-section-title {
  margin: 0 0 0.25rem;
  font-size: clamp(1.25rem, 1.1vw + 1rem, 1.65rem);
  font-weight: 800;
  color: var(--x-text-1);
}
.xls-section-desc {
  margin: 0;
  font-size: 0.9rem;
  color: var(--x-text-2);
}
.xls-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.1rem;
  max-width: 1180px;
  margin: 0 auto 2.6rem;
}
.xls-card {
  display: flex;
  flex-direction: column;
  /* 卡片数量多，去掉整卡 backdrop-filter 避免滚动时大量模糊合成造成卡顿 */
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  background: rgba(255, 255, 255, 0.055);
}
.xls-cover {
  position: relative;
  display: block;
  aspect-ratio: 5 / 4;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(168, 143, 240, 0.45), rgba(123, 95, 224, 0.3));
  border-bottom: 1px solid var(--x-line);
  text-decoration: none;
}
.xls-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.45s ease;
}
.xls-card:hover .xls-cover img {
  transform: scale(1.04);
}
.xls-cover-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2.6rem;
  font-weight: 800;
  color: #fff;
}
.xls-cover-badge,
.xls-cover-version {
  position: absolute;
  top: 12px;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  color: #fff;
  background: rgba(6, 7, 15, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.18);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}
.xls-cover-badge {
  left: 12px;
  background: rgba(123, 95, 224, 0.8);
  border-color: rgba(255, 255, 255, 0.22);
}
.xls-cover-version {
  right: 12px;
}
.xls-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1rem 1.15rem 1.1rem;
}
.xls-title-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.15rem 0.45rem;
  margin-bottom: 0.35rem;
}
.xls-name {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--x-text-1);
  line-height: 1.35;
}
.xls-author {
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--x-text-2);
  opacity: 0.85;
}
.xls-desc {
  margin: 0 0 0.65rem;
  font-size: 0.86rem;
  line-height: 1.65;
  color: var(--x-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.xls-body .xidx-card-meta {
  margin-bottom: 0.6rem;
}
.xls-body .xidx-card-tags {
  margin-bottom: 0.85rem;
}
.xls-foot {
  margin-top: auto;
  padding-top: 0.8rem;
  border-top: 1px solid var(--x-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.xls-foot .xidx-download-btn {
  margin-left: auto;
}
@media (max-width: 980px) {
  .xls-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .xls-grid {
    grid-template-columns: 1fr;
  }
}
</style>
