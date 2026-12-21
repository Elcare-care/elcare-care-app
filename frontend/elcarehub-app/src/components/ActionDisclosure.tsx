"use client";

/**
 * components/ActionDisclosure.tsx
 *
 * Work item C — Plain-language disclosure panel shown before irreversible
 * financial actions (purchase, bid, offer, mint, deploy).
 *
 * Accessibility:
 *   • role="group" with aria-labelledby ties the checkbox to the disclosure
 *   • The checkbox has aria-required and aria-describedby pointing at the list
 *   • The disclosure notice persists until dismissed; it cannot be bypassed
 *     by direct route navigation (the parent component must check blocksAction)
 *
 * Usage:
 *   const { blocksAction, acknowledged, acknowledge, disclosure } = useDisclosure('purchase');
 *
 *   <ActionDisclosure
 *     disclosure={disclosure}
 *     acknowledged={acknowledged}
 *     onAcknowledge={acknowledge}
 *   />
 *   <button disabled={blocksAction}>Pay</button>
 */

import { useId } from "react";
import { ExternalLink, ShieldAlert, Info } from "lucide-react";
import { DisclosureRecord } from "@/lib/disclosures";

interface ActionDisclosureProps {
  disclosure: DisclosureRecord;
  acknowledged: boolean;
  onAcknowledge: () => void;
  /** Extra className for outer wrapper */
  className?: string;
}

