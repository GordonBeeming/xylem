"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { decodeBranchName } from "@/lib/tina-preview-mode-core";
import {
  TINA_CURRENT_BRANCH_STORAGE_KEY,
  encodeStoredBranch,
  parsePreviewRequest,
} from "@/lib/tina-preview-redirect";

/**
 * Selects the branch in the Tina admin, then opens the page in the visual
 * editor. Tina keeps its current branch in localStorage, so that is all that
 * needs setting; the admin then enters draft mode itself, signed in, which is
 * what sets the (HttpOnly) `x-branch` cookie.
 */
export function PreviewRedirect() {
  const searchParams = useSearchParams();
  const failureRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const { branch, destination } = parsePreviewRequest({
      branch: decodeBranchName(searchParams.get("branch")),
      uri: searchParams.get("uri"),
    });

    if (branch) {
      try {
        window.localStorage.setItem(
          TINA_CURRENT_BRANCH_STORAGE_KEY,
          encodeStoredBranch(branch),
        );
      } catch (error) {
        console.warn("Unable to store the Tina branch:", error);
        failureRef.current?.removeAttribute("hidden");
        return;
      }
    }

    window.location.replace(destination);
  }, [searchParams]);

  return (
    <PreviewMessage>
      <p ref={failureRef} role="alert" hidden className="mt-3">
        This browser blocked saving the branch, so the editor was not opened. You
        can still switch branch in the admin.
      </p>
    </PreviewMessage>
  );
}

export function PreviewMessage({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="eyebrow">Visual editor</p>
      <h1 className="mt-4 text-2xl font-semibold">Opening the editor…</h1>
      <p className="mt-3" style={{ color: "var(--text-muted)" }}>
        If nothing happens, <a href="/admin/">open the admin</a>.
      </p>
      {children}
    </div>
  );
}
