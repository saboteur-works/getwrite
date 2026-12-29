/**
 * @module sidebarFields
 * Which schema fields the metadata sidebar offers. The one home of these rules,
 * for the sidebar itself and for anything that must offer the same fields
 * (the Organizer's date orders). Pure.
 */
import {
  getFieldsOfferedOnFolder,
  isFieldVisibleForSubtype,
} from "../../src/lib/models/field-subtype-scope";
import { isFieldDeprecated } from "../../src/lib/models/field-deprecation";
import type {
  MetadataField,
  MetadataGroup,
  MetadataSchema,
} from "../../src/lib/models/types";

/** The project feature toggles that hide built-in fields. */
export interface SidebarFeatureFlags {
  isSynopsisEnabled: boolean;
  isNotesEnabled: boolean;
  isPovEnabled: boolean;
  isTimelineEnabled: boolean;
}

/** The part of a document the sidebar's field rules read. */
export interface SidebarDocument {
  folderId?: string | null;
  resourceSubtype?: string;
}

/**
 * Built-in fields governed by a project feature toggle are hidden when their
 * feature is disabled; the schema entry and any stored value are left
 * untouched. Non-gated fields (custom fields and `status`) always pass.
 */
function isFieldEnabled(
  field: MetadataField,
  flags: SidebarFeatureFlags,
): boolean {
  switch (field.key) {
    case "synopsis":
      return flags.isSynopsisEnabled;
    case "notes":
      return flags.isNotesEnabled;
    case "pov":
      return flags.isPovEnabled;
    case "storyDate":
    case "storyDuration":
    case "storyEndDate":
      return flags.isTimelineEnabled;
    default:
      return true;
  }
}

/** The fields of one schema group the sidebar shows for a document. */
export function getSidebarDocumentFields(
  group: MetadataGroup,
  document: SidebarDocument,
  flags: SidebarFeatureFlags,
): MetadataField[] {
  if (group.folderId && document.folderId !== group.folderId) return [];
  return group.fields.filter(
    (field) =>
      !isFieldDeprecated(field) &&
      isFieldEnabled(field, flags) &&
      isFieldVisibleForSubtype(
        field.key,
        field.appliesTo,
        document.resourceSubtype,
      ),
  );
}

/** The custom fields the sidebar shows for a selected folder (notes is its own control). */
export function getSidebarFolderFields(
  schema: MetadataSchema,
  subtype: string | undefined,
): MetadataField[] {
  return getFieldsOfferedOnFolder(schema, subtype).filter(
    (field) =>
      field.key !== "notes" &&
      !isFieldDeprecated(field) &&
      isFieldVisibleForSubtype(field.key, field.appliesTo, subtype),
  );
}
