use std::path::PathBuf;

use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

use crate::archive::write_export_zip;
use crate::error::AppError;
use crate::imposition::compute_imposition;
use crate::models::{ExportEvent, ExportPayload, ExportResult};
use crate::pdf::build_pdf;

#[tauri::command]
pub async fn export_labels_zip(
    app: AppHandle,
    payload: ExportPayload,
    on_event: Channel<ExportEvent>,
) -> Result<ExportResult, AppError> {
    let downloads_dir = app
        .path()
        .download_dir()
        .map_err(|_| AppError::DownloadDirUnavailable)?;

    tauri::async_runtime::spawn_blocking(move || {
        let plan = compute_imposition(&payload.page_config, payload.svgs.len())?;
        let total_labels = payload.svgs.len();
        let total_pages = plan.pages.len();

        let _ = on_event.send(ExportEvent::Started {
            total_labels,
            total_pages,
        });

        let pdf_bytes = build_pdf(
            &payload.svgs,
            &plan,
            payload.page_config.mostrar_guias_corte,
            |current, total| {
                let _ = on_event.send(ExportEvent::PdfProgress { current, total });
            },
        )?;

        let artifact = write_export_zip(
            &downloads_dir,
            &payload.design_name,
            &pdf_bytes,
            &payload.svgs,
            |current, total| {
                let _ = on_event.send(ExportEvent::ZipProgress { current, total });
            },
        )?;

        let zip_path = artifact.path.to_string_lossy().into_owned();
        let _ = on_event.send(ExportEvent::Finished {
            zip_path: zip_path.clone(),
        });

        Ok(ExportResult {
            zip_path,
            file_name: artifact.file_name,
            total_labels,
            total_pages,
        })
    })
    .await
    .map_err(|e| AppError::TaskJoin(e.to_string()))?
}

#[tauri::command]
pub fn reveal_in_downloads(app: AppHandle, path: String) -> Result<(), AppError> {
    let downloads_dir = app
        .path()
        .download_dir()
        .map_err(|_| AppError::DownloadDirUnavailable)?
        .canonicalize()?;

    let target = PathBuf::from(&path).canonicalize()?;
    if !target.starts_with(&downloads_dir) {
        return Err(AppError::PathOutsideDownloads);
    }

    app.opener()
        .reveal_item_in_dir(&target)
        .map_err(|e| AppError::Opener(e.to_string()))
}
