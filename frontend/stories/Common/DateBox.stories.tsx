import React from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import DateBox, { type DateBoxProps } from "../../components/common/DateBox";

/** Holds the stored value, as the real consumers do, and counts commits. */
function StatefulDateBox(props: DateBoxProps): JSX.Element {
  const [value, setValue] = React.useState<unknown>(props.value);
  const [commits, setCommits] = React.useState(0);
  return (
    <div className="flex flex-col gap-3">
      <DateBox
        {...props}
        value={value}
        onCommit={(next) => {
          setValue(next);
          setCommits((count) => count + 1);
          props.onCommit(next);
        }}
      />
      <p className="text-xs text-gw-secondary">
        Commits: <span data-testid="commit-count">{commits}</span>. Stored:{" "}
        <span data-testid="stored-value">{JSON.stringify(value)}</span>
      </p>
      <button
        type="button"
        className="self-start border border-gw-border px-2 py-1 text-xs"
      >
        Elsewhere
      </button>
    </div>
  );
}

const meta: Meta<typeof DateBox> = {
  title: "Common/DateBox",
  component: DateBox,
  parameters: { a11y: { test: "error" } },
  args: {
    label: "Event Date",
    value: "",
    targetKey: "story:storyDate",
    place: "sidebar",
    onCommit: () => {},
  },
  render: (args: DateBoxProps) => <StatefulDateBox {...args} />,
  decorators: [
    (Story: () => JSX.Element) => (
      <div className="w-full max-w-xs bg-gw-bg p-4 text-gw-primary">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof DateBox>;

export const Empty: Story = {};

export const Day: Story = { args: { value: "1847-03-12" } };

export const ApproximateBceDecade: Story = { args: { value: "c. 480s BCE" } };

/** Stored text that is not a date says so without focus. */
export const KeptText: Story = { args: { value: "the 1800s" } };

export const NonStringValue: Story = { args: { value: 1850 } };

/** The line a sidebar puts under an empty Event End Date box. */
export const WithNote: Story = {
  args: {
    label: "Event End Date",
    note: "No end date is worked out from a date vaguer than a day.",
  },
};

export const EmptyQueryCondition: Story = {
  args: { label: "From date", place: "query" },
};

export const HiddenLabel: Story = {
  args: { label: "Date", isLabelHidden: true, place: "query", value: "1850" },
};
