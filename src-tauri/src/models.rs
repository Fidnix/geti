use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PageOrientation {
    Portrait,
    Landscape,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PageConfig {
    pub etiqueta_ancho_mm: f32,
    pub etiqueta_alto_mm: f32,
    pub pagina_ancho_mm: f32,
    pub pagina_alto_mm: f32,
    pub pagina_orientacion: PageOrientation,
    pub margen_superior_mm: f32,
    pub margen_inferior_mm: f32,
    pub margen_izquierdo_mm: f32,
    pub margen_derecho_mm: f32,
    pub espaciado_x_mm: f32,
    pub espaciado_y_mm: f32,
    pub mostrar_guias_corte: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportPayload {
    pub design_name: String,
    pub page_config: PageConfig,
    /// SVGs canónicos generados por Satori en el Web Worker (1 por registro)
    pub svgs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase", tag = "event", content = "data")]
pub enum ExportEvent {
    Started {
        total_labels: usize,
        total_pages: usize,
    },
    PdfProgress {
        current: usize,
        total: usize,
    },
    ZipProgress {
        current: usize,
        total: usize,
    },
    Finished {
        zip_path: String,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub zip_path: String,
    pub file_name: String,
    pub total_labels: usize,
    pub total_pages: usize,
}
