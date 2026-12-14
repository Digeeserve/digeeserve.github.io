# Mor Mobiles – GitHub-only edition (free, no server, no card)

Runs on **GitHub Pages**. You manage phones, photos, prices and offers from `your-site/admin.html`. The panel saves your changes straight into your GitHub repository, and the website updates about 1 minute later. You never edit code.

## One-time setup (about 15 minutes, on a computer)

### 1. Create the repository
1. Sign in at github.com → **+ → New repository**.
2. Name: `mor-mobiles`. Choose **Public** (free GitHub Pages needs a public repo). Click **Create repository**.

### 2. Upload the files
1. Unzip this package. Open the folder.
2. In your new repo click **uploading an existing file**.
3. Drag in **everything inside the folder** (`index.html`, `admin.html`, and the `css`, `js`, `img`, `media`, `data` folders). `index.html` must be at the top level of the repo.
4. Click **Commit changes**.

### 3. Turn on the website
1. In the repo: **Settings → Pages**.
2. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
3. Wait 1–2 minutes. Your site is at `https://YOUR-USERNAME.github.io/mor-mobiles/`

### 4. Create your owner key (token)
1. GitHub → click your profile picture → **Settings**.
2. Scroll down the left menu → **Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
3. Name it `shop-admin`. Expiration: choose the longest. 
4. **Repository access → Only select repositories** → pick `mor-mobiles`.
5. **Permissions → Repository permissions → Contents → Read and write.**
6. Click **Generate token** and **copy it now** (starts with `github_pat_`). GitHub shows it only once.

### 5. Log in as owner
1. Open `https://YOUR-USERNAME.github.io/mor-mobiles/admin.html`
2. Repository: `YOUR-USERNAME/mor-mobiles`. Key: paste the token. Click **Connect**.
3. Delete the sample phones and add your real ones with photos.

## Daily use
Add phone → fill details → add photos → **Save**. After about a minute the website shows it. Use **Mark as sold** when a phone is gone.

## Good to know
- **Keep your key private.** Anyone with it can change your shop. It is saved only in the browser where you log in. Use **Log out** on shared devices. If it leaks, delete it in GitHub (Developer settings) and make a new one.
- The repository is public, so your phone list is public (it is on your website anyway). Your key is never stored in the repo.
- Orders are not saved on the website. They arrive in your WhatsApp. The customer must press send in WhatsApp.
- Because there is no server, the order message is built in the customer's browser. A tech-savvy visitor could alter their own message, so always confirm the price in WhatsApp.
- Backup: GitHub keeps every version. To undo a mistake, open the repo → `data/db.json` → **History**.
- The first visitor of the day may see old data for a few minutes because of GitHub's caching.
- Keep photos modest. The panel shrinks them automatically. Keep any replacement video under 20 MB.
