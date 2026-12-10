<script setup lang="ts">
import Message from "primevue/message";
import type { Diagnostic } from "../../types/render";

defineProps<{
  error: string | null;
  diagnostics: Diagnostic[];
}>();
</script>

<template>
  <div
    v-if="error || diagnostics.length > 0"
    class="flex flex-col gap-1.5 p-2 border-b border-surface-200 dark:border-surface-800"
  >
    <Message
      v-if="error"
      severity="error"
      :closable="false"
      class="m-0 text-xs"
    >
      {{ error }}
    </Message>
    <Message
      v-for="(d, idx) in diagnostics"
      :key="idx"
      :severity="d.level === 'error' ? 'error' : 'warn'"
      :closable="false"
      class="m-0 text-xs"
    >
      <strong>[{{ d.source }}]</strong> {{ d.message }}
    </Message>
  </div>
</template>
