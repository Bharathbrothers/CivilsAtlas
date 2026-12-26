# CivilsAtlas — GitHub Pages Deployment

Credits to Nickel sheets and Hashin Toppers for Public Data, Institutions for making copies available and to all the respective Toppers over the years.


This folder is the **exact same CivilsAtlas React application** compiled into a 100% static, zero-server bundle ready for **GitHub Pages** (identical landing page, images, hamburger menu, Mock & Brainstorm Studio, Toppers Archive, GS Bank, Essay Sheet, Optionals & Sociology with Theme / Sub-theme / Topic filters, Prelims PYQs, and Google Sheets progress sync).

## Publish on GitHub Pages in 2 Minutes
1. Unzip this folder.
2. Upload **all files inside this folder** to the root of your GitHub repository's `main` branch (overwrite older files if updating an existing repo).
   - Keep `.nojekyll`, `assets/`, `data/`, and `prelims/` intact.
3. In your GitHub repo, open **Settings → Pages**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` · **Folder:** `/ (root)`
   - Click **Save**.

Your site goes live at `https://<username>.github.io/<repo-name>/` in ~1 minute.

## Deep Links & Older Bookmarks
- Hash links jump directly to any module:
  - `#studio` (Mock & Brainstorm Studio)
  - `#toppers` (Toppers Answer Archive)
  - `#gs` (GS Bank & PYQs)
  - `#essay` (Essay Topper Sheet)
  - `#optionals` (Optional Subjects — By Question / By Booklet + Theme/Sub-theme/Topic filters)
  - `#sociology` (Sociology Optional — Paper/Theme/Sub-theme/Topic/Thinker filters)
  - `#prelims` (Prelims PYQ Practice)
- Legacy URLs (`toppers.html`, `gs.html`, `essay.html`, `optionals.html`, `sociology.html`, including `gs.html#sociology`) automatically redirect straight into the matching CivilsAtlas page.

## Google Sheets Progress Sync (`Code.gs`)
1. Open a new Google Sheet → **Extensions → Apps Script**.
2. Paste the included `Code.gs` file and save.
3. *(Recommended)* **Project Settings → Script Properties** → add `SYNC_TOKEN` with your private passphrase.
4. **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*).
5. Open **Menu (☰) → Save & Sync Progress** in CivilsAtlas, paste your `/exec` URL and token, click **Test**, then **Push Progress**.
