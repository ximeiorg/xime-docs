/**
 * 商店索引数据源（布局商店 / 方案市场 / 插件 / 模型），构建端与浏览器端共用。
 *
 * - config.mts：构建期 fetch 各索引 YAML，注入列表页 frontmatter（SSG 烧进页面）
 * - theme/composables/storeIndex.ts：构建期拉取失败时，浏览器端兜底直连
 *   （index.ximei.me 已配置 CORS：access-control-allow-origin: *），页面无需等重建即可自愈
 */

export const INDEX_BASE = 'https://index.ximei.me'

/** 布局商店首页配置（banners + sections） */
export const STORE_HOME_PATH = '/home.yaml'

/** 列表页 → frontmatter 字段 + 索引路径 */
export const STORE_INDEX_PAGES: Record<string, { field: string; path: string }> = {
  'plugin-list.md': { field: 'pluginIndex', path: '/plugins/v2/index.yaml' },
  'rime-list.md': { field: 'rimeIndex', path: '/rimes/index.yaml' },
  'model-list.md': { field: 'modelIndex', path: '/models/mnn/index.yaml' },
  'layout-list.md': { field: 'layoutIndex', path: '/layouts/index.yaml' }
}