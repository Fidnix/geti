<script setup lang="ts">
import { computed } from "vue";
import Button from "primevue/button";
import Tag from "primevue/tag";
import type { DesignSummary } from "../../types/design";

const props = defineProps<{
  design: DesignSummary;
}>();

const emit = defineEmits<{
  edit: [id: number];
  generate: [id: number];
  delete: [design: DesignSummary];
}>();

const previewSrc = computed(() => {
  if (!props.design.previewSvg) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(props.design.previewSvg)}`;
});
</script>

<template>
  <article
    class="group flex flex-col justify-between rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900 overflow-hidden cursor-pointer transition hover:border-primary-500 hover:shadow-md"
    @click="emit('edit', design.id)"
  >
    <div
      class="h-44 bg-surface-100 dark:bg-surface-800 flex items-center justify-center p-4 overflow-hidden border-b border-surface-200 dark:border-surface-700"
    >
      <img
        v-if="previewSrc"
        :src="previewSrc"
        :alt="design.nombre"
        class="max-w-full max-h-full object-contain shadow-sm"
      />
      <span v-else class="text-xs text-surface-400">Sin vista previa</span>
    </div>

    <div class="p-4 flex flex-col gap-3">
      <div class="flex items-start justify-between gap-2">
        <h3 class="font-semibold text-base truncate m-0" :title="design.nombre">
          {{ design.nombre }}
        </h3>
        <Tag
          :value="`${design.etiquetaAnchoMm}×${design.etiquetaAltoMm} mm`"
          severity="secondary"
        />
      </div>

      <div class="flex items-center justify-between pt-1">
        <span class="text-xs text-surface-500">
          {{ design.parametrosCount }} parámetro{{
            design.parametrosCount === 1 ? "" : "s"
          }}
        </span>

        <div class="flex items-center gap-1" @click.stop>
          <Button
            icon="pi pi-print"
            label="Generar"
            size="small"
            severity="primary"
            outlined
            @click="emit('generate', design.id)"
          />
          <Button
            icon="pi pi-trash"
            size="small"
            severity="danger"
            text
            rounded
            aria-label="Eliminar diseño"
            @click="emit('delete', design)"
          />
        </div>
      </div>
    </div>
  </article>
</template>
