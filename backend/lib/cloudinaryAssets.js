const cloudinary = require("./cloudinary");

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Only matches images this app uploaded into the given folder. External URLs,
// GitHub avatars, Gravatar and seeded images (strand/seed/...) never match.
function getOwnedPublicId(url, folder) {
    if (!url) return null;
    const re = new RegExp(
        `/upload/(?:v\\d+/)?(${escapeRegExp(folder)}/[^.]+)\\.[a-z0-9]+$`,
        "i"
    );
    const match = url.match(re);
    return match ? match[1] : null;
}

async function destroyOwnedImage(url, folder) {
    const publicId = getOwnedPublicId(url, folder);
    if (!publicId) return;
    try {
        await cloudinary.uploader.destroy(publicId);
    } catch (err) {
        console.error("Cloudinary cleanup failed:", err);
    }
}

module.exports = { getOwnedPublicId, destroyOwnedImage };