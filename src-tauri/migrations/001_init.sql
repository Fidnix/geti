PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS disenos (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre              TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
    html_template       TEXT NOT NULL DEFAULT '',
    preview_svg         TEXT, -- Snapshot SVG generado al guardar (para las cards de Pantalla 1)

    -- Dimensiones físicas de la etiqueta individual (en mm)
    etiqueta_ancho_mm   REAL NOT NULL DEFAULT 50.0  CHECK (etiqueta_ancho_mm > 0),
    etiqueta_alto_mm    REAL NOT NULL DEFAULT 30.0  CHECK (etiqueta_alto_mm > 0),

    -- Configuración de página para impresión (en mm)
    pagina_preset       TEXT NOT NULL DEFAULT 'A4'
                        CHECK (pagina_preset IN ('A4', 'LETTER', 'CUSTOM')),
    pagina_ancho_mm     REAL NOT NULL DEFAULT 210.0 CHECK (pagina_ancho_mm > 0),
    pagina_alto_mm      REAL NOT NULL DEFAULT 297.0 CHECK (pagina_alto_mm > 0),
    pagina_orientacion  TEXT NOT NULL DEFAULT 'portrait'
                        CHECK (pagina_orientacion IN ('portrait', 'landscape')),

    margen_superior_mm  REAL NOT NULL DEFAULT 10.0  CHECK (margen_superior_mm >= 0),
    margen_inferior_mm  REAL NOT NULL DEFAULT 10.0  CHECK (margen_inferior_mm >= 0),
    margen_izquierdo_mm REAL NOT NULL DEFAULT 10.0  CHECK (margen_izquierdo_mm >= 0),
    margen_derecho_mm   REAL NOT NULL DEFAULT 10.0  CHECK (margen_derecho_mm >= 0),
    espaciado_x_mm      REAL NOT NULL DEFAULT 2.0   CHECK (espaciado_x_mm >= 0),
    espaciado_y_mm      REAL NOT NULL DEFAULT 2.0   CHECK (espaciado_y_mm >= 0),
    mostrar_guias_corte INTEGER NOT NULL DEFAULT 0  CHECK (mostrar_guias_corte IN (0, 1)),

    creado_en           TEXT NOT NULL DEFAULT (datetime('now')),
    actualizado_en      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS diseno_parametros (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    diseno_id   INTEGER NOT NULL,
    nombre      TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
    tipo        TEXT NOT NULL CHECK (tipo IN ('string', 'number', 'boolean')),
    placeholder TEXT NOT NULL, -- Almacenado como texto y parseado según 'tipo'
    requerido   INTEGER NOT NULL DEFAULT 1 CHECK (requerido IN (0, 1)),
    orden       INTEGER NOT NULL DEFAULT 0,

    FOREIGN KEY (diseno_id) REFERENCES disenos(id) ON DELETE CASCADE,
    UNIQUE (diseno_id, nombre)
);

CREATE INDEX IF NOT EXISTS idx_diseno_parametros_diseno_id
    ON diseno_parametros (diseno_id, orden);

-- Mantiene actualizado el timestamp al editar un diseño
CREATE TRIGGER IF NOT EXISTS trg_disenos_actualizado_en
AFTER UPDATE ON disenos
FOR EACH ROW
WHEN NEW.actualizado_en = OLD.actualizado_en
BEGIN
    UPDATE disenos
    SET actualizado_en = datetime('now')
    WHERE id = OLD.id;
END;

