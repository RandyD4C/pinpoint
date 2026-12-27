# Pinpoint

Pinpoint is an offline screenshot review tool. Inspect individual pixels, mark what needs to change, and compare a second screenshot to catch edits outside your marks.

Open **[Pinpoint.html](Pinpoint.html)** on GitHub and select **Download raw file**. Double-click the downloaded file to run it in a desktop browser. The example, fonts, and icons are built in. No account, installation, or server is required.

![Pinpoint showing the Harvest recap example with crosshair guides, a floating pixel magnifier, and a note on the Copy result button](docs/pinpoint.png)

## Try the example

Select **After** to see the marked **Copy result** button change to **Copied**. Then select **Outside marks**. The coin total also dropped from 1,280 to 1,230, even though the note only asked for a button change.

## Review your own screenshots

1. Choose **Open** to load a PNG, JPEG, or WebP image. You can also paste a screenshot or drag it onto the workspace.
2. **Mark** an area by dragging, then type a note. Use **Measure** to drag between two points or click a solid line to measure its thickness.
3. **Compare** a second screenshot with the same pixel dimensions. Use **Split** to slide between captures or **Diff** to highlight changes. The **Changes** panel counts pixels inside and outside marked areas. Rulers do not define areas.
4. **Copy prompt** turns notes and coordinates into text for a coding assistant. **Export** previews an annotated PNG or a text prompt. Select **Marked areas only** to limit the export to your marked regions.

**Save** downloads an editable `.pinpoint` file containing the full source images, notes, measurements, and comparison threshold. Reopen it with **Open** or drag it into Pinpoint. Save before reloading or closing the tab. The app keeps the active review in memory and makes no network requests.

## Inspect a pixel

In Mark and Measure, the dashed guides follow the pointer across the screenshot. The floating magnifier shows an 11 × 11 grid of source pixels. Its outlined center is the pixel under the crosshair. The magnifier flips near edges and stays live when you freeze the sidebar lens.

Coordinates start at `(0, 0)` in the top-left corner of the image. Measurements use source pixels, so zooming leaves them unchanged.

| Action | Shortcut |
| --- | --- |
| Mark, measure, pan | `M`, `R`, `H` |
| Pan temporarily | Hold `Space` and drag |
| Measure horizontally or vertically | Hold `Shift` and drag |
| Freeze or unfreeze the sidebar pixel | `L` or right-click |
| Move a frozen pixel one step | Arrow keys |
| Copy the sidebar color | `C` |
| Zoom, fit, actual size | `+` / `-`, `0`, `1` |
| Switch captures, split, highlight differences | `B`, `S`, `D` |
| Save a review | `Ctrl+S` or `⌘S` |
| Open help and shortcuts | `?` |

## Build and test

Development requires Node.js 20 or newer and npm. From the repository root, install the locked dependencies and rebuild the standalone file.

```sh
npm ci
npm run build
```

Edit the files in [src](src). The build embeds the [example artwork](assets), Lucide icons, Geist fonts, and their license notices into `Pinpoint.html`. Run `npm run art` before building if you change [the artwork generator](art.cjs).

Run the [browser tests](tests) against the local HTML file with Playwright.

```sh
npx playwright install chromium
npm test
```

To test all three browser engines, run `npx playwright install chromium firefox webkit` followed by `npm test -- chromium firefox webkit`. You can also use an installed Chrome or Edge browser with `npm test -- chrome` or `npm test -- msedge`.
