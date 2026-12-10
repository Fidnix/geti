<script setup lang="ts">
import { computed } from "vue";
import type { ImpositionPlan } from "../../types/render";

const props = defineProps<{
  svg: string | null;
  imposition: ImpositionPlan | null;
  showCutGuides: boolean;
}>();

const svgHref = computed(() => {
  if (!props.svg) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.svg)}`;
});

const firstPagePlacements = computed(
  () => props.imposition?.pages[0]?.placements ?? [],
);
</script>

<template>
  <div
    class="h-full w-full p-4 bg-surface-100 dark:bg-surface-900 flex items-center justify-center overflow-auto"
  >
    <svg
      v-if="imposition && svgHref"
      :viewBox="`0 0 ${imposition.pageWidthMm} ${imposition.pageHeightMm}`"
      class="max-h-full max-w-full bg-white shadow-md border border-surface-300"
    >
      <image
        v-for="p in firstPagePlacements"
        :key="p.labelIndex"
        :href="svgHref"
        :x="p.xMm"
        :y="p.yMm"
        :width="imposition.labelWidthMm"
        :height="imposition.labelHeightMm"
      />

      <g
        v-if="showCutGuides"
        fill="none"
        stroke="#a1a1aa"
        stroke-width="0.2"
        stroke-dasharray="1 1"
      >
        <rect
          v-for="p in firstPagePlacements"
          :key="`guide-${p.labelIndex}`"
          :x="p.xMm"
          :y="p.yMm"
          :width="imposition.labelWidthMm"
          :height="imposition.labelHeightMm"
        />
      </g>
    </svg>

    <span v-else class="text-xs text-surface-400">
      Configura una página válida para previsualizar la distribución.
    </span>
  </div>
</template>
