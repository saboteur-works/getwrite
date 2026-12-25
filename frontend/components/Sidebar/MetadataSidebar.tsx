"use client";

import React from "react";
import AddFieldForm from "./AddFieldForm";
import SynopsisInput from "./controls/SynopsisInput";
import NotesInput from "./controls/NotesInput";
import Input from "../common/UI/Input/Input";
import StatusSelector from "./controls/StatusSelector";
import POVAutocomplete from "./controls/POVAutocomplete";
import DateBox from "../common/DateBox";
import DurationInput from "./controls/DurationInput";
import NumberInput from "./controls/NumberInput";
import BooleanToggle from "./controls/BooleanToggle";
import SelectInput from "./controls/SelectInput";
import ResourceRefInput, {
  type ResourceOption,
} from "./controls/ResourceRefInput";
import MultiResourceRefInput from "./controls/MultiResourceRefInput";
import { filterResourceOptionsByScope } from "./folderScope";
import LabeledField from "./controls/LabeledField";
import useSyncedControlledValue from "./controls/useSyncedControlledValue";
import TagsSection from "./TagsSection";
import WordCountGoalSection from "./WordCountGoalSection";
import EntitySection from "./EntitySection";
import RemoveEntityControl from "./RemoveEntityControl";
import EntityRelationshipsSection from "./EntityRelationshipsSection";
import EntitiesMentionedSection from "./EntitiesMentionedSection";
import EntityMentionsSection from "./EntityMentionsSection";
import EntityCompileSection from "./EntityCompileSection";
import EntityMentionsProvider from "./EntityMentionsContext";
import EntityRelationshipsRefreshProvider from "./EntityRelationshipsRefreshContext";
import ProseDiagnosticsSection from "./ProseDiagnosticsSection";
import SubtypeSection from "./SubtypeSection";
import CapturedSection from "./CapturedSection";
import FolderMetadataSection from "./FolderMetadataSection";
import SourceAttachmentsSection from "./SourceAttachmentsSection";
import CitationFieldsSection from "./CitationFieldsSection";
import { isFieldVisibleForSubtype } from "../../src/lib/models/field-subtype-scope";
import { isFieldDeprecated } from "../../src/lib/models/field-deprecation";
import { workOutEndDate } from "../../src/lib/models/flexible-date-span";
import CollapsibleSection from "../common/UI/CollapsibleSection/CollapsibleSection";
import useAppSelector from "../../src/store/hooks";
import { shallowEqual } from "react-redux";
import { createSelector } from "@reduxjs/toolkit";
import { selectResource } from "../../src/store/resourcesSlice";
import {
  selectActiveProjectStatuses,
  selectActiveProjectMetadataSchema,
  selectSelectedProjectId,
  selectActiveProjectDirectoryId,
  selectSynopsisEnabled,
  selectNotesEnabled,
  selectPovEnabled,
  selectEntitiesEnabled,
  selectTimelineEnabled,
} from "../../src/store/projectsSlice";
import type { RootState } from "../../src/store/store";
import type {
  Folder,
  ImageResource,
  AudioResource,
  MetadataField,
  MetadataValue,
  ResourceRef,
} from "../../src/lib/models/types";

const EMPTY_REF_OPTIONS: ResourceOption[] = [];

function formatAudioDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function ReadOnlyField({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}): JSX.Element {
  return (
    <LabeledField label={label} className={className}>
      <p className="mt-1 text-sm font-mono text-gw-primary">{value}</p>
    </LabeledField>
  );
}

