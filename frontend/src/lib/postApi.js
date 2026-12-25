import { API_URL } from "../config";

async function request(path, options) {
    const res = await fetch(`${API_URL}${path}`, {
        credentials: "include",
        ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed");
    return data;
}

export async function editPost(id, content) {
    const data = await request(`/posts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
    });
    return data.post; // { id, content, editedAt }
}

export function deletePost(id) {
    return request(`/posts/${id}`, { method: "DELETE" });
}