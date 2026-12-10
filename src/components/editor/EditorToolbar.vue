<script setup lang="ts">
import Button from "primevue/button";
import InputText from "primevue/inputtext";

const nombre = defineModel<string>("nombre", { required: true });

defineProps<{
  error?: string;
  dirty: boolean;
  saving: boolean;
}>();

const emit = defineEmits<{
  back: [];
  save: [];
}>();
</script>

<template>
  <header
    class="flex items-center justify-between gap-4 px-4 py-3 border-b border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900"
  >
    <div class="flex items-center gap-3 flex-1 max-w-xl">
      <Button
        icon="pi pi-arrow-left"
        label="Volver"
        severity="secondary"
        outlined
        @click="emit('back')"
      />
      <div class="flex flex-col flex-1">
        <InputText
          v-model="nombre"
          placeholder="Nombre del diseño"
          :invalid="!!error"
          class="w-full"
        />
        <small v-if="error" class="text-red-500 text-xs mt-1">{{
          error
        }}</small>
      </div>
    </div>

    <div class="flex items-center gap-3">
      <span v-if="dirty" class="text-xs text-amber-600 font-medium"
        >Sin guardar</span
      >
      <Button
        icon="pi pi-save"
        label="Guardar"
        :loading="saving"
        @click="emit('save')"
      />
    </div>
  </header>
</template>
