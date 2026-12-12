# AI Engineer Command Center

A personal AI Engineer dashboard with seven separate tabs and one shared sidebar:

1. **Engineer** – landing page with progress overview, AI engineer intro and semester journey
2. **Roadmap** – semester 3 to 8 skill tracker (30 skills, 285 topics) with progress
3. **Projects** – project portfolio manager (add, edit, delete, filter, table and cards)
4. **Remote Jobs** – semester-wise career roadmap, readiness checklists, application tracker, job platform links
5. **Daily Learning** – learning journal with timeline, calendar, search, filters, export
6. **Daily Namaz Tracker** – five daily prayers with calendar, automatic saving, monthly statistics, history
7. **Screen Time** – manual screen time log with period filters, four charts and insights

This is the exact code from the Claude Artifact, split into a normal project. The design and every feature are unchanged.

## Requirements

- Node.js 20.19 or newer (or 22.12+)
- npm (comes with Node.js)

## Run locally

```bash
npm install
npm run dev
```

Open the address printed in the terminal (usually http://localhost:5173).

## Build for hosting

```bash
npm run build      # creates the dist/ folder
npm run preview    # optional: serve dist/ locally to check it
```

`dist/` is a plain static site. Upload it to any static host:

| Host | Settings |
| --- | --- |
| Netlify | Drag and drop `dist/`, or build command `npm run build`, publish directory `dist` |
| Vercel | Framework preset "Vite", build command `npm run build`, output directory `dist` |
| Cloudflare Pages | Build command `npm run build`, output directory `dist` |
| GitHub Pages | Push the contents of `dist/` to the `gh-pages` branch (or use a Pages workflow that runs the build) |

Navigation uses URL hashes (for example `#roadmap`), so no server rewrite rules are needed. The build uses relative paths, so it also works from a sub-folder.

## Project structure

```
index.html              Page markup: sidebar, all seven tab sections, dialogs
package.json            Scripts and the only dependency (Vite)
vite.config.js          Vite settings (relative base path)
public/favicon.svg      Icon
src/main.js             All application logic
src/styles.css          The complete design system and styles
src/data/roadmap.json   Semester roadmap content (skills and topics)
src/data/remote-jobs.json  Remote job roadmap content (job titles, projects, notes)
```

`src/main.js` is organised in sections. Search for these markers:

- `var Store=` – storage layer (localStorage key `aieos:v1`)
- `function route` – sidebar navigation and hash routing
- `exportData` / `importData` – backup, restore and undo
- `/* ---------- roadmap tab` – Roadmap
- `/* ---------- projects tab` – Projects
- `/* ---------- remote jobs tab` – Remote Jobs
- `/* ---------- daily learning tab` – Daily Learning
- `/* ---------- screen time tab` – Screen Time
- `/* ---------- daily namaz tab` – Daily Namaz Tracker
- `/* ---------- boot` – start-up and global event handlers

To change roadmap or job content, edit the two JSON files in `src/data/`. Skill and topic IDs (for example `s3-1-2`) are what saved progress is stored against, so avoid reordering items if you already have saved progress.

## How data is saved

All records are saved automatically in the browser's `localStorage`:

- Roadmap checkboxes, projects, job applications and checklists, learning entries, prayer records and screen time records
- Data survives refreshes and browser restarts

Use **Export** in the sidebar to download a JSON backup and **Restore** to load one. Restore asks for confirmation and keeps your previous data so you can use **Undo last restore**. The Daily Learning tab can also export CSV or JSON of the journal.

## Sharing the site with other users (important)

Once hosted, every visitor gets their own private copy of the app with data stored in their own browser. There are **no accounts and no shared database**:

- One person's data is never visible to another person.
- Data does not follow a person to a different browser or device (they can use Export and Restore to move it).
- Clearing browser data deletes the saved data, so regular exports are recommended.

If you want sign-in and data that syncs across devices, a backend is needed. The storage layer is isolated in the `Store` object in `src/main.js`, which makes it the place to connect a service such as Supabase or Firebase. This is not included in this export.

The `connectDb` function only runs inside Claude, where it syncs to the signed-in Claude user's account. On your own hosting it does nothing.

## Notes

- Fonts (Sora, Manrope and Noto Naskh Arabic) load from Google Fonts. Offline, the page falls back to system fonts.
- The Remote Jobs tab contains search links to job platforms only. It has no live job search, and posting details are never invented. Check country eligibility for every remote job.
- Screen time entries are manual. Nothing is detected automatically from devices.

## Testing performed

The built bundle was tested in a simulated browser: all seven tabs and navigation highlighting, adding, editing and deleting records, filters, calendars, charts, form validation, saving after reload, backup export, restore with undo, and recovery from corrupted or malformed stored data. It was not tested on real devices or in a real browser, so please try it locally after installing.
