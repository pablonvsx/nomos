# 15. Design system (v2.0)

Status: **proposal for review**. It describes the target for Nomos 2.0, not the current code (v1.1.0).

The shape language, proportions and component anatomy follow the `tp` app. The palette comes from the Nomos logo. Screens and flows stay as in v1.1.0; layout changes are limited to the specific adjustments listed here or approved one by one.

## 1. Direction

A calm, flat interface. Three surface layers (page, card, raised field) separated by thin borders, with no shadows or gradients. One brand color family taken from the logo: petrol `#15596A` and mint `#B5D3CC`. Rounded shapes: cards 20, buttons 14, small blocks 12, chips fully round.

Principles:

- **Dark is the reference theme.** Light is fully defined and must be tested with the same care, especially outdoors.
- **Color never carries meaning alone.** It always comes with text, an icon or a shape.
- **Screens read tokens only.** No hex literals in `app/`, `components/` or `modules/`.
- **Scientific classes get no evaluative color.** Cover classes, impact magnitude and similar records use brand selection styling, not red or green.

## 2. Color tokens

Target file: `mobile-app/constants/tokens.ts`.

### 2.1 Surfaces, text and brand

| Token | Dark | Light | Use |
|---|---|---|---|
| `background` | `#08161A` | `#F2F7F6` | Page, header |
| `surface` | `#0F2126` | `#FFFFFF` | Cards, tab bar, modal sheets |
| `surfaceRaised` | `#172F36` | `#E8F1EF` | Fields, chips, secondary buttons, progress track |
| `border` | `#2A4A52` | `#C6DAD6` | Card outlines and dividers (decorative) |
| `borderStrong` | `#5B858C` | `#5F827F` | Field and control outlines (3:1 or more) |
| `text` | `#E8F2F0` | `#0E252B` | Primary text and icons |
| `textSecondary` | `#A0BCBA` | `#47636A` | Captions, hints, units, empty states |
| `primary` | `#B5D3CC` | `#15596A` | Primary button, selected chip, progress fill |
| `onPrimary` | `#0A252C` | `#FFFFFF` | Text on `primary` |
| `primarySoft` | `#8FCFC3` | `#15596A` | Links, active tab |
| `primaryContainer` | `#15596A` | `#B5D3CC` | Selected matrix cell, highlighted block |
| `onPrimaryContainer` | `#EAF6F4` | `#0A252C` | Text on `primaryContainer` |

The two logo colors swap roles between themes: mint leads on dark, petrol leads on light.

### 2.2 Status

| Token | Dark | Light | Use |
|---|---|---|---|
| `success` | `#4ADE80` | `#15703A` | Backup done, account connected, approved |
| `warning` | `#FACC15` | `#855400` | Pending changes, possible duplicate |
| `danger` | `#F87171` | `#B3261E` | Errors, destructive actions |
| `info` | `#60A5FA` | `#1D5FBF` | Neutral notices |
| `onStatus` | `#08161A` | `#FFFFFF` | Text on a status fill |

**Impact magnitude.** In the point details, each impact is a block (`surfaceRaised`, radius 12) with an icon for its type, the name, the magnitude in a tag and a chevron. The tag has a 1 px border and text in the same color: occasional `textSecondary`, common `warning`, critical `danger`. A missing or unknown magnitude is `textSecondary`. The color only reinforces the word, which is always written.

### 2.3 Map and fixed colors

Map overlays sit on tiles, not on app surfaces, so they are the same in both themes. Values are the ones in use today, now named.

| Token | Value | Use |
|---|---|---|
| `mapLayer` | `#4A90E2` | Imported GeoJSON layer |
| `mapLayerFill` | `rgba(74, 144, 226, 0.2)` | Fill of the layer polygons in the location picker |
| `mapRoute` | `#FF0000` | Imported route |
| `mapCurrentPoint` | `#00C853` | Current or highlighted point |
| `mapPoint` | `#FFD700` | Collected points |
| `logoPlate` | `#FFFFFF` | Backing for institutional logos on the About screen |
| `scrim` | dark `rgba(8, 22, 26, 0.85)`, light `rgba(14, 37, 43, 0.45)` | Backdrop behind modals |

### 2.4 Contrast (computed, WCAG relative luminance)

| Pair | Dark | Light |
|---|---|---|
| `text` on `surface` | 14.5 | 15.9 |
| `textSecondary` on `surface` | 8.2 | 6.4 |
| `primarySoft` on `surface` | 9.4 | 7.9 |
| `onPrimary` on `primary` | 10.0 | 7.9 |
| `onPrimaryContainer` on `primaryContainer` | 7.1 | 10.0 |
| `danger` on `surface` | 6.0 | 6.5 |
| `borderStrong` on `surface` (non-text) | 4.1 | 4.2 |

