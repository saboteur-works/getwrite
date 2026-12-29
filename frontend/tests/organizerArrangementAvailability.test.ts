import { describe, it, expect } from "vitest";
import {
  getArrangementAvailability,
  type ArrangementAvailabilityInputs,
} from "../components/WorkArea/Views/OrganizerView/organizerArrangementAvailability";
import type { OrganizerArrangement } from "../src/lib/models/organizer-grid-types";
import { UNRECOGNISED_ARRANGEMENTS } from "./helpers/unrecognisedArrangements";

const arrangement = (
  over: Partial<OrganizerArrangement> = {},
): OrganizerArrangement => ({
  id: "a1",
  name: "Board",
  source: { kind: "folder", folderId: "f1", scope: "children" },
  rows: { kind: "status" },
  columns: { kind: "field", key: "mood" },
  ...over,
});

const inputs = (
  over: Partial<ArrangementAvailabilityInputs> = {},
): ArrangementAvailabilityInputs => ({
  folders: { state: "loaded", ids: ["f1"] },
  queries: { state: "loaded", ids: ["q1"] },
  schema: {
    state: "loaded",
    fields: [
      { key: "mood", type: "select" },
      { key: "notes", type: "text" },
      { key: "old", type: "select", deprecated: true },
      { key: "storyDate", type: "date" },
      { key: "storyEndDate", type: "date" },
      { key: "sceneDay", type: "date" },
      { key: "oldDay", type: "date", deprecated: true },
    ],
    isTimelineEnabled: true,
  },
  ...over,
});

/** Loaded schema inputs with the given date fields and Timeline flag. */
const dateSchema = (
  fields: ReadonlyArray<{ key: string; type: string }>,
  isTimelineEnabled = true,
): Partial<ArrangementAvailabilityInputs> => ({
  schema: { state: "loaded", fields, isTimelineEnabled },
});

describe("date order availability (telling-and-date-order SR-17)", () => {
  const byDate = (key: string) =>
    arrangement({ rows: "none", columns: { kind: "chronological", key } });
  const allDates = [
    { key: "storyDate", type: "date" },
    { key: "storyEndDate", type: "date" },
  ];

  it.each([
    [
      "a deleted field",
      "sceneDay",
      dateSchema([]),
      "date-field-missing",
      "The date field this arrangement is ordered by no longer exists.",
    ],
    [
      "a field changed to another type",
      "sceneDay",
      dateSchema([{ key: "sceneDay", type: "text" }]),
      "date-field-retyped",
      "The field this arrangement is ordered by is no longer a date field.",
    ],
    [
      "Event Date with the Timeline fields off",
      "storyDate",
      dateSchema(allDates, false),
      "event-date-off",
      "This arrangement is ordered by Event Date, and the Timeline fields are off.",
    ],
    [
      "Event End Date with the Timeline fields off",
      "storyEndDate",
      dateSchema(allDates, false),
      "event-end-date-off",
      "This arrangement is ordered by Event End Date, and the Timeline fields are off.",
    ],
  ])("says why for %s", (_what, key, over, reason, message) => {
    expect(getArrangementAvailability(byDate(key), inputs(over))).toEqual({
      status: "unavailable",
      reason,
      message,
    });
  });

  it.each(["storyDate", "storyEndDate", "sceneDay"])(
    "is available for %s once the field and the flag are in place",
    (key) => {
      expect(getArrangementAvailability(byDate(key), inputs())).toEqual({
        status: "available",
      });
    },
  );

  it("does not turn a custom date field off with the Timeline fields", () => {
    expect(
      getArrangementAvailability(
        byDate("sceneDay"),
        inputs(dateSchema([{ key: "sceneDay", type: "date" }], false)),
      ),
    ).toEqual({ status: "available" });
  });

  it("keeps a deprecated date field usable: it is neither deleted nor retyped", () => {
    expect(getArrangementAvailability(byDate("oldDay"), inputs())).toEqual({
      status: "available",
    });
  });
});

describe("unrecognised arrangements (telling-and-date-order SR-27)", () => {
  it.each(UNRECOGNISED_ARRANGEMENTS)(
    "is unavailable with its reason: $name",
    (entry) => {
      const result = getArrangementAvailability(
        entry as unknown as OrganizerArrangement,
        inputs({ folders: { state: "loaded", ids: [] } }),
      );
      expect(result).toEqual({
        status: "unavailable",
        reason: "unrecognised",
        message:
          "This arrangement holds a setting this version of GetWrite does not recognise.",
      });
    },
  );

  it("does not wait for the project's lists to load", () => {
    const [entry] = UNRECOGNISED_ARRANGEMENTS;
    expect(
      getArrangementAvailability(
        entry as unknown as OrganizerArrangement,
        inputs({ queries: { state: "loading" } }),
      ),
    ).toMatchObject({ reason: "unrecognised" });
  });

  it("recognises the As written and Chronological order values", () => {
    for (const columns of [
      "as-written",
      { kind: "chronological", key: "storyDate" },
      { kind: "chronological", key: "storyEndDate" },
    ] as const) {
      expect(
        getArrangementAvailability(arrangement({ columns }), inputs()),
      ).toEqual({ status: "available" });
    }
  });
});

