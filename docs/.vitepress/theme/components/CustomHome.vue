<template>
  <div class="x-home" ref="homeRef">
    <!--
      编码流键帽留在水面纹理之外：50 个持续浮动的半透明键帽如果一起被抓进 GPU 纹理，
      每次浮动都要重传整张快照，实测帧率会掉到十几帧。它们作为底层背景继续正常动画，
      透明的水面画布盖在上面，折射/辉光仍然作用于其上的全部真实前景。
    -->
    <div class="x-keys-layer" aria-hidden="true">
        <div class="x-keys" aria-hidden="true">
          <span
            v-for="k in keys"
            :key="k.id"
            class="x-key"
            :style="{
              left: k.left,
              width: k.w,
              height: k.size,
              fontSize: k.font,
              animationDuration: k.dur,
              animationDelay: k.delay,
              '--o': k.opacity,
              '--r0': k.r0,
              '--r1': k.r1,
              '--dx': k.dx
            }"
          >{{ k.label }}</span>
        </div>
    </div>
    <!-- 水波纹：默认把整棵 .x-home-paint 真实 DOM 交给 WebGL 折射，从首屏到 CTA 都随水波扭曲 -->
    <HeroWater :hero="homeRef" :target="homePaintRef" />
    <div class="x-home-paint" ref="homePaintRef">
    <!-- ===== Hero ===== -->
    <section class="x-hero" ref="heroRef">
      <div class="x-hero-bg" aria-hidden="true">
        <div class="x-blob x-blob-1"></div>
        <div class="x-blob x-blob-2"></div>
        <div class="x-blob x-blob-3"></div>
        <div class="x-grid-overlay"></div>
        <div class="x-pointer-glow"></div>
      </div>

      <div class="x-hero-inner">
        <!-- 左侧文字 -->
        <div class="x-hero-text">
          <div class="x-hero-badge">
            <span class="x-pulse-dot"></span>
            Android · 鸿蒙 · Windows · Linux · macOS 五端同源
          </div>
          <div class="x-hero-eyebrow">XIME IME</div>
          <h1 class="x-hero-title">
            <span class="x-title-shine">曦码输入法</span>
          </h1>
          <p class="x-hero-typing">
            支持<span class="x-type-word">{{ typed }}</span><span class="x-caret"></span>
          </p>
          <p class="x-hero-desc">
            一套 Rime 生态，五端同源：Android、鸿蒙、Windows（曦码·曜）、Linux（曦码·澈）与 macOS（曦码·逸）。
            五笔、拼音、自定义方案随心切换，本地优先，纯净无广告。
          </p>
          <div class="x-hero-actions">
            <button type="button" class="x-btn x-btn-primary" @click="openDownloads">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
              选择平台
            </button>
            <a href="/features/" class="x-btn x-btn-glass">功能文档</a>
            <a href="https://github.com/ximeiorg" class="x-btn x-btn-glass" target="_blank">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .3a12 12 0 00-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2 0 1.9 1.2 1.9 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2 0-.4-.5-1.6.2-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 016 0C17.3 5 18.3 5.3 18.3 5.3c.7 1.6.2 2.8.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0012 .3"/></svg>
              GitHub
            </a>
          </div>
        </div>

        <!-- 右侧：Android / Windows 预览自动切换 -->
        <div class="x-hero-phone" ref="phoneRef" @mousemove="onTilt" @mouseleave="resetTilt">
          <div class="x-phone-halo"></div>
          <div class="x-preview">
            <div class="x-preview-stage" :style="tiltStyle">
              <Transition name="xp-fade" mode="out-in">
              <div :key="preview" class="x-preview-slide">
              <div v-if="preview === 'android'" class="x-preview-phone">
                <img src="/hero-phone.webp" alt="Android 版曦码输入法界面" class="x-hero-shot" />
              </div>

              <div v-else-if="preview === 'windows'" class="x-preview-window">
                <div class="xp-titlebar">
                  <span class="xp-dot xp-dot-r"></span>
                  <span class="xp-dot xp-dot-y"></span>
                  <span class="xp-dot xp-dot-g"></span>
                  <span class="xp-title">曦码 · 桌面端（Windows / Linux）</span>
                </div>
                <div class="xp-body">
                  <PcCandidateBar />
                  <div class="xp-lines">
                    <div class="xp-line" style="width: 62%"></div>
                    <div class="xp-line" style="width: 84%"></div>
                    <div class="xp-line" style="width: 48%"></div>
                  </div>
                </div>
              </div>

              </div>
              </Transition>
            </div>
          </div>
        </div>
      </div>

      <div class="x-scroll-hint" aria-hidden="true"><span></span></div>
    </section>

    <!-- ===== 平台支持 ===== -->
    <section class="x-platforms" id="平台" ref="platformsRef">
      <div class="x-section-head">
        <div class="x-section-label">平台支持</div>
        <h2 class="x-section-title">一个品牌，五端同源</h2>
        <p class="x-section-desc">功能大部分通用，安装与设置按平台分开</p>
      </div>

      <div class="x-plat-grid">
        <a
          v-for="(p, i) in platforms"
          :key="i"
          :href="p.link"
          class="x-glass-card x-plat-card"
          :style="{ '--i': i }"
          @mousemove="onCardMove"
        >
          <div class="x-plat-head">
            <span class="x-plat-logo"><AppIcon :name="p.icon" /></span>
            <span class="x-plat-status" :class="p.statusClass">{{ p.status }}</span>
          </div>
          <h3>{{ p.name }}</h3>
          <p>{{ p.desc }}</p>
          <span class="x-plat-go">查看文档 →</span>
        </a>
      </div>
    </section>

    <!-- ===== 功能特色 ===== -->
    <section class="x-features" ref="featuresRef">
      <div class="x-section-head">
        <div class="x-section-label">功能特色</div>
        <h2 class="x-section-title">强大而简洁</h2>
        <p class="x-section-desc">Xime 为你带来流畅高效的输入体验</p>
      </div>

      <div class="x-features-grid">
        <div
          v-for="(f, i) in features"
          :key="i"
          class="x-glass-card x-feature-card"
          :style="{ '--i': i }"
          ref="featureCards"
          @mousemove="onCardMove"
        >
          <div class="x-feature-icon"><AppIcon :name="f.icon" /></div>
          <h3>{{ f.title }}</h3>
          <p>{{ f.details }}</p>
        </div>
      </div>
    </section>

    <!-- ===== 输入方案 ===== -->
    <section class="x-schemes" ref="schemesRef">
      <div class="x-section-head">
        <div class="x-section-label">输入方案</div>
        <h2 class="x-section-title">多种方案，自由选择</h2>
        <p class="x-section-desc">满足不同用户习惯的五笔与拼音输入方案</p>
      </div>

      <div class="x-schemes-grid">
        <div
          class="x-glass-card x-scheme-card"
          v-for="(s, i) in schemes"
          :key="i"
          :style="{ '--i': i }"
          @mousemove="onCardMove"
        >
          <div class="x-scheme-number">0{{ i + 1 }}</div>
          <div class="x-scheme-icon">{{ s.icon }}</div>
          <h3>{{ s.name }}</h3>
          <p>{{ s.desc }}</p>
          <div class="x-scheme-tags">
            <span v-for="tag in s.tags" :key="tag" class="x-tag">{{ tag }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ===== CTA ===== -->
    <section class="x-cta" ref="ctaRef">
      <div class="x-cta-card">
        <div class="x-cta-glow"></div>
        <h2 class="x-cta-title">选择你的平台开始</h2>
        <p class="x-cta-desc">Android 稳定可用；Windows 与 Linux 处于 Beta 预览；鸿蒙与 macOS 正在内测，暂未公开发布。</p>
        <div class="x-cta-actions">
          <a href="https://github.com/ximeiorg/Xime/releases" class="x-btn x-btn-primary" target="_blank">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
            下载 Android 版
          </a>
          <a href="https://github.com/ximeiorg/XimeYao/releases" class="x-btn x-btn-glass" target="_blank">Windows 预览版</a>
          <a href="https://github.com/ximeiorg/XimeChe/releases" class="x-btn x-btn-glass" target="_blank">Linux 版</a>
        </div>
        <p class="x-cta-sub">鸿蒙与 macOS 版正在内测，暂无安装包：<a href="/harmony/install">鸿蒙版</a> · <a href="/ximeyi/install">macOS 版</a>。不确定怎么装？看 <a href="/features/">功能文档</a>。</p>
      </div>
    </section>

    <!-- footer 间距 -->
    <div class="x-footer-gap"></div>
    </div>
    <!-- /.x-home-paint 整页可绘制子树结束；弹窗留在外面，保持 fixed 定位不受纹理布局影响 -->

    <!-- ===== 平台下载弹窗 ===== -->
    <Transition name="x-dl">
      <div v-if="dlOpen" class="x-dl-mask" @click="closeDownloads">
        <div
          ref="dlPanelRef"
          tabindex="-1"
          class="x-dl-panel"
          role="dialog"
          aria-modal="true"
          aria-label="选择平台下载"
          @click.stop
        >
          <div class="x-dl-head">
            <h3>选择平台</h3>
            <button type="button" class="x-dl-close" aria-label="关闭" @click="closeDownloads">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="x-dl-list">
            <div v-for="d in downloads" :key="d.name" class="x-dl-item">
              <span class="x-dl-logo" aria-hidden="true"><AppIcon :name="d.icon" /></span>
              <span class="x-dl-name">{{ d.name }}</span>
              <a
                v-for="l in d.links"
                :key="l.href"
                :href="l.href"
                target="_blank"
                rel="noopener"
                class="x-dl-btn"
              >{{ l.label }}</a>
              <span v-if="!d.links.length" class="x-dl-none">{{ d.note }}</span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import PcCandidateBar from './PcCandidateBar.vue'
import HeroWater from './HeroWater.vue'
import AppIcon from './AppIcon.vue'

const platforms = [
  {
    name: 'Android（曦码）',
    icon: 'android',
    status: '稳定版',
    statusClass: 'x-plat-status-ok',
    link: '/mobile/usage',
    desc: '触屏键盘、九键、手写、语音与剪贴板同步；安装 APK 后在系统中启用输入法即可。'
  },
  {
    name: '鸿蒙（HarmonyOS）',
    icon: 'harmony',
    status: '内测中',
    statusClass: 'x-plat-status-inner',
    link: '/harmony/install',
    desc: 'ArkTS + ArkUI 重写的鸿蒙输入法，五笔拼音混输、编码预上屏、语音与设备互联；暂未公开发布。'
  },
  {
    name: 'Windows（曦码·曜）',
    icon: 'windows',
    status: 'Beta 预览',
    statusClass: 'x-plat-status-beta',
    link: '/pc/usage',
    desc: 'Rust + TSF 桌面输入法，托盘与候选栏、= 前缀计算器；当前为预览版，请先备份数据。'
  },
  {
    name: 'Linux（曦码·澈）',
    icon: 'linux',
    status: 'Beta 预览',
    statusClass: 'x-plat-status-beta',
    link: '/ximeche/install',
    desc: 'KDE Plasma Wayland 原生输入法，不依赖 ibus / fcitx；提供 deb、rpm、Arch 与 tar.gz。'
  },
  {
    name: 'macOS（曦码·逸）',
    icon: 'macos',
    status: '内测中',
    statusClass: 'x-plat-status-inner',
    link: '/ximeyi/install',
    desc: 'Rust + InputMethodKit 的五笔输入法，自绘候选窗与面板，插件与剪贴板同步与桌面版同源；暂未公开发布。'
  }
]

// 「选择平台」弹窗：各平台的下载地址
const downloads = [
  {
    icon: 'android',
    name: 'Android（曦码）',
    links: [
      { label: 'GitHub 下载', href: 'https://github.com/ximeiorg/Xime/releases' },
      { label: 'GitCode 国内镜像', href: 'https://gitcode.com/ximeiorg/Xime/releases' }
    ],
    note: ''
  },
  { icon: 'harmony', name: '鸿蒙（HarmonyOS）', links: [], note: '内测中' },
  {
    icon: 'windows',
    name: 'Windows（曦码·曜）',
    links: [{ label: '下载', href: 'https://github.com/ximeiorg/XimeYao/releases' }],
    note: ''
  },
  {
    icon: 'linux',
    name: 'Linux（曦码·澈）',
    links: [{ label: '下载', href: 'https://github.com/ximeiorg/XimeChe/releases' }],
    note: ''
  },
  { icon: 'macos', name: 'macOS（曦码·逸）', links: [], note: '内测中' }
]

const dlOpen = ref(false)
const dlPanelRef = ref<HTMLElement | null>(null)
let dlLastFocus: HTMLElement | null = null

function openDownloads(): void {
  dlLastFocus = document.activeElement as HTMLElement | null
  dlOpen.value = true
}

function closeDownloads(): void {
  dlOpen.value = false
}

function onDlKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') closeDownloads()
}

