# SwamiGPT mobile design rules

Every UI change must follow these rules, on the website and in the iPhone app.

## What SwamiGPT is, technically

- SwamiGPT is a Next.js 16.4 + React 19 + Tailwind CSS 4 web app. The iPhone app is a Capacitor 8 wrapper: a WKWebView that loads https://www.swamigpt.com.
- Never add React Native, Expo, NativeWind or Reanimated.
- Native features come from Capacitor plugins (`@capacitor/*`). Pin them to the Capacitor 8 line.
- Web code ships to everyone at once, including people on an older App Store build. So guard every plugin call with `Capacitor.isPluginAvailable("Name")`, in case the installed app doesn't have that plugin yet.

## Who it's for

- **Ages 12 to elders.** A 12-year-old can follow the words, and an elder can read them comfortably. Use plain, direct sentences, no jargon.
- **Mood:** calm, foggy temple. Black and gold ("Sutra"). Use realistic photography, never generic illustrations or clip art.
- **One standout per screen.** At most ONE eye-catching visual or motion element per screen (a glowing orb, the today card, the Om). Everything else stays quiet.

## Colors and fonts (do not change)

- Use the tokens in `src/app/globals.css`, never raw hex in components:
  - `sandal` / `sandal-deep` / `sandal-edge`: page, cards, borders
  - `kajal` / `kajal-soft`: text and secondary text
  - `kesar` / `kesar-deep` / `on-kesar`: gold
  - `kumkum`: red, only for errors and recording
- Dark `kajal-soft` is `#b5b3ac` (raised from `#9a9994` for older readers). Don't lower it.
- Fonts:
  - Geist for body text
  - Geist Mono for small labels and numbers
  - Tiro Devanagari Sanskrit for display text and Sanskrit
- Native colors (launch screen, web view background, offline page) are dark: `#0d0d0f`, with gold `#e3b341` accents.

## Touch and readability

- **Tap targets are at least 44×44pt**, every button, link and toggle. In Tailwind: `min-h-11 min-w-11` or `size-11` and up.
- **No text smaller than 12px.** Hints and labels use `0.75rem` (12px at default size) or bigger.
- **Reading text scales freely.** Answers, lessons, verses and scripture follow the Aa button and the iPhone's text size (Dynamic Type, `--dt`). Size them in `rem`.
- **Chrome is clamped.** The header, the bottom tab bar and the chat input dock stay usable at the biggest text (up to about 2.5×):
  - Header: fixed `px` sizes.
  - Tab bar and input dock: `clamp(min px, rem, max px)` so they grow a little but never swallow the screen.
- Inputs are at least 16px so iOS doesn't zoom in when you tap them.

## Layout above the tab bar: measure, don't guess

- Never position things above the tab bar with hard-coded `rem` guesses like `bottom-[5rem]`.
- `src/components/MobileChrome.tsx` measures the real heights with ResizeObserver and sets them on `<html>`:
  - `--tab-bar-height`: the bottom tab bar, including the home-bar safe area. It is `0px` on laptops and while the keyboard is open.
  - `--mini-player-height`: the meditation mini-player, `0px` when it's not showing.
  - `--mini`: room to leave for the mini-player (its height plus a gap), `0px` when it's not showing.
  - `--ask-dock-height`: the docked Ask box on `/ask`, or the reader bar (Previous / Listen / Next) on a scripture passage, `0px` elsewhere.
- Anything that docks above the tab bar uses `bottom: calc(var(--tab-bar-height) + var(--mini) + gap)`.
- Respect the safe areas (`env(safe-area-inset-*)`) on any full-screen or fixed element.

## Keyboard

- When the keyboard opens, `<html data-keyboard="open">` is set:
  - In the app, by `@capacitor/keyboard` events.
  - In Safari, by `visualViewport`.
- The bottom tab bar hides while the keyboard is open, so the Ask input sits right on the keyboard instead of being squeezed.

## Status bar

