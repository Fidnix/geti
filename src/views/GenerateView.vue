<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import Button from "primevue/button";
import FileUpload, { type FileUploadSelectEvent } from "primevue/fileupload";
import Message from "primevue/message";
import ProgressBar from "primevue/progressbar";
import Tag from "primevue/tag";
import { useToast } from "primevue/usetoast";
import { useBatchGenerator } from "../composables/useBatchGenerator";
import { designsRepo } from "../services/designs.repo";
import type { DesignDetail } from "../types/design";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const design = ref<DesignDetail | null>(null);
const loading = ref(true);
const selectedFile = ref<File | null>(null);

const {
  phase,
  progress,
  statusText,
  rowErrors,
  fatalError,
  result,
  reset,
  generateFromFile,
  openResultInDownloads,
} = useBatchGenerator();

onMounted(async () => {
  try {
    design.value = await designsRepo.getById(Number(route.params.id));
  } catch (err) {
    toast.add({
      severity: "error",
      summary: "Diseño no encontrado",
      detail: err instanceof Error ? err.message : String(err),
      life: 4000,
    });
    void router.replace({ name: "gallery" });
  } finally {
    loading.value = false;
  }
});

function onFileSelect(event: FileUploadSelectEvent) {
  reset();
  const file = Array.isArray(event.files) ? event.files[0] : event.files;
  selectedFile.value = file ?? null;
}

async function handleGenerate() {
  if (!design.value || !selectedFile.value) return;
  await generateFromFile(design.value, selectedFile.value);
}

function downloadSampleJson() {
  if (!design.value) return;
  const sample: Record<string, string | number | boolean> = {};
  for (const p of design.value.parametros) {
    if (p.tipo === "number") sample[p.nombre] = Number(p.placeholder) || 0;
    else if (p.tipo === "boolean")
      sample[p.nombre] = p.placeholder.trim() === "true";
    else sample[p.nombre] = p.placeholder;
  }
  const blob = new Blob([JSON.stringify([sample], null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${design.value.nombre.toLowerCase().replace(/\s+/g, "_")}_ejemplo.json`;
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <div class="min-h-screen p-6 max-w-4xl mx-auto flex flex-col gap-6">
    <header
      class="flex items-center justify-between border-b border-surface-200 dark:border-surface-800 pb-4"
    >
      <div class="flex items-center gap-3">
        <Button
          icon="pi pi-arrow-left"
          label="Galería"
          severity="secondary"
          outlined
          @click="router.push({ name: 'gallery' })"
        />
        <div v-if="design">
          <h1 class="text-xl font-bold m-0">Generar: {{ design.nombre }}</h1>
          <p class="text-xs text-surface-500 m-0 mt-0.5">
            Etiqueta {{ design.pageConfig.etiquetaAnchoMm }}×{{
              design.pageConfig.etiquetaAltoMm
            }}
            mm · Hoja {{ design.pageConfig.paginaPreset }}
          </p>
        </div>
      </div>

      <Button
        v-if="design"
        icon="pi pi-download"
        label="JSON de ejemplo"
        size="small"
        severity="secondary"
        outlined
        @click="downloadSampleJson"
      />
    </header>

    <div v-if="loading" class="py-12 text-center text-surface-500">
      Cargando diseño...
    </div>

    <template v-else-if="design">
      <!-- Esquema esperado -->
      <section
        class="p-4 rounded-xl border border-surface-200 dark:border-surface-800 flex flex-col gap-2"
      >
        <span class="text-xs font-semibold uppercase text-surface-500"
          >Estructura JSON esperada</span
        >
        <div v-if="design.parametros.length > 0" class="flex flex-wrap gap-2">
          <Tag
            v-for="p in design.parametros"
            :key="p.id"
            :value="`${p.nombre}: ${p.tipo}${p.requerido ? '' : '?'}`"
            severity="secondary"
          />
        </div>
        <span v-else class="text-xs text-surface-500">
          Este diseño no tiene parámetros; envía un arreglo JSON de objetos (ej.
          <code>[{}]</code>).
        </span>
      </section>

      <!-- Selector de archivo JSON -->
      <section
        class="p-5 rounded-xl border border-surface-200 dark:border-surface-800 flex flex-col gap-4"
      >
        <div class="flex items-center justify-between gap-4 flex-wrap">
          <FileUpload
            mode="basic"
            accept=".json,application/json"
            choose-label="Seleccionar archivo .json"
            :auto="false"
            custom-upload
            @select="onFileSelect"
          />

          <Button
            icon="pi pi-file-export"
            label="Generar PDF y ZIP en Descargas"
            :disabled="
              !selectedFile ||
              ['rendering_svgs', 'building_pdf', 'writing_zip'].includes(phase)
            "
            @click="handleGenerate"
          />
        </div>

        <p v-if="selectedFile" class="text-xs text-surface-500 m-0">
          Archivo seleccionado: <strong>{{ selectedFile.name }}</strong>
        </p>

        <!-- Progreso -->
        <div
          v-if="
            ['rendering_svgs', 'building_pdf', 'writing_zip'].includes(phase)
          "
          class="flex flex-col gap-2 pt-2"
        >
          <ProgressBar :value="progress" />
          <span class="text-xs text-surface-500">{{ statusText }}</span>
        </div>

        <!-- Resultado exitoso -->
        <Message
          v-if="phase === 'done' && result"
          severity="success"
          :closable="false"
        >
          <div class="flex items-center justify-between gap-4 flex-wrap w-full">
            <div class="text-sm">
              <strong>¡Listo!</strong> {{ statusText }} Guardado como
              <code>{{ result.fileName }}</code> en Descargas.
            </div>
            <Button
              icon="pi pi-folder-open"
              label="Abrir en Descargas"
              size="small"
              @click="openResultInDownloads"
            />
          </div>
        </Message>

        <!-- Error general -->
        <Message
          v-if="phase === 'error' && fatalError"
          severity="error"
          :closable="false"
        >
          {{ fatalError }}
        </Message>
      </section>

      <!-- Reporte detallado de filas inválidas -->
      <section
        v-if="rowErrors.length > 0"
        class="rounded-xl border border-red-200 dark:border-red-900 overflow-hidden"
      >
        <div
          class="px-4 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          Errores detectados en el JSON ({{ rowErrors.length }} — exportación
          cancelada)
        </div>

        <div
          class="divide-y divide-surface-200 dark:divide-surface-800 max-h-96 overflow-y-auto"
        >
          <div
            v-for="(err, idx) in rowErrors.slice(0, 50)"
            :key="idx"
            class="p-3 text-xs flex flex-col gap-1"
          >
            <div class="flex items-center gap-2">
              <Tag :value="`Fila #${err.row}`" severity="danger" />
              <span class="font-mono font-semibold">{{ err.source }}</span>
              <span>{{ err.message }}</span>
            </div>
            <code class="text-surface-500 truncate">{{ err.rowSummary }}</code>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
