const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const directorio = path.join(__dirname, '../../uploads/incidencias');
fs.mkdirSync(directorio, { recursive: true });

const extensiones = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, directorio),
  filename: (_req, file, cb) => {
    const extension = extensiones[file.mimetype] || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
  }
});

const uploadIncidencia = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!extensiones[file.mimetype]) {
      return cb(new Error('La evidencia debe ser JPG, PNG o WEBP'));
    }
    return cb(null, true);
  }
});

module.exports = uploadIncidencia;
