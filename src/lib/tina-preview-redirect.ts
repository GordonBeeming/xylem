/**
 * Parsing for the `/preview?branch=<branch>&uri=<path>` entry link.
 *
 * The link selects a TinaCloud branch in the admin and opens a page in the
 * visual editor. It never grants access to unpublished content: the admin
 * still signs in through TinaCloud and enters draft mode itself.
 *
 * Self-contained on purpose: the Node test runner cannot resolve extensionless
 * cross-module imports, so the callers decode the branch with
 * `decodeBranchName` before it gets here.
 */

/**
 * The key Tina's branch switcher keeps the current branch under (JSON encoded).
 * Keep in sync with tina/enter-draft-mode.ts.
 */
export const TINA_CURRENT_BRANCH_STORAGE_KEY = "tinacms-current-branch";

const MAX_BRANCH_LENGTH = 250;
const BRANCH_PATTERN = /^[A-Za-z0-9._/-]+$/;

/** Where the admin lands when there is no usable `uri`. */
export const ADMIN_HOME = "/admin/";

const SITE_SECTIONS = new Set([
  "blog",
  "about",
  "projects",
  "books",
  "nuggets",
  "tags",
]);

// A dated post folder, e.g. 2026-12-03/this-week-in-developer-tech-w09.
const BARE_POST_PATTERN = /^\d{4}-\d{2}-\d{2}\/[^/]/;
const SEGMENT_PATTERN = /^[A-Za-z0-9._~%@+-]+$/;
const SCHEME_PATTERN = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const CONTROL_OR_SPACE = /[\u0000-\u0020\u007f-\u009f]/;

/**
 * A branch name that is safe to store and to send as the `x-branch` header:
 * git's usual characters only, no traversal, no empty path segments.
 */
export function isSafeBranchName(branch: string | null | undefined): branch is string {
  if (!branch || branch.length > MAX_BRANCH_LENGTH) return false;
  if (!BRANCH_PATTERN.test(branch)) return false;
  if (branch.startsWith("/") || branch.endsWith("/")) return false;
  if (branch.startsWith("-") || branch.endsWith(".")) return false;
  if (branch.includes("..") || branch.includes("//")) return false;
  return branch.split("/").every((part) => part !== "" && !part.startsWith(".") && !part.endsWith(".lock"));
}

/**
 * A same-origin site path the visual editor can open, or null.
 *
 * Accepts `/`, `/about`, `/blog/<date>/<slug>` and the other site sections,
 * and a bare `YYYY-MM-DD/<slug>` (treated as a blog post). Anything after a
 * `?` or `#` is dropped. Schemes, protocol-relative URLs, backslashes,
 * whitespace, control characters and `..` segments (also percent-encoded, and
 * double-encoded) are rejected.
 */
export function safeSitePath(uri: string | null | undefined): string | null {
  let raw = uri ?? "";
  if (!raw || CONTROL_OR_SPACE.test(raw.trim()) || raw.includes("\\")) return null;
  raw = raw.trim();
  if (SCHEME_PATTERN.test(raw) || raw.startsWith("//")) return null;

  const cut = raw.search(/[?#]/);
  if (cut !== -1) raw = raw.slice(0, cut);

  if (BARE_POST_PATTERN.test(raw)) raw = `/blog/${raw}`;
  if (!raw.startsWith("/")) return null;

  const path = raw.replace(/\/+$/, "") || "/";
  if (path === "/") return "/";
  if (path.includes("//")) return null;

  const segments = path.slice(1).split("/");
  if (!SITE_SECTIONS.has(segments[0])) return null;

  for (const segment of segments) {
    if (!SEGMENT_PATTERN.test(segment)) return null;
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return null;
    }
    if (
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("%") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      CONTROL_OR_SPACE.test(decoded)
    ) {
      return null;
    }
  }
  return path;
}

/** The admin URL for a site path: the visual editor on that page, or the admin home. */
export function adminDestination(uri: string | null | undefined): string {
  const path = safeSitePath(uri);
  return path ? `/admin/#/~${path}` : ADMIN_HOME;
}

export type PreviewRequest = {
  /** The branch to store for the admin, or null when it is missing or unsafe. */
  branch: string | null;
  /** Where to send the browser. */
  destination: string;
};

/** `branch` must already be decoded (see `decodeBranchName`). */
export function parsePreviewRequest(input: {
  branch: string | null | undefined;
  uri: string | null | undefined;
}): PreviewRequest {
  const branch = input.branch?.trim() ?? "";
  return {
    branch: isSafeBranchName(branch) ? branch : null,
    destination: adminDestination(input.uri),
  };
}

/** The value Tina expects: it reads the key with `JSON.parse`. */
export function encodeStoredBranch(branch: string): string {
  return JSON.stringify(branch);
}
