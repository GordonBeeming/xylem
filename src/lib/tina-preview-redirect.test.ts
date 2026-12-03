import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ADMIN_HOME,
  TINA_CURRENT_BRANCH_STORAGE_KEY,
  adminDestination,
  encodeStoredBranch,
  isSafeBranchName,
  parsePreviewRequest,
  safeSitePath,
} from "./tina-preview-redirect.ts";

describe("isSafeBranchName", () => {
  it("accepts ordinary git branch names", () => {
    for (const branch of ["main", "gb/tina-preview-route", "ap/separate-secrets", "release/1.2.3", "feature_x/y-z"]) {
      assert.equal(isSafeBranchName(branch), true, branch);
    }
  });

  it("rejects empty, traversal and slash-edge names", () => {
    for (const branch of ["", null, undefined, "..", "a/../b", "/main", "main/", "a//b", "a/./b", "./a"]) {
      assert.equal(isSafeBranchName(branch), false, String(branch));
    }
  });

  it("rejects whitespace, control characters and shell or URL syntax", () => {
    for (const branch of ["a b", "a\tb", "a\nb", "a\u0000b", "a?b", "a#b", "a%2Fb", "a\\b", "a:b", "a~b", "a^b", "a*b", "a@{b"]) {
      assert.equal(isSafeBranchName(branch), false, JSON.stringify(branch));
    }
  });

  it("rejects names git itself refuses", () => {
    assert.equal(isSafeBranchName("-flag"), false);
    assert.equal(isSafeBranchName("name."), false);
    assert.equal(isSafeBranchName("feature.lock"), false);
    assert.equal(isSafeBranchName("a.lock/b"), false);
    assert.equal(isSafeBranchName(".hidden"), false);
    assert.equal(isSafeBranchName("feature/.hidden"), false);
    assert.equal(isSafeBranchName("release/1.2.3"), true);
  });

  it("caps the length", () => {
    assert.equal(isSafeBranchName("a".repeat(250)), true);
    assert.equal(isSafeBranchName("a".repeat(251)), false);
  });
});

describe("safeSitePath", () => {
  it("keeps site paths", () => {
    assert.equal(safeSitePath("/blog/2026-12-03/this-week-in-developer-tech-w09"), "/blog/2026-12-03/this-week-in-developer-tech-w09");
    assert.equal(safeSitePath("/about"), "/about");
    assert.equal(safeSitePath("/projects/shunt"), "/projects/shunt");
    assert.equal(safeSitePath("/books/some-book"), "/books/some-book");
    assert.equal(safeSitePath("/nuggets/some-nugget"), "/nuggets/some-nugget");
    assert.equal(safeSitePath("/tags/ai"), "/tags/ai");
    assert.equal(safeSitePath("/blog"), "/blog");
    assert.equal(safeSitePath("/"), "/");
  });

  it("treats a bare dated slug as a blog post", () => {
    assert.equal(safeSitePath("2026-12-03/this-week-in-developer-tech-w09"), "/blog/2026-12-03/this-week-in-developer-tech-w09");
  });

  it("drops the trailing slash, query and hash", () => {
    assert.equal(safeSitePath("/about/"), "/about");
    assert.equal(safeSitePath("/blog/2026-12-03/post?x=1#top"), "/blog/2026-12-03/post");
    assert.equal(safeSitePath("2026-12-03/post#top"), "/blog/2026-12-03/post");
    assert.equal(safeSitePath("/?x=1"), "/");
  });

  it("rejects missing values and other sites", () => {
    for (const uri of [null, undefined, "", "  ", "about", "blog/x", "2026-12-03", "/admin", "/api/preview/enter", "/unknown/x"]) {
      assert.equal(safeSitePath(uri), null, String(uri));
    }
  });

  it("rejects schemes and protocol-relative URLs", () => {
    for (const uri of ["http://evil.example/blog/x", "https://gordonbeeming.com/blog/x", "javascript:alert(1)", "data:text/html,x", "//evil.example/blog/x", "///blog/x"]) {
      assert.equal(safeSitePath(uri), null, uri);
    }
  });

  it("rejects traversal, including percent-encoded", () => {
    for (const uri of ["/blog/../admin", "/blog/..", "/blog/./x", "/blog/%2e%2e/admin", "/blog/%2E%2E/x", "/blog/%252e%252e/api/preview/exit", "/blog/%252e", "/blog/a%252Fb", "/blog/a%2Fb", "/blog/a%5Cb", "/blog//x", "/blog/a/../../x"]) {
      assert.equal(safeSitePath(uri), null, uri);
    }
  });

  it("rejects backslashes, whitespace and control characters", () => {
    for (const uri of ["/blog\\x", "/blog/a b", "/blog/a\tb", "/blog/a\nb", "/blog/a\u0000b", "/blog/a%00b", "/blog/a%0Ab", "/blog/%zz"]) {
      assert.equal(safeSitePath(uri), null, JSON.stringify(uri));
    }
  });
});

describe("adminDestination", () => {
  it("opens the visual editor on the page", () => {
    assert.equal(
      adminDestination("2026-12-03/this-week-in-developer-tech-w09"),
      "/admin/#/~/blog/2026-12-03/this-week-in-developer-tech-w09",
    );
    assert.equal(adminDestination("/about"), "/admin/#/~/about");
    assert.equal(adminDestination("/"), "/admin/#/~/");
  });

  it("falls back to the admin home without a usable uri", () => {
    assert.equal(adminDestination(null), ADMIN_HOME);
    assert.equal(adminDestination("https://evil.example/"), ADMIN_HOME);
    assert.equal(adminDestination("/blog/../x"), ADMIN_HOME);
  });
});

describe("parsePreviewRequest", () => {
  it("returns the branch and the editor destination", () => {
    assert.deepEqual(
      parsePreviewRequest({ branch: "gb/my-post", uri: "/blog/2026-12-03/my-post" }),
      { branch: "gb/my-post", destination: "/admin/#/~/blog/2026-12-03/my-post" },
    );
  });

  it("trims the branch", () => {
    assert.equal(parsePreviewRequest({ branch: " gb/x ", uri: null }).branch, "gb/x");
  });

  it("drops an unsafe branch but still opens the admin", () => {
    assert.deepEqual(parsePreviewRequest({ branch: "a/../b", uri: "/about" }), {
      branch: null,
      destination: "/admin/#/~/about",
    });
    assert.deepEqual(parsePreviewRequest({ branch: "", uri: null }), { branch: null, destination: ADMIN_HOME });
  });
});

describe("encodeStoredBranch", () => {
  it("stores the branch the way Tina reads it (JSON)", () => {
    assert.equal(TINA_CURRENT_BRANCH_STORAGE_KEY, "tinacms-current-branch");
    assert.equal(encodeStoredBranch("gb/my-post"), '"gb/my-post"');
    assert.equal(JSON.parse(encodeStoredBranch("gb/my-post")), "gb/my-post");
  });
});
