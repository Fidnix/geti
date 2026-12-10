<script setup lang="ts">
import Button from "primevue/button";

const html = defineModel<string>({ required: true });

function insertSnippet(snippet: string) {
  html.value = `${html.value}${html.value.endsWith("\n") || !html.value ? "" : "\n"}${snippet}`;
}

function handleTab(e: KeyboardEvent) {
  const el = e.target as HTMLTextAreaElement;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  html.value = `${html.value.slice(0, start)}  ${html.value.slice(end)}`;
  requestAnimationFrame(() => {
    el.selectionStart = el.selectionEnd = start + 2;
  });
}
</script>

<template>
  <div
    class="flex flex-col h-full border-r border-surface-200 dark:border-surface-800"
  >
    <div
      class="flex items-center justify-between px-3 py-2 border-b border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-900"
    >
      <span class="text-xs font-semibold uppercase text-surface-500"
        >HTML de etiqueta</span
      >
      <div class="flex items-center gap-1">
        <Button
          label="+ {{ var }}"
          size="small"
          severity="secondary"
          text
          @click="insertSnippet('<span>{{ variable }}</span>')"
        />
        <Button
          label="+ QRCode"
          size="small"
          severity="secondary"
          text
          @click="
            insertSnippet(
              '<qrcode size=&quot;16mm&quot; ecc=&quot;M&quot;>{{ codigo }}</qrcode>',
            )
          "
        />
      </div>
    </div>

    <textarea
      v-model="html"
      spellcheck="false"
      class="flex-1 w-full p-3 font-mono text-xs leading-relaxed resize-none border-0 outline-none bg-surface-0 dark:bg-surface-950 text-surface-900 dark:text-surface-100"
      placeholder="Escribe aquí el HTML de tu etiqueta..."
      @keydown.tab.prevent="handleTab"
    />
  </div>
</template>
