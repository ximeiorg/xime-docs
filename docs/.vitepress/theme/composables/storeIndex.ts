import { ref, computed } from 'vue'
import { useData } from 'vitepress'
import { INDEX_BASE } from '../../store-index'

/**
 * 商店索引数据源（布局商店 / 方案市场 / 插件 / 模型）：
 *
 * - 正常路径：config.mts 构建期拉取 YAML 注入页面 frontmatter（SSG）
 * - 兜底路径：构建期拉取瞬时失败时 frontmatter 里没有索引数据（空数据被烧进页面），
 *   客户端直接 fetch index.ximei.me（CORS: access-control-allow-origin: *），
 *   页面无需等下次重建即可自愈；js-yaml 按需动态加载，不影响主 bundle
 */
export function useStoreIndex(field: string, path: string) {
  const { frontmatter } = useData()

  const builtIn = computed(() => (frontmatter.value as any)?.[field] ?? null)
  const fallback = ref<any>(null)
  const loading = ref(false)
  const failed = ref(false)

  async function run() {
    if (builtIn.value || fallback.value || loading.value) return
    loading.value = true
    failed.value = false
    try {
      const res = await fetch(INDEX_BASE + path)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { load } = await import('js-yaml')
      fallback.value = load(await res.text())
    } catch (err) {
      failed.value = true
      console.warn(`[store-index] ${field}（${path}）运行时拉取失败:`, err)
    } finally {
      loading.value = false
    }
  }

  // SSR 阶段 frontmatter 是唯一数据源（不做兜底）；客户端 setup 时同步启动兜底拉取
  if (!import.meta.env.SSR) run()

  const index = computed(() => builtIn.value ?? fallback.value)
  return { index, loading, failed, retry: run }
}