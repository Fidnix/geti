use crate::error::AppError;
use crate::models::{PageConfig, PageOrientation};

const EPSILON_MM: f32 = 1e-3;

#[derive(Debug, Clone, Copy)]
pub struct Placement {
    /// Índice dentro del vector de SVGs (0-based)
    pub label_index: usize,
    /// Coordenada X desde el borde izquierdo de la hoja (mm)
    pub x_mm: f32,
    /// Coordenada Y desde el borde superior de la hoja (mm)
    pub y_mm: f32,
}

#[derive(Debug, Clone)]
pub struct PageLayout {
    pub page_index: usize,
    pub placements: Vec<Placement>,
}

#[derive(Debug, Clone)]
pub struct ImpositionPlan {
    pub page_width_mm: f32,
    pub page_height_mm: f32,
    pub label_width_mm: f32,
    pub label_height_mm: f32,
    pub cols: usize,
    pub rows: usize,
    pub per_page: usize,
    pub pages: Vec<PageLayout>,
}

pub fn compute_imposition(
    cfg: &PageConfig,
    total_labels: usize,
) -> Result<ImpositionPlan, AppError> {
    if total_labels == 0 {
        return Err(AppError::EmptyBatch);
    }
    if cfg.etiqueta_ancho_mm <= 0.0
        || cfg.etiqueta_alto_mm <= 0.0
        || cfg.pagina_ancho_mm <= 0.0
        || cfg.pagina_alto_mm <= 0.0
    {
        return Err(AppError::InvalidPageConfig(
            "Las dimensiones deben ser mayores a 0 mm".into(),
        ));
    }
    if cfg.margen_superior_mm < 0.0
        || cfg.margen_inferior_mm < 0.0
        || cfg.margen_izquierdo_mm < 0.0
        || cfg.margen_derecho_mm < 0.0
        || cfg.espaciado_x_mm < 0.0
        || cfg.espaciado_y_mm < 0.0
    {
        return Err(AppError::InvalidPageConfig(
            "Márgenes y espaciados no pueden ser negativos".into(),
        ));
    }

    // Convención: pagina_ancho_mm/pagina_alto_mm guardan el formato base vertical;
    // Landscape intercambia ancho y alto.
    let (page_w, page_h) = match cfg.pagina_orientacion {
        PageOrientation::Portrait => (cfg.pagina_ancho_mm, cfg.pagina_alto_mm),
        PageOrientation::Landscape => (cfg.pagina_alto_mm, cfg.pagina_ancho_mm),
    };

    let usable_w = page_w - cfg.margen_izquierdo_mm - cfg.margen_derecho_mm;
    let usable_h = page_h - cfg.margen_superior_mm - cfg.margen_inferior_mm;

    let cols = fit_count(usable_w, cfg.etiqueta_ancho_mm, cfg.espaciado_x_mm);
    let rows = fit_count(usable_h, cfg.etiqueta_alto_mm, cfg.espaciado_y_mm);

    if cols == 0 || rows == 0 {
        return Err(AppError::PageOverflow {
            label_w: cfg.etiqueta_ancho_mm,
            label_h: cfg.etiqueta_alto_mm,
            usable_w: usable_w.max(0.0),
            usable_h: usable_h.max(0.0),
        });
    }

    let per_page = cols * rows;
    let total_pages = total_labels.div_ceil(per_page);
    let mut pages = Vec::with_capacity(total_pages);

    for page_index in 0..total_pages {
        let start = page_index * per_page;
        let end = (start + per_page).min(total_labels);
        let mut placements = Vec::with_capacity(end - start);

        for (slot, label_index) in (start..end).enumerate() {
            let col = slot % cols;
            let row = slot / cols;

            let x_mm = cfg.margen_izquierdo_mm
                + (col as f32) * (cfg.etiqueta_ancho_mm + cfg.espaciado_x_mm);
            let y_mm =
                cfg.margen_superior_mm + (row as f32) * (cfg.etiqueta_alto_mm + cfg.espaciado_y_mm);

            placements.push(Placement {
                label_index,
                x_mm,
                y_mm,
            });
        }

        pages.push(PageLayout {
            page_index,
            placements,
        });
    }

    Ok(ImpositionPlan {
        page_width_mm: page_w,
        page_height_mm: page_h,
        label_width_mm: cfg.etiqueta_ancho_mm,
        label_height_mm: cfg.etiqueta_alto_mm,
        cols,
        rows,
        per_page,
        pages,
    })
}

fn fit_count(usable: f32, item: f32, gap: f32) -> usize {
    if usable + EPSILON_MM < item {
        return 0;
    }
    ((usable + gap + EPSILON_MM) / (item + gap)).floor() as usize
}
