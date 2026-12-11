<script setup lang="ts">
import Checkbox from "primevue/checkbox";
import InputNumber from "primevue/inputnumber";
import Select from "primevue/select";
import Tag from "primevue/tag";
import {
  PAGE_PRESET_DIMENSIONS,
  type PageConfig,
  type PageOrientation,
  type PagePreset,
} from "../../types/design";
import type { ImpositionPlan } from "../../types/render";

const props = defineProps<{
  pageConfig: PageConfig;
  errors: Record<string, string | undefined>;
  imposition?: ImpositionPlan;
}>();

const emit = defineEmits<{
  "update:pageConfig": [value: PageConfig];
}>();

const presetOptions: { label: string; value: PagePreset }[] = [
  { label: "A4 (210 × 297 mm)", value: "A4" },
  { label: "Letter (215.9 × 279.4 mm)", value: "LETTER" },
  { label: "Personalizado", value: "CUSTOM" },
];

const orientationOptions: { label: string; value: PageOrientation }[] = [
  { label: "Vertical", value: "portrait" },
  { label: "Horizontal", value: "landscape" },
];

function patch(partial: Partial<PageConfig>) {
  emit("update:pageConfig", { ...props.pageConfig, ...partial });
}

function onPresetChange(preset: PagePreset) {
  if (preset !== "CUSTOM") {
    const dim = PAGE_PRESET_DIMENSIONS[preset];
    patch({
      paginaPreset: preset,
      paginaAnchoMm: dim.widthMm,
      paginaAltoMm: dim.heightMm,
    });
  } else {
    patch({ paginaPreset: preset });
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 p-3 overflow-y-auto h-full text-sm">
    <div
      v-if="imposition"
      class="flex justify-between items-center p-2 rounded bg-surface-100 dark:bg-surface-800"
    >
      <span class="text-xs text-surface-600 dark:text-surface-300"
        >Capacidad por hoja</span
      >
      <Tag
        :value="`${imposition.cols} × ${imposition.rows} = ${imposition.perPage}`"
        severity="info"
      />
    </div>

    <div class="flex flex-col gap-2">
      <span class="font-semibold text-xs uppercase text-surface-500"
        >Etiqueta (mm)</span
      >
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1">
          <label class="text-xs">Ancho</label>
          <InputNumber
            :model-value="pageConfig.etiquetaAnchoMm"
            :min="1"
            :max-fraction-digits="2"
            fluid
            size="small"
            :invalid="!!errors['pageConfig.etiquetaAnchoMm']"
            @update:model-value="(v) => patch({ etiquetaAnchoMm: v as number })"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Alto</label>
          <InputNumber
            :model-value="pageConfig.etiquetaAltoMm"
            :min="1"
            :max-fraction-digits="2"
            fluid
            size="small"
            :invalid="!!errors['pageConfig.etiquetaAltoMm']"
            @update:model-value="(v) => patch({ etiquetaAltoMm: v as number })"
          />
        </div>
      </div>
      <small
        v-if="errors['pageConfig.etiquetaAnchoMm']"
        class="text-red-500 text-xs"
      >
        {{ errors["pageConfig.etiquetaAnchoMm"] }}
      </small>
    </div>

    <div class="flex flex-col gap-2">
      <span class="font-semibold text-xs uppercase text-surface-500">Hoja</span>
      <Select
        :model-value="pageConfig.paginaPreset"
        :options="presetOptions"
        option-label="label"
        option-value="value"
        size="small"
        @update:model-value="onPresetChange"
      />
      <Select
        :model-value="pageConfig.paginaOrientacion"
        :options="orientationOptions"
        option-label="label"
        option-value="value"
        size="small"
        @update:model-value="(v) => patch({ paginaOrientacion: v })"
      />

      <div
        v-if="pageConfig.paginaPreset === 'CUSTOM'"
        class="grid grid-cols-2 gap-2 pt-1"
      >
        <div class="flex flex-col gap-1">
          <label class="text-xs">Ancho hoja</label>
          <InputNumber
            :model-value="pageConfig.paginaAnchoMm"
            :min="10"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="(v) => patch({ paginaAnchoMm: v as number })"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Alto hoja</label>
          <InputNumber
            :model-value="pageConfig.paginaAltoMm"
            :min="10"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="(v) => patch({ paginaAltoMm: v as number })"
          />
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <span class="font-semibold text-xs uppercase text-surface-500"
        >Márgenes (mm)</span
      >
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1">
          <label class="text-xs">Superior</label>
          <InputNumber
            :model-value="pageConfig.margenSuperiorMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="
              (v) => patch({ margenSuperiorMm: v as number })
            "
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Inferior</label>
          <InputNumber
            :model-value="pageConfig.margenInferiorMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="
              (v) => patch({ margenInferiorMm: v as number })
            "
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Izquierdo</label>
          <InputNumber
            :model-value="pageConfig.margenIzquierdoMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="
              (v) => patch({ margenIzquierdoMm: v as number })
            "
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Derecho</label>
          <InputNumber
            :model-value="pageConfig.margenDerechoMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="(v) => patch({ margenDerechoMm: v as number })"
          />
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <span class="font-semibold text-xs uppercase text-surface-500"
        >Espaciado entre etiquetas (mm)</span
      >
      <div class="grid grid-cols-2 gap-2">
        <div class="flex flex-col gap-1">
          <label class="text-xs">Horizontal (X)</label>
          <InputNumber
            :model-value="pageConfig.espaciadoXMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="(v) => patch({ espaciadoXMm: v as number })"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs">Vertical (Y)</label>
          <InputNumber
            :model-value="pageConfig.espaciadoYMm"
            :min="0"
            :max-fraction-digits="2"
            fluid
            size="small"
            @update:model-value="(v) => patch({ espaciadoYMm: v as number })"
          />
        </div>
      </div>
    </div>

    <label class="flex items-center gap-2 text-xs cursor-pointer pt-1">
      <Checkbox
        :model-value="pageConfig.mostrarGuiasCorte"
        :binary="true"
        @update:model-value="(v) => patch({ mostrarGuiasCorte: !!v })"
      />
      <span>Mostrar guías de corte</span>
    </label>
  </div>
</template>
