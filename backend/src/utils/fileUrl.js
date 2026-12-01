// Turns a multer file object into the public URL stored in the database.
// Isolated here so that moving from local disk to object storage later
// means changing this function, not every service that saves an image.

const env = require('../config/env');

function fileToPublicUrl(file) {
  if (!file) return undefined;
  return `/${env.uploadDir}/${file.filename}`;
}

module.exports = { fileToPublicUrl };
