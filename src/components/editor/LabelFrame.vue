<script setup lang="ts">
import { computed, ref } from "vue";
import Button from "primevue/button";

const props = defineProps<{
  svg: string | null;
}>();

const zoom = ref(1.5);

const srcDoc = computed(() => {
  if (!props.svg) return "";
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    overflow: auto;
  }
  .stage {
    transform: scale(${zoom.value});
    transform-origin: center center;
    box-shadow: 0 2px 10px rgba(0,0,0,0.12);
    line-height: 0;
  }
</style>
</head>
<body><div class="stage">${props.svg}</div></body>
</html>`;
});
</script>

<template>
  <div class="flex flex-col h-full">
    <div
      class="flex items-center justify-end gap-1 px-3 py-1.5 border-b border-surface-200 dark:border-surface-800"
    >
      <Button
        icon="pi pi-search-minus"
        size="small"
        text
        rounded
        @click="zoom = Math.max(0.5, +(zoom - 0.25).toFixed(2))"
      />
      <span class="text-xs font-mono w-12 text-center"
        >{{ Math.round(zoom * 100) }}%</span
      >
      <Button
        icon="pi pi-search-plus"
        size="small"
        text
        rounded
        @click="zoom = Math.min(4, +(zoom + 0.25).toFixed(2))"
      />
    </div>

    <div class="flex-1 bg-surface-100 dark:bg-surface-900">
      <iframe
        v-if="svg"
        sandbox=""
        :srcdoc="srcDoc"
        class="w-full h-full border-0"
        title="Vista previa de etiqueta"
      />
      <div
        v-else
        class="h-full flex items-center justify-center text-xs text-surface-400"
      >
        Sin vista previa disponible
      </div>
    </div>
  </div>
</template>
