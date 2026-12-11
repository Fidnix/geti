import { getCurrentWindow } from "@tauri-apps/api/window";
import { useConfirm } from "primevue/useconfirm";
import { useToast } from "primevue/usetoast";
import { useFieldArray, useForm } from "vee-validate";
import { onMounted, onUnmounted, ref, watch } from "vue";
import { onBeforeRouteLeave, useRouter } from "vue-router";
import {
  designValidationSchema,
  type DesignFormValues,
} from "../schemas/design.schema";
import { designsRepo } from "../services/designs.repo";
import { PreviewError, renderPreviewInWorker } from "../services/worker.client";
import {
  DEFAULT_PAGE_CONFIG,
  type DesignParameterInput,
} from "../types/design";
import type { Diagnostic, PreviewResult } from "../types/render";

const STARTER_HTML = `<div style="width: 100%; height: 100%; padding: 3mm; display: flex; flex-direction: row; justify-content: space-between; align-items: center; border: 1px solid #d4d4d8; border-radius: 4px;">
  <div style="display: flex; flex-direction: column; gap: 4px;">
    <span style="font-size: 11px; font-weight: 700;">{{ titulo }}</span>
    <span style="font-size: 9px; color: #52525b;">{{ activo ? "ACTIVO" : "INACTIVO" }}</span>
  </div>
  <qrcode size="18mm" ecc="M">{{ codigo }}</qrcode>
</div>`;

