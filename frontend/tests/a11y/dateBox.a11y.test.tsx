import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DateBox from "../../components/common/DateBox";
import { runAxe } from "./helpers/axe";

const noop = (): void => {};

// The box is mounted without the app shell's landmarks.
const HARNESS_RULES = ["region"];

describe("a11y: DateBox", () => {
  it.each([
    ["an understood value", "1880s"],
    ["kept text", "the 1800s"],
    ["a non-string", 1850],
    ["no value", ""],
  ])("has no axe violations with %s", async (_name, value) => {
    const { container } = render(
      <DateBox
        label="Event Date"
        value={value}
        targetKey="a"
        onCommit={noop}
        place="sidebar"
      />,
    );
    await runAxe(container, HARNESS_RULES);
  });

  it("keeps the accessible name when the label is hidden", async () => {
    const { container } = render(
      <DateBox
        label="From date"
        isLabelHidden
        value=""
        targetKey="a"
        onCommit={noop}
        place="query"
      />,
    );
    expect(
      screen.getByRole("textbox", { name: "From date" }),
    ).toHaveAccessibleDescription("Enter a date.");
    await runAxe(container, HARNESS_RULES);
  });

  it("is reached by Tab", async () => {
    render(
      <DateBox
        label="Event Date"
        value="1850"
        targetKey="a"
        onCommit={noop}
        place="sidebar"
      />,
    );
    await userEvent.tab();
    expect(screen.getByRole("textbox", { name: "Event Date" })).toHaveFocus();
  });

  it("marks text that is not understood by words and an icon", () => {
    render(
      <DateBox
        label="Event Date"
        value="someday"
        targetKey="a"
        onCommit={noop}
        place="sidebar"
      />,
    );
    expect(screen.getByText(/^Not understood\./)).toBeInTheDocument();
    expect(screen.getByTestId("date-not-understood")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });
});
