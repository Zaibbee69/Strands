const cloudinary = require("../lib/cloudinary");

const UPLOAD_TYPES = {
    post: { folder: "strand/posts" },
    avatar: {
        folder: "strand/avatars",
        transformation: "c_fill,g_auto,h_400,w_400",
    },
};

function getUploadSignature(req, res, next) {
    try {
        const type = req.query.type === "avatar" ? "avatar" : "post";
        const { folder, transformation } = UPLOAD_TYPES[type];
        const timestamp = Math.round(Date.now() / 1000);

        // Every param listed here is locked in by the signature, so the client
        // must send these exact values back to Cloudinary.
        const paramsToSign = { timestamp, folder };
        if (transformation) paramsToSign.transformation = transformation;

        const signature = cloudinary.utils.api_sign_request(
            paramsToSign,
            process.env.CLOUDINARY_API_SECRET
        );

        return res.status(200).json({
            signature,
            timestamp,
            folder,
            transformation: transformation ?? null,
            apiKey: process.env.CLOUDINARY_API_KEY,
            cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { getUploadSignature };