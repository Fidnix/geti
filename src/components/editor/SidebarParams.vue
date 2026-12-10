<script setup lang="ts">
import type { FieldEntry } from "vee-validate";
import Button from "primevue/button";
import Checkbox from "primevue/checkbox";
import InputText from "primevue/inputtext";
import Select from "primevue/select";
import type { DesignParameterInput, ParameterType } from "../../types/design";

const props = defineProps<{
  fields: FieldEntry<DesignParameterInput>[];
  errors: Record<string, string | undefined>;
}>();

const emit = defineEmits<{
  add: [param: DesignParameterInput];
  remove: [index: number];
  downloadSample: [];
}>();

const typeOptions: { label: string; value: ParameterType }[] = [
  { label: "String", value: "string" },
  { label: "Number", value: "number" },
  { label: "Boolean", value: "boolean" },
];

function handleAdd() {
  emit("add", {
    nombre: `param_${props.fields.length + 1}`,
    tipo: "string",
    placeholder: "Valor",
    requerido: true,
  });
}

function handleTypeChange(
  entry: FieldEntry<DesignParameterInput>,
  nextType: ParameterType,
) {
  entry.value.tipo = nextType;
  if (
    nextType === "number" &&
    !Number.isFinite(Number(entry.value.placeholder))
  ) {
    entry.value.placeholder = "0";
  } else if (
    nextType === "boolean" &&
    entry.value.placeholder !== "true" &&
    entry.value.placeholder !== "false"
  ) {
    entry.value.placeholder = "true";
  }
}
</script>

<template>
  <div class="flex flex-col gap-3 p-3 overflow-y-auto h-full">
    <div class="flex items-center justify-between gap-2">
      <Button
        icon="pi pi-plus"
        label="Agregar"
        size="small"
        @click="handleAdd"
      />
      <Button
        icon="pi pi-download"
        label="JSON ejemplo"
        size="small"
        severity="secondary"
        outlined
        :disabled="fields.length === 0"
        @click="emit('downloadSample')"
      />
    </div>

    <p
      v-if="fields.length === 0"
      class="text-xs text-surface-500 m-0 py-4 text-center"
    >
      Sin parámetros. Agrega variables para usar
      <code v-pre>{{ nombre }}</code> en el HTML.
    </p>

    <div
      v-for="(entry, idx) in fields"
      :key="entry.key"
      class="p-3 rounded-lg border border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800/50 flex flex-col gap-2"
    >
      <div class="flex items-center justify-between gap-2">
        <InputText
          v-model="entry.value.nombre"
          placeholder="nombre_var"
          size="small"
          class="flex-1 font-mono"
          :invalid="!!errors[`parametros[${idx}].nombre`]"
        />
        <Button
          icon="pi pi-trash"
          size="small"
          severity="danger"
          text
          rounded
          @click="emit('remove', idx)"
        />
      </div>
      <small
        v-if="errors[`parametros[${idx}].nombre`]"
        class="text-red-500 text-xs"
      >
        {{ errors[`parametros[${idx}].nombre`] }}
      </small>

      <div class="grid grid-cols-2 gap-2">
        <Select
          :model-value="entry.value.tipo"
          :options="typeOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(val) => handleTypeChange(entry, val)"
        />

        <Select
          v-if="entry.value.tipo === 'boolean'"
          v-model="entry.value.placeholder"
          :options="['true', 'false']"
          size="small"
        />
        <InputText
          v-else
          v-model="entry.value.placeholder"
          :placeholder="entry.value.tipo === 'number' ? '0' : 'Placeholder'"
          size="small"
          :invalid="!!errors[`parametros[${idx}].placeholder`]"
        />
      </div>
      <small
        v-if="errors[`parametros[${idx}].placeholder`]"
        class="text-red-500 text-xs"
      >
        {{ errors[`parametros[${idx}].placeholder`] }}
      </small>

      <label class="flex items-center gap-2 text-xs cursor-pointer pt-1">
        <Checkbox v-model="entry.value.requerido" :binary="true" />
        <span>Obligatorio en el JSON</span>
      </label>
    </div>
  </div>
</template>
