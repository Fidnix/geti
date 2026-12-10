<script setup lang="ts">
import Tab from "primevue/tab";
import TabList from "primevue/tablist";
import TabPanel from "primevue/tabpanel";
import TabPanels from "primevue/tabpanels";
import Tabs from "primevue/tabs";
import DiagnosticsBar from "./DiagnosticsBar.vue";
import LabelFrame from "./LabelFrame.vue";
import PageCanvas from "./PageCanvas.vue";
import type { Diagnostic, PreviewResult } from "../../types/render";

defineProps<{
  preview: PreviewResult | null;
  error: string | null;
  diagnostics: Diagnostic[];
  showCutGuides: boolean;
}>();
</script>

<template>
  <div class="flex flex-col h-full overflow-hidden">
    <DiagnosticsBar :error="error" :diagnostics="diagnostics" />

    <Tabs value="label" class="flex-1 flex flex-col overflow-hidden">
      <TabList>
        <Tab value="label">Etiqueta</Tab>
        <Tab value="page">Página</Tab>
      </TabList>

      <TabPanels class="flex-1 p-0 overflow-hidden">
        <TabPanel value="label" class="h-full">
          <LabelFrame :svg="preview?.svg ?? null" />
        </TabPanel>
        <TabPanel value="page" class="h-full">
          <PageCanvas
            :svg="preview?.svg ?? null"
            :imposition="preview?.imposition ?? null"
            :show-cut-guides="showCutGuides"
          />
        </TabPanel>
      </TabPanels>
    </Tabs>
  </div>
</template>
