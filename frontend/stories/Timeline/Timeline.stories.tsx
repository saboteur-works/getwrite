import React from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Timeline } from "../../components/Timeline";
import type { TimelineItem, TimelineGroup } from "../../components/Timeline";

const meta: Meta<typeof Timeline> = {
  title: "Timeline/Timeline",
  component: Timeline,
};

export default meta;

type Story = StoryObj<typeof Timeline>;

const scene = (
  id: string,
  label: string,
  startDate: string,
  overrides: Partial<TimelineItem> = {},
): TimelineItem => ({ id, label, startDate, ...overrides });

const onClick = (id: string) => console.log("Clicked:", id);

export const Default: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("1", "Prologue", "2024-01-03", { onClick }),
          scene("2", "Chapter 1", "2024-01-15", { onClick }),
          scene("3", "Chapter 2", "2024-02-02", { onClick }),
          scene("4", "Chapter 3", "2024-02-20", { onClick }),
          scene("5", "Epilogue", "2024-03-10", { onClick }),
        ]}
      />
    </div>
  ),
};

export const WithGroups: Story = {
  render: () => {
    const groups: TimelineGroup[] = [
      { id: "act1", label: "Act One" },
      { id: "act2", label: "Act Two" },
    ];
    return (
      <div className="p-4 bg-gw-chrome">
        <Timeline
          items={[
            scene("1", "Inciting Incident", "2024-01-05", {
              groupId: "act1",
              onClick,
            }),
            scene("2", "Rising Action", "2024-01-20", {
              groupId: "act1",
              onClick,
            }),
            scene("3", "Midpoint", "2024-02-10", { groupId: "act2", onClick }),
            scene("4", "Climax", "2024-03-01", { groupId: "act2", onClick }),
          ]}
          groups={groups}
        />
      </div>
    );
  },
};

export const DenseItems: Story = {
  render: () => {
    const items: TimelineItem[] = Array.from({ length: 20 }, (_, i) => {
      const day = String(i + 1).padStart(2, "0");
      return scene(String(i), `Scene ${i + 1}`, `2024-06-${day}`, { onClick });
    });
    return (
      <div className="p-4 bg-gw-chrome">
        <Timeline items={items} />
      </div>
    );
  },
};

export const SingleItem: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[scene("1", "The One Scene", "2024-07-04", { onClick })]}
      />
    </div>
  ),
};

export const EmptyState: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline items={[]} />
    </div>
  ),
};

export const WithDuration: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("1", "The Long Chapter", "2024-01-01", {
            endDate: "2024-01-15",
            onClick,
          }),
          scene("2", "Short Scene", "2024-01-20", {
            durationMinutes: 1440,
            onClick,
          }),
          scene("3", "Point Event", "2024-02-01", { onClick }),
        ]}
      />
    </div>
  ),
};

/** Dashed bars beside a solid bar, a pin and an Outline item. */
export const VagueDates: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("1", "A Year", "c. 1847", { onClick }),
          scene("2", "A Month", "March 1849", { onClick }),
          scene("3", "A Night", "c. 1850-06-01", {
            durationMinutes: 0,
            onClick,
          }),
          scene("4", "A Decade", "1850s", { onClick }),
          scene("5", "Exact Span", "1852-01-01", {
            endDate: "1854-01-01",
            onClick,
          }),
          scene("6", "Exact Day", "1855-01-01", { onClick }),
          scene("7", "Drafted", "1856-01-01", {
            endDate: "1858-01-01",
            status: "Outline",
            onClick,
          }),
        ]}
        povNames={["Mira"]}
      />
    </div>
  ),
};

/** No POV, then every POV palette slot. */
const CHIP_SLOTS = [
  { name: "No POV", color: undefined },
  ...Array.from({ length: 8 }, (_, slot) => ({
    name: `POV ${slot}`,
    color: `var(--timeline-pov-${slot})`,
  })),
];

/** Every fill in every treatment: solid, Outline, Final, dashed and pin. */
export const ChipColors: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={CHIP_SLOTS.flatMap(({ name, color }) => {
          const chip = (
            kind: string,
            startDate: string,
            overrides: Partial<TimelineItem>,
          ): TimelineItem =>
            scene(`${name} ${kind}`, `${name} ${kind}`, startDate, {
              color,
              groupId: name,
              metadata: color ? { pov: name } : {},
              onClick,
              ...overrides,
            });
          return [
            chip("solid", "1850-01-01", { endDate: "1852-06-01" }),
            chip("outline", "1853-01-01", {
              endDate: "1855-06-01",
              status: "Outline",
            }),
            chip("final", "1856-01-01", {
              endDate: "1858-06-01",
              status: "Final",
            }),
            chip("pin", "1859-06-01", {}),
            // Hatched, so the stripes behind its text are measured too.
            chip("dashed", "1861", { status: "Outline" }),
          ];
        })}
        groups={CHIP_SLOTS.map(({ name }) => ({ id: name, label: name }))}
        povNames={CHIP_SLOTS.filter(({ color }) => color).map(
          ({ name }) => name,
        )}
      />
    </div>
  ),
};

/** A one-day Duration on an axis of ten days, with a later day to span it. */
export const OneDayDuration: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("1", "One Day", "1847-03-01", {
            durationMinutes: 1440,
            onClick,
          }),
          scene("2", "Ten Days Later", "1847-03-11", { onClick }),
        ]}
      />
    </div>
  ),
};

export const AcrossTheEra: Story = {
  render: () => (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("1", "Founding", "c. 200 BCE", { onClick }),
          scene("2", "Ides", "15 March 44 BCE", { onClick }),
          scene("3", "Eruption", "79 CE", { onClick }),
          scene("4", "Undeciphered", "the 1800s", { onClick }),
        ]}
      />
    </div>
  ),
};

function SelectionPanelDemo(): JSX.Element {
  const [selected, setSelected] = React.useState("");
  const select = (id: string): void => setSelected(id);
  return (
    <div className="p-4 bg-gw-chrome">
      <Timeline
        items={[
          scene("decade", "A Decade", "480s BCE", { onClick: select }),
          scene("year", "A Year", "c. 200 BCE", { onClick: select }),
          scene("month", "A Month", "March 44 BCE", { onClick: select }),
          scene("day", "A Day", "4 March 850 CE", { onClick: select }),
          scene("time", "A Night", "c. 1850-06-01T21:30", { onClick: select }),
        ]}
      />
      <output data-testid="selected-resource-id">{selected}</output>
    </div>
  );
}

/** Activating an item selects it and opens the "why is it here" panel. */
export const WhyIsItHere: Story = { render: () => <SelectionPanelDemo /> };