watch(dlOpen, async (open) => {
  if (open) {
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onDlKeydown)
    await nextTick()
    dlPanelRef.value?.focus()
  } else {
    document.body.style.overflow = ''
    window.removeEventListener('keydown', onDlKeydown)
    dlLastFocus?.focus?.()
  }
})

const previewIds = ['android', 'windows'] as const
const preview = ref<(typeof previewIds)[number]>('android')
let previewTimer: ReturnType<typeof setInterval> | null = null

const features = [
  { icon: 'keyboard', title: '多方案输入', details: '内置五笔86、五笔拼音混输、全拼、T9 九宫格方案，扩展商店一键下载，支持无线导入自定义方案' },
  { icon: 'cpu', title: 'Rime 引擎', details: '基于中州韵（Rime）引擎构建，候选精准可靠，词库增量部署，方案与词典可与社区共用' },
  { icon: 'mic', title: '语音转文本', details: '内置离线流式识别模型，离线可用不吃字，还可安装 FunAsr、火山引擎等在线语音插件' },
  { icon: 'sparkles', title: 'AI 智能联想', details: 'Transformer 模型预测联想词，搭配 AI 回复、AI 写作、AI 翻译等插件' },
  { icon: 'smile', title: '表情与插件', details: 'Emoji 多标签页分类，颜文字、表情包等脚本插件无限扩展' },
  { icon: 'palette', title: '主题定制', details: '深色/浅色/跟随系统三种模式，多种键盘配色方案，支持导入自定义按键字体' },
  { icon: 'pen', title: '手写找字', details: '支持手写输入，手写反查五笔编码，按键下滑显示字根，边用边学拆字' },
  { icon: 'cloud', title: '云备份', details: 'WebDAV 一键备份方案、配置、自造词与插件设置，换机恢复一步到位' }
]

