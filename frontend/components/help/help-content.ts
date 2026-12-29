export type HelpTab =
  | "overview"
  | "projects"
  | "resources"
  | "metadata"
  | "editor"
  | "organizer"
  | "types"
  | "preferences";

export type HelpRichTextPart =
  | string
  | { kind: "strong" | "em" | "kbd"; text: string };

export interface HelpParagraphBlock {
  type: "paragraph";
  content: HelpRichTextPart[];
}

export interface HelpHeadingBlock {
  type: "heading";
  content: HelpRichTextPart[];
}

export interface HelpTipCardBlock {
  type: "tip-card";
  title?: string;
  items: HelpRichTextPart[][];
}

export type HelpContentBlock =
  | HelpParagraphBlock
  | HelpHeadingBlock
  | HelpTipCardBlock;

export interface HelpTabDefinition {
  id: HelpTab;
  label: string;
  blocks: HelpContentBlock[];
}

const strong = (text: string): HelpRichTextPart => ({ kind: "strong", text });
const em = (text: string): HelpRichTextPart => ({ kind: "em", text });
const kbd = (text: string): HelpRichTextPart => ({ kind: "kbd", text });

export const HELP_TABS: HelpTabDefinition[] = [
  {
    id: "overview",
    label: "Getting Started",
    blocks: [
      {
        type: "paragraph",
        content: [
          "GetWrite is a writing application for creative projects — novels, serial fiction, poetry, scripts, and more. Everything lives inside a ",
          strong("project"),
          ", which organises your content into folders and files called ",
          strong("resources"),
          ".",
        ],
      },
      {
        type: "tip-card",
        title: "Quick workflow",
        items: [
          [
            "Open GetWrite -> the ",
            strong("Start Page"),
            " lets you create, open, or manage projects.",
          ],
          [
            "Select a project to enter the ",
            strong("Create Interface"),
            " with sidebar, work area, and metadata panel.",
          ],
          ["Click any resource in the sidebar to open it in the work area."],
          [
            "Right-click a resource for copy, duplicate, delete, and export options.",
          ],
          [
            "Use the settings menu (gear icon) to access User Preferences, App Settings and the Project Type Manager.",
          ],
        ],
      },
      { type: "heading", content: ["Three-pane layout"] },
      {
        type: "paragraph",
        content: [
          "The interface is divided into three columns: a collapsible ",
          strong("Resource Tree"),
          " on the left, the central ",
          strong("Work Area"),
          ", and a collapsible ",
          strong("Metadata Panel"),
          " on the right. Drag the dividers to resize panes, or click the panel buttons to collapse them.",
        ],
      },
      { type: "heading", content: ["Keyboard shortcuts"] },
      {
        type: "tip-card",
        items: [
          [kbd("Esc"), " - close open menus and modals."],
          [kbd("Cmd/Ctrl + K"), " - open the resource command palette."],
          [
            "Standard text-editor shortcuts (",
            kbd("Cmd/Ctrl + Z"),
            " undo, ",
            kbd("Cmd/Ctrl + Shift + Z"),
            " redo) work in the editor.",
          ],
        ],
      },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    blocks: [
      {
        type: "paragraph",
        content: [
          "A ",
          strong("project"),
          " is a self-contained writing workspace stored as a folder on disk. Each project has a top-level folder named after the project, plus any subfolders you or the project type template created.",
        ],
      },
      { type: "heading", content: ["Creating a project"] },
      {
        type: "paragraph",
        content: [
          "From the Start Page, click ",
          strong("Start a New Project"),
          ". You will be asked to choose a ",
          strong("project type"),
          " (which determines the initial folder structure) and give the project a name.",
        ],
      },
      { type: "heading", content: ["Managing projects"] },
      {
        type: "tip-card",
        title: "Start page actions",
        items: [
          [strong("Open"), " - opens an existing project from disk."],
          [strong("Rename"), " - renames the project display name."],
          [
            strong("Delete"),
            " - removes the project (",
            em("cannot be undone"),
            ").",
          ],
          [
            strong("Package"),
            " - compile your project into a single document (PDF, DOCX, Markdown, or plain text).",
          ],
        ],
      },
      { type: "heading", content: ["Project Settings"] },
      {
        type: "paragraph",
        content: [
          "Open ",
          strong("Project Settings"),
          " from the settings menu (gear icon) to configure everything specific to the open project. It is organised into tabs down the left side:",
        ],
      },
      {
        type: "tip-card",
        title: "Project Settings tabs",
        items: [
          [
            strong("Editor"),
            " - typography for the editor: font (pick from the list, or choose Other... and type a name; the editor toolbar lists the same fonts without Other...), size, weight, letter spacing, and color for each heading level and for body text. Body text line height must be at least 1.8; a paragraph you give its own line height from the editor toolbar keeps it.",
          ],
          [
            strong("Default Revision Name"),
            " - the name given to a new text resource's first revision (",
            em("Initial Draft"),
            " unless you change it).",
          ],
          [
            strong("Manage Tags"),
            " - create, color, and delete the tags shared across the project.",
          ],
          [
            strong("Metadata"),
            " - add, remove, and reorder metadata fields and groups, manage the subtype list, and turn the optional built-in fields on or off. See the Metadata help tab for the full picture.",
          ],
          [
            strong("Timeline"),
            " - turn the chronological Timeline view on or off for this project.",
          ],
          [
            strong("Organizer"),
            " - choose what each Organizer card shows beneath its title: nothing, a text excerpt, or a metadata field's value.",
          ],
          [
            strong("Writing Goals"),
            " - set a daily word-count goal and a total word-count goal for the whole project.",
          ],
          [
            strong("Noise Words"),
            " - add project-specific noise words, and exclude words from your cross-project global list, to tune which common words get flagged when detected as entity mentions.",
          ],
          [
            strong("Entities"),
            " - turn entity tracking and inline entity highlighting on or off, manage the relationship types offered when linking entities, and set how long a jumped-to mention stays highlighted.",
          ],
          [
            strong("Project Encryption"),
            " - encrypt this project, export an unencrypted copy, or lock the workspace.",
          ],
        ],
      },
      { type: "heading", content: ["Linking documents to each other"] },
      {
        type: "paragraph",
        content: [
          "Metadata fields of type ",
          strong("Reference"),
          " and ",
          strong("Multi Reference"),
          " let one document point at others — which is how the novel and serial project types offer Characters, Locations, and Items. A multi-reference field can be limited to one folder: pick that folder when you set the field up in the Metadata Fields manager, optionally including its subfolders. Leave it on ",
          strong("Any folder"),
          " to draw on the whole project. Single-reference fields always draw on the whole project.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "The link is to the folder itself, not to its name — no folder is protected, none is pinned to a fixed position, and renaming one does not break anything that points at it.",
        ],
      },
    ],
  },
  {
    id: "resources",
    label: "Resources & Files",
    blocks: [
      {
        type: "paragraph",
        content: [
          "A ",
          strong("resource"),
          " is any file or folder inside your project. Resources can be text documents, images, or audio files. Each resource has a stable identity independent of its folder path or display name.",
        ],
      },
      { type: "heading", content: ["Resource types"] },
      {
        type: "tip-card",
        items: [
          [strong("Text"), " - rich-text document editable in the editor."],
          [
            strong("Image"),
            " - displayed in the work area; resolution and Exif data shown in the metadata panel.",
          ],
          [
            strong("Audio"),
            " - play/pause/scrub widget; duration and type shown in metadata.",
          ],
          [
            strong("Folder"),
            " - groups other resources; selecting a folder opens its contents in the work area.",
          ],
        ],
      },
      { type: "heading", content: ["Revisions"] },
      {
        type: "paragraph",
        content: [
          "Every resource maintains a linear revision history. One revision is canonical (active) at a time — saving creates a new canonical revision, but you can promote or roll back to any earlier one from the Revision Control panel above the editor, which is also where you view, restore, and delete revisions. Auto-save applies to the canonical revision only: while you are viewing an earlier revision nothing is saved automatically, and the footer warns you while edits are unsaved. The canonical revision cannot be deleted, and a resource keeps up to 50 revisions — beyond that the oldest non-canonical ones are removed automatically.",
        ],
      },
      { type: "heading", content: ["Drag and drop reordering"] },
      {
        type: "paragraph",
        content: [
          "Resources and folders can be reordered inside the Resource Tree via drag and drop. The order in the tree is called As written. The Organizer View and the Timeline's order comparison use it; see their help.",
        ],
      },
    ],
  },
  {
    id: "metadata",
    label: "Metadata",
    blocks: [
      {
        type: "paragraph",
        content: [
          "Every resource can carry ",
          strong("metadata"),
          " — structured information ",
          em("about"),
          " a document that lives alongside it but never appears in the text itself. Think of it as the index card clipped to a manuscript: who the point-of-view character is, what stage the draft is at, when a scene takes place. GetWrite saves this in a small companion file next to each resource, so it travels with your project but stays out of your prose.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "You do not have to use metadata at all — a project works fine with none. But filling it in is what powers ",
          strong("smart folders"),
          ", the ",
          strong("Timeline"),
          ", and the ",
          strong("Organizer"),
          " filters described below.",
        ],
      },
      { type: "heading", content: ["The Metadata Panel"] },
      {
        type: "paragraph",
        content: [
          "Metadata is edited in the ",
          strong("Metadata Panel"),
          " — the collapsible pane on the right side of the Create Interface. Select any resource and its fields appear, organised into collapsible groups. Values are ",
          strong("saved automatically"),
          " as you type or change them, exactly like the editor — there is no save button.",
        ],
      },
      {
        type: "tip-card",
        items: [
          [
            "If the panel is hidden, use the panel toggle on the right edge of the window to reveal it.",
          ],
          [
            "Each group is a collapsible section — click its header to fold fields you are not using out of the way.",
          ],
        ],
      },
      { type: "heading", content: ["Built-in fields"] },
      {
        type: "paragraph",
        content: [
          "Aside from ",
          strong("Status"),
          ", the built-in fields are optional — you switch each one on per project. ",
          strong("Synopsis"),
          ", ",
          strong("Notes"),
          ", ",
          strong("Point of View"),
          ", and the ",
          strong("Timeline"),
          " date fields each have a toggle (see ",
          em("Turning built-in fields on and off"),
          " below), so a new project starts with them off and shows them once you enable them. They live in two groups, ",
          strong("Document"),
          " and ",
          strong("Timeline"),
          ".",
        ],
      },
      {
        type: "tip-card",
        title: "Document",
        items: [
          [strong("Synopsis"), " - a short summary of the document."],
          [
            strong("Notes"),
            " - freeform notes for yourself; they stay separate from the document and are not included when you export it.",
          ],
          [
            strong("Status"),
            " - where the draft stands (for example Draft or Revised). A document has no status until you choose one. The choices are your project's status list, which you edit in Project Settings, Metadata tab.",
          ],
          [
            strong("Point of View"),
            " - the character whose perspective the document follows. Link an existing resource, or simply type a name.",
          ],
        ],
      },
      {
        type: "tip-card",
        title: "Timeline",
        items: [
          [
            strong("Event Date"),
            " - this can be the start of a scene in a fiction project, the date of a real-world event in a non-fiction project, the start time of a recording for a podcast, or anything else you want it to be.",
          ],
          [
            strong("Duration (minutes)"),
            " - a length time associated with the resource.",
          ],
          [
            strong("Event End Date"),
            " - when left empty, worked out from the Event Date plus the Duration if the Event Date is a day or a day and time. Type your own date to set it instead.",
          ],
        ],
      },
      { type: "heading", content: ["Typing dates"] },
      {
        type: "paragraph",
        content: [
          "Date fields, including your own, are text boxes. Type a decade (1880s), a year (1847), a month (March 1847), a day (12 March 1847 or 1847-03-12) or a day and time (12 March 1847 21:30). Add c. or about for an approximate date, and BCE or CE for the era; a year under 1000 needs one, except in the year-month-day form. A line under the box says how your text was read. Press Enter or leave the box to keep it, or Escape to undo. Text that is not understood, such as 03/04/1850, is kept as typed and left out of date order.",
        ],
      },
      { type: "heading", content: ["Turning built-in fields on and off"] },
      {
        type: "paragraph",
        content: [
          "The optional built-in fields are controlled from the ",
          strong("Built-in features"),
          " section at the top of the Metadata Fields manager (settings menu → Project Settings → ",
          strong("Metadata"),
          "). Tick ",
          strong("Timeline"),
          ", ",
          strong("Point of View"),
          ", ",
          strong("Synopsis"),
          ", or ",
          strong("Notes"),
          " to add that field to the panel; untick it to hide it. Hiding a field ",
          em("keeps"),
          " every value you have already saved, so turning it back on restores them untouched.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "The chronological ",
          strong("Timeline View"),
          " has its own switch in Project Settings' ",
          strong("Timeline"),
          " tab. Because that view reads the Timeline date fields, the two are linked: enabling the view also enables the date fields, and disabling the date fields also turns the view off.",
        ],
      },
      { type: "heading", content: ["Field types"] },
      {
        type: "paragraph",
        content: [
          "When you create your own field you choose a ",
          strong("type"),
          ", which controls how its value is entered and stored:",
        ],
      },
      {
        type: "tip-card",
        items: [
          [strong("Text"), " - a line of free text."],
          [strong("Number"), " - a numeric value."],
          [
            strong("Date"),
            " - a decade, year, month, day or day with a time, approximate or not.",
          ],
          [strong("Boolean"), " - a simple on / off toggle."],
          [strong("Select"), " - pick one value from a list you define."],
          [strong("Multi"), " - pick several values from a list you define."],
          [strong("Ref"), " - a link to another resource in your project."],
          [
            strong("Multi Ref"),
            " - links to several resources, optionally limited to a chosen folder and a maximum number.",
          ],
        ],
      },
      { type: "heading", content: ["Adding your own fields"] },
      {
        type: "paragraph",
        content: [
          "Beyond the built-ins you can define whatever fields your project needs — Theme, Setting, a word-count goal, a tension rating, anything you want to track. Click ",
          strong("+ Add field"),
          " at the bottom of the Metadata Panel, type a name, then pick a label, a type, and the group it belongs to.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "As you type, GetWrite suggests fields that already exist and asks ",
          em("“Did you mean…?”"),
          " so you do not accidentally create two fields that mean the same thing. If a field with that name already exists, pressing Add simply jumps you to it.",
        ],
      },
      { type: "heading", content: ["Groups"] },
      {
        type: "paragraph",
        content: [
          "Fields are organised into ",
          strong("groups"),
          " — the collapsible sections in the panel. Every project starts with the Document and Timeline groups. When you create a field you choose which group it belongs to, and you can add more groups from the Metadata Fields manager to keep related fields together.",
        ],
      },
      { type: "heading", content: ["The Metadata Fields manager"] },
      {
        type: "paragraph",
        content: [
          "For larger changes, open the settings menu (gear icon) and choose ",
          strong("Metadata"),
          ". The Metadata Fields manager lets you reshape the whole schema:",
        ],
      },
      {
        type: "tip-card",
        items: [
          ["Add, reorder, and remove groups and fields."],
          [
            "Rename a field's display ",
            strong("label"),
            ", or rename its underlying ",
            strong("key"),
            " — renaming the key migrates existing values across the whole project.",
          ],
          [
            "Change a field's ",
            strong("type"),
            " — a preview shows how existing values will convert before you commit.",
          ],
          [
            "Edit the list of options for ",
            strong("Select"),
            " and ",
            strong("Multi"),
            " fields.",
          ],
          [
            "Set the folder scope and a maximum number of selections for ",
            strong("Multi Ref"),
            " fields.",
          ],
        ],
      },
      { type: "heading", content: ["Subtypes and field restriction"] },
      {
        type: "paragraph",
        content: [
          "A ",
          strong("subtype"),
          " is an optional label you give a document to say what kind of document it is — for example Scene, Chapter, or Interview. You define the list yourself, in the ",
          strong("Metadata"),
          " tab of Project Settings, in the section above the Metadata Fields manager. Labels are matched without regard to capital letters or surrounding spaces, so Scene and scene count as the same label.",
        ],
      },
      {
        type: "tip-card",
        items: [
          [
            "To give a document a subtype, select it and use the ",
            strong("Subtype"),
            " section in its metadata panel. Choose ",
            strong("No subtype"),
            " to clear it. A document has at most one subtype, and text, image, and audio resources can all have one.",
          ],
          [
            "To make a field you created appear only on some kinds of document, open it in the Metadata Fields manager and restrict it to one or more subtypes. A field with no restriction appears on every document. A restricted field appears only on documents with one of its subtypes, and not on documents with no subtype. The built-in fields cannot be restricted.",
          ],
          [
            "Hiding a field this way never deletes anything: values you have already entered are kept, and they reappear unchanged when the document's subtype matches again. Removing a subtype from the list is also safe — documents and restrictions that use it keep it, and it is marked ",
            em("not in the current list"),
            " until you add it back.",
          ],
        ],
      },
      { type: "heading", content: ["Removing a field: Deprecate or Clear"] },
      {
        type: "paragraph",
        content: [
          "Only ",
          strong("Status"),
          " is permanent. Every other field — the ones you added as well as the built-in Synopsis, Notes, Point of View, and Timeline fields — can be renamed or removed. When you remove one, GetWrite asks how to treat the values already stored on your resources:",
        ],
      },
      {
        type: "tip-card",
        items: [
          [
            strong("Deprecate"),
            " - hides the field from the panel but keeps every stored value. It stays available in queries, flagged as deprecated, so nothing is lost.",
          ],
          [
            strong("Clear"),
            " - permanently deletes the field's values from every resource. This ",
            em("cannot be undone"),
            ".",
          ],
        ],
      },
      { type: "heading", content: ["What metadata unlocks"] },
      {
        type: "paragraph",
        content: [
          "Metadata is not just record-keeping — it drives several of GetWrite's most useful features:",
        ],
      },
      {
        type: "tip-card",
        items: [
          [
            strong("Smart folders"),
            " - every field becomes something you can search on. Save a query (for example ",
            em("Status is Draft"),
            ", or ",
            em("Point of View is a given character"),
            ") and it appears as a smart folder in the resource tree that gathers every matching resource.",
          ],
          [
            strong("Timeline View"),
            " - when enabled for the project, plots every resource whose Event Date is understood, colour-coded by point of view.",
          ],
          [
            strong("Organizer View"),
            " - can show any metadata field as each card's body, and can filter the cards by status and by a reference field such as Point of View.",
          ],
        ],
      },
      { type: "heading", content: ["Tags"] },
      {
        type: "paragraph",
        content: [
          "At the bottom of the panel is a ",
          strong("Tags"),
          " section — a lightweight way to label a resource with keywords when a full field would be overkill. Tags are shared across the project and can be managed from the settings menu, under Project Settings → ",
          strong("Manage Tags"),
          ".",
        ],
      },
      { type: "heading", content: ["Image and audio metadata"] },
      {
        type: "paragraph",
        content: [
          "Image and audio resources carry the same editable fields and tags as text documents, so you can describe them however your project needs. Above those fields they also show a ",
          strong("read-only"),
          " technical section — image dimensions and EXIF data, or audio format and duration — extracted automatically when the file is added. Media files are limited to 100 MB each. Supported formats are PNG, JPG, GIF, WebP, SVG, AVIF and HEIC for images, and MP3, WAV, M4A, OGG, FLAC and AAC for audio.",
        ],
      },
    ],
  },
  {
    id: "editor",
    label: "Editor",
    blocks: [
      {
        type: "paragraph",
        content: [
          "When a text resource is selected, the Work Area renders a rich-text editor. Changes are ",
          strong("auto-saved continuously"),
          " - there is no manual save step. Auto-save overwrites the current revision without creating a new one.",
        ],
      },
      {
        type: "tip-card",
        title: "Editor features",
        items: [
          [
            "Inline formatting: bold, italic, underline, and more via the toolbar or keyboard shortcuts.",
          ],
          ["Full undo/redo history is kept per-session (cleared on reload)."],
          [
            "The footer shows the document's word count and the style of the block your cursor is in.",
          ],
          [
            "Edits made while viewing an earlier revision are never auto-saved. The footer warns you while they are unsaved, and they are lost if you select another resource — use Save in Revision Control to keep them as a new revision. Closing the project with unsaved work does ask for confirmation first.",
          ],
        ],
      },
      { type: "heading", content: ["Diff view"] },
      {
        type: "paragraph",
        content: [
          "Switch to ",
          strong("Diff View"),
          " from the view switcher to compare an earlier revision of a text document against the current canonical one, side-by-side. The left pane is always the canonical revision; you choose the historical revision on the right.",
        ],
      },
      { type: "heading", content: ["Data view"] },
      {
        type: "paragraph",
        content: [
          "Switch to ",
          strong("Data View"),
          " from the view switcher to see project statistics — resource count and total word count — plus a flat list of all resources.",
        ],
      },
      { type: "heading", content: ["Timeline view"] },
      {
        type: "paragraph",
        content: [
          "Switch to ",
          strong("Timeline View"),
          " to see a visual timeline of resources that have an ",
          strong("Event Date"),
          " set in the Metadata Panel. Dates that are approximate or broader than a day are drawn as dashed bars, and dates that are not understood are left off the time axis and counted. Resources are colour-coded by POV. Activating a timeline item selects that resource and opens a panel showing its date and where it is placed. Timeline View is off by default — turn it on in Project Settings' Timeline tab. Enabling it also turns on the timeline date fields it reads.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "Documents with no Event Date, or one that is not understood, are listed in the ",
          strong("No date"),
          " group above the time axis. ",
          strong("Compare orders"),
          " sets ",
          strong("As written"),
          " (the Resource Tree's order) beside ",
          strong("Chronological order"),
          " (by Event Date), as two lists joined by lines or as a table, for the whole project or one folder and its subfolders. A jump is marked back or ahead. The table also gives the gap from the previous dated document. On a phone-width screen the comparison shows the table only.",
        ],
      },
    ],
  },
  {
    id: "organizer",
    label: "Organizer View",
    blocks: [
      {
        type: "paragraph",
        content: [
          "The ",
          strong("Organizer View"),
          " presents the contents of a selected folder as cards arranged left-to-right, top-to-bottom. By default they are in ",
          strong("Folders first"),
          " order: subfolders, then files, each in the order you set in the Resource Tree.",
        ],
      },
      { type: "heading", content: ["Order"] },
      {
        type: "paragraph",
        content: ["The Columns list above the cards also chooses their order."],
      },
      {
        type: "tip-card",
        items: [
          [
            strong("Folders first"),
            " - offered for This folder only, where it is the default.",
          ],
          [
            strong("As written"),
            " - the Resource Tree's order, with folders and files mixed. It is the default for other sources.",
          ],
          [
            strong("Chronological order"),
            " - by Event Date or another date field, which the list names. Undated documents are in a No date column and folders in a Folders column; on a phone, each card says which it is. Event Date and Event End Date are offered only while the Timeline fields are on.",
          ],
        ],
      },
      { type: "heading", content: ["Dragging cards"] },
      {
        type: "paragraph",
        content: [
          "In Folders first and As written, a drag reorders cards in one folder, within their row, and not while a filter is on. As written moves only the dragged card; Folders first also saves subfolders ahead of files. In a chronological order, a drop within a row changes nothing, and a drop in another row sets the row's field only.",
        ],
      },
      {
        type: "tip-card",
        title: "Card content",
        items: [
          [
            "Beneath the title each card can show a single line of text: nothing, an excerpt of the document, or the value of any metadata field. Choose which in Project Settings' ",
            strong("Organizer"),
            " tab. Until you choose, cards show the Notes field if Notes is turned on for the project, and nothing if it is off. ",
            strong("Hide bodies"),
            " at the top of the view hides the line, and ",
            strong("Show bodies"),
            " brings it back.",
          ],
          [
            "Cards do not show image thumbnails or audio players — open the resource to see those.",
          ],
        ],
      },
      { type: "heading", content: ["Filtering"] },
      {
        type: "paragraph",
        content: [
          "Choose ",
          strong("Filters"),
          " at the top of the view to show only some cards. You can filter by ",
          strong("Status"),
          " and by ",
          strong("Minimum words"),
          " and ",
          strong("Maximum words"),
          ". ",
          strong("Advanced filters"),
          " adds a list for ",
          strong("Point of View"),
          " and for each other reference field in the project. A card must match every filter you set, and ",
          strong("Clear all filters"),
          " removes them.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "Selecting any folder switches to Organizer View — it is the only view available for folders, whatever they contain.",
        ],
      },
    ],
  },
  {
    id: "types",
    label: "Project Types",
    blocks: [
      {
        type: "paragraph",
        content: [
          strong("Project Types"),
          " are templates that define the initial folder structure and editor settings created when a new project is started. Bundled types include Blank, Novel, Serial, Article, Poetry and Lyrics, and Game Writing.",
        ],
      },
      { type: "heading", content: ["Managing project types"] },
      {
        type: "paragraph",
        content: [
          "Open ",
          strong("Project Type Manager"),
          " from the settings menu (gear icon) to browse the bundled project types and your own, and to edit their folders, resources, statuses, and editor settings. Bundled types never change: ",
          strong("Save as copy"),
          " writes your edits as a new type of your own. For a type you saved, ",
          strong("Save"),
          " replaces it, ",
          strong("Save as copy"),
          " makes another, and ",
          strong("Delete"),
          " removes it after you confirm. ",
          strong("New Project Type"),
          " starts a blank draft; its ID can be changed until you first save it. A saved type appears in the new-project and Word import lists straight away.",
        ],
      },
      {
        type: "paragraph",
        content: [
          "Each type needs its own ID and its own name; a name that matches another type's name, ignoring capitals and surrounding spaces, is refused. If you leave the manager or pick another type while something has unsaved edits, GetWrite asks whether to ",
          strong("Save"),
          ", ",
          strong("Discard"),
          " or ",
          strong("Keep editing"),
          ".",
        ],
      },
      {
        type: "paragraph",
        content: [
          "On the desktop app, your types are kept in a project-types folder inside the app's data folder, shared by every workspace. If the app cannot save types in your setup, Save is refused with a message and nothing is written. If a saved file cannot be read, a notice says that saved types could not be read or used.",
        ],
      },
      {
        type: "tip-card",
        title: "What a project type defines",
        items: [
          ["A unique ID and display name."],
          [
            "A description shown when selecting a project type during creation.",
          ],
          [
            "Default top-level folders and their contents created automatically for new projects.",
          ],
          [
            "Default subfolders seeded under a parent folder when a project is first created.",
          ],
          [
            strong("Statuses"),
            " — custom status labels (e.g. Draft, Revised) that can be assigned to resources.",
          ],
          [
            strong("Word Count Goal"),
            " — an optional target word count for the project.",
          ],
          [
            strong("Editor Settings"),
            " — custom heading styles and body typography applied in the editor.",
          ],
        ],
      },
    ],
  },
  {
    id: "preferences",
    label: "Preferences",
    blocks: [
      {
        type: "paragraph",
        content: [
          "Open ",
          strong("User Preferences"),
          " from the settings menu (gear icon) to customise the look and feel of GetWrite.",
        ],
      },
      { type: "heading", content: ["Appearance options"] },
      {
        type: "tip-card",
        items: [
          [
            strong("Color mode"),
            " - Light, Dark, or follow the system default. The quick toggle in the settings menu flips between light and dark immediately.",
          ],
          [strong("Density"), " - Comfortable or Compact layout spacing."],
          [strong("Reduced motion"), " - Disables non-essential animations."],
        ],
      },
      { type: "heading", content: ["Persistence"] },
      {
        type: "paragraph",
        content: [
          "Preferences are stored locally on your device. When a project is open, your colour mode is additionally saved into the project, so that one setting follows the project between devices. Density and reduced motion stay on the device where you set them.",
        ],
      },
    ],
  },
];
