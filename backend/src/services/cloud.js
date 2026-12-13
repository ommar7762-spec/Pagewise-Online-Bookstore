const cloudinary = require('cloudinary').v2; // configured automatically from the CLOUDINARY_URL env var
const { HttpError } = require('../utils/errors');

/** Upload an image buffer to Cloudinary and resolve with its HTTPS URL. */
function uploadImage(buffer) {
  if (!process.env.CLOUDINARY_URL) {
    return Promise.reject(new HttpError(503, 'File storage is not configured', 'STORAGE_UNAVAILABLE'));
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'bookstore/covers', resource_type: 'image' },
      (err, result) => (err ? reject(err) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });
}

module.exports = { uploadImage };
