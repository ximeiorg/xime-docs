<template>
  <svg
    class="x-ui-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, i) in paths" :key="i" :d="d" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * 首页统一的线性图标集（24 栅格、跟随 currentColor）。
 * 用一套描边语言替代平台/功能卡片里风格各异的 Emoji，避免跨系统渲染差异。
 */
const ICONS: Record<string, string[]> = {
  android: [
    'M7.5 10.2a4.5 4.5 0 0 1 9 0V16h-9z',
    'M8.4 6.8 7 5M15.6 6.8 17 5',
    'M10 12.6h.01M14 12.6h.01',
    'M8 16v3.2M11 16v3.2M13 16v3.2M16 16v3.2'
  ],
  harmony: [
    'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z',
    'M12 7.6l4 2.3v4.2l-4 2.3-4-2.3v-4.2z'
  ],
  windows: [
    'M4 5.6 10.6 4.7v6.8H4zM12.6 4.4 20 3.4v8.1h-7.4z',
    'M4 13.1h6.6v6.8L4 19zM12.6 13.1H20V21l-7.4-1.1z'
  ],
  linux: [
    'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    'm7 9 3 3-3 3M13 15h4'
  ],
  macos: [
    'M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z'
  ],
  keyboard: [
    'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
    'M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 13.5h.01M10 13.5h.01M14 13.5h.01M18 13.5h.01M8 16.5h8'
  ],
  cpu: [
    'M7 7h10v10H7z',
    'M10 10h4v4h-4z',
    'M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4'
  ],
  mic: [
    'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z',
    'M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7'
  ],
  sparkles: [
    'M11 3l1.9 4.7L17.6 9.6l-4.7 1.9L11 16.2l-1.9-4.7L4.4 9.6l4.7-1.9z',
    'M18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z'
  ],
  smile: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M8.5 14.2a4.2 4.2 0 0 0 7 0M9 9h.01M15 9h.01'
  ],
  palette: [
    'M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.3-3.1 1.8 1.8 0 0 1 1.3-3.1H17a4 4 0 0 0 4-4c0-4.4-4-7.8-9-7.8z',
    'M7.5 11h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01'
  ],
  pen: [
    'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z',
    'M14.5 6.5l3 3M5 16l3 3'
  ],
  cloud: [
    'M7.5 18.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18.6 10a4.3 4.3 0 0 1-.6 8.5z',
    'M12 12v5M9.5 14.5 12 12l2.5 2.5'
  ]
}

const props = defineProps<{ name: string }>()
const paths = computed(() => ICONS[props.name] ?? ICONS.sparkles)
</script>

<style scoped>
.x-ui-icon {
  display: block;
  width: 1em;
  height: 1em;
  flex: none;
}
</style>
