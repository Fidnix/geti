<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import Button from "primevue/button";
import EditorToolbar from "../components/editor/EditorToolbar.vue";
import HtmlEditor from "../components/editor/HtmlEditor.vue";
import PreviewTabs from "../components/editor/PreviewTabs.vue";
import SidebarPage from "../components/editor/SidebarPage.vue";
import SidebarParams from "../components/editor/SidebarParams.vue";
import { useDesignEditor } from "../composables/useDesignEditor";

const route = useRoute();
const router = useRouter();

const designId = computed(() => {
  const raw = route.params.id;
  return raw ? Number(raw) : null;
});

const sidebarTab = ref<"params" | "page">("params");

const {
  loading,
  saving,
  values,
  errors,
  meta,
  nombre,
  htmlTemplate,
  paramFields,
  pushParam,
  removeParam,
  lastValidPreview,
  previewError,
  diagnostics,
  saveDesign,
  downloadSampleJson,
  setFieldValue,
} = useDesignEditor(designId.value);
</script>

<template>
  <div class="h-screen flex flex-col overflow-hidden">
    <EditorToolbar
      v-model:nombre="nombre"
      :error="errors.nombre"
      :dirty="meta.dirty"
      :saving="saving"
      @back="router.push({ name: 'gallery' })"
      @save="saveDesign"
    />

    <div
      v-if="loading"
      class="flex-1 flex items-center justify-center text-surface-500"
    >
      Cargando diseño...
    </div>

    <main v-else class="flex-1 grid grid-cols-[300px_1fr_1fr] overflow-hidden">
      <!-- Área 1: Sidebar -->
      <aside
        class="flex flex-col border-r border-surface-200 dark:border-surface-800 overflow-hidden bg-surface-0 dark:bg-surface-900"
      >
        <div
          class="grid grid-cols-2 gap-1 p-2 border-b border-surface-200 dark:border-surface-800"
        >
          <Button
            label="Parámetros"
            size="small"
            :severity="sidebarTab === 'params' ? 'primary' : 'secondary'"
            :text="sidebarTab !== 'params'"
            @click="sidebarTab = 'params'"
          />
          <Button
            label="Página"
            size="small"
            :severity="sidebarTab === 'page' ? 'primary' : 'secondary'"
            :text="sidebarTab !== 'page'"
            @click="sidebarTab = 'page'"
          />
        </div>

        <div class="flex-1 overflow-hidden">
          <SidebarParams
            v-if="sidebarTab === 'params'"
            :fields="paramFields"
            :errors="errors"
            @add="pushParam"
            @remove="removeParam"
            @download-sample="downloadSampleJson"
          />
          <SidebarPage
            v-else
            :page-config="values.pageConfig"
            :errors="errors"
            :imposition="lastValidPreview?.imposition"
            @update:page-config="(next) => setFieldValue('pageConfig', next)"
          />
        </div>
      </aside>

      <!-- Área 2: Editor HTML -->
      <HtmlEditor v-model="htmlTemplate" />

      <!-- Área 3: Visualizador -->
      <PreviewTabs
        :preview="lastValidPreview"
        :error="previewError"
        :diagnostics="diagnostics"
        :show-cut-guides="values.pageConfig.mostrarGuiasCorte"
      />
    </main>
  </div>
</template>
