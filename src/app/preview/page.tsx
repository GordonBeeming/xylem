import type { Metadata } from "next";
import { Suspense } from "react";
import { PreviewMessage, PreviewRedirect } from "./preview-redirect";

export const metadata: Metadata = {
  title: "Opening the editor",
  robots: { index: false, follow: false },
};

/**
 * Entry link for the visual editor: `/preview?branch=<branch>&uri=<path>`.
 * A static page, so it is served the same way on GitHub Pages and on the
 * preview Worker. The work happens in the browser (see PreviewRedirect).
 */
export default function PreviewPage() {
  return (
    <Suspense fallback={<PreviewMessage />}>
      <PreviewRedirect />
    </Suspense>
  );
}
