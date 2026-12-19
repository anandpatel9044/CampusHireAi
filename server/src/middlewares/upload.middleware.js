import multer from 'multer';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPE = 'application/pdf';

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (file.mimetype === ALLOWED_MIME_TYPE) {
    cb(null, true);
    return;
  }

  const error = new Error('Only PDF files (application/pdf) are allowed.');
  error.statusCode = 400;
  cb(error, false);
};

export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter,
});

export default upload;
