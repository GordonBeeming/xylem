"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogPanel,
  DialogBackdrop,
  Combobox,
  ComboboxInput,
  ComboboxOptions,
  ComboboxOption,
} from "@headlessui/react";

export interface SearchableItem {
  type: "post" | "nugget" | "project" | "book";
  title: string;
  href: string;
  external?: boolean;
  summary?: string;
  tags?: string[];
}

const typeLabels: Record<SearchableItem["type"], string> = {
  post: "Post",
  nugget: "Nugget",
  project: "Project",
  book: "Book",
};

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  items: SearchableItem[];
  /** Pass both to control the query from outside, so another field can hand
   *  its text over. Omit both and the palette keeps its own. */
  query?: string;
  onQueryChange?: (value: string) => void;
}

export function CommandPalette({
  isOpen,
  onClose,
  items,
  query: controlledQuery,
  onQueryChange,
}: CommandPaletteProps) {
  const router = useRouter();
  const [uncontrolledQuery, setUncontrolledQuery] = useState("");
  const query = controlledQuery ?? uncontrolledQuery;
  // stable across renders, so the callbacks below keep their memoization
  const setQuery = useCallback(
    (value: string) => {
      if (onQueryChange) {
        onQueryChange(value);
      } else {
        setUncontrolledQuery(value);
      }
    },
    [onQueryChange]
  );
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [query]);

  const filteredItems =
    debouncedQuery === ""
      ? items.slice(0, 5)
      : items.filter((item) => {
          const q = debouncedQuery.toLowerCase();
          return (
            item.title.toLowerCase().includes(q) ||
            (item.summary && item.summary.toLowerCase().includes(q)) ||
            (item.tags && item.tags.some((tag) => tag.toLowerCase().includes(q)))
          );
        });

  const handleSelect = useCallback(
    (item: SearchableItem | null) => {
      if (item) {
        if (item.external) {
          window.open(item.href, "_blank", "noopener,noreferrer");
        } else {
          router.push(item.href);
        }
        onClose();
        setQuery("");
      }
    },
    [router, onClose, setQuery]
  );

  const handleClose = useCallback(() => {
    onClose();
    setQuery("");
  }, [onClose, setQuery]);

  return (
    <Dialog open={isOpen} onClose={handleClose} className="relative z-[300]">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" />

      <div className="fixed inset-0 overflow-y-auto p-4 pt-[15vh]">
        <DialogPanel className="mx-auto max-w-xl overflow-hidden rounded-xl bg-[var(--color-surface-secondary)] shadow-xl ring-1 ring-[var(--color-border-default)]">
          <Combobox onChange={handleSelect}>
            <div className="relative">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[var(--color-text-tertiary)]"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <ComboboxInput
                className="w-full border-0 border-b border-[var(--color-border-default)] bg-transparent py-3 pl-12 pr-4 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:ring-0"
                placeholder="Search posts, nuggets, projects & books..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
                autoFocus
              />
            </div>

            <ComboboxOptions
              static
              className="max-h-80 overflow-y-auto py-2"
            >
              {filteredItems.length === 0 && debouncedQuery !== "" ? (
                <div className="px-4 py-8 text-center text-sm text-[var(--color-text-tertiary)]">
                  No results found for &quot;{debouncedQuery}&quot;
                </div>
              ) : (
                filteredItems.map((item) => (
                  <ComboboxOption
                    key={`${item.type}:${item.href}`}
                    value={item}
                    className="cursor-pointer px-4 py-3 transition-colors data-[focus]:bg-[var(--color-surface-tertiary)]"
                  >
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[var(--color-text-primary)]">
                          {item.title}
                        </div>
                        {item.summary && (
                          <div className="mt-1 line-clamp-1 text-xs text-[var(--color-text-tertiary)]">
                            {item.summary}
                          </div>
                        )}
                        {item.tags && item.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {item.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-[color-mix(in_srgb,var(--color-brand-primary)_10%,transparent)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--color-brand-primary)]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="mt-0.5 shrink-0 rounded-full border border-[var(--color-brand-primary)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-brand-primary)]">
                        {typeLabels[item.type]}
                      </span>
                    </div>
                  </ComboboxOption>
                ))
              )}
            </ComboboxOptions>

            {debouncedQuery === "" && filteredItems.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-[var(--color-text-tertiary)]">
                Start typing to search posts, nuggets, projects & books...
              </div>
            )}

            <div className="border-t border-[var(--color-border-default)] px-4 py-2.5">
              <div className="flex items-center justify-end gap-4 text-xs text-[var(--color-text-tertiary)]">
                <span>
                  <kbd className="rounded bg-[var(--color-surface-tertiary)] px-1.5 py-0.5 font-mono text-[10px]">
                    ↑↓
                  </kbd>{" "}
                  navigate
                </span>
                <span>
                  <kbd className="rounded bg-[var(--color-surface-tertiary)] px-1.5 py-0.5 font-mono text-[10px]">
                    ↵
                  </kbd>{" "}
                  select
                </span>
                <span>
                  <kbd className="rounded bg-[var(--color-surface-tertiary)] px-1.5 py-0.5 font-mono text-[10px]">
                    esc
                  </kbd>{" "}
                  close
                </span>
              </div>
            </div>
          </Combobox>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