All text pairs in 2.1 and 2.2 are at or above 4.5:1 on the three surfaces.

## 3. Shape, spacing, elevation

| Scale | Values |
|---|---|
| Radius | `small` 12, `button` 14, `card` 20, `full` 999 |
| Spacing | `half` 2, `one` 4, `two` 8, `three` 16, `four` 24, `five` 32, `six` 64 |
| Border | hairline; 1 px on an impact magnitude tag and on a highlighted `IconBlock`; 2 px on a selected option |
| Elevation | none. Exception: buttons floating over the map keep a shadow to stay visible |
| Touch targets | buttons and fields 48, marking buttons 44, chips 40; a segmented control is 52 high |

Screen padding `three`, gap between blocks `three`, bottom padding `six`. Card padding `three`, gap between items `two`. Label, field and message are separated by `one`.

## 4. Typography

System font, as today. No font files are added. Every text style comes from one component.

| Style | Size / line | Weight | Use |
|---|---|---|---|
| `title` | 32 / 40 | 700 | Large numbers |
| `heading` | 24 / 30 | 700 | Title of the Settings screen, which has no header |
| `subtitle` | 20 / 28 | 600 | Card, section and modal titles |
| `default` | 16 / 24 | 500 | Body text, list names, typed text |
| `small` | 14 / 20 | 500 | Labels, captions, chips, errors |
| `smallBold` | 14 / 20 | 700 | Button labels, highlighted values |
| `caption` | 12 / 16 | 500 | Dense grids (Küchler matrix), section descriptions and compact link buttons. Smallest size allowed, except for `micro` and the 10 of the Küchler matrix (section 6) |
| `micro` | 11 / 14 | 500 | The state under the name of an `IconBlock` and the caption of a figure of the species catalog card |
| `figure` | 18 / 24 | 700 | The numbers of the species catalog card |

**Reading density.** The two details screens (survey point and project) are mostly read, and the Settings screen is scanned; they use tighter sizes, set by a context each screen provides (`ReadingDensityContext`), so the components inside them, the read-only views of the modules and of custom protocols included, take them too:

| Style | Size / line in this density |
|---|---|
| `subtitle` (card titles, landscape and physiognomy names) | 16 / 22 |
| `default`, `small` | 13 / 18 |
| `smallBold` | 13 / 18, bold |
| `caption` (group subtitles, legends and the labels of the two names) | 12 / 16, unchanged |

Row labels are `textSecondary` and values bold. Card padding is 12 and the space between rows 4; boxes inside cards follow. List rows take 4 of vertical padding and keep their 48 height. A collapsible header that is the title of its card takes the title size, and the title of an empty state takes 13 bold. Buttons, chips and modal sheets turn the density off, and icons keep their 48 touch area. In Settings the row descriptions are `caption`. Size 13 is used only in this density.

Text is aligned left. Long paragraphs are justified, with the `justified` prop of the text component, which also hyphenates words on Android:

- information bubbles;
- the About and Resources screens;
- instruction and explanation texts, field descriptions included;
- the magnitude description that opens under an impact in the point details;
- long descriptions of projects (project details) and protocols (protocol cards).

These stay left-aligned: titles, labels, buttons, chips, selectable options, warnings and confirmations, lists, narrow cards and texts with `numberOfLines`. Text that is centered stays centered. Exception among lists: the descriptions of the entries on the About screen are justified.

## 5. Icons

`@expo/vector-icons` (MaterialCommunityIcons, already used by Paper). One set, filled, tinted by tokens. Every icon sits next to text or has an accessibility label.

## 6. Components

New components live in `components/ui/`. `react-native-paper` stays underneath for `Portal`, dialogs and text input behavior during the migration.

