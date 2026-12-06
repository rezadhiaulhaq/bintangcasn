const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

function createDiskImageUpload(subFolder) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const target = path.join(uploadDir, subFolder);
      if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
      cb(null, target);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_EXT.includes(ext) || !ALLOWED_MIME.includes(file.mimetype)) {
        return cb(new Error('Format gambar harus JPG, JPEG, PNG, atau WEBP yang valid.'));
      }
      cb(null, true);
    },
  });
}

const uploadImage = createDiskImageUpload('images');
const uploadProof = createDiskImageUpload(path.join('private', 'proofs'));

const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.xls') {
      return cb(new Error('File harus berformat Excel (.xlsx).'));
    }
    cb(null, true);
  },
});

const BLOCKED_MAIL_EXT = new Set(['.exe', '.bat', '.cmd', '.sh', '.ps1', '.msi', '.vbs', '.js']);

const uploadMailAttachments = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (BLOCKED_MAIL_EXT.has(ext)) {
      return cb(new Error('Jenis file lampiran tidak diizinkan demi keamanan.'));
    }
    cb(null, true);
  },
});

module.exports = { uploadImage, uploadProof, uploadExcel, uploadMailAttachments };
