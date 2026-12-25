import { useRef, useState } from "react";
import { Link } from "react-router";
import {
  ChevronUp,
  ChevronDown,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { formatRelativeTime } from "../lib/formatRelativeTime";

const MAX_LENGTH = 2000;

export default function Post({ post, onVote, onEdit, onDelete }) {
  const { user } = useAuth();
  const isOwn = user?.id === post.author.id;

  const [vote, setVote] = useState(post.userVote);
  const [score, setScore] = useState(post.score);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);
  const dialogRef = useRef(null);

  const handleVote = async (type) => {
    const prevVote = vote;
    const prevScore = score;

    const nextVote = vote === type ? null : type;
    let delta = 0;
    if (vote === "LIKE") delta -= 1;
    if (vote === "DISLIKE") delta += 1;
    if (nextVote === "LIKE") delta += 1;
    if (nextVote === "DISLIKE") delta -= 1;

    setVote(nextVote);
    setScore((s) => s + delta);

    try {
      await onVote?.(post.id, nextVote);
    } catch {
      setVote(prevVote);
      setScore(prevScore);
    }
  };

  const startEdit = () => {
    document.activeElement?.blur(); // closes the dropdown
    setDraft(post.content);
    setError(null);
    setIsEditing(true);
  };

  const openDeleteDialog = () => {
    document.activeElement?.blur();
    setError(null);
    dialogRef.current?.showModal();
  };

  const handleSave = async () => {
    const content = draft.trim();
    if (!content || content.length > MAX_LENGTH) return;
    if (content === post.content) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onEdit(post.id, content);
      setIsEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(post.id); // parent removes the post, which unmounts this component
      dialogRef.current?.close();
    } catch (err) {
      setError(err.message);
      setIsDeleting(false);
      dialogRef.current?.close();
    }
  };

  const draftTooLong = draft.length > MAX_LENGTH;

  return (
    <article className="flex gap-4 p-5 border-b border-base-300 hover:bg-base-200 transition-colors duration-150">
      {/* Vote column */}
      <div className="flex flex-col items-center gap-1 pt-1 shrink-0">
        <button
          onClick={() => handleVote("LIKE")}
          className={`btn btn-square btn-sm btn-ghost ${
            vote === "LIKE"
              ? "text-primary"
              : "text-secondary hover:text-primary"
          }`}
        >
          <ChevronUp size={22} strokeWidth={vote === "LIKE" ? 3 : 2} />
        </button>

        <span
          className={`font-bold text-sm tabular-nums ${
            vote === "LIKE"
              ? "text-primary"
              : vote === "DISLIKE"
                ? "text-error"
                : "text-base-content"
          }`}
        >
          {score}
        </span>

        <button
          onClick={() => handleVote("DISLIKE")}
          className={`btn btn-square btn-sm btn-ghost ${
            vote === "DISLIKE"
              ? "text-error"
              : "text-secondary hover:text-error"
          }`}
        >
          <ChevronDown size={22} strokeWidth={vote === "DISLIKE" ? 3 : 2} />
        </button>
      </div>

      {/* Right side */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <div className="avatar avatar-placeholder">
            <div className="bg-neutral text-neutral-content rounded-full w-9">
              {post.author.avatarUrl ? (
                <img src={post.author.avatarUrl} alt={post.author.username} />
              ) : (
                <span className="text-sm">
                  {post.author.username[0].toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <span className="font-bold text-base-content">
            {post.author.username}
          </span>
          <span className="text-secondary">•</span>
          <span className="text-secondary text-sm">
            {formatRelativeTime(post.createdAt)}
          </span>
          {post.editedAt && (
            <span className="text-secondary text-xs">(edited)</span>
          )}

          {isOwn && (onEdit || onDelete) && (
            <div className="dropdown dropdown-end ml-auto">
              <button
                tabIndex={0}
                className="btn btn-ghost btn-circle btn-xs text-secondary"
                title="More"
              >
                <MoreHorizontal size={18} />
              </button>
              <ul
                tabIndex={0}
                className="dropdown-content menu bg-base-300 border border-base-300 rounded-box z-10 w-36 p-1 shadow"
              >
                {onEdit && (
                  <li>
                    <button onClick={startEdit}>
                      <Pencil size={14} /> Edit
                    </button>
                  </li>
                )}
                {onDelete && (
                  <li>
                    <button onClick={openDeleteDialog} className="text-error">
                      <Trash2 size={14} /> Delete
                    </button>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="mb-4">
          {isEditing ? (
            <div>
              <textarea
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isSaving}
                rows={4}
                className="textarea textarea-bordered bg-base-100 w-full text-base"
              />
              <div className="flex items-center justify-between mt-2 gap-2 flex-wrap">
                <span
                  className={`text-xs tabular-nums ${
                    draftTooLong ? "text-error" : "text-secondary"
                  }`}
                >
                  {draft.length}/{MAX_LENGTH}
                </span>
                <div className="flex gap-2 ml-auto">
                  <button
                    onClick={() => setIsEditing(false)}
                    disabled={isSaving}
                    className="btn btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={isSaving || !draft.trim() || draftTooLong}
                    className="btn btn-primary btn-sm"
                  >
                    {isSaving ? (
                      <span className="loading loading-spinner loading-xs"></span>
                    ) : (
                      "Save"
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-base-content whitespace-pre-wrap break-words">
              {post.content}
            </p>
          )}

          {post.imageUrl && (
            <img
              src={post.imageUrl}
              alt=""
              className="rounded-box w-full object-cover mt-3 max-h-[480px]"
            />
          )}

          {error && <p className="text-error text-xs mt-2">{error}</p>}
        </div>

        {/* Interactions */}
        <div className="flex items-center gap-5 text-secondary">
          <Link
            to={`/posts/${post.id}`}
            className="flex items-center gap-1.5 hover:text-primary transition-colors"
          >
            <MessageCircle size={20} />
            <span className="text-sm">{post.commentCount}</span>
          </Link>
        </div>
      </div>

      {/* Delete confirmation */}
      <dialog ref={dialogRef} className="modal">
        <div className="modal-box">
          <h3 className="font-bold text-lg">Delete post?</h3>
          <p className="py-3 text-secondary">
            This permanently deletes the post along with its comments and votes.
            This can't be undone.
          </p>
          <div className="modal-action">
            <form method="dialog">
              <button className="btn btn-ghost btn-sm" disabled={isDeleting}>
                Cancel
              </button>
            </form>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="btn btn-error btn-sm"
            >
              {isDeleting ? (
                <span className="loading loading-spinner loading-xs"></span>
              ) : (
                "Delete"
              )}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </article>
  );
}
