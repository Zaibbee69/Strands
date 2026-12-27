import { useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";
import {
  ArrowLeft,
  Pencil,
  Check,
  X,
  ImagePlus,
  Trash2,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PostSection from "../components/PostSection";
import FollowButton from "../components/FollowButton";
import { uploadImageToCloudinary } from "../lib/cloudinaryUpload";
import { API_URL } from "../config";

const fetcher = (url) =>
  fetch(url, { credentials: "include" }).then((res) => res.json());

const updateProfile = async (url, { arg }) => {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(arg),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Update failed");
  return data.user;
};

export default function Profile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, setUser } = useAuth();

  const {
    data: profileUser,
    error,
    isLoading,
    mutate,
  } = useSWR(`${API_URL}/users/${id}`, fetcher);

  const { trigger, isMutating } = useSWRMutation(
    `${API_URL}/users/${id}`,
    updateProfile,
  );

  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const fileInputRef = useRef(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState(null);

  if (isLoading)
    return <span className="loading loading-spinner loading-lg m-6"></span>;
  if (error || !profileUser) return <p className="p-6">User not found.</p>;

  const isOwnProfile = currentUser?.id === profileUser.id;

  // "Remove photo" is only offered when there's a real photo to remove,
  // not the generated default
  const hasCustomAvatar =
    profileUser.avatarUrl && !profileUser.avatarUrl.includes("gravatar.com");

  /* ---------------- Bio ---------------- */

  const startEditBio = () => {
    setBioDraft(profileUser.bio || "");
    setEditingBio(true);
  };

  const saveBio = async () => {
    try {
      const updated = await trigger({ bio: bioDraft });
      mutate({ ...profileUser, ...updated }, false);
      setEditingBio(false);
    } catch (err) {
      console.error(err);
    }
  };

  /* ---------------- Avatar ---------------- */

  const applyAvatar = async (url) => {
    const updated = await trigger({ avatarUrl: url });
    mutate({ ...profileUser, ...updated }, false);
    // keep AuthContext in sync so Settings etc. show the new photo
    setUser((prev) => prev && { ...prev, avatarUrl: updated.avatarUrl });
  };

  const handleAvatarSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again later
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setAvatarError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("Image must be under 5MB.");
      return;
    }

    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      const url = await uploadImageToCloudinary(file, "avatar");
      await applyAvatar(url);
    } catch (err) {
      setAvatarError(err.message);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    document.activeElement?.blur(); // closes the dropdown
    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      await applyAvatar(null); // server resets to the generated default
    } catch (err) {
      setAvatarError(err.message);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-4 px-6 py-5 border-b border-base-300">
        <button
          onClick={() => navigate(-1)}
          className="btn btn-ghost btn-circle btn-sm"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold">Profile</h1>
      </div>

      <div className="p-6">
        <div className="flex flex-col sm:flex-row gap-8 items-start">
          {/* Avatar */}
          <div className="shrink-0">
            <div className="relative">
              <div className="avatar avatar-placeholder">
                <div className="bg-neutral text-neutral-content rounded-full w-28 ring ring-primary ring-offset-4 ring-offset-base-100">
                  {profileUser.avatarUrl ? (
                    <img
                      src={profileUser.avatarUrl}
                      alt={profileUser.username}
                    />
                  ) : (
                    <span className="text-3xl font-bold">
                      {profileUser.username[0].toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              {isUploadingAvatar && (
                <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center">
                  <span className="loading loading-spinner loading-md text-primary"></span>
                </div>
              )}

              {isOwnProfile && (
                <div className="absolute bottom-0 right-0">
                  <div className="dropdown">
                    <button
                      tabIndex={0}
                      disabled={isUploadingAvatar}
                      className="btn btn-circle btn-sm btn-neutral"
                      title="Change photo"
                    >
                      <Pencil size={14} />
                    </button>
                    <ul
                      tabIndex={0}
                      className="dropdown-content menu bg-base-300 border border-base-300 rounded-box z-10 w-44 p-1 shadow"
                    >
                      <li>
                        <button
                          onClick={() => {
                            document.activeElement?.blur();
                            fileInputRef.current?.click();
                          }}
                        >
                          <ImagePlus size={14} /> Upload photo
                        </button>
                      </li>
                      {hasCustomAvatar && (
                        <li>
                          <button
                            onClick={handleRemoveAvatar}
                            className="text-error"
                          >
                            <Trash2 size={14} /> Remove photo
                          </button>
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelect}
                className="hidden"
              />
            </div>

            {avatarError && (
              <p className="text-error text-xs mt-3 max-w-28">{avatarError}</p>
            )}
          </div>

          {/* Name + stats */}
          <div className="flex-1">
            <h2 className="text-2xl font-black">
              {profileUser.username}
              {profileUser.isGuest && (
                <span className="badge badge-neutral badge-sm ml-2 align-middle">
                  Guest
                </span>
              )}
            </h2>

            <div className="flex gap-8 mt-4">
              <div className="text-center">
                <p className="text-xl font-bold">
                  {profileUser._count.followers}
                </p>
                <p className="text-sm text-secondary">Followers</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold">
                  {profileUser._count.following}
                </p>
                <p className="text-sm text-secondary">Following</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold">{profileUser._count.posts}</p>
                <p className="text-sm text-secondary">Posts</p>
              </div>
            </div>

            {!isOwnProfile && (
              <div className="flex gap-2 mt-4">
                <FollowButton
                  userId={profileUser.id}
                  initialStatus={profileUser.followStatus}
                  onChange={() => mutate()}
                />
                <Link
                  to={`/messages/${profileUser.id}`}
                  className="btn btn-outline btn-sm gap-1"
                >
                  <MessageSquare size={14} />
                  Message
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Bio row */}
        <div className="mt-8 max-w-lg flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {editingBio ? (
              <>
                <input
                  autoFocus
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  disabled={isMutating}
                  placeholder="Write a short bio..."
                  className="input input-bordered input-sm bg-base-200 flex-1"
                />
                <button
                  onClick={saveBio}
                  disabled={isMutating}
                  className="btn btn-circle btn-sm btn-success"
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => setEditingBio(false)}
                  disabled={isMutating}
                  className="btn btn-circle btn-sm btn-ghost"
                >
                  <X size={14} />
                </button>
              </>
            ) : (
              <>
                <span className="text-base-content">
                  {profileUser.bio || (
                    <span className="text-secondary italic">No bio yet</span>
                  )}
                </span>
                {isOwnProfile && (
                  <button
                    onClick={startEditBio}
                    className="text-secondary hover:text-primary"
                  >
                    <Pencil size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Posts by this user */}
      <div className="mt-10 border-t border-base-300">
        <div className="max-w-xl mx-auto">
          <h3 className="text-lg font-bold text-center py-5 border-b border-base-300">
            Posts
          </h3>
          <PostSection authorId={profileUser.id} onDeleted={() => mutate()} />
        </div>
      </div>
    </div>
  );
}