function ImageMetadataSection({
  resource,
}: {
  resource: ImageResource;
}): JSX.Element {
  const hasDimensions =
    resource.width !== undefined || resource.height !== undefined;
  const exifEntries = resource.exif ? Object.entries(resource.exif) : [];
  const hasContent = hasDimensions || exifEntries.length > 0;

  return (
    <CollapsibleSection title="Image" variant="sidebar">
      {hasDimensions && (
        <ReadOnlyField
          label="Dimensions"
          value={`${resource.width ?? "?"} × ${resource.height ?? "?"} px`}
          className="mb-4"
        />
      )}
      {exifEntries.map(([key, value]) => (
        <ReadOnlyField
          key={key}
          label={key}
          value={
            Array.isArray(value) || typeof value === "object"
              ? JSON.stringify(value)
              : String(value)
          }
          className="mb-4"
        />
      ))}
      {!hasContent && (
        <p className="mt-1 text-sm text-gw-secondary">No metadata available.</p>
      )}
    </CollapsibleSection>
  );
}

function AudioMetadataSection({
  resource,
}: {
  resource: AudioResource;
}): JSX.Element {
  const hasContent =
    resource.format !== undefined || resource.durationSeconds !== undefined;

  return (
    <CollapsibleSection title="Audio" variant="sidebar">
      {resource.format !== undefined && (
        <ReadOnlyField
          label="Format"
          value={resource.format.toUpperCase()}
          className="mb-4"
        />
      )}
      {resource.durationSeconds !== undefined && (
        <ReadOnlyField
          label="Duration"
          value={formatAudioDuration(resource.durationSeconds)}
          className="mb-4"
        />
      )}
      {!hasContent && (
        <p className="mt-1 text-sm text-gw-secondary">No metadata available.</p>
      )}
    </CollapsibleSection>
  );
}

/**
 * Validates raw sidecar JSON as a ResourceRef array at the system boundary.
 * Filters out any element missing a string `name` — old or malformed sidecar
 * data can produce such elements, and components assume `name` is always defined.
 */
function toResourceRefArray(raw: unknown): ResourceRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (r): r is ResourceRef =>
      r !== null &&
      typeof r === "object" &&
      typeof (r as { name?: unknown }).name === "string",
  );
}

type RawResource = { id: string; name: string; folderId?: string | null };
const EMPTY_RAW_RESOURCES: RawResource[] = [];
const EMPTY_FOLDERS: Folder[] = [];

const selectAllResourceOptions = createSelector(
  (state: RootState) =>
    state.resources.resources as { id: string; name: string }[],
  (resources): ResourceOption[] => {
    if (!resources?.length) return EMPTY_REF_OPTIONS;
    return resources.reduce((acc: ResourceOption[], r) => {
      if (r.name) acc.push({ id: r.id, name: r.name });
      return acc;
    }, []);
  },
);

const selectRawResourcesList = (state: RootState): RawResource[] =>
  (state.resources.resources as RawResource[]) ?? EMPTY_RAW_RESOURCES;

const selectFoldersList = (state: RootState): Folder[] =>
  (state.resources.folders as Folder[]) ?? EMPTY_FOLDERS;

/**
 * The line under an empty Event End Date box (SR-12): the end worked out from
 * the Duration, or why a vague start gives none. Nothing once an end is stored.
 */
function describeWorkedOutEnd(
  metadata: Record<string, MetadataValue> | undefined,
): string | undefined {
  const end = workOutEndDate(
    metadata?.storyDate,
    metadata?.storyEndDate,
    metadata?.storyDuration,
  );
  if (end.status === "worked-out") {
    return `Worked out from the Duration: ${end.display}.`;
  }
  if (end.status === "too-vague") {
    return "No end is worked out from a date vaguer than a day.";
  }
  return undefined;
}

export interface MetadataSidebarProps {
  /**
   * Stores a field's new value. `resourceId` is given by the date boxes, which
   * can commit after the selection has moved on; without it the value is for
   * the selected resource.
   */
  onChangeField?: (
    key: string,
    value: MetadataValue,
    resourceId?: string,
  ) => void;
  className?: string;
}

function GenericTextInput({
  label,
  ariaLabel,
  value,
  onChange,
  className = "",
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
}): JSX.Element {
  const [text, setText] = useSyncedControlledValue(value, onChange);
  return (
    <LabeledField label={label} className={className}>
      <Input
        type="text"
        aria-label={ariaLabel}
        className="w-full mt-2 text-gw-label"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </LabeledField>
  );
}

