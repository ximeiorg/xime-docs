<template>
  <canvas ref="canvasRef" class="x-water-canvas"></canvas>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import {
  createHeroWater,
  supportsDrawableSurface,
  type HeroWater
} from '../composables/heroWater'

const props = defineProps<{
  hero: HTMLElement | null
  target: HTMLElement | null
  /** 仅作为视口固定背景水面（不做整页 DOM 纹理抓取）：适合图片/卡片多的长列表页 */
  backgroundOnly?: boolean
  /** 是否自动落下环境水滴，默认 true */
  ambient?: boolean
  /** 环境水滴间隔（毫秒），长列表页可调大降低空闲 GPU 占用 */
  ambientIntervalMs?: number
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let water: HeroWater | null = null

interface ActiveSurface {
  canvas: HTMLCanvasElement
  hero: HTMLElement
  target: HTMLElement
  prevHeight: string
}
/** 真实 DOM 抓取折射模式：整页 .x-home-paint 被搬进 canvas 作为纹理源 */
let active: ActiveSurface | null = null
/** 兜底模式：视口固定的深色水面背景，作用域是整个 .x-home */
let overlayActive = false
let overlayHome: HTMLElement | null = null
let overlayHero: HTMLElement | null = null

function restoreOverlay(): void {
  if (!overlayActive) return
  overlayActive = false
  const canvas = canvasRef.value
  overlayHome?.classList.remove('x-home-water-overlay')
  overlayHero?.classList.remove('x-water-overlay')
  if (canvas) {
    canvas.removeAttribute('content')
    delete canvas.dataset.surface
    // 把画布节点搬回 hero 内，保持 Vue 模板结构可复用（HMR / 路由返回）
    if (overlayHero && canvas.parentElement !== overlayHero) {
      const anchor = props.target
      if (anchor && anchor.parentNode === overlayHero) overlayHero.insertBefore(canvas, anchor)
      else overlayHero.prepend(canvas)
    }
  }
  overlayHome = null
  overlayHero = null
}

/** 退出 DOM 抓取模式：把真实 DOM 原样搬回 hero 流内，恢复普通排版 */
function restoreDom(): void {
  if (!active) return
  const { canvas, hero, target, prevHeight } = active
  active = null
  if (target.parentNode === canvas && canvas.parentNode) {
    canvas.parentNode.insertBefore(target, canvas)
  }
  target.removeAttribute('drawable')
  canvas.removeAttribute('content')
  delete canvas.dataset.surface
  hero.style.height = prevHeight
  hero.classList.remove('x-water-on')
}

onMounted(async () => {
  // 子组件挂载时父级模板 ref 还没回填，等一个 tick 再取真实的 hero / 子树
  await nextTick()
  const canvas = canvasRef.value
  const hero = props.hero
  const target = props.target
  if (water) return
  if (!canvas || !hero || !target) return

  // 只在开启动效、精确指针（鼠标 / 触控板）的设备上启用
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

  const home = hero.closest<HTMLElement>('.x-home') ?? hero
  // 默认：整页真实 DOM 抓取折射（HTML-in-Canvas）。?water-bg=1 可切换为纯背景水面兜底。
  const forceBackground =
    props.backgroundOnly || new URLSearchParams(window.location.search).has('water-bg')
  let supported = false
  if (!forceBackground) {
    try {
      supported = supportsDrawableSurface(canvas)
    } catch {
      supported = false
    }
  }

  if (supported) {
    const prevHeight = hero.style.height
    const measured = Math.ceil(target.getBoundingClientRect().height)
    canvas.appendChild(target)
    target.setAttribute('drawable', '')
    hero.style.height = `${measured}px`
    canvas.dataset.surface = ''
    active = { canvas, hero, target, prevHeight }
    try {
      water = createHeroWater(hero, canvas, target, {
        ambient: props.ambient,
        ambientIntervalMs: props.ambientIntervalMs,
        onLost: () => {
          water?.dispose()
          water = null
          restoreDom()
        }
      })
    } catch (err) {
      console.error('[hero-water] init failed:', err)
      water = null
    }
    if (!water) {
      restoreDom()
      return
    }
    hero.classList.add('x-water-on')
    return
  }

  // ===== 兜底：不透明深色水面背景（Firefox / Safari / 旧 Chromium / ?water-bg=1） =====
  // 高度场模拟与参考站一致；没有 HTML-in-Canvas 时无法抓取 DOM 纹理，
  // 就把同一套波纹渲染成视口固定的水色背景，真实 DOM 原样留在上层。
  canvas.removeAttribute('content')
  if (canvas.parentElement !== home) home.insertBefore(canvas, home.firstChild)
  canvas.dataset.surface = 'overlay'
  overlayActive = true
  overlayHome = home
  overlayHero = hero
  try {
    water = createHeroWater(hero, canvas, null, {
      overlay: true,
      scope: home,
      ambient: props.ambient,
      ambientIntervalMs: props.ambientIntervalMs,
      onLost: () => {
        water?.dispose()
        water = null
        restoreOverlay()
      }
    })
  } catch (err) {
    console.error('[hero-water] overlay init failed:', err)
    water = null
  }
  if (!water) {
    restoreOverlay()
    return
  }
  home.classList.add('x-home-water-overlay')
  hero.classList.add('x-water-overlay')
})

onBeforeUnmount(() => {
  water?.dispose()
  water = null
  restoreDom()
  restoreOverlay()
})
</script>
