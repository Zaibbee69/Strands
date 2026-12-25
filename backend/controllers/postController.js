const prisma = require("../prisma/prismaClient");
const cloudinary = require("../lib/cloudinary");

// Extract the Cloudinary public_id from a delivery URL, but ONLY for images this
// app uploaded through the post flow (strand/posts/...). Pasted external URLs and
// seeded images (strand/seed/...) never match, so they're never touched.
function getOwnedPublicId(url) {
    const match = url?.match(/\/upload\/(?:v\d+\/)?(strand\/posts\/[^.]+)\.[a-z0-9]+$/i);
    return match ? match[1] : null;
}

async function getPosts(req, res, next) {
    try {
        const currentUserId = req.user.id;
        const { authorId, liked } = req.query;
        const feed = req.query.feed === "following" ? "following" : "recent";
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
        const skip = (page - 1) * limit;

        let where = {};

        if (authorId) {
            where = { authorId };
        } else if (liked === "true") {
            where = {
                votes: { some: { userId: currentUserId, type: "LIKE" } },
            };
        } else if (feed === "following") {
            const following = await prisma.follow.findMany({
                where: { followerId: currentUserId, status: "ACCEPTED" },
                select: { followingId: true },
            });
            const followingIds = following.map((f) => f.followingId);

            if (followingIds.length === 0) {
                return res.status(200).json({ posts: [], hasMore: false, page });
            }

            where = { authorId: { in: followingIds } };
        }

        const posts = await prisma.post.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip,
            take: limit + 1,
            include: {
                author: { select: { id: true, username: true, avatarUrl: true } },
                votes: { select: { userId: true, type: true } },
                _count: { select: { comments: true } },
            },
        });

        const hasMore = posts.length > limit;
        const pagePosts = hasMore ? posts.slice(0, limit) : posts;

        const formatted = pagePosts.map((post) => {
            const likeCount = post.votes.filter((v) => v.type === "LIKE").length;
            const dislikeCount = post.votes.filter((v) => v.type === "DISLIKE").length;
            const userVoteEntry = post.votes.find((v) => v.userId === currentUserId);

            return {
                id: post.id,
                content: post.content,
                imageUrl: post.imageUrl,
                createdAt: post.createdAt,
                editedAt: post.editedAt,
                author: post.author,
                score: likeCount - dislikeCount,
                commentCount: post._count.comments,
                userVote: userVoteEntry ? userVoteEntry.type : null,
            };
        });

        return res.status(200).json({ posts: formatted, hasMore, page });
    } catch (err) {
        next(err);
    }
}

async function createPost(req, res, next) {
    try {
        const authorId = req.user.id;
        const { content, imageUrl } = req.body;

        if (!content || !content.trim()) {
            return res.status(400).json({ message: "Post content cannot be empty" });
        }

        if (content.length > 2000) {
            return res.status(400).json({ message: "Post content is too long" });
        }

        const post = await prisma.post.create({
            data: {
                content: content.trim(),
                imageUrl: imageUrl || null,
                authorId,
            },
            include: {
                author: { select: { id: true, username: true, avatarUrl: true } },
            },
        });

        return res.status(201).json({
            message: "Post created successfully",
            post: {
                id: post.id,
                content: post.content,
                imageUrl: post.imageUrl,
                createdAt: post.createdAt,
                author: post.author,
                editedAt: post.editedAt,
                score: 0,
                commentCount: 0,
                userVote: null,
            },
        });
    } catch (err) {
        next(err);
    }
}

async function getPost(req, res, next) {
    try {
        const currentUserId = req.user.id;
        const { id } = req.params;

        const post = await prisma.post.findUnique({
            where: { id },
            include: {
                author: { select: { id: true, username: true, avatarUrl: true } },
                votes: { select: { userId: true, type: true } },
                _count: { select: { comments: true } },
            },
        });

        if (!post) {
            return res.status(404).json({ message: "Post not found" });
        }

        const likeCount = post.votes.filter((v) => v.type === "LIKE").length;
        const dislikeCount = post.votes.filter((v) => v.type === "DISLIKE").length;
        const userVoteEntry = post.votes.find((v) => v.userId === currentUserId);

        return res.status(200).json({
            id: post.id,
            content: post.content,
            imageUrl: post.imageUrl,
            createdAt: post.createdAt,
            editedAt: post.editedAt,
            author: post.author,
            score: likeCount - dislikeCount,
            commentCount: post._count.comments,
            userVote: userVoteEntry ? userVoteEntry.type : null,
        });
    } catch (err) {
        next(err);
    }
}


async function updatePost(req, res, next) {
    try {
        const { id } = req.params;
        const { content } = req.body;

        if (!content || !content.trim()) {
            return res.status(400).json({ message: "Post content cannot be empty" });
        }
        if (content.length > 2000) {
            return res.status(400).json({ message: "Post content is too long" });
        }

        const post = await prisma.post.findUnique({ where: { id } });
        if (!post) {
            return res.status(404).json({ message: "Post not found" });
        }
        if (post.authorId !== req.user.id) {
            return res.status(403).json({ message: "You can only edit your own posts" });
        }

        const trimmed = content.trim();

        // Nothing changed: don't stamp it as edited
        if (trimmed === post.content) {
            return res.status(200).json({
                post: { id: post.id, content: post.content, editedAt: post.editedAt },
            });
        }

        const updated = await prisma.post.update({
            where: { id },
            data: { content: trimmed, editedAt: new Date() },
            select: { id: true, content: true, editedAt: true },
        });

        return res.status(200).json({ post: updated });
    } catch (err) {
        next(err);
    }
}

async function deletePost(req, res, next) {
    try {
        const { id } = req.params;

        const post = await prisma.post.findUnique({ where: { id } });
        if (!post) {
            return res.status(404).json({ message: "Post not found" });
        }
        if (post.authorId !== req.user.id) {
            return res.status(403).json({ message: "You can only delete your own posts" });
        }

        // Comments, votes and notifications go with it via onDelete: Cascade
        await prisma.post.delete({ where: { id } });

        // Best-effort image cleanup: a Cloudinary hiccup must not fail the delete
        const publicId = getOwnedPublicId(post.imageUrl);
        if (publicId) {
            try {
                await cloudinary.uploader.destroy(publicId);
            } catch (cloudErr) {
                console.error("Cloudinary cleanup failed:", cloudErr);
            }
        }

        return res.status(200).json({ message: "Post deleted" });
    } catch (err) {
        next(err);
    }
}

module.exports = { getPosts, createPost, getPost, updatePost, deletePost };

