---
title: Timeline View
order: 150
summary: Shows dated scenes as chips on a horizontal story-date axis, with zoom, point-of-view colors and folder rows.
---

# Timeline View

The Timeline View places your scenes along a line of story time. Each scene sits at its event date: when it happens in the story, not the day you wrote it.

Not yet in a release: the new ways of typing dates, the dashed bars, the count of dates not understood, the details panel, and staying on the Timeline when you select an image or audio file, all described on this page.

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

A scene is placed where its date's period starts: "1847" sits at 1 January 1847, and "March 1847" at 1 March 1847. Approximate marks don't move it. Scenes that start at the same place are ordered with the broader date first; equal dates in the same row are then in Resource Tree order.

Scenes with no event date are left off the timeline. A scene whose event date isn't understood is left off too, and a line above the timeline counts them, such as "1 date not understood" or "2 dates not understood". The line counts them whatever point-of-view filter you choose.

The count at the top left, such as "6 SCENES", counts only the scenes drawn. If there is none to draw, the view says "NO DATED SCENES".

## Open the Timeline

Choose the **Timeline** tab. An event date you set while the view is open appears straight away.

The timeline runs from the earliest dated scene to the latest, with a small margin at each end. It works for BCE dates and for spans of thousands of years. Scroll sideways to see all of it.

## Zoom in and out

- Use the **−** and **+** buttons at the top right. The button between them shows the zoom, from 100% to 1000%. The view opens at 200%.
- Or hold Ctrl or Cmd and scroll. Scrolling on its own doesn't zoom.

Date labels always carry the year, and BCE where it applies. Long spans are labeled in months or years only. When your scenes cover no more than about three days, the labels also show the time of day. Zooming in adds more labels.

## Read the timeline

- **Exact dates:** a day or a day and time, with a duration or an end date, is drawn as a solid bar. With neither, it is drawn as a thin line with no label.
- **Approximate or broad dates:** a scene whose date is coarser than a day, or approximate, is drawn as a dashed-outline bar with a light fill, labeled with its name and date. So is a scene whose end date is coarser than a day or approximate. With no end, the bar covers the whole period, such as all of 1847. A key above the timeline reads "Approximate or broad date".
- **Ends:** an end date that is a day includes that whole day, and a broader end date runs to the end of its period. A worked-out end makes the bar exactly as long as the Duration. An end date that isn't understood, or that finishes before the scene starts, is not drawn.
- **Rows:** scenes in a folder, such as an act or a chapter, share a row. The row's label shows the folder's name and how many scenes it holds. Scenes that sit directly in the top-level **Workspace** folder share a row labeled "WORKSPACE". Rows follow the Resource Tree order of their first dated scene.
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
- how dates are ordered: by where their period starts, with the broader date first on equal starts, approximate marks ignored, BCE before CE, and equal dates in the same row in Resource Tree order

Close the panel with its close button or Escape.

## Before you share or copy a project

Update every install of GetWrite that will open the project before you share or copy it. An older version does not understand the newer date forms: it may fail to show the Timeline, or overwrite a date.

## Good to know

- Two scenes a few hours apart in the same row can be drawn on top of each other, although their times don't overlap.