const schemes = [
  { icon: '五', name: '五笔 86', desc: '经典五笔输入方案，适用于大多数五笔用户', tags: ['标准', '普及最广'] },
  { icon: '9', name: '九键拼音', desc: 'T9 九宫格拼音输入，拇指友好，单手操作更轻松', tags: ['九宫格', '单手友好'] },
  { icon: '拼', name: '五笔拼音混输', desc: '五笔与拼音混合输入，无需切换输入模式', tags: ['混合', '新手友好'] },
  { icon: '拼', name: '自定义方案', desc: '支持导入自定义输入方案，无限扩展可能', tags: ['灵活', '可扩展'] }
]

// ---- 打字机轮播 ----
const words = ['五笔 86', '九键拼音', '五笔拼音混输', '自定义方案', '语音输入']
const typed = ref('')
let typeTimer: ReturnType<typeof setTimeout> | null = null

function typeLoop() {
  let wi = 0, ci = 0, deleting = false
  const step = () => {
    const w = words[wi]
    if (!deleting) {
      ci++
      typed.value = w.slice(0, ci)
      if (ci === w.length) {
        deleting = true
        typeTimer = setTimeout(step, 1800)
        return
      }
      typeTimer = setTimeout(step, 140)
    } else {
      ci--
      typed.value = w.slice(0, ci)
      if (ci === 0) {
        deleting = false
        wi = (wi + 1) % words.length
        typeTimer = setTimeout(step, 400)
        return
      }
      typeTimer = setTimeout(step, 60)
    }
  }
  step()
}

