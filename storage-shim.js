/**
 * Drop-in replacement for Claude artifact's `window.storage` API, backed by
 * the browser's localStorage instead. Same method signatures, so App.jsx
 * doesn't need to change at all — it just calls window.storage as before.
 *
 * Note: "shared" storage doesn't really apply outside Claude (there's no
 * concept of other users), so it's accepted but ignored here.
 */
const PREFIX = "cnf:";

const storage = {
  async get(key) {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) {
      // Mirrors the real API: accessing a non-existent key throws.
      throw new Error(`Key not found: ${key}`);
    }
    return { key, value: raw, shared: false };
  },

  async set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, value);
      return { key, value, shared: false };
    } catch (e) {
      console.error("localStorage set failed", e);
      return null;
    }
  },

  async delete(key) {
    localStorage.removeItem(PREFIX + key);
    return { key, deleted: true, shared: false };
  },

  async list(prefix) {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        const bare = k.slice(PREFIX.length);
        if (!prefix || bare.startsWith(prefix)) keys.push(bare);
      }
    }
    return { keys, prefix, shared: false };
  },
};

if (typeof window !== "undefined") {
  window.storage = storage;
}
