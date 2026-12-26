import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  minutesToCalendar,
  type DatePrecision,
  type FlexibleDate,
} from "../../src/lib/models/flexible-date";
import { formatDisplayDate } from "../../src/lib/models/flexible-date-format";
import type { PlacedTimelineItem } from "./types";

const PRECISION_UNIT: Record<DatePrecision, string> = {
  decade: "decade",
  year: "year",
  month: "month",
  day: "day",
  time: "minute",
};

const ORDERING_RULE =
  "Dates are ordered by where their period starts. On equal starts the broader date comes first. Approximate marks do not move a date. BCE comes before CE. Equal dates in the same row follow the order of the resource tree.";

/** The day, or day and time, at which a date's period starts. */
function writePosition({ precision, start, end }: FlexibleDate): string {
  return formatDisplayDate({
    ...minutesToCalendar(start),
    precision: precision === "time" ? "time" : "day",
    isApproximate: false,
    start,
    end,
  });
}

export interface TimelinePanelProps {
  /** The item asked about; null closes the panel. */
  item: PlacedTimelineItem | null;
  /** Changes on each activation, which moves focus back to the panel. */
  activation: number;
  /** The close button or Escape was used. */
  onClose: () => void;
  /** The panel has gone; the caller puts focus back on the item. */
  onReturnFocus: () => void;
}

/**
 * Why an item sits where it does (SR-21). A non-modal dialog drawn inside the
 * Timeline: the rest stays usable, and only its button and Escape close it.
 */
export default function TimelinePanel({
  item,
  activation,
  onClose,
  onReturnFocus,
}: TimelinePanelProps): JSX.Element {
  const [panel, setPanel] = React.useState<HTMLDivElement | null>(null);

  // Focusing the dialog is what gets it announced.
  React.useEffect(() => {
    panel?.focus();
  }, [panel, activation]);

  return (
    <Dialog.Root
      modal={false}
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {item && (
        <Dialog.Content
          ref={setPanel}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            onReturnFocus();
          }}
          style={{
            flexShrink: 0,
            maxHeight: "60%",
            overflowY: "auto",
            padding: "10px 12px",
            background: "var(--color-gw-chrome2, var(--timeline-bg))",
            border: "0.5px solid var(--color-gw-secondary, #616161)",
            borderRadius: 2,
            color: "var(--color-gw-primary, #1a1a1a)",
            fontSize: 11,
            lineHeight: 1.6,
            overflowWrap: "anywhere",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <Dialog.Title
              style={{ flex: 1, margin: 0, fontSize: 12, fontWeight: 700 }}
            >
              {item.label}
            </Dialog.Title>
            <Dialog.Close
              style={{
                flexShrink: 0,
                minHeight: 28,
                padding: "2px 10px",
                background: "transparent",
                border: "0.5px solid var(--color-gw-secondary, #616161)",
                borderRadius: 2,
                color: "inherit",
                font: "inherit",
                cursor: "pointer",
              }}
            >
              Close
            </Dialog.Close>
          </div>
          <Dialog.Description asChild>
            <div>
              <p style={{ margin: "4px 0 0" }}>
                {formatDisplayDate(item.extent.date)}
              </p>
              <p style={{ margin: "4px 0 0" }}>
                {`Placed at ${writePosition(item.extent.date)}, the start of the ${PRECISION_UNIT[item.extent.date.precision]}`}
              </p>
              <p
                style={{
                  margin: "4px 0 0",
                  color: "var(--color-gw-secondary, #616161)",
                }}
              >
                {ORDERING_RULE}
              </p>
            </div>
          </Dialog.Description>
        </Dialog.Content>
      )}
    </Dialog.Root>
  );
}