function buildInitialValues(): DesignFormValues {
  return {
    nombre: "Nueva etiqueta",
    htmlTemplate: STARTER_HTML,
    pageConfig: { ...DEFAULT_PAGE_CONFIG },
    parametros: [
      {
        nombre: "titulo",
        tipo: "string",
        placeholder: "Laptop Dell",
        requerido: true,
      },
      {
        nombre: "codigo",
        tipo: "string",
        placeholder: "ACT-001",
        requerido: true,
      },
      {
        nombre: "activo",
        tipo: "boolean",
        placeholder: "true",
        requerido: true,
      },
    ],
  };
}

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function useDesignEditor(designId: number | null) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();

  const loading = ref(false);
  const saving = ref(false);
  const lastValidPreview = ref<PreviewResult | null>(null);
  const previewError = ref<string | null>(null);
  const diagnostics = ref<Diagnostic[]>([]);

  const {
    handleSubmit,
    defineField,
    errors,
    meta,
    values,
    resetForm,
    setFieldValue,
  } = useForm<DesignFormValues>({
    validationSchema: designValidationSchema,
    initialValues: buildInitialValues(),
  });

  const [nombre] = defineField("nombre");
  const [htmlTemplate] = defineField("htmlTemplate");
  const {
    fields: paramFields,
    push: pushParam,
    remove: removeParam,
  } = useFieldArray<DesignParameterInput>("parametros");

  let renderSeq = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let unlistenWindowClose: (() => void) | null = null;

  async function runPreview() {
    const seq = ++renderSeq;
    const raw = clonePlain(values);
    const paramsWithIds = raw.parametros.map((p, idx) => ({
      ...p,
      id: idx + 1,
      orden: idx,
    }));

    try {
      const res = await renderPreviewInWorker(
        raw.htmlTemplate,
        paramsWithIds,
        raw.pageConfig,
      );
      if (seq !== renderSeq) return;
      lastValidPreview.value = res;
      previewError.value = null;
      diagnostics.value = res.diagnostics;
    } catch (err) {
      if (seq !== renderSeq) return;
      if (err instanceof PreviewError) {
        previewError.value = err.message;
        diagnostics.value = err.diagnostics;
      } else {
        previewError.value = err instanceof Error ? err.message : String(err);
        diagnostics.value = [];
      }
    }
  }

  function schedulePreview() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void runPreview();
    }, 250);
  }

  watch(values, schedulePreview, { deep: true });

  onMounted(async () => {
    if (designId !== null) {
      loading.value = true;
      try {
        const detail = await designsRepo.getById(designId);
        resetForm(
          {
            values: {
              nombre: detail.nombre,
              htmlTemplate: detail.htmlTemplate,
              pageConfig: { ...detail.pageConfig },
              parametros: detail.parametros.map((p) => ({
                nombre: p.nombre,
                tipo: p.tipo,
                placeholder: p.placeholder,
                requerido: p.requerido,
              })),
            },
          },
          { force: true },
        );
      } catch (err) {
        toast.add({
          severity: "error",
          summary: "Error al cargar",
          detail: err instanceof Error ? err.message : String(err),
          life: 4000,
        });
        void router.replace({ name: "gallery" });
        return;
      } finally {
        loading.value = false;
      }
    }

    await runPreview();

    const appWindow = getCurrentWindow();
    unlistenWindowClose = await appWindow.onCloseRequested((event) => {
      if (!meta.value.dirty) return;
      event.preventDefault();
      confirm.require({
        header: "Cambios sin guardar",
        message:
          "Tienes cambios sin guardar. ¿Seguro que deseas cerrar la ventana?",
        icon: "pi pi-exclamation-triangle",
        rejectProps: {
          label: "Cancelar",
          severity: "secondary",
          outlined: true,
        },
        acceptProps: { label: "Cerrar sin guardar", severity: "danger" },
        accept: async () => {
          resetForm({ values: clonePlain(values) }, { force: true });
          await appWindow.destroy();
        },
      });
    });
  });

  onUnmounted(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    unlistenWindowClose?.();
  });

  onBeforeRouteLeave((_to, _from, next) => {
    if (!meta.value.dirty) {
      next();
      return;
    }
    confirm.require({
      header: "Cambios sin guardar",
      message: "Tienes cambios sin guardar. ¿Deseas salir sin guardar?",
      icon: "pi pi-exclamation-triangle",
      rejectProps: {
        label: "Seguir editando",
        severity: "secondary",
        outlined: true,
      },
      acceptProps: { label: "Salir", severity: "danger" },
      accept: () => next(),
      reject: () => next(false),
    });
  });

  const saveDesign = handleSubmit(
    async (formValues) => {
      saving.value = true;
      try {
        // Asegura que el snapshot SVG corresponda exactamente al último estado guardado
        await runPreview();

        const cleanValues = clonePlain(formValues);
        const payload = {
          nombre: formValues.nombre.trim(),
          htmlTemplate: formValues.htmlTemplate,
          previewSvg: lastValidPreview.value?.svg ?? null,
          pageConfig: formValues.pageConfig,
          parametros: formValues.parametros,
        };

        const saved =
          designId === null
            ? await designsRepo.create(payload)
            : await designsRepo.update(designId, payload);

        resetForm({ values: cleanValues }, { force: true });
        toast.add({
          severity: "success",
          summary: "Diseño guardado",
          detail: `"${saved.nombre}" se guardó correctamente.`,
          life: 2500,
        });

        if (designId === null) {
          await router.replace({
            name: "design-edit",
            params: { id: saved.id },
          });
        }
      } catch (err) {
        toast.add({
          severity: "error",
          summary: "No se pudo guardar",
          detail: err instanceof Error ? err.message : String(err),
          life: 4000,
        });
      } finally {
        saving.value = false;
      }
    },
    () => {
      toast.add({
        severity: "warn",
        summary: "Revisa el formulario",
        detail: "Hay errores de validación en el nombre, parámetros o página.",
        life: 3500,
      });
    },
  );

  function downloadSampleJson() {
    const sampleObj: Record<string, string | number | boolean> = {};
    for (const p of values.parametros) {
      const key = p.nombre.trim();
      if (!key) continue;
      if (p.tipo === "number") sampleObj[key] = Number(p.placeholder) || 0;
      else if (p.tipo === "boolean")
        sampleObj[key] = p.placeholder.trim() === "true";
      else sampleObj[key] = p.placeholder;
    }

    const blob = new Blob([JSON.stringify([sampleObj], null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${values.nombre.trim().toLowerCase().replace(/\s+/g, "_") || "ejemplo"}_ejemplo.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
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
    setFieldValue,
    lastValidPreview,
    previewError,
    diagnostics,
    saveDesign,
    downloadSampleJson,
  };
}
