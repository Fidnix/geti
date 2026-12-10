use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("No se recibieron etiquetas para exportar")]
    EmptyBatch,

    #[error("Configuración de página inválida: {0}")]
    InvalidPageConfig(String),

    #[error(
        "La etiqueta ({label_w}×{label_h} mm) no cabe en el área útil ({usable_w:.1}×{usable_h:.1} mm)"
    )]
    PageOverflow {
        label_w: f32,
        label_h: f32,
        usable_w: f32,
        usable_h: f32,
    },

    #[error("Error al parsear el SVG de la etiqueta #{index}: {detail}")]
    SvgParse { index: usize, detail: String },

    #[error("Error al convertir a PDF la etiqueta #{index}: {detail}")]
    PdfConvert { index: usize, detail: String },

    #[error("No se pudo resolver la carpeta de Descargas del sistema")]
    DownloadDirUnavailable,

    #[error("Ruta fuera de la carpeta de Descargas")]
    PathOutsideDownloads,

    #[error("Error de entrada/salida: {0}")]
    Io(#[from] std::io::Error),

    #[error("Error al empaquetar ZIP: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("Error interno de ejecución: {0}")]
    TaskJoin(String),

    #[error("No se pudo abrir el archivo en el explorador: {0}")]
    Opener(String),
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::EmptyBatch => "EMPTY_BATCH",
            Self::InvalidPageConfig(_) => "INVALID_PAGE_CONFIG",
            Self::PageOverflow { .. } => "PAGE_OVERFLOW",
            Self::SvgParse { .. } => "SVG_PARSE",
            Self::PdfConvert { .. } => "PDF_CONVERT",
            Self::DownloadDirUnavailable => "DOWNLOAD_DIR_UNAVAILABLE",
            Self::PathOutsideDownloads => "PATH_OUTSIDE_DOWNLOADS",
            Self::Io(_) => "IO_ERROR",
            Self::Zip(_) => "ZIP_ERROR",
            Self::TaskJoin(_) => "TASK_JOIN",
            Self::Opener(_) => "OPENER_ERROR",
        }
    }
}

#[derive(Serialize)]
struct SerializedError {
    code: &'static str,
    message: String,
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        SerializedError {
            code: self.code(),
            message: self.to_string(),
        }
        .serialize(serializer)
    }
}