export function ActionDisclosure({
  disclosure,
  acknowledged,
  onAcknowledge,
  className = "",
}: ActionDisclosureProps) {
  const id = useId();
  const listId   = `${id}-risks`;
  const checkId  = `${id}-ack`;
  const titleId  = `${id}-title`;

  // Informational-only (no checkbox required)
  if (!disclosure.requiresAcknowledgement) {
    return (
      <div
        className={`rounded-xl border border-brand-500/20 bg-brand-500/5 p-4 space-y-3 ${className}`}
        data-testid={`disclosure-${disclosure.id}`}
        aria-label={disclosure.title}
      >
        <div className="flex items-start gap-2">
          <Info size={16} className="text-brand-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm font-semibold text-brand-300">{disclosure.title}</p>
        </div>
        <ul id={listId} className="space-y-1.5 pl-2">
          {disclosure.risks.map((risk, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-400">
              <span aria-hidden="true" className="mt-1 shrink-0 text-brand-400">•</span>
              {risk}
            </li>
          ))}
        </ul>
        <a
          href={disclosure.policyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-brand-400 underline hover:text-brand-300"
        >
          Full policy <ExternalLink size={10} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={`rounded-xl border ${
        acknowledged ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'
      } p-4 space-y-3 transition-colors ${className}`}
      data-testid={`disclosure-${disclosure.id}`}
    >
      {/* Header */}
      <div className="flex items-start gap-2">
        <ShieldAlert
          size={16}
          className={`shrink-0 mt-0.5 ${acknowledged ? 'text-green-600' : 'text-amber-600'}`}
          aria-hidden="true"
        />
        <p
          id={titleId}
          className={`text-sm font-semibold ${acknowledged ? 'text-green-800' : 'text-amber-800'}`}
        >
          {disclosure.title}
        </p>
      </div>

      {/* Risk list */}
      <ul id={listId} className="space-y-1.5 pl-2" aria-label="Risks and disclosures">
        {disclosure.risks.map((risk, i) => (
          <li key={i} className={`flex items-start gap-2 text-xs ${acknowledged ? 'text-green-700' : 'text-amber-700'}`}>
            <span aria-hidden="true" className="mt-1 shrink-0">•</span>
            {risk}
          </li>
        ))}
      </ul>

      {/* Policy link */}
      <a
        href={disclosure.policyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1 text-xs underline ${acknowledged ? 'text-green-600 hover:text-green-800' : 'text-amber-600 hover:text-amber-800'}`}
      >
        Full policy <ExternalLink size={10} aria-hidden="true" />
      </a>

      {/* Acknowledgement checkbox */}
      <div className="flex items-start gap-3 pt-1 border-t border-current/10">
        <input
          type="checkbox"
          id={checkId}
          checked={acknowledged}
          onChange={(e) => { if (e.target.checked) onAcknowledge(); }}
          aria-required="true"
          aria-describedby={listId}
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500 cursor-pointer shrink-0"
          data-testid={`disclosure-checkbox-${disclosure.id}`}
        />
        <label htmlFor={checkId} className={`text-xs cursor-pointer ${acknowledged ? 'text-green-700' : 'text-amber-700'}`}>
          I understand the risks above and wish to proceed.
        </label>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────────────────────
// components/ActiveFilterChips.tsx
//
// One removable chip per active filter on the explore/search page.
// Wired directly into the same `filterReducer` + `Filters` state that
// FilterSidebar and useFilterUrlSync already read/write — this is not a
// parallel state system, it dispatches the exact same actions the
// sidebar controls use, so removing a chip keeps the URL and sidebar
// in sync for free.
// ─────────────────────────────────────────────────────────────

"use client";

import { X } from "lucide-react";
import { useRef, type Dispatch } from "react";
import type { Filters, FilterAction, SortOption } from "./FilterSidebar";
import type { IndexerCollectionRow } from "@/lib/indexer";

/** Human-readable labels — kept in sync with SORT_OPTIONS in app/explore/page.tsx. */
const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest First",
  oldest: "Oldest First",
  "price-low": "Price: Low to High",
  "price-high": "Price: High to Low",
  "recently-sold": "Recently Sold",
};

/** Default sort value — mirrors the URL contract default (no `sort` param). */
const DEFAULT_SORT: SortOption = "newest";

/** Default status value — mirrors the URL contract default (no `status` param). */
const DEFAULT_STATUS = "All";

/**
 * Normalizes a sort value coming from (possibly stale or hand-edited) URL state.
 * Unknown values fall back to the default instead of rendering raw keys.
 */
function normalizeSort(value: unknown): SortOption {
  return typeof value === "string" && value in SORT_LABELS ? (value as SortOption) : DEFAULT_SORT;
}

/**
 * Normalizes a status value. Unknown/empty values fall back to "All" so the
 * chip list never renders a raw or malformed key.
 */
function normalizeStatus(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_STATUS;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_STATUS;
}

/** Normalizes a price string; returns "" for non-numeric or negative input. */
function normalizePrice(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return "";
  return trimmed;
}

/** Shortens an address/artist id for display, tolerating short or malformed values. */
function shortenId(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 12) return trimmed;
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-4)}`;
}
=======

interface Chip {
  key: string;
  label: string;
  /** Accessible name for the removal control, e.g. "Remove Price: under 100 XLM". */
  removeLabel: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  filters: Filters;
  dispatch: Dispatch<FilterAction>;
  /** Used to resolve a collection contract address to a human-readable name. */
  collections?: IndexerCollectionRow[];
  className?: string;
}

export function ActiveFilterChips({ filters, dispatch, collections = [], className = "" }: ActiveFilterChipsProps) {
  const collectionName = (address: string) => {
    const name = collections.find((c) => c.contractAddress === address)?.name;
    return name || shortenId(address);
  };

  // Normalize incoming state so malformed/unknown URL values never render raw
  // keys or crash the chip list.
  const search = typeof filters.search === "string" ? filters.search.trim() : "";
  const status = normalizeStatus(filters.status);
  const sort = normalizeSort(filters.sort);
  const minPrice = normalizePrice(filters.minPrice);
  const maxPrice = normalizePrice(filters.maxPrice);
  const artist = typeof filters.artist === "string" ? filters.artist.trim() : "";
  const collectionsSelected = Array.isArray(filters.collection)
    ? Array.from(new Set(filters.collection.filter((a): a is string => typeof a === "string" && a.trim().length > 0)))
    : [];

  const chips: Chip[] = [];

  if (filters.search.trim()) {
    const value = filters.search.trim();
    chips.push({
      key: "search",
      label: `Search: "${value}"`,
      removeLabel: `Remove Search: ${value}`,
      onRemove: () => dispatch({ type: "SET_SEARCH", payload: "" }),
    });
  }

  if (status !== DEFAULT_STATUS) {
    chips.push({
      key: "status",
      label: `Status: ${filters.status}`,
      removeLabel: `Remove Status: ${filters.status}`,
      onRemove: () => dispatch({ type: "SET_STATUS", payload: "All" }),
    });
  }

  for (const address of filters.collection) {
    const name = collectionName(address);
    chips.push({
      key: `collection:${address}`,
      label: `Collection: ${name}`,
      removeLabel: `Remove Collection: ${name}`,
      onRemove: () => dispatch({ type: "TOGGLE_COLLECTION", payload: address }),
    });
  }

  if (minPrice || maxPrice) {
    const min = minPrice || "0";
    const max = maxPrice || "∞";
    chips.push({
      key: "price",
      label: `Price: ${min} – ${max} XLM`,
      removeLabel: `Remove Price: ${min} – ${max} XLM`,
      onRemove: () => {
        dispatch({ type: "SET_MIN_PRICE", payload: "" });
        dispatch({ type: "SET_MAX_PRICE", payload: "" });
      },
    });
  }

  if (filters.artist) {
    const artist = `${filters.artist.slice(0, 8)}…${filters.artist.slice(-4)}`;
    chips.push({
      key: "artist",
      label: `Artist: ${artist}`,
      removeLabel: `Remove Artist: ${artist}`,
      onRemove: () => dispatch({ type: "SET_ARTIST", payload: "" }),
    });
  }

  if (sort !== DEFAULT_SORT) {
    chips.push({
      key: "sort",
      label: `Sort: ${SORT_LABELS[filters.sort]}`,
      removeLabel: `Remove Sort: ${SORT_LABELS[filters.sort]}`,
      onRemove: () => dispatch({ type: "SET_SORT", payload: "newest" }),
    });
  }

  if (chips.length === 0) return null;

  const groupRef = useRef<HTMLDivElement>(null);
  const removeButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleRemove = (index: number, onRemove: () => void) => {
    onRemove();
    // After removal, focus the chip that takes this slot, or the previous
    // one if this was the last chip. If no chips remain, focus the group.
    requestAnimationFrame(() => {
      const remaining = chips.length - 1;
      if (remaining <= 0) {
        groupRef.current?.focus();
        return;
      }
      const nextIndex = Math.min(index, remaining - 1);
      const nextButton = removeButtonRefs.current[nextIndex];
      if (nextButton) {
        nextButton.focus();
      } else {
        groupRef.current?.focus();
      }
    });
  };

  return (
    <div
      ref={groupRef}
      tabIndex={-1}
      className={`flex flex-wrap items-center gap-2 ${className}`}
      role="group"
      aria-label="Active filters"
    >
      {chips.map((chip, index) => (
        <button
          key={chip.key}
          type="button"
          ref={(el) => {
            removeButtonRefs.current[index] = el;
          }}
          onClick={() => handleRemove(index, chip.onRemove)}
          aria-label={chip.removeLabel}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1"
        >
          <span>{chip.label}</span>
          <span
            aria-hidden="true"
            className="flex h-4 w-4 items-center justify-center rounded-full text-brand-500 hover:bg-brand-200 hover:text-brand-800"
          >
            <X size={11} aria-hidden="true" />
          </span>
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={() => dispatch({ type: "CLEAR_ALL" })}
          className="rounded text-xs font-semibold text-gray-500 underline-offset-2 hover:text-gray-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