// ---- 编码流（客户端生成，避免 SSR 不一致） ----
interface FloatKey { id: number; label: string; left: string; w: string; size: string; font: string; dur: string; delay: string; opacity: string; r0: string; r1: string; dx: string }
const keys = ref<FloatKey[]>([])
/**
 * 48 个：字根 + 五笔键位字母 + 数字 + 品牌与输入法术语（曦/码/输/入/法、五笔、拼音、候选…）。
 * 混排后读起来像一段正在被敲出来的编码，术语类用宽键帽区分。
 */
const keyLabels = [
  '五', 'G', '八', 'F', '字', 'D', '根', 'S', 'Q', 'W', '拼', 'E', 'R', 'T', 'Y', '音', 'U', 'I',
  'O', '86', 'P', 'A', 'H', 'J', 'K', 'L', '曦', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '98', '码',
  '输', '五笔', '入', '拼音', '法', '候选', '上屏', '词库', '简码', '重码', '编码', '词组',
  '曦码输入法', '五笔拼音'
]

function genKeys(): FloatKey[] {
  // 手机上文字几乎占满整宽，右侧也会压字，所以整体打薄
  const narrow = typeof window !== 'undefined' && window.innerWidth < 768
  return keyLabels.map((label, i) => {
    const multi = label.length > 1
    // 用确定性低差异序列布点：每次刷新都是同一条稳定的"编码流"，不会随机糊在标题上
    const h1 = (i * 0.6180339887 + 0.13) % 1
    const h2 = (i * 0.7548776662 + 0.31) % 1
    const h3 = (i * 0.4142135624 + 0.17) % 1
    // 约 1/5 的键帽留在左侧远处当背景，其余集中在中间到右侧；长词不再随机压住主按钮
    const zone = i % 5 === 0 ? 0.07 + h1 * 0.25 : 0.35 + h1 * 0.61
    const leftPct = narrow ? 4 + h1 * 84 : zone * 100
    const damp = narrow ? 0.5 : zone < 0.34 ? 0.5 : 1
    // 尺寸收敛：单字 22–38px，词组 30–42px，避免个别大键帽抢走标题焦点
    const size = multi ? 30 + h2 * 12 : 22 + h2 * 16
    const width = size * (1 + (label.length - 1) * 0.42)
    const dur = 18 + h1 * 16
    return {
      id: i,
      label,
      left: `${leftPct.toFixed(2)}%`,
      w: `${width.toFixed(0)}px`,
      size: `${size.toFixed(0)}px`,
      font: `${(multi ? (width * 0.62) / label.length : size * 0.4).toFixed(0)}px`,
      // 每个键帽都向上偏左漂移，整体是一条斜向流动的编码河
      dx: `${(-40 - h2 * 120).toFixed(0)}px`,
      dur: `${dur.toFixed(1)}s`,
      delay: `${(-h3 * dur).toFixed(1)}s`,
      opacity: ((0.13 + h3 * 0.11) * damp).toFixed(2),
      r0: `${((h2 * 2 - 1) * 5).toFixed(0)}deg`,
      r1: `${((h3 * 2 - 1) * 8).toFixed(0)}deg`
    }
  })
}

