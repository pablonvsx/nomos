# 16. Migration plan (v2.0)

Status: **proposal for review**. Visual reference: [15_DESIGN_SYSTEM.md](15_DESIGN_SYSTEM.md).

## 1. Ground rules

- Work on a `v2` branch. `main` and the `v1.1.0` tag stay as they are.
- Screens and flows do not change unless an adjustment is approved.
- Every step ends with the app running in Expo Go on a phone, and with `tsc` and `jest` passing.
- One step is reviewed before the next starts.
- Commits, merges and pushes are made by the repository owner. Coding assistants only edit files.

### 1.1 Branches

| Branch | Role | Starts from | Merges into |
|---|---|---|---|
| `main` | Released 1.x. Only 1.x fixes until 2.0 is out; merge them into `v2` too | | |
| `v2` | Integration branch of 2.0, always running in Expo Go | `main` | `main`, at release |
| `chore/v2-*`, `feature/v2-*` | One per phase or screen step, short-lived | `v2` | `v2` |

| Step | Branch |
|---|---|
| Phase 0 | `chore/v2-sdk-58`, then `feature/v2-expo-go` |
| Phase 1 | `feature/v2-identity` |
| Phase 2 | `feature/v2-components` |
| 3.1 to 3.9 | `feature/v2-screens-home`, `-projects`, `-map`, `-forms`, `-paisageo`, `-point-details`, `-project-details`, `-builder`, `-dialogs` (same prefix) |
| Phase 4 | `feature/v2-tablets` |
| Phase 5 | `feature/v2-canopy`, `feature/v2-ground-cover` |
| Phase 6 | `chore/v2-release` |

- Planning documents are committed directly to `v2`. Code reaches it only through a step branch, after testing in Expo Go.
- Merge with `--no-ff`, so each step stays visible and can be reverted as one.
- No branch may be named `v2/something`: Git does not allow it while a branch `v2` exists.

## 2. Testing in Expo Go

Development builds are not available for this cycle, so Expo Go is the test environment.

### 2.1 SDK version

Expo Go runs one SDK at a time, and the store version now runs SDK 58. Nomos is on SDK 54 and `tp` is on SDK 58. Phase 0 therefore upgrades Nomos.

Fallback if the upgrade stalls: install the SDK 54 Expo Go APK from `expo.dev/go`. It replaces the store Expo Go, so `tp` could not be run while it is installed.

Trial upgrade on a copy of `main` (dependency versions aligned, no source changes):

| Check | SDK 54 | SDK 58 |
|---|---|---|
| `tsc --noEmit` errors | 0 | 18 |
| Test suites passing | 100 of 100 | 98 of 100 |
| Tests passing | 1137 of 1137 | 1108 of 1108 that ran |
| Android bundle (`expo export`) | not run | builds |

Nothing was run on a device. Known items:

- `core/project-sharing/import-points.ts`: `readBytes` is now asynchronous. This is why the two suites do not run.
- `InteractionManager` is no longer typed (`view-map.tsx`, `InsertLocationModal.tsx`).
- `ScrollView` ref types changed (forms and builder).
- `components/HapticTab.tsx` imports from `@react-navigation/*`; it should use what `expo-router` provides, and `app/(tabs)/_layout.tsx` and `IconSymbol.tsx` need type fixes.
- `expo-av` is listed in `package.json`, has no imports and is not part of SDK 58: remove it.
- The trial used `npm install --legacy-peer-deps`. Find the conflicting package and remove the need for the flag.

### 2.2 What does not work in Expo Go

| Feature | Native module | Today in Expo Go | Plan |
|---|---|---|---|
| Google sign-in, Drive backup and restore | `@react-native-google-signin/google-signin` | Loaded lazily, so no crash; connecting reports "unavailable" | Disable the entry points with a short note |
| Point package export and import | `react-native-zip-archive` | Fails when used | Disable with the same note |
| Media export (ZIP) | `react-native-zip-archive` | Fails when used | Disable with the same note |

