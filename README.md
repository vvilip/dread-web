# dread (web)

The web client of **dread**: a self-hosted reader for PDFs and EPUBs. It keeps your library and your reading position in sync with a [dread-server](../dread-server) instance, so you can stop on your phone and pick up on the laptop at the same page.

## Features

- **Library**: cover grid, shelves (All · Reading · Planned · Done; opens on Reading when you are reading something), a "continue reading" hero for the last unfinished book, search by title or author, and upload by drag and drop or file picker with live progress. Covers are rendered in the browser (first PDF page, or the EPUB's cover image) and uploaded with the book. Books without a cover get a generated typographic cover. Sort by Last read (default), Finished, Rating, Title or Added; the choice is remembered on the device. Tiles show your star rating and a marker for private books.
- **Book details**: rate a book with 1–5 stars (your rating is separate from the owner's) and switch a book to **Private** so friends can't see or borrow it.
- **Reader**: PDFs via pdf.js (page transitions, fit to width, swipe, tap zones, ←/→ / space / Home / End to turn pages, ↑/↓ to scroll the page and turn it at the edge) and EPUBs via epub.js (paginated, adjustable text size, arrow keys turn pages). The bars hide on their own, and a scrubber at the bottom jumps to any page or percentage.
- **Quotes**: select text in the reader (PDF or EPUB) and choose "Save quote". Saved quotes show up as highlights in the book, can carry a note and are private to you. The quotes page (`/quotes`) lists them all, each with a link back to the passage in the book.
- **Friends**: add friends by their exact username (request and accept) and browse a friend's library with a heatmap of their pages read per day (`/friends`, `/friends/:id`).
- **Loans**: ask to borrow a single book or a friend's whole library, including books they add later. The owner can accept, decline or revoke a loan. Borrowers read with their own reading progress. Private books are hidden from friends and left out of whole-library loans.
- **Themes**: Auto (follows the system), Light, Sepia, Dark.
- **Sync**: the reading position is restored when you open a book and saved 1.5 s after you stop turning pages. Saves that fail offline wait in `localStorage` and are sent once you're back online. If another device saved a newer position, the reader jumps there and shows a toast ("Synced from iPhone – page 42").
- **Motion**: the cover morphs into the reader, buttons spring on press, and the grid, progress bars and toasts animate. Users who set `prefers-reduced-motion` get none of this.

## Stack

React 19, TypeScript (strict), Vite, `motion`, `pdfjs-dist`, `epubjs`, `react-router`. Tests use Vitest, Testing Library and MSW.

## Development

```sh
pnpm install
pnpm dev          # http://localhost:5173, proxies /api to http://localhost:8080
```

Start dread-server on port 8080 first, or type another server address on the sign-in screen. Leave the address empty to use the same origin.

| Script                              | What it does                               |
| ----------------------------------- | ------------------------------------------ |
| `pnpm dev`                          | Vite dev server                            |
| `pnpm build`                        | type-check and production build to `dist/` |
| `pnpm test`                         | run the unit and component tests once      |
| `pnpm lint`                         | ESLint                                     |
| `pnpm format` / `pnpm format:check` | Prettier                                   |
| `pnpm typecheck`                    | `tsc -b`                                   |
| `pnpm validate`                     | typecheck, lint and test                   |

## Docker

The image is a multi-stage build: Node builds the app, then unprivileged nginx serves it on port 8080. nginx serves the SPA and proxies `/api/` to the server, with a body limit of 512 MB for uploads.

```sh
docker build -t dread-web .
docker run -p 8080:8080 -e DREAD_SERVER_URL=http://dread-server:8080 dread-web
```

| Env                | Default                    | Meaning                                 |
| ------------------ | -------------------------- | --------------------------------------- |
| `DREAD_SERVER_URL` | `http://dread-server:8080` | upstream dread-server, no trailing path |

Because the browser talks to the same origin, CORS doesn't apply when you deploy this way.

## Layout

```
src/
  lib/        framework-free logic: API client, sync queue, locators, filtering, session, covers
  state/      React providers and hooks (session, settings, toasts, library, covers, sync)
  pages/      ConnectPage, LibraryPage, ReaderPage, QuotesPage, FriendsPage, FriendLibraryPage
  components/ covers, tiles, sheets, menus, progress bars
  reader/     PdfView, EpubView, reader chrome
  styles/     global.css (design tokens) and motion presets
```

The API contract lives in `dread-server/docs/API.md`.
