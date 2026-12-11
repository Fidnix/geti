use std::collections::HashMap;

use pdf_writer::{Chunk, Content, Finish, Name, Pdf, Rect, Ref};
use svg2pdf::ConversionOptions;
use svg2pdf::usvg::{Options as UsvgOptions, Tree};

use crate::error::AppError;
use crate::imposition::{ImpositionPlan, Placement};

const PT_PER_MM: f32 = 72.0 / 25.4;
const USVG_DPI: f32 = 96.0;

pub fn build_pdf<F>(
    svgs: &[String],
    plan: &ImpositionPlan,
    show_cut_guides: bool,
    mut on_label_done: F,
) -> Result<Vec<u8>, AppError>
where
    F: FnMut(usize, usize),
{
    let mut pdf = Pdf::new();
    let mut alloc = Ref::new(1);

    let catalog_id = alloc.bump();
    let page_tree_id = alloc.bump();

    let page_w_pt = plan.page_width_mm * PT_PER_MM;
    let page_h_pt = plan.page_height_mm * PT_PER_MM;
    let label_w_pt = plan.label_width_mm * PT_PER_MM;
    let label_h_pt = plan.label_height_mm * PT_PER_MM;

    // Sin load_system_fonts(): Satori ya trazó todo el texto a <path>
    let mut usvg_opts = UsvgOptions::default();
    usvg_opts.dpi = USVG_DPI;

    let conv_opts = ConversionOptions::default();

    let mut page_ids = Vec::with_capacity(plan.pages.len());
    let mut processed = 0usize;
    let total = svgs.len();

    for page_layout in &plan.pages {
        let page_id = alloc.bump();
        let content_id = alloc.bump();
        page_ids.push(page_id);

        let mut xobjects: Vec<(String, Ref)> = Vec::with_capacity(page_layout.placements.len());
        let mut content = Content::new();

        for (slot_idx, placement) in page_layout.placements.iter().enumerate() {
            let svg_src = &svgs[placement.label_index];
            let label_num = placement.label_index + 1;

            let tree = Tree::from_str(svg_src, &usvg_opts).map_err(|e| AppError::SvgParse {
                index: label_num,
                detail: e.to_string(),
            })?;

            let (chunk, local_xobj_id) =
                svg2pdf::to_chunk(&tree, conv_opts).map_err(|e| AppError::PdfConvert {
                    index: label_num,
                    detail: e.to_string(),
                })?;

            // Renumerar en un Chunk temporal y fusionarlo al Pdf maestro
            let mut id_map: HashMap<Ref, Ref> = HashMap::new();
            let mut renumbered = Chunk::new();
            chunk.renumber_into(&mut renumbered, |old| {
                *id_map.entry(old).or_insert_with(|| alloc.bump())
            });
            pdf.extend(&renumbered);

            let global_xobj_id = id_map[&local_xobj_id];
            let xobj_name = format!("L{slot_idx}");
            xobjects.push((xobj_name.clone(), global_xobj_id));

            // to_chunk emite el XObject en unidades de tree.size() (px a 96 DPI);
            // dividir label_*_pt entre tree.size() convierte directo a puntos PDF exactos
            let tree_w = tree.size().width();
            let tree_h = tree.size().height();
            let scale_x = if tree_w > 0.0 {
                label_w_pt / tree_w
            } else {
                1.0
            };
            let scale_y = if tree_h > 0.0 {
                label_h_pt / tree_h
            } else {
                1.0
            };

            // Inversión del eje Y (PDF parte desde la esquina inferior izquierda)
            let x_pt = placement.x_mm * PT_PER_MM;
            let y_pt = page_h_pt - (placement.y_mm + plan.label_height_mm) * PT_PER_MM;

            content.save_state();
            // Clipping duro al rectángulo físico de la etiqueta
            content.rect(x_pt, y_pt, label_w_pt, label_h_pt);
            content.clip_nonzero();
            content.end_path();

            content.transform([label_w_pt, 0.0, 0.0, label_h_pt, x_pt, y_pt]);
            content.x_object(Name(xobj_name.as_bytes()));
            content.restore_state();

            processed += 1;
            on_label_done(processed, total);
        }

        if show_cut_guides {
            draw_cut_guides(
                &mut content,
                &page_layout.placements,
                page_h_pt,
                label_w_pt,
                label_h_pt,
            );
        }

        let stream_bytes = content.finish();
        pdf.stream(content_id, &stream_bytes);

        let mut page = pdf.page(page_id);
        page.parent(page_tree_id);
        page.media_box(Rect::new(0.0, 0.0, page_w_pt, page_h_pt));
        page.contents(content_id);

        let mut resources = page.resources();
        let mut xobj_dict = resources.x_objects();
        for (name, obj_ref) in &xobjects {
            xobj_dict.pair(Name(name.as_bytes()), *obj_ref);
        }
        xobj_dict.finish();
        resources.finish();
        page.finish();
    }

    pdf.pages(page_tree_id)
        .kids(page_ids.iter().copied())
        .count(page_ids.len() as i32);

    pdf.catalog(catalog_id).pages(page_tree_id);

    Ok(pdf.finish())
}

fn draw_cut_guides(
    content: &mut Content,
    placements: &[Placement],
    page_h_pt: f32,
    label_w_pt: f32,
    label_h_pt: f32,
) {
    content.save_state();
    content.set_stroke_gray(0.65);
    content.set_line_width(0.25);
    content.set_dash_pattern([2.0, 2.0], 0.0);

    for p in placements {
        let x_pt = p.x_mm * PT_PER_MM;
        let y_pt = page_h_pt - p.y_mm * PT_PER_MM - label_h_pt;
        content.rect(x_pt, y_pt, label_w_pt, label_h_pt);
    }

    content.stroke();
    content.restore_state();
}
