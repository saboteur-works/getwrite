import { parseFlexibleDate } from "../../../../src/lib/models/flexible-date";
import { formatDisplayDate } from "../../../../src/lib/models/flexible-date-format";
import type {
  AnyResource,
  MetadataSchema,
  OrganizerCardBodyConfig,
  TextResource,
} from "../../../../src/lib/models/types";

/**
 * @module cardBody
 * Pure resolution of the body text an {@link OrganizerCard} should display for a
 * resource, driven by the project's `config.organizerCardBody` configuration.
 * Kept free of React/store concerns so the three source modes can be unit
 * tested in isolation.
 */

/**
 * Default excerpt cap (characters) for `text-excerpt` mode when the config
 * omits a length. Matches the slice used by `previews.ts`.
 */
export const DEFAULT_CARD_EXCERPT_LENGTH = 200;

/**
 * Truncate text to a maximum length, appending an ellipsis when clipped.
 * Whitespace is trimmed from both ends first so the cap measures visible text.
 *
 * @param text - Source text.
 * @param maxLength - Maximum number of characters to keep.
 * @returns The (possibly truncated) excerpt.
 */
export function makeTextExcerpt(text: string, maxLength: number): string {
  const clean = text.trim();
  if (clean.length <= maxLength) return clean;
  return clean.slice(0, maxLength).trimEnd() + "…";
}

/**
 * Format an arbitrary metadata value into a single display string, or
 * `undefined` when it carries no meaningful text (empty, null, or a structured
 * value like a resource reference that has no plain rendering here).
 *
 * @param value - Raw `userMetadata` value.
 * @returns A display string, or `undefined`.
 */
function formatFieldValue(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    const parts = value
      .map((entry) => formatFieldValue(entry))
      .filter((entry): entry is string => entry !== undefined);
    return parts.length ? parts.join(", ") : undefined;
  }
  // Resource references (e.g. the POV field) render as their display name;
  // arrays of refs are handled by the branch above.
  if (typeof value === "object" && "name" in value) {
    const name = (value as { name?: unknown }).name;
    if (typeof name === "string" && name.trim() !== "") return name.trim();
  }
  return undefined;
}

/**
 * The body text of one `userMetadata` field. An understood value of a date
 * field is shown in its display form (SR-22); kept text and every other field
 * are formatted as stored.
 *
 * @param value - Raw `userMetadata` value.
 * @param fieldKey - Key of the field the value belongs to.
 * @param schema - The project's metadata schema, which says which fields are dates.
 * @returns A display string, or `undefined`.
 */
function formatBodyField(
  value: unknown,
  fieldKey: string,
  schema: MetadataSchema | undefined,
): string | undefined {
  const isDateField = schema?.groups.some((group) =>
    group.fields.some(
      (field) => field.key === fieldKey && field.type === "date",
    ),
  );
  const date = isDateField ? parseFlexibleDate(value) : null;
  return date ? formatDisplayDate(date) : formatFieldValue(value);
}

/** Options that influence body resolution beyond the resource and config. */
export interface ResolveCardBodyOptions {
  /**
   * Whether the Notes feature is enabled for the project. Governs the
   * back-compat default applied when no `organizerCardBody` config is set.
   */
  notesEnabled: boolean;
  /**
   * The project's metadata schema, which says which fields are dates. Without
   * it every field is shown as stored.
   */
  metadataSchema?: MetadataSchema;
  /**
   * Resource text for `text-excerpt` mode, fetched on demand by the caller
   * (store resources don't carry their content). Preferred over
   * `resource.plainText`; falls back to it when omitted.
   */
  textExcerpt?: string;
}

/**
 * Resolve the body text an Organizer card should show for a resource.
 *
 * - `none` → no body.
 * - `field` → the configured `userMetadata` field's value, formatted to a
 *   single string; an understood date in a date field takes its display form.
 * - `text-excerpt` → an excerpt of the resource's text content, truncated to
 *   the configured cap.
 *
 * When `config` is `null` (unconfigured project), this mirrors the historical
 * behavior of showing the Notes field — but only when the Notes feature is
 * enabled; otherwise it shows nothing.
 *
 * @param resource - Resource being rendered.
 * @param config - The project's card-body configuration, or `null` when unset.
 * @param options - Resolution options (see {@link ResolveCardBodyOptions}).
 * @returns The body string, or `undefined` when nothing should be shown.
 */
export function resolveOrganizerCardBody(
  resource: AnyResource,
  config: OrganizerCardBodyConfig | null,
  options: ResolveCardBodyOptions,
): string | undefined {
  const effective: OrganizerCardBodyConfig =
    config ??
    (options.notesEnabled
      ? { source: "field", fieldKey: "notes" }
      : { source: "none" });

  switch (effective.source) {
    case "none":
      return undefined;
    case "field": {
      if (!effective.fieldKey) return undefined;
      return formatBodyField(
        resource.userMetadata?.[effective.fieldKey],
        effective.fieldKey,
        options.metadataSchema,
      );
    }
    case "text-excerpt": {
      const text = options.textExcerpt ?? (resource as TextResource).plainText;
      if (typeof text !== "string" || text.trim() === "") return undefined;
      const cap =
        effective.excerptLength && effective.excerptLength > 0
          ? effective.excerptLength
          : DEFAULT_CARD_EXCERPT_LENGTH;
      return makeTextExcerpt(text, cap);
    }
    default:
      return undefined;
  }
}

/**
 * Best-effort display title for a resource, mirroring `OrganizerCard.tsx`'s
 * own derivation, so a drag-end announcement names the title the card shows.
 */
export function resolveCardTitle(resource: AnyResource): string {
  return (resource as { title?: string }).title ?? resource.name ?? "Untitled";
}
