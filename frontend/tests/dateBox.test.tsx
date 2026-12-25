import React from "react";
import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DateBox, { type DateBoxProps } from "../components/common/DateBox";
import { flushPendingSaves } from "../src/lib/pending-saves";

function setup(overrides: Partial<DateBoxProps> = {}) {
  const props: DateBoxProps = {
    label: "Event Date",
    value: "1847-03-12",
    targetKey: "a:storyDate",
    onCommit: vi.fn<(value: string) => void>(),
    place: "sidebar",
    ...overrides,
  };
  const view = render(<DateBox {...props} />);
  const update = (next: Partial<DateBoxProps>): void => {
    Object.assign(props, next);
    view.rerender(<DateBox {...props} />);
  };
  return {
    ...view,
    props,
    update,
    onCommit: props.onCommit,
    user: userEvent.setup(),
    box: screen.getByRole("textbox", { name: props.label }),
  };
}

async function retype(
  user: ReturnType<typeof userEvent.setup>,
  box: HTMLElement,
  text: string,
): Promise<void> {
  await user.clear(box);
  if (text) await user.type(box, text);
}

describe("DateBox: display", () => {
  it("shows the display form of an understood value, labelled", () => {
    const { box } = setup();
    expect(box).toHaveValue("12 March 1847");
    expect(box).toHaveAccessibleDescription("Read as day: 12 March 1847. CE.");
  });

  it("turns autocorrect and auto-capitalisation off", () => {
    const { box } = setup();
    expect(box).toHaveAttribute("autocorrect", "off");
    expect(box).toHaveAttribute("autocapitalize", "off");
    expect(box).toHaveAttribute("spellcheck", "false");
  });

  it("shows kept text as stored, with its message, unfocused", () => {
    const { box } = setup({ value: "the 1800s" });
    expect(box).toHaveValue("the 1800s");
    expect(box).not.toHaveFocus();
    expect(box).toHaveAccessibleDescription(/^Not understood\..*century/);
    expect(screen.getByTestId("date-not-understood")).toBeInTheDocument();
  });

  it.each([
    [1850, "1850"],
    [true, "true"],
    [["1850"], '["1850"]'],
    [{ year: 1850 }, '{"year":1850}'],
  ])("shows the non-string %j as not understood", (value, text) => {
    const { box } = setup({ value });
    expect(box).toHaveValue(text);
    expect(box).toHaveAccessibleDescription(
      "Not understood. It will be kept as typed and left out of date order.",
    );
  });

  it.each([undefined, null, ""])("shows nothing for %j", (value) => {
    const { box } = setup({ value });
    expect(box).toHaveValue("");
    expect(box).toHaveAccessibleDescription("");
  });

  it("asks an empty query box for a date", () => {
    const { box } = setup({ value: "", place: "query" });
    expect(box).toHaveAccessibleDescription("Enter a date.");
  });

  it("adds the note to the description", () => {
    const { box } = setup({ value: "", note: "No end date is worked out." });
    expect(box).toHaveAccessibleDescription(/No end date is worked out\./);
  });

  it("follows a new stored value", () => {
    const { box, update } = setup();
    update({ value: "c. 1880s" });
    expect(box).toHaveValue("c. 1880s");
  });

  it("updates the read-back politely while typing", async () => {
    const { user, box, container } = setup({ value: "" });
    await user.type(box, "480s BC");
    expect(box).toHaveAccessibleDescription(
      "Read as decade: 480s BCE (489 to 480 BCE). BCE.",
    );
    const region = container.querySelector("[aria-live]");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(box.getAttribute("aria-describedby")).toBe(region?.id);
  });
});

describe("DateBox: commit", () => {
  it("does not commit on a keystroke", async () => {
    const { user, box, onCommit } = setup({ value: "" });
    await user.type(box, "4 March 1847");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits the stored form once on Enter", async () => {
    const { user, box, onCommit } = setup({ value: "" });
    await user.type(box, "4 March 1847{Enter}");
    await user.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("1847-03-04");
  });

  it("commits on blur, keeping text that is not understood", async () => {
    const { user, box, onCommit } = setup({ value: "" });
    await user.type(box, "the  1800s ");
    await user.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("the  1800s ");
  });

  it("clears on an emptied box", async () => {
    const { user, box, onCommit } = setup();
    await retype(user, box, "");
    await user.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("");
  });

  it.each(["12 March 1847", "March 12th, 1847", 1850, "the 1800s", ""])(
    "commits nothing for the untouched value %j",
    async (value) => {
      const { user, box, onCommit, unmount } = setup({ value });
      await user.click(box);
      await user.keyboard("{Enter}");
      await user.tab();
      await act(async () => {
        await flushPendingSaves();
      });
      unmount();
      expect(onCommit).not.toHaveBeenCalled();
    },
  );

  it("commits nothing when typing returns to what was shown", async () => {
    const { user, box, onCommit } = setup({ value: "12 March 1847" });
    await user.type(box, "x{Backspace}");
    await user.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("restores on Escape without writing", async () => {
    const { user, box, onCommit } = setup();
    await retype(user, box, "1900");
    await user.keyboard("{Escape}");
    expect(box).toHaveValue("12 March 1847");
    expect(box).toHaveAccessibleDescription("Read as day: 12 March 1847. CE.");
    await user.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("keeps Escape from an enclosing dialog only while there is a change", async () => {
    const seen: boolean[] = [];
    const listen = (event: KeyboardEvent): void => {
      if (event.key === "Escape") seen.push(event.defaultPrevented);
    };
    document.addEventListener("keydown", listen, { capture: true });
    const { user, box } = setup();
    await user.type(box, "x");
    await user.keyboard("{Escape}{Escape}");
    document.removeEventListener("keydown", listen, { capture: true });
    expect(seen).toEqual([true, false]);
  });

  it("commits on unmount", async () => {
    const { user, box, onCommit, unmount } = setup({ value: "" });
    await user.type(box, "1850");
    unmount();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("1850");
  });

  it("commits to the target typed for when the box moves to another", async () => {
    const { user, box, onCommit, update } = setup({ value: "" });
    await user.type(box, "1850");
    const nextCommit = vi.fn<(value: string) => void>();
    update({ targetKey: "b:storyDate", value: "1900", onCommit: nextCommit });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("1850");
    expect(box).toHaveValue("1900");
    await user.tab();
    expect(nextCommit).not.toHaveBeenCalled();
  });

  it("uses the target's newest callback", async () => {
    const { user, box, onCommit, update } = setup({ value: "" });
    await user.type(box, "1850");
    const newer = vi.fn<(value: string) => void>();
    update({ onCommit: newer });
    await user.tab();
    expect(newer).toHaveBeenCalledExactlyOnceWith("1850");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("commits uncommitted text in the queued flush, before it settles", async () => {
    const { user, box, onCommit } = setup({ value: "" });
    await user.type(box, "1850");
    let flushed: Promise<boolean> | undefined;
    act(() => {
      flushed = flushPendingSaves();
    });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("1850");
    await expect(flushed).resolves.toBe(true);
  });

  it("commits on beforeunload without holding the page", async () => {
    const { user, box, onCommit } = setup({ value: "" });
    await user.type(box, "1850");
    const event = new Event("beforeunload", { cancelable: true });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith("1850");
    expect(event.defaultPrevented).toBe(false);
  });
});