Add one module, `core/platform/native-features.ts`, that detects Expo Go (`Constants.executionEnvironment`) and reports `driveAvailable` and `zipAvailable`. Screens ask it. Nothing is deleted, and an installed build keeps every feature. The note goes to `locales/` in the four languages.

Expected to work: SQLite, projects and points, forms, maps, location, camera and gallery, audio notes, CSV and GeoJSON export, sharing.

### 2.3 Differences to keep in mind

- App icon, splash screen and permission texts are not the real ones in Expo Go.
- Maps use the Expo Go key, not the project key.
- Expo Go has its own storage. The installed Nomos and its data are not touched, and Expo Go starts empty.

### 2.4 Running it

```bash
cd mobile-app
npm install
npx expo start --go
```

`--go` is needed because `expo-dev-client` is a dependency.

### 2.5 Seeing screens that are empty or unreachable

Two development-only helpers, hidden outside `__DEV__`:

- **Sample data:** creates a project with a few points, so lists and details have content.
- **Component gallery:** every base component in its states, in both themes, plus the backup and restore modals with sample data.

## 3. Phases

### Phase 0: run in Expo Go

SDK 58 upgrade, fixes from 2.1, `native-features.ts`, disabled states from 2.2. No visual change.

Done when, on the phone: the app opens; a project is created; a point is collected with location, map, photo and audio note; the point is edited; CSV and GeoJSON are exported; Drive and ZIP actions show the note.

### Phase 1: identity

`constants/tokens.ts`, text styles on the system font, Paper theme mapping (design system, section 9), dark as default, contrast test as in `tp`. Sample data helper.

Done when the whole app shows the new colors in both themes, with no layout broken.

### Phase 2: base components

`Button`, `Card`, `Chip`, `TextField`, `SelectField`, `Screen`, `ModalSheet` and footer, `StatRow`, `ProgressBar`, `EmptyState`. Component gallery. `Screen` and `ModalSheet` already carry the maximum widths.

Done when the gallery is approved in both themes.

### Phase 3: screens

One group per step, simplest first:

| Step | Screens |
|---|---|
| 3.1 | Navigation frame, home, settings, resources, about |
| 3.2 | Project list, new project |
| 3.3 | Insert location, project map |
| 3.4 | Survey form and generic fields |
| 3.5 | Paisageo modules: Küchler matrix, constraints and soil, impacts, species |
| 3.6 | Point details |
| 3.7 | Project details |
| 3.8 | Protocol builder |
| 3.9 | Dialogs, backup and collaboration modals |

Each step removes the hex literals of its files. Problems found while testing go to a list (section 5) and are fixed in the step where they appear, if small.

### Phase 4: tablets

Two-column lists, rotation on tablets (`expo-screen-orientation`, included in Expo Go), fixes from section 8 of the design system.

Done when the test matrix passes. It needs a tablet with Expo Go.

### Phase 5: new modules

Canopy estimation and ground cover quadrants, built on the new components. Each has its own specification, approved before coding.

### Phase 6: release

Test Drive, ZIP and import in an installed Android build, update `README.md`, `03_TECH_STACK.md` and `09_SCREEN_FLOW.md`, set version 2.0.0, merge `v2` into `main` and tag `v2.0.0`.

## 4. Risks

| Risk | Effect | Handling |
|---|---|---|
| Drive and ZIP cannot be tested in Expo Go | Errors may show only at the end | Keep their logic tests passing; build an APK at the end of phase 0 if any Android device can install it |
| `google-signin` and `zip-archive` on React Native 0.88 are not verified | An APK build may fail | Same early APK build |
| SDK upgrade changes behavior that types and tests do not catch | Runtime errors | Phase 0 manual checklist, before any visual work |

## 5. Fix list

| # | Screen | Problem | Step | Status |
|---|---|---|---|---|
| | | | | |