export default function MetadataSidebar({
  onChangeField,
  className = "",
}: MetadataSidebarProps): JSX.Element {
  const schema = useAppSelector(selectActiveProjectMetadataSchema);
  const selectedProjectId = useAppSelector(selectSelectedProjectId);
  // Directory basename, not the project.json id: the citations routes resolve
  // the root from it (see `selectActiveProjectDirectoryId` in projectsSlice).
  const projectDirectoryId = useAppSelector(selectActiveProjectDirectoryId);
  const isSynopsisEnabled = useAppSelector(selectSynopsisEnabled);
  const isNotesEnabled = useAppSelector(selectNotesEnabled);
  const isPovEnabled = useAppSelector(selectPovEnabled);
  const isEntitiesEnabled = useAppSelector(selectEntitiesEnabled);
  const isTimelineEnabled = useAppSelector(selectTimelineEnabled);

  const selectedResource = useAppSelector((state) =>
    selectResource(state.resources),
  );

  const projectStatuses = useAppSelector(
    (state) => selectActiveProjectStatuses(state),
    shallowEqual,
  );

  const [pendingFocusKey, setPendingFocusKey] = React.useState<string | null>(
    null,
  );
  const [isAddFormVisible, setIsAddFormVisible] = React.useState(false);
  const sidebarRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!pendingFocusKey || !sidebarRef.current) return;
    const input = sidebarRef.current.querySelector<HTMLInputElement>(
      `input[aria-label="${pendingFocusKey}"]`,
    );
    if (input) {
      input.scrollIntoView({ behavior: "smooth", block: "nearest" });
      input.focus();
      setPendingFocusKey(null);
    }
  }, [schema, pendingFocusKey]);

  function handleAddFormDismissed(fieldKey: string): void {
    setIsAddFormVisible(false);
    setPendingFocusKey(fieldKey);
  }

  const allResourceOptions = useAppSelector(
    selectAllResourceOptions,
    shallowEqual,
  );
  const rawResources = useAppSelector(selectRawResourcesList, shallowEqual);
  const folders = useAppSelector(selectFoldersList, shallowEqual);

  /**
   * Whether a field's sidebar control should render. Built-in fields governed by
   * a project feature toggle are hidden when their feature is disabled; the
   * schema entry and any stored sidecar value are left untouched, so toggling the
   * feature back on restores the control with its prior value. Non-gated fields
   * (custom fields and the always-on `status`) always render.
   */
  const isFieldVisible = (field: MetadataField): boolean => {
    switch (field.key) {
      case "synopsis":
        return isSynopsisEnabled;
      case "notes":
        return isNotesEnabled;
      case "pov":
        return isPovEnabled;
      case "storyDate":
      case "storyDuration":
      case "storyEndDate":
        return isTimelineEnabled;
      default:
        return true;
    }
  };

  const renderDateBox = (field: MetadataField, note?: string): JSX.Element => {
    // Named here, so a later commit cannot land on another selection.
    const resourceId = selectedResource?.id;
    return (
      <DateBox
        className="mb-4"
        label={field.label}
        value={selectedResource?.userMetadata?.[field.key]}
        targetKey={`${resourceId}:${field.key}`}
        onCommit={(v) => onChangeField?.(field.key, v, resourceId)}
        place="sidebar"
        note={note}
      />
    );
  };

  const renderField = (field: MetadataField): JSX.Element | null => {
    const rawValue = selectedResource?.userMetadata?.[field.key];
    const { key, label, type, options, multiple: isMultiple } = field;

    // Built-in locked fields use their specialized controls
    switch (key) {
      case "synopsis":
        return (
          <SynopsisInput
            ariaLabel="synopsis"
            value={(rawValue as string) ?? ""}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "notes":
        return (
          <NotesInput
            ariaLabel="notes"
            value={(rawValue as string) ?? ""}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "status":
        return (
          <StatusSelector
            ariaLabel="status"
            className="mb-4"
            value={(rawValue as string) ?? ""}
            options={projectStatuses}
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "pov":
        return (
          <POVAutocomplete
            className="mb-4"
            resourceOptions={allResourceOptions}
            value={(rawValue as string | ResourceRef) ?? undefined}
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "storyDate":
        return renderDateBox(field);
      case "storyDuration":
        return (
          <DurationInput
            className="mb-4"
            value={(rawValue as number | null) ?? null}
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "storyEndDate":
        return renderDateBox(
          field,
          describeWorkedOutEnd(selectedResource?.userMetadata),
        );
    }

    // Generic controls by field type
    switch (type) {
      case "text":
        return (
          <GenericTextInput
            label={label}
            ariaLabel={key}
            value={(rawValue as string) ?? ""}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "number":
        return (
          <NumberInput
            label={label}
            ariaLabel={key}
            value={(rawValue as number) ?? undefined}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "date":
        return renderDateBox(field);
      case "boolean":
        return (
          <BooleanToggle
            label={label}
            ariaLabel={key}
            value={(rawValue as boolean) ?? false}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "select":
        return (
          <SelectInput
            label={label}
            ariaLabel={key}
            options={options ?? []}
            value={(rawValue as string) ?? ""}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "multiselect":
        return (
          <SelectInput
            label={label}
            ariaLabel={key}
            options={options ?? []}
            value={(rawValue as string[]) ?? []}
            multiple
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "resource-ref":
        return (
          <ResourceRefInput
            label={label}
            ariaLabel={key}
            value={(rawValue as ResourceRef | ResourceRef[] | null) ?? null}
            resourceOptions={allResourceOptions}
            className="mb-4"
            multiple={isMultiple}
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      case "multi-resource-ref":
        return (
          <MultiResourceRefInput
            label={label}
            resourceOptions={filterResourceOptionsByScope(
              rawResources,
              folders,
              field.refFolder,
              field.includeSubfolders,
            )}
            value={toResourceRefArray(rawValue)}
            maxSelections={field.maxSelections}
            className="mb-4"
            onChange={(v) => onChangeField?.(key, v)}
          />
        );
      default:
        return null;
    }
  };

  // Text, source, image, and audio resources all support custom
  // (schema-driven) metadata. Folders and the empty selection show a
  // placeholder instead.
  const editableResource =
    selectedResource &&
    (selectedResource.type === "text" ||
      selectedResource.type === "source" ||
      selectedResource.type === "image" ||
      selectedResource.type === "audio")
      ? selectedResource
      : null;

  return (
    <aside
      ref={sidebarRef}
      className={`metadata-sidebar-root flex flex-col h-full overflow-hidden ${className}`}
      aria-label="metadata-sidebar"
    >
      {editableResource ? (
        <>
          <div className="shrink-0 mb-4">
            <h3 className="text-gw-secondary-light pl-4 text-gw-label tracking-label uppercase">
              {editableResource.name}
            </h3>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto px-4">
            {editableResource.type === "image" && (
              <ImageMetadataSection resource={editableResource} />
            )}
            {editableResource.type === "audio" && (
              <AudioMetadataSection resource={editableResource} />
            )}
            {editableResource.type === "text" && (
              <ProseDiagnosticsSection resource={editableResource} />
            )}
            {editableResource.type === "source" && (
              <CollapsibleSection title="Attachments" variant="sidebar">
                <SourceAttachmentsSection
                  key={editableResource.id}
                  resource={editableResource}
                />
              </CollapsibleSection>
            )}
            {editableResource.type === "source" && projectDirectoryId && (
              <CitationFieldsSection
                projectId={projectDirectoryId}
                resource={editableResource}
              />
            )}
            <CapturedSection resource={editableResource} />
            <CollapsibleSection title="Subtype" variant="sidebar">
              <SubtypeSection />
            </CollapsibleSection>
            {schema.groups.map((group) => {
              if (
                group.folderId &&
                editableResource.folderId !== group.folderId
              ) {
                return null;
              }
              const visibleFields = group.fields.filter(
                (field) =>
                  !isFieldDeprecated(field) &&
                  isFieldVisible(field) &&
                  isFieldVisibleForSubtype(
                    field.key,
                    field.appliesTo,
                    editableResource.resourceSubtype,
                  ),
              );
              if (visibleFields.length === 0) {
                return null;
              }
              return (
                <CollapsibleSection
                  key={group.id}
                  title={group.label}
                  variant="sidebar"
                >
                  {visibleFields.map((field) => (
                    <React.Fragment key={field.key}>
                      {renderField(field)}
                    </React.Fragment>
                  ))}
                </CollapsibleSection>
              );
            })}
            <CollapsibleSection title="Tags" variant="sidebar">
              <TagsSection />
            </CollapsibleSection>
            {editableResource.type === "text" && (
              <CollapsibleSection title="Word count goal" variant="sidebar">
                <WordCountGoalSection />
              </CollapsibleSection>
            )}
            {isEntitiesEnabled && (
              <EntityMentionsProvider>
                {/* RemoveEntityControl and EntityRelationshipsSection share
                    this one provider instance so a successful entity
                    removal that deleted the entity's authored edges can
                    signal EntityRelationshipsSection to refetch immediately
                    (FR-16) — the control could not reach
                    useEntityRelationshipsRefresh() otherwise. */}
                <EntityRelationshipsRefreshProvider>
                  <CollapsibleSection title="Entity" variant="sidebar">
                    <EntitySection />
                    <RemoveEntityControl key={editableResource.id} />
                  </CollapsibleSection>
                  <CollapsibleSection title="Relationships" variant="sidebar">
                    <EntityRelationshipsSection />
                  </CollapsibleSection>
                </EntityRelationshipsRefreshProvider>
                <CollapsibleSection
                  title="Entities Mentioned"
                  variant="sidebar"
                >
                  <EntitiesMentionedSection />
                </CollapsibleSection>
                <CollapsibleSection title="Entity Mentions" variant="sidebar">
                  <EntityMentionsSection />
                </CollapsibleSection>
                {/* Deliberately outside the collapsible above: collapsing the
                    mentions list must not hide the compile action. Both read
                    the same fetch via EntityMentionsProvider. */}
                <EntityCompileSection />
              </EntityMentionsProvider>
            )}
          </div>
          <div className="shrink-0 mt-2">
            {isAddFormVisible && selectedProjectId ? (
              <AddFieldForm
                schema={schema}
                selectedProjectId={selectedProjectId}
                currentFolderId={editableResource.folderId}
                onCancel={() => setIsAddFormVisible(false)}
                onFieldFocused={handleAddFormDismissed}
                onCreated={handleAddFormDismissed}
              />
            ) : (
              <div className="py-3 pl-4 border-t border-gw-border">
                <button
                  type="button"
                  onClick={() => setIsAddFormVisible(true)}
                  disabled={!selectedProjectId || schema.groups.length === 0}
                  className="flex w-full items-center gap-1.5 py-1 text-gw-label font-mono uppercase tracking-label text-gw-secondary hover:text-gw-primary transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Add field"
                >
                  + Add field
                </button>
              </div>
            )}
          </div>
        </>
      ) : selectedResource?.type === "folder" ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-4">
          <h3 className="text-gw-secondary-light text-gw-label tracking-label uppercase mb-4">
            {selectedResource.name}
          </h3>
          <FolderMetadataSection
            key={selectedResource.id}
            folder={selectedResource}
          />
        </div>
      ) : (
        <div className="px-4">
          {/* A sentence, not a heading. It was an <h4> for its styling, which
              put an h4 under an h2 with no h3 between (axe's heading-order)
              and announced an instruction as a section title. */}
          <p className="text-gw-secondary text-gw-label tracking-label mt-4">
            Select a resource to view its metadata.
          </p>
        </div>
      )}
    </aside>
  );
}