// ---- 手机 3D 视差 ----
const tilt = reactive({ rx: 0, ry: 0 })
const tiltStyle = computed(() => ({
  transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
}))
function onTilt(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  tilt.ry = ((e.clientX - r.left) / r.width - 0.5) * 14
  tilt.rx = -((e.clientY - r.top) / r.height - 0.5) * 10
}
function resetTilt() {
  tilt.rx = 0
  tilt.ry = 0
}

// ---- 卡片鼠标追随光斑 ----
function onCardMove(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${e.clientX - r.left}px`)
  el.style.setProperty('--my', `${e.clientY - r.top}px`)
}

const featuresRef = ref<HTMLElement | null>(null)
const platformsRef = ref<HTMLElement | null>(null)
const schemesRef = ref<HTMLElement | null>(null)
const ctaRef = ref<HTMLElement | null>(null)
const featureCards = ref<HTMLElement[] | null>(null)

let sectionObserver: IntersectionObserver | null = null
let cardObserver: IntersectionObserver | null = null

// ---- Hero 背景：滚动视差 + 指针柔光 ----
const heroRef = ref<HTMLElement | null>(null)
/** 整个首页根节点：整页水面模式的高度 / 样式 / 指针事件宿主 */
const homeRef = ref<HTMLElement | null>(null)
/** 被水面抓取的真实 DOM 子树（首屏、平台、特色、方案、CTA 全在里面；键帽和水面画布在外面） */
const homePaintRef = ref<HTMLElement | null>(null)
let heroRaf = 0
let pointerRaf = 0
const pointerPos = { x: 0, y: 0 }

/** 系统开启「减少动态效果」时，视差与跟随光都关掉，只留静态层 */
function prefersReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function applyHeroScroll(): void {
  heroRaf = 0
  const el = heroRef.value
  if (!el) return
  // 只取 hero 可视范围内的位移，滚出首屏后不再更新，省一次布局读取
  const y = Math.min(window.scrollY, el.offsetHeight)
  // --sy / --x-hero-h 供键帽层与点阵读取；键帽层挂在 .x-home 根节点上，所以变量也写在根节点
  const root = homeRef.value ?? el
  root.style.setProperty('--sy', String(Math.round(y)))
  root.style.setProperty('--x-hero-h', `${el.offsetHeight}px`)
}

function onHeroScroll(): void {
  if (heroRaf) return
  heroRaf = requestAnimationFrame(applyHeroScroll)
}

function onHeroPointer(e: PointerEvent): void {
  const el = heroRef.value
  if (!el || e.pointerType === 'touch') return
  const r = el.getBoundingClientRect()
  pointerPos.x = e.clientX - r.left
  pointerPos.y = e.clientY - r.top
  if (pointerRaf) return
  pointerRaf = requestAnimationFrame(() => {
    pointerRaf = 0
    const node = heroRef.value
    if (!node) return
    node.style.setProperty('--px', `${pointerPos.x.toFixed(0)}px`)
    node.style.setProperty('--py', `${pointerPos.y.toFixed(0)}px`)
    node.style.setProperty('--pv', '1')
  })
}

function resetHeroPointer(): void {
  heroRef.value?.style.setProperty('--pv', '0')
}

function onScroll() {
  document.documentElement.classList.toggle('x-nav-scrolled', window.scrollY > 24)
  onHeroScroll()
}

onMounted(() => {
  document.documentElement.classList.add('x-home-view')
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  // 减少动态效果时连指针跟随一起关掉，避免「关了动效但还有光斑在跑」
  const hero = heroRef.value
  const pointerEnabled = !!hero && !prefersReduced()
  if (hero && pointerEnabled) {
    hero.addEventListener('pointermove', onHeroPointer, { passive: true })
    hero.addEventListener('pointerleave', resetHeroPointer, { passive: true })
  }

  keys.value = genKeys()
  typeLoop()
  previewTimer = setInterval(() => {
    const i = previewIds.indexOf(preview.value)
    preview.value = previewIds[(i + 1) % previewIds.length]
  }, 6200)

  sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('x-visible')
          sectionObserver?.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
  )

  if (platformsRef.value) sectionObserver.observe(platformsRef.value)
  if (featuresRef.value) sectionObserver.observe(featuresRef.value)
  if (schemesRef.value) sectionObserver.observe(schemesRef.value)
  if (ctaRef.value) sectionObserver.observe(ctaRef.value)

  cardObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('x-card-visible')
          cardObserver?.unobserve(entry.target)
        }
      })
    },
    { threshold: 0.1 }
  )

  document.querySelectorAll('.x-plat-card, .x-feature-card, .x-scheme-card').forEach((el) => {
    cardObserver?.observe(el)
  })
})

onUnmounted(() => {
  document.documentElement.classList.remove('x-home-view')
  document.documentElement.classList.remove('x-nav-scrolled')
  window.removeEventListener('scroll', onScroll)
  // 没绑定过时移除是空操作，不需要额外记状态
  heroRef.value?.removeEventListener('pointermove', onHeroPointer)
  heroRef.value?.removeEventListener('pointerleave', resetHeroPointer)
  if (heroRaf) cancelAnimationFrame(heroRaf)
  if (pointerRaf) cancelAnimationFrame(pointerRaf)
  if (typeTimer) clearTimeout(typeTimer)
  if (previewTimer) clearInterval(previewTimer)
  sectionObserver?.disconnect()
  cardObserver?.disconnect()
  // 弹窗开着时离开首页：收掉监听与滚动锁，避免 body 永远不可滚
  window.removeEventListener('keydown', onDlKeydown)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.x-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
}

.x-preview-stage {
  width: 100%;
  height: clamp(560px, 74vh, 800px);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s ease-out;
}

/* 手机样图是 673×1362 的竖图：按视口高度定尺寸，宽度自动跟比例，避免宽屏下顶破 hero。
   亮度略收、尺寸略缩小，让整块白色屏幕退后半步，不再压过左侧标题。 */
.x-preview-phone .x-hero-shot {
  height: clamp(520px, 68vh, 740px);
  width: auto;
  max-width: 100%;
  opacity: 0.98;
  filter:
    brightness(0.935) saturate(0.97)
    drop-shadow(0 30px 60px rgba(0, 0, 0, 0.5))
    drop-shadow(0 10px 30px rgba(143, 115, 226, 0.24));
  animation: xBob 6s ease-in-out infinite;
}

/* 桌面预览更接近手机的存在感：更宽的窗体、柔和的紫边光与更厚的内容区 */
.x-preview-window {
  width: min(100%, 580px);
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(168, 143, 240, 0.24);
  background: #17161d;
  box-shadow:
    0 38px 90px rgba(0, 0, 0, 0.58),
    0 0 70px rgba(143, 115, 226, 0.16),
    0 0 0 1px rgba(255, 255, 255, 0.04) inset;
  animation: xFadeUp 0.5s ease-out both;
}

.xp-titlebar {
  height: 38px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 15px;
  background: linear-gradient(180deg, #2d2a3a, #211f2c);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.xp-dot { width: 9px; height: 9px; border-radius: 50%; }
.xp-dot-r { background: #ff5f57; }
.xp-dot-y { background: #febc2e; }
.xp-dot-g { background: #28c840; }
.xp-title {
  margin-left: 6px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.68);
}

.xp-body {
  padding: 28px 26px;
  background:
    radial-gradient(120% 80% at 20% 0%, rgba(143, 115, 226, 0.22), transparent 60%),
    linear-gradient(180deg, #1c1b27, #15141d);
}

.xp-body :deep(.xcb-word) { font-size: 18px; }
.xp-body :deep(.xcb-num) { font-size: 14px; }
.xp-body :deep(.xcb-bar) { padding: 11px 18px; }
.xp-body :deep(.xcb-item) { padding: 7px 11px; }

.xp-lines {
  margin-top: 16px;
  padding: 14px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.06);
  display: grid;
  gap: 10px;
}
.xp-line {
  height: 7px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.13);
}
.xp-line-accent {
  background: linear-gradient(90deg, #a88ff0, #7b5fe0);
}

.x-preview-slide {
  width: 100%;
  display: flex;
  justify-content: center;
}

.xp-fade-enter-active,
.xp-fade-leave-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}
.xp-fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.xp-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (prefers-reduced-motion: reduce) {
  .xp-fade-enter-active,
  .xp-fade-leave-active {
    transition: none;
  }
}

@media (max-width: 960px) {
  .x-preview-stage { height: 500px; }
  .x-preview-phone .x-hero-shot { height: 470px; }
}
@media (max-width: 768px) {
  .x-preview-stage { height: 440px; }
  .x-preview-phone .x-hero-shot { height: 410px; }
}
</style>
