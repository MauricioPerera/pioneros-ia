CREATE TABLE IF NOT EXISTS pioneros_textos (
  proyecto TEXT NOT NULL,
  ficha TEXT NOT NULL,
  huella TEXT NOT NULL,
  contenido TEXT NOT NULL,
  PRIMARY KEY(proyecto,ficha)
);