describe("getArrangementAvailability", () => {
  it("returns available when source and fields exist", () => {
    expect(getArrangementAvailability(arrangement(), inputs())).toEqual({
      status: "available",
    });
  });

  it("is available with none, order, status, subtype axes and a smart folder", () => {
    const a = arrangement({
      source: { kind: "smart-folder", queryId: "q1" },
      rows: "none",
      columns: "order",
    });
    expect(getArrangementAvailability(a, inputs()).status).toBe("available");
    const b = arrangement({ rows: { kind: "subtype" } });
    expect(getArrangementAvailability(b, inputs()).status).toBe("available");
  });

  it("reports a missing folder", () => {
    const r = getArrangementAvailability(
      arrangement(),
      inputs({ folders: { state: "loaded", ids: [] } }),
    );
    expect(r).toMatchObject({
      status: "unavailable",
      reason: "folder-missing",
    });
  });

  it("reports a missing query", () => {
    const r = getArrangementAvailability(
      arrangement({ source: { kind: "smart-folder", queryId: "gone" } }),
      inputs(),
    );
    expect(r).toMatchObject({ status: "unavailable", reason: "query-missing" });
  });

  it("reports a missing field, on rows and on columns", () => {
    const cols = getArrangementAvailability(
      arrangement({ columns: { kind: "field", key: "nope" } }),
      inputs(),
    );
    const rows = getArrangementAvailability(
      arrangement({ rows: { kind: "field", key: "nope" } }),
      inputs(),
    );
    expect(cols).toMatchObject({ reason: "field-missing" });
    expect(rows).toMatchObject({ reason: "field-missing" });
  });

  it("reports a field whose type is no longer an axis type, and a deprecated one", () => {
    const text = getArrangementAvailability(
      arrangement({ rows: { kind: "field", key: "notes" } }),
      inputs(),
    );
    const dep = getArrangementAvailability(
      arrangement({ rows: { kind: "field", key: "old" } }),
      inputs(),
    );
    expect(text).toMatchObject({ reason: "field-not-axis-type" });
    expect(dep).toMatchObject({ reason: "field-not-axis-type" });
  });

  it("reports a stored Columns none or Rows order as unavailable, not applied", () => {
    const columnsNone = getArrangementAvailability(
      arrangement({ rows: "none", columns: "none" }),
      inputs(),
    );
    expect(columnsNone).toMatchObject({
      status: "unavailable",
      reason: "axis-not-allowed",
    });
    const rowsOrder = getArrangementAvailability(
      arrangement({ rows: "order", columns: { kind: "status" } }),
      inputs(),
    );
    expect(rowsOrder).toMatchObject({
      status: "unavailable",
      reason: "axis-not-allowed",
    });
  });

  it("stays pending, not unavailable, for a Columns none while inputs load", () => {
    expect(
      getArrangementAvailability(
        arrangement({ columns: "none" }),
        inputs({ schema: { state: "loading" } }),
      ),
    ).toEqual({ status: "pending" });
  });

  it("gives each reason a distinct non-empty message", () => {
    const msgs = [
      getArrangementAvailability(
        arrangement(),
        inputs({ folders: { state: "loaded", ids: [] } }),
      ),
      getArrangementAvailability(
        arrangement({ source: { kind: "smart-folder", queryId: "x" } }),
        inputs(),
      ),
      getArrangementAvailability(
        arrangement({ rows: { kind: "field", key: "nope" } }),
        inputs(),
      ),
      getArrangementAvailability(
        arrangement({ rows: { kind: "field", key: "notes" } }),
        inputs(),
      ),
      getArrangementAvailability(arrangement({ columns: "none" }), inputs()),
    ].map((r) => (r.status === "unavailable" ? r.message : ""));
    expect(msgs.every((m) => m.length > 0)).toBe(true);
    expect(new Set(msgs).size).toBe(5);
  });

  it("echoes no stored key in the message", () => {
    const r = getArrangementAvailability(
      arrangement({ rows: { kind: "field", key: "SECRET-KEY" } }),
      inputs(),
    );
    expect(r.status === "unavailable" && r.message).not.toContain("SECRET-KEY");
  });

  const loading: Array<[string, Partial<ArrangementAvailabilityInputs>]> = [
    ["folders", { folders: { state: "loading" } }],
    ["queries", { queries: { state: "loading" } }],
    ["schema", { schema: { state: "loading" } }],
  ];
  it.each(loading)(
    "is pending, never unavailable, while %s load",
    (_n, over) => {
      const broken = arrangement({
        source: { kind: "folder", folderId: "gone", scope: "children" },
        rows: { kind: "field", key: "nope" },
      });
      expect(getArrangementAvailability(broken, inputs(over))).toEqual({
        status: "pending",
      });
      expect(getArrangementAvailability(arrangement(), inputs(over))).toEqual({
        status: "pending",
      });
    },
  );

  it.each([
    "as-written" as const,
    { kind: "chronological" as const, key: "storyDate" },
  ])("does not apply the order %j stored on Rows", (rows) => {
    expect(
      getArrangementAvailability(arrangement({ rows }), inputs()),
    ).toMatchObject({ status: "unavailable", reason: "axis-not-allowed" });
  });

  it("does not mutate its inputs", () => {
    const a = arrangement();
    const i = inputs();
    const aCopy = JSON.stringify(a);
    const iCopy = JSON.stringify(i);
    getArrangementAvailability(a, i);
    expect(JSON.stringify(a)).toBe(aCopy);
    expect(JSON.stringify(i)).toBe(iCopy);
  });
});
