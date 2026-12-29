---
title: Timeline View
order: 150
summary: Shows dated scenes as chips on a horizontal story-date axis, with zoom, point-of-view colors and folder rows.
---

# Timeline View

The Timeline View places your scenes along a line of story time. Each scene sits at its event date: when it happens in the story, not the day you wrote it.

Not yet in a release: the new ways of typing dates, the dashed bars, the count of dates not understood, the details panel, staying on the Timeline when you select an image or audio file, the **No date** group and the order comparison, all described on this page.

## Turn on the Timeline

1. Open **Project Settings** and choose the **Timeline** tab.
2. Turn on **Enable Timeline view**.

This also turns on the Timeline fields in the sidebar: the event date, duration and event end date. If you later turn those fields off in the **Metadata** tab, the Timeline view turns off too.

While the view is off, its tab is greyed out. Its tooltip says "The Timeline view is off. Turn it on in Project Settings → Timeline."

## Put a scene on the timeline

A scene appears on the timeline once it has an event date that GetWrite understands. Set it in the document's sidebar:

- **Event Date:** one text box. You can type a decade, year, month, day, or day and time, approximate or not, BCE or CE. See [Dates](../story/metadata.md#dates) for what it accepts.
- **Duration:** a number and a unit: min, hr, day or yr.
- **Event End Date:** the same kind of box. Leave it empty to have the end worked out from the Duration, when the event date is a day or a day and time.

A scene is placed where its date's period starts: "1847" sits at 1 January 1847, and "March 1847" at 1 March 1847. Approximate marks don't move it. Scenes that start at the same place are ordered with the broader date first; equal dates in the same row are then **As written**, which means the order of the items in the [Resource Tree](../organize/resource-tree.md).

Scenes with no event date are left off the time axis and listed under [No date](#find-the-documents-with-no-date). A scene whose event date isn't understood is left off too, and a line above the timeline counts them, such as "1 date not understood" or "2 dates not understood". The line counts them whatever point-of-view filter you choose.

The count at the top left, such as "6 SCENES", counts only the scenes drawn. If there is none to draw, the view says "NO DATED SCENES".

## Open the Timeline

Choose the **Timeline** tab. An event date you set while the view is open appears straight away.

## Find the documents with no date

The **No date** group sits above the time axis, so you don't need to scroll along the axis to reach it. It lists every document, image or audio file with no event date, or with one that isn't understood, as written. What is stored for a date that isn't understood is shown and marked "not understood".

The group is always there. When every document is dated it says "No documents without a date". The point-of-view filter does not change it.

Select a name to see that document in the sidebar. The Timeline stays open.

The timeline runs from the earliest dated scene to the latest, with a small margin at each end. It works for BCE dates and for spans of thousands of years. Scroll sideways to see all of it.

## Zoom in and out

- Use the **−** and **+** buttons at the top right. The button between them shows the zoom, from 100% to 1000%. The view opens at 200%.
- Or hold Ctrl or Cmd and scroll. Scrolling on its own doesn't zoom.

Date labels always carry the year, and BCE where it applies. Long spans are labeled in months or years only. When your scenes cover no more than about three days, the labels also show the time of day. Zooming in adds more labels.

## Read the timeline

- **Exact dates:** a day or a day and time, with a duration or an end date, is drawn as a solid bar. With neither, it is drawn as a thin line with no label.
- **Approximate or broad dates:** a scene whose date is coarser than a day, or approximate, is drawn as a dashed-outline bar with a light fill, labeled with its name and date. So is a scene whose end date is coarser than a day or approximate. With no end, the bar covers the whole period, such as all of 1847. A key above the timeline reads "Approximate or broad date".
- **Ends:** an end date that is a day includes that whole day, and a broader end date runs to the end of its period. A worked-out end makes the bar exactly as long as the Duration. An end date that isn't understood, or that finishes before the scene starts, is not drawn.
- **Rows:** scenes in a folder, such as an act or a chapter, share a row. The row's label shows the folder's name and how many scenes it holds. Scenes that sit directly in the top-level **Workspace** folder share a row labeled "WORKSPACE". Rows are ordered by their first dated scene as written.
- **Overlapping scenes:** two scenes in the same row whose times overlap, or that start at the same place, are drawn one above the other, and the row grows taller.
- **Gaps:** when two scenes in a row are far apart in story time, a label between them shows the gap, such as "6h", "3d" or "26w". Gaps are shown in hours, days or weeks, and only between scenes dated to an exact day or time.
- **Names:** a scene's chip shows its name, cut short with "…" if it doesn't fit. A short scene's narrow solid chip shows only the first word of its name.
- **Point of view:** when scenes have a point-of-view character, each character gets their own color. With two or more characters, a key above the timeline pairs each color with a name. If some scenes have no point of view, the key also has an **Outline** entry for them.

## See a scene's details

Point at a scene to see a tooltip with its name and:

- **Date:** the event date, such as "c. 1847" or "12 March 1847, 21:30". No time is shown unless you gave one.
- **POV:** the point-of-view character, when set.
- **Duration:** such as "3h", or "Point event" for an exact date with no duration. A broad or approximate date with no duration has no Duration line.
- **Source:** the folder the scene is in.
- **Notes:** the start of the scene's notes, when it has some.
- The scene's status, when it has one.

Click or tap a scene, or press Enter or Space on it, to select it. Its details appear in the sidebar, and the Timeline stays open. This is also true of an image or audio file: choosing it here doesn't switch to the media view. A panel also opens in the Timeline and stays open without pointing at anything. It shows:

- the scene's name and date
- where the scene is placed: the start of its decade, year, month, day or minute
- how dates are ordered: by where their period starts, with the broader date first on equal starts, approximate marks ignored, BCE before CE, and equal dates in the same row as written

Close the panel with its close button or Escape.

## Compare the order as written with the chronological order

Choose **Compare orders** at the top of the view. The comparison takes the place of the time axis. Choose the button again to go back.

The comparison sets two orders side by side:

- **As written:** the order the items have in the Resource Tree, with each folder opened in place.
- **Chronological order:** by event date, ordered as on the timeline. Equal dates are as written, whichever folder they are in.

It lists every document, image and audio file, dated or not. Folders are not listed. Only the event date counts: the event end date, the duration and the point-of-view filter have no effect. Comparing changes nothing in your project.

To compare one folder, use the folder list that reads **Whole project**. You then see that folder and its subfolders, and places, jumps and gaps are worked out over those documents only. Choose **Whole project** to go back.

### Jumps

A jump is a step, as written, from one dated document to the next dated one that is not the next in chronological order. Undated documents are skipped over. The document the step arrives at is marked **back** if it comes earlier in chronological order, or **ahead** if it comes later. Two neighbors with equal dates are never a jump. A jump is not a mistake: it shows where the telling moves back or ahead.

### Lists

**Lists** shows **As written** on the left and **Chronological order** on the right, with a line joining the two places of each dated document. Undated documents are under **No date** on the right and have no line.

Each place under **As written** also shows its gap, worded as in the table below.

Select a name to select that document. GetWrite also marks its other place, moves the focus there and brings it into view. You can do this with a click, a tap, or Enter or Space.

### Table

**Table** has one row for each document, as written, with these columns:

- **As written:** the document's place, counted from 1.
- **Document:** its name. Select it to select the document.
- **Chronological order:** its place, or "No date", with **back** or **ahead**.
- **Date:** the event date, or what is stored with "not understood".
- **Gap from previous:** the time from the last dated document before it. If an undated document stands between them, the gap names the document it is measured from. The first dated document and undated documents have no gap.

A gap reads "later" or "earlier":

- Between two dates given to the day, it is one figure, such as "2 days later" or "40 years later": in days under 2 months, in months under 2 years, then in years. It is rounded down.
- Otherwise it runs from the shortest to the longest the dates allow, such as "2 to 14 months later", or is one figure when only one is possible, such as "45 minutes later". It is given in minutes, hours, days, months or years.
- When the two periods overlap, it reads "same period", or "about the same period" if either date is approximate.
- A gap with an approximate date starts with "about".

On a screen 767 pixels wide or narrower, the comparison shows the table only.

## Before you share or copy a project

Update every install of GetWrite that will open the project before you share or copy it. An older version does not understand the newer date forms: it may fail to show the Timeline, or overwrite a date.

## Good to know

- Two scenes a few hours apart in the same row can be drawn on top of each other, although their times don't overlap.
