import React from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import TimelineAxis from "../../components/Timeline/TimelineAxis";
import {
  buildTimeAxisTicks,
  computeTimeAxisBounds,
} from "../../components/Timeline/time-axis";
import { parseFlexibleDate } from "../../src/lib/models/flexible-date";

const meta = {
  title: "Timeline/TimelineAxis",
  component: TimelineAxis,
} satisfies Meta<typeof TimelineAxis>;

export default meta;

type Story = StoryObj;

/** An axis spanning two dates, labelled for a track this wide. */
function Axis({
  from,
  to,
  trackWidthPx = 900,
}: {
  from: string;
  to: string;
  trackWidthPx?: number;
}): JSX.Element {
  const axisBounds = computeTimeAxisBounds([
    {
      start: parseFlexibleDate(from)?.start ?? 0,
      end: parseFlexibleDate(to)?.end ?? 0,
    },
  ]);
  return (
    <div className="p-4 bg-gw-chrome">
      <TimelineAxis
        ticks={buildTimeAxisTicks(axisBounds, trackWidthPx)}
        axisBounds={axisBounds}
        labelWidth={120}
      />
    </div>
  );
}

export const Monthly: Story = {
  render: () => <Axis from="2024-01-01" to="2024-01-31" />,
};

export const Yearly: Story = {
  render: () => <Axis from="2024-01-01" to="2024-12-31" />,
};

export const Weekly: Story = {
  render: () => <Axis from="2024-06-10" to="2024-06-17" />,
};

export const BceToCe: Story = {
  render: () => <Axis from="200 BCE" to="150 CE" />,
};

export const Millennia: Story = {
  render: () => <Axis from="3000 BCE" to="2000" />,
};

export const FewTicks: Story = {
  render: () => <Axis from="2024" to="2025" trackWidthPx={300} />,
};

export const ManyTicks: Story = {
  render: () => <Axis from="2024-01-01" to="2024-01-31" trackWidthPx={2400} />,
};