| Component | Specification | Replaces or affects |
|---|---|---|
| `Button` | Height 48, radius 14, `smallBold`. `primary` (fill), `secondary` (`surfaceRaised` + border), `link` (transparent, `primarySoft`), `destructive` (`danger` fill, `onStatus` text). Pressed opacity 0.8, disabled 0.4, busy label while saving. Compact variant, for links that share a line: `caption` label, 16 icon, same height | Paper `Button` |
| `Card` | `surface`, hairline `border`, radius 20, padding 16, gap 8, optional `subtitle` title with an optional button at its end: information, or an action such as edit or add, which may be disabled. With a press action, pressed opacity 0.8; as a selectable option, 2 px `primary` border when chosen | Paper `Card` |
| `Chip`, `ChipGroup`, `MultiChipGroup`, `RemovableChip` | Height 40, round. Off: `surfaceRaised` + border. On: `primary` + `onPrimary`. Tap again clears a single choice where the field is optional. A removable chip holds a typed item and a close button. A chip without a press only shows its label. A choice that is not possible right now is disabled at 0.4. Options without a description are chips; options with one are selectable `ListRow`s | `SurveySelect`, `SurfaceCoverInput`, option chips |
| `TextField` | `small` label above, optional hint and unit, box 48, radius 12, `surfaceRaised`, `borderStrong`; `danger` border and message on error (the border alone when one message covers several fields); optional 48 icon action at the end of the box. The label may be left out where the screen already shows it. `editable` locks it while saving | Paper `TextInput` |
| `SelectField` | Looks like `TextField`, opens a modal | Pickers |
| `ModalSheet` | Scrim, centered sheet, `surface`, border, radius 20, margin 16, padding 16, max height 85%, max width 560, `subtitle` title with an optional close "x" at its end (bare 24 icon, `textSecondary`, 48 touch area, `common.close` label; a long title wraps beside it), scrolling body (not scrolling when the content is a list that scrolls by itself) | Custom modals, `ModalBody`, `InfoBubble` |
| Modal footer | Forms: stacked, primary then secondary; the "x" is their cancel. Confirmations: two buttons side by side, cancel on the left. Left out where there is no action, as when choosing an option already confirms it | `ModalActions` |
| `Screen` | Scroll container, `background`, padding 16, max content width (section 8); optional footer fixed below the scroll, `surface` with a top `border`; optional jump-to-top and jump-to-bottom buttons for long forms | Root `View`/`ScrollView` of each screen |
| `SegmentedControl` | A single choice among a few options in one row: equal parts, icon over the text, at least 52 high, `surfaceRaised` track, radius 14; the chosen part is `primary` with `onPrimary`. Read as a radio group | The theme chips of Settings |
| `SettingsRow` | `ListRow` with its icon on a 32 square (`surfaceRaised`, radius 10), a short value at the end of the title line, a `caption` description and a chevron on what opens something (`open-in-new` on a link that leaves the app); a line between rows | Rows of the Settings screen |
| `ListRow` | At least 48 high: icon in `textSecondary`, title in `default` (italic for scientific names), description in `small` `textSecondary`, element on the right. An element of the screen's own may take the place of the icon (the 28 round point number, `primaryContainer`), and a `caption` text may end the title line (the date of a point), going below when it does not fit. A checked row works as a radio option. In forms, a radio or checkbox mark at the start shows also while unchecked. Disabled: icon and title at 0.4, description stays readable | Paper `List.Item`, `RadioButton.Item` |
| `StatRow` | Label left in `textSecondary`, value right in `smallBold`. Where they do not fit side by side, the value goes to the next line, still at the right, so a label is never broken inside a word | Detail screens |
| `IconBlock`, `IconBlocks` | Two small blocks side by side (`surfaceRaised`, radius 12, at least 48 high, 10 at the sides): 18 icon, name over state (`micro`) and, at the end, an icon, a bare action in a 48 touch area or the mark of a choice. Highlighted (there, or chosen): `primarySoft` border and state. As a single choice each block is a radio button, and its label reads the whole text. A state may be kept on one line, cut with an ellipsis, without widening its block. Disabled at 0.4. Where room is short the texts wrap and the blocks grow | The layer rows of the map card (a block adds its layer; once added it has a delete action) and the chips of the vegetation classification card, whose title ends in the card action |
| Species catalog card | Three equal blocks (`surfaceRaised`, radius 12): 18 icon in `primarySoft`, `figure` number and `micro` caption; in catalog, families, in points. Below, the main families: a 10 high proportional bar with the three largest in `primarySoft`, `primaryContainer` and `warning` and the rest in `borderStrong`, read aloud with its numbers, and a legend in two columns (`caption`, long names cut with an ellipsis). An empty catalog is one pressable block with a dashed `borderStrong` outline, which opens the catalog | Project details |
| `ProgressBar` | Height 8, round, `surfaceRaised` track, `primary` fill, `warning` or `danger` as a limit gets close | Paper `ProgressBar` |
| `EmptyState` | Optional `subtitle` title and one sentence in `textSecondary` saying what to do | Empty lists |
| `MapButton` | Round, 48, `surface`, `primary` icon, with a shadow (section 3); the two jump buttons of long forms use it too | Floating `IconButton` over the maps and `ScrollJumpButtons` |
| `IconAction` | Bare 20 icon in a 48 touch area, `primarySoft` by default, `danger` to delete; always with an accessibility label; disabled at 0.4 | Paper `IconButton` for info, edit and delete |
| `CollapsibleSection` | Top `border`, 48 header with chevron, `smallBold` title, optional `caption` description under it, badge while closed and optional information button | Collapsible parts of the survey cards |
| Navigation frame | Header on `background` with no shadow line; tab bar on `surface` with a top `border`; active tab `primarySoft` | `app/_layout.tsx`, `app/(tabs)/_layout.tsx` |