- `@capacitor/status-bar` follows the theme: light icons on Sutra Dark, dark icons on Sutra Light. `MobileChrome.tsx` handles this. Don't set the status bar style anywhere else.

## Launch screen

- It follows the phone's Light or Dark setting: the `LaunchBackground` color set (light `#fbfbfa`, dark `#0d0d0f`, the same as Sutra Light and Dark) and light and dark Om images in `Splash.imageset`.
- `capacitor.config.ts` sets no `backgroundColor`, so the web view behind the page also follows the phone (iOS system background).
- Native code can't read the app's own theme setting, so someone who picked Dark in the app with their phone in Light mode sees a light launch screen first.
- Launch screen changes only reach people with a new App Store build.

## Components

- **One overlay at a time: `OverlayQueue`** (`src/lib/overlay-queue.ts`). Every popup, sheet, tour or full-screen player asks for a turn with `useOverlayTurn(id, wanted)` and shows only while it returns true.
  - Whatever is on screen keeps its turn; nothing is pushed aside half-read. When it closes, the waiting overlay with the highest priority goes next, after a 500ms pause so the first sheet has slid away.
  - Priority (lower goes first): AI consent 1, welcome slides and tour 2, full-screen meditation player 3, mala celebration 4, Plus paywall, usage sheet and "listening has run out" 5. Ties go to whoever asked first.
  - A new overlay gets an id and priority in `OVERLAY_PRIORITY`. Never show an overlay without asking the queue.
  - The one exception: a sheet that belongs to an overlay already on screen (the player's "Sound" sheet) uses that overlay's turn instead of asking for its own, which would wait behind it forever.
- **Hairline rows: `<HairlineRow>`** (`src/components/HairlineRow.tsx`) for quiet lists (Home, Meditate, Learn): icon in `rowIcon`, small line above, title, › when it goes somewhere, and `below` for extras like a course's thin progress line. Label a list with `listLabel`.
- **Courses, lessons and scripture lists** follow the same quiet style: a gold "← Back" text link, a small line above the title, lists as `HairlineRow`s (a course's lessons with their number in a round outline; the next one marked "up next"). On a course page the mala is the one standout. A lesson's verse sits unboxed between hairlines like the passage reader, "Sit with this" hangs off a thin gold line, and Next / Previous are hairline rows.
- **Reading a passage** (`/read/.../...`): the verse sits on the page with no box, between two hairlines (Sanskrit, then the translation in Tiro), commentary at 62ch and 1.75 line height, "Ask the Swami" as a text link. Previous / Listen / Next live in one slim bar docked at `calc(var(--tab-bar-height) + var(--mini) + 8px)`.
- **Bottom sheets: `<SutraSheet>`** (`src/components/SutraSheet.tsx`, built on `vaul`).
  - It brings the swipe-down, tap-outside and Escape closing, the handle, focus trapping, safe-area padding, the dark backdrop and the Sutra look. Don't build hand-made `fixed inset-0` popups.
  - Put the heading in `<SheetTitle className="sheet-title">` so screen readers announce it. Main buttons use the `sheet-action` class (tall, clamped).
  - `dismissible={false}` for sheets that need an answer: no handle, no swipe, no tap-outside, no Escape; only its own buttons close it. Used by AI consent (Apple rule 5.1.2(i)). Use it for nothing else.
  - Long content scrolls inside the sheet, which never grows taller than the screen. Check it at 2.5× text.
  - Sheets that change their words while closing (the paywall) keep the last words until the slide-out ends.
- **Toasts: `sonner`**, mounted once in `src/components/Toasts.tsx`.
  - For short notices that need no answer, like the 75% and 90% usage warnings. Anything with a choice the person must make (like "Listening has run out") is a sheet, not a toast.
  - Toasts sit above `--tab-bar-height + --mini + --ask-dock-height + 12px`, so they never cover the tab bar, the mini-player or the Ask box. At most 2 at once.
  - Every button in a toast is at least 44px tall, and each toast has a Close button. Show the same warning at most once per visit.
- **Animations:** plain CSS, and respect `prefers-reduced-motion`.
