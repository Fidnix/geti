use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

use chrono::Local;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::error::AppError;

pub struct ZipArtifact {
    pub path: PathBuf,
    pub file_name: String,
}

pub fn write_export_zip<F>(
    downloads_dir: &Path,
    design_name: &str,
    pdf_bytes: &[u8],
    svgs: &[String],
    mut on_entry_written: F,
) -> Result<ZipArtifact, AppError>
where
    F: FnMut(usize, usize),
{
    let slug = sanitize_filename(design_name);
    let stamp = Local::now().format("%Y_%m_%d_%H%M%S_%3f");
    let file_name = format!("{slug}_{stamp}.zip");

    let final_path = downloads_dir.join(&file_name);
    let tmp_path = downloads_dir.join(format!(".{file_name}.tmp"));

    let result = (|| -> Result<(), AppError> {
        let file = File::create(&tmp_path)?;
        let mut zip = ZipWriter::new(file);
        let opts = SimpleFileOptions::default()
            .compression_method(CompressionMethod::Deflated)
            .unix_permissions(0o644);

        let total_entries = svgs.len() + 1;

        zip.start_file("etiquetas.pdf", opts)?;
        zip.write_all(pdf_bytes)?;
        on_entry_written(1, total_entries);

        // Mínimo 4 dígitos (etiqueta_0001.svg), crece automáticamente si hay >= 10000
        let pad_width = svgs.len().to_string().len().max(4);
        for (idx, svg) in svgs.iter().enumerate() {
            let entry_name = format!("svgs/etiqueta_{:0width$}.svg", idx + 1, width = pad_width);
            zip.start_file(entry_name, opts)?;
            zip.write_all(svg.as_bytes())?;
            on_entry_written(idx + 2, total_entries);
        }

        zip.finish()?;
        fs::rename(&tmp_path, &final_path)?;
        Ok(())
    })();

    if result.is_err() {
        let _ = fs::remove_file(&tmp_path);
    }
    result?;

    Ok(ZipArtifact {
        path: final_path,
        file_name,
    })
}

fn sanitize_filename(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut last_was_sep = false;

    for ch in raw.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            last_was_sep = false;
        } else if !last_was_sep && !out.is_empty() {
            out.push('_');
            last_was_sep = true;
        }
    }

    let trimmed = out.trim_end_matches('_');
    if trimmed.is_empty() {
        "etiquetas".to_string()
    } else {
        trimmed.chars().take(48).collect()
    }
}