Which sheets have the "x":

- **With it:** forms, pickers, lists and information. No "Cancel" or "Close" button repeats it, and it does what that button would do, cleanups included. It is disabled while something is being saved.
- **Without it:** confirmations, alerts and running operations (backup, species search). They are answered by their buttons.
- A button in the cancel position that does something else stays, such as "Export anyway" or going back to a list.

The "x" does not change what a tap outside or the Android back button do.

Domain components keep their behavior and take the tokens: `KuchlerMatrix`, `SoilProfileInput`, `ImpactList`, `SpeciesInput`, `PhotoInput`, `AudioNotesInput`, `MapLegend`, `LayerMenu`, `ErrorBoundary`.

The Küchler matrix is a fixed grid: life form and leaf columns 62, rows 44, header 62, and one sticky column of 40 with the class number (12 bold) over its height range. Header: letter 12 bold, information icon 12 and name in up to three hyphenated lines. A filled cell has a `primaryContainer` fill, a 2 px `primarySoft` border, the value and one line under it. Text may grow up to 1.2 times with the system font (1.05 for the height title).\n\nSize 10 is an exception used only in this matrix: height ranges, height title, life form names and the line under a cell value. The height range is shown without unit or spaces, with the decimal separator of the language; stored values and the formula are unchanged. The title of the vegetation structure card is 16, to leave room for the matrix.

## 7. Behavior and wording

- Validation runs on save; each error appears under its field.
- A save button shows its busy label and stays disabled until it finishes.
- Destructive actions ask first and say what will be lost.
- Short sentence-case labels, verbs for actions, no final period on buttons.
- All visible text goes through `locales/` in the four languages (see [08_I18N.md](08_I18N.md)).
- Motion is minimal: modals fade in; lists and cards do not animate.

## 8. Tablets and large screens

### 8.1 Current state (static code review of v1.1.0, not yet tested on a device)

- `app.config.js` sets `orientation: 'portrait'`. The app targets API 36, and Android 16 ignores that restriction on displays with smallest width of 600dp or more. Some tablets may therefore already open the app in landscape.
- No layout reacts to window width. Content stretches edge to edge.
- Modals have no maximum width.
- `survey-point-details/[id].tsx` reads the window width once at load to size photo thumbnails. It does not update on rotation or split screen, and on an 800dp window each thumbnail is 240dp.
- `protocol/builder.tsx` reads the window height once at load for a dialog limit.
- The Küchler matrix has fixed 70dp cells (about 1,200dp in total) and labels of 8 to 9pt.

### 8.2 Target

| Window width | Class | Layout |
|---|---|---|
| under 600dp | compact | As on phones today |
| 600 to 839dp | medium | Single centered column, max 640 |
| 840dp or more | expanded | Lists and cards in two columns, max 1040; forms stay at 640 |

- The map and the Küchler matrix use the full width.
- Modal sheets are capped at 560.
- Phones stay in portrait. Tablets rotate freely (`expo-screen-orientation`, included in Expo Go).
- Sizes come from `useWindowDimensions`, never from a value read once at load.
- A half-filled form must survive rotation.

### 8.3 Test matrix

Phone (about 360 x 800), 8" tablet and 10" to 11" tablet, each in both themes; tablets in both orientations and in split screen. Largest system font size on at least one device of each kind.

No tablet is available for now, so tablet widths are tested on the phone with Android's "Smallest width" developer option (600 and 840 dp). It checks layout and rotation, not the real size of text and touch targets on a tablet.

## 9. Mapping to the Paper theme

Applying this mapping first changes the colors of the whole app before any component is rewritten.

| Paper role | Token |
|---|---|
| `background` | `background` |
| `surface` | `surface` |
| `surfaceVariant` | `surfaceRaised` |
| `onBackground`, `onSurface` | `text` |
| `onSurfaceVariant` | `textSecondary` |
| `primary`, `onPrimary` | `primary`, `onPrimary` |
| `primaryContainer`, `onPrimaryContainer` | same names |
| `secondary` | `primarySoft` |
| `secondaryContainer`, `onSecondaryContainer` | `surfaceRaised`, `text` |
| `outline` | `borderStrong` |
| `outlineVariant` | `border` |
| `error`, `onError` | `danger`, `onStatus` |
| `elevation.level0` | `transparent` |
| `elevation.level1`, `level2` | `surface` |
| `elevation.level3` to `level5` | `surfaceRaised` |
| `backdrop` | `scrim` |

## 10. Decisions to confirm

1. New installs start in the dark theme; light and "follow system" stay available in Settings. Today the default is "follow system".
2. Form modals move to stacked buttons as in `tp`; confirmations keep them side by side.
3. Tablets rotate and phones do not. This adds `expo-screen-orientation`, which Expo Go already includes.
