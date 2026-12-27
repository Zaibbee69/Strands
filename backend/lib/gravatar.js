const crypto = require("node:crypto");

// No email in the schema, so hash the username. Gravatar returns a generated
// identicon for any hash it doesn't know, which is exactly what we want.
function gravatarUrl(seed) {
    const hash = crypto
        .createHash("md5")
        .update(String(seed).trim().toLowerCase())
        .digest("hex");
    return `https://www.gravatar.com/avatar/${hash}?d=identicon&s=200`;
}

module.exports = { gravatarUrl };