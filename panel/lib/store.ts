/**
 * Where the studio's records are read from and written to.
 *
 *  - local:  the repository this panel sits in (development, self-hosting)
 *  - github: the repository on GitHub, through its API (Vercel)
 *
 * The token never leaves the server: this module is only imported by server
 * components, server actions and route handlers.
 */
import "server-only";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type Store = {
  readonly mode: "local" | "github";
  readonly label: string;
  read(file: string): Promise<string | null>;
  list(dir: string): Promise<string[]>;
  write(file: string, content: string, message: string): Promise<void>;
  /** Writes a binary file (an uploaded recording). */
  writeBinary(file: string, bytes: Uint8Array, message: string): Promise<void>;
  /** Raw bytes of a repository file (GitHub only), optionally a byte range. */
  fetchRaw?(file: string, range: string | null): Promise<Response>;
  /** Starts the production workflow. Absent when it cannot be started from here. */
  dispatch?(inputs: Record<string, string>): Promise<void>;
  /** Starts another workflow of the repository by its file name. */
  dispatchWorkflow?(workflow: string, inputs: Record<string, string>): Promise<void>;
};

export const LOCAL_ROOT = path.resolve(
  process.env.STUDIO_ROOT ?? path.join(process.cwd(), ".."),
);

const local = (): Store => ({
  mode: "local",
  label: "Yerel depo",
  read: async (file) => {
    const full = path.join(LOCAL_ROOT, file);
    return existsSync(full) ? readFile(full, "utf8") : null;
  },
  list: async (dir) => {
    const full = path.join(LOCAL_ROOT, dir);
    return existsSync(full) ? (await readdir(full)).sort() : [];
  },
  write: async (file, content) => {
    const full = path.join(LOCAL_ROOT, file);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  },
  writeBinary: async (file, bytes) => {
    const full = path.join(LOCAL_ROOT, file);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
  },
});

const github = (repo: string, branch: string, token: string): Store => {
  const api = async (
    url: string,
    init: RequestInit = {},
    accept = "application/vnd.github+json",
  ) => {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/${url}`,
      {
        ...init,
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: accept,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(init.body ? { "Content-Type": "application/json" } : {}),
        },
      },
    );
    return response;
  };
  const encode = (file: string) =>
    file.split("/").map(encodeURIComponent).join("/");
  return {
    mode: "github",
    label: `GitHub · ${repo} (${branch})`,
    read: async (file) => {
      const response = await api(
        `contents/${encode(file)}?ref=${encodeURIComponent(branch)}`,
        {},
        "application/vnd.github.raw+json",
      );
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: ${file} okunamadı`);
      }
      return response.text();
    },
    list: async (dir) => {
      const response = await api(
        `contents/${encode(dir)}?ref=${encodeURIComponent(branch)}`,
      );
      if (response.status === 404) {
        return [];
      }
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: ${dir} listelenemedi`);
      }
      const entries = (await response.json()) as { name: string }[];
      return entries.map((e) => e.name).sort();
    },
    write: async (file, content, message) => {
      const current = await api(
        `contents/${encode(file)}?ref=${encodeURIComponent(branch)}`,
      );
      const sha = current.ok
        ? ((await current.json()) as { sha: string }).sha
        : undefined;
      const response = await api(`contents/${encode(file)}`, {
        method: "PUT",
        body: JSON.stringify({
          message,
          branch,
          sha,
          content: Buffer.from(content, "utf8").toString("base64"),
        }),
      });
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: ${file} kaydedilemedi`);
      }
    },
    writeBinary: async (file, bytes, message) => {
      const current = await api(
        `contents/${encode(file)}?ref=${encodeURIComponent(branch)}`,
      );
      const sha = current.ok
        ? ((await current.json()) as { sha: string }).sha
        : undefined;
      const response = await api(`contents/${encode(file)}`, {
        method: "PUT",
        body: JSON.stringify({
          message,
          branch,
          sha,
          content: Buffer.from(bytes).toString("base64"),
        }),
      });
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: ${file} yüklenemedi`);
      }
    },
    fetchRaw: async (file, range) => {
      const url = `https://raw.githubusercontent.com/${repo}/${encode(branch)}/${encode(file)}`;
      const headers: Record<string, string> = range ? { Range: range } : {};
      const withToken = await fetch(url, {
        cache: "no-store",
        headers: { ...headers, Authorization: `Bearer ${token}` },
      });
      // A token that may read the API is not always accepted for raw files;
      // a public repository serves them without one.
      return withToken.ok
        ? withToken
        : fetch(url, { cache: "no-store", headers });
    },
    dispatch: async (inputs) => {
      const response = await api("actions/workflows/studio.yml/dispatches", {
        method: "POST",
        body: JSON.stringify({ ref: branch, inputs }),
      });
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: iş akışı başlatılamadı`);
      }
    },
    dispatchWorkflow: async (workflow, inputs) => {
      const response = await api(
        `actions/workflows/${encodeURIComponent(workflow)}/dispatches`,
        { method: "POST", body: JSON.stringify({ ref: branch, inputs }) },
      );
      if (!response.ok) {
        throw new Error(`GitHub ${response.status}: iş akışı başlatılamadı`);
      }
    },
  };
};

export const getStore = (): Store => {
  const { GITHUB_REPO, GITHUB_TOKEN, GITHUB_BRANCH } = process.env;
  if (GITHUB_REPO && GITHUB_TOKEN) {
    return github(GITHUB_REPO, GITHUB_BRANCH || "main", GITHUB_TOKEN);
  }
  return local();
};
