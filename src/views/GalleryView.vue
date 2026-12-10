<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import Button from "primevue/button";
import { useConfirm } from "primevue/useconfirm";
import { useToast } from "primevue/usetoast";
import DesignCard from "../components/gallery/DesignCard.vue";
import { designsRepo } from "../services/designs.repo";
import type { DesignSummary } from "../types/design";

const router = useRouter();
const confirm = useConfirm();
const toast = useToast();

const designs = ref<DesignSummary[]>([]);
const loading = ref(true);

async function loadDesigns() {
  loading.value = true;
  try {
    designs.value = await designsRepo.list();
  } catch (err) {
    toast.add({
      severity: "error",
      summary: "Error al cargar diseños",
      detail: err instanceof Error ? err.message : String(err),
      life: 4000,
    });
  } finally {
    loading.value = false;
  }
}

function handleDelete(design: DesignSummary) {
  confirm.require({
    header: "Eliminar diseño",
    message: `¿Seguro que deseas eliminar "${design.nombre}"? Esta acción no se puede deshacer.`,
    icon: "pi pi-trash",
    rejectProps: { label: "Cancelar", severity: "secondary", outlined: true },
    acceptProps: { label: "Eliminar", severity: "danger" },
    accept: async () => {
      try {
        await designsRepo.delete(design.id);
        designs.value = designs.value.filter((d) => d.id !== design.id);
        toast.add({
          severity: "success",
          summary: "Diseño eliminado",
          detail: `"${design.nombre}" fue eliminado.`,
          life: 2500,
        });
      } catch (err) {
        toast.add({
          severity: "error",
          summary: "No se pudo eliminar",
          detail: err instanceof Error ? err.message : String(err),
          life: 4000,
        });
      }
    },
  });
}

onMounted(loadDesigns);
</script>

<template>
  <div class="min-h-screen p-6 max-w-7xl mx-auto flex flex-col gap-6">
    <header
      class="flex items-center justify-between border-b border-surface-200 dark:border-surface-800 pb-4"
    >
      <div>
        <h1 class="text-2xl font-bold m-0">Diseños de etiquetas</h1>
        <p class="text-sm text-surface-500 m-0 mt-1">
          Selecciona un diseño para editarlo o generar un lote PDF/SVG.
        </p>
      </div>

      <Button
        icon="pi pi-plus"
        label="Crear diseño"
        @click="router.push({ name: 'design-create' })"
      />
    </header>

    <div v-if="loading" class="text-center py-16 text-surface-500">
      Cargando diseños...
    </div>

    <div
      v-else-if="designs.length === 0"
      class="flex flex-col items-center justify-center gap-4 py-20 rounded-xl border border-dashed border-surface-300 dark:border-surface-700"
    >
      <i class="pi pi-tag text-4xl text-surface-400" />
      <p class="text-surface-500 m-0">
        Aún no has creado ningún diseño de etiqueta.
      </p>
      <Button
        icon="pi pi-plus"
        label="Crear primer diseño"
        @click="router.push({ name: 'design-create' })"
      />
    </div>

    <div
      v-else
      class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
    >
      <DesignCard
        v-for="item in designs"
        :key="item.id"
        :design="item"
        @edit="(id) => router.push({ name: 'design-edit', params: { id } })"
        @generate="
          (id) => router.push({ name: 'design-generate', params: { id } })
        "
        @delete="handleDelete"
      />
    </div>
  </div>
</template>
