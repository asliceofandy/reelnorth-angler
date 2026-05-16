# 🎣 ReelNorth Angler

Canadian fishing journal app — catch logs, AI fish ID, regulations, maps, leaderboards and more.

---

## 🌐 Web Version (share with friends)

After you push to GitHub and enable GitHub Pages, your friends can open the app at:
```
https://YOUR-USERNAME.github.io/reelnorth-angler/
```
Works on iPhone, Android, and any desktop browser. Friends can also **install it to their home screen** — it works like a real app (PWA).

---

## 💻 Desktop App

Download the installer for your platform from the Releases page.

- **Windows** — `ReelNorth-Angler-Setup-1.0.0.exe`
- **Mac** — `ReelNorth-Angler-1.0.0.dmg`
- **Linux** — `ReelNorth-Angler-1.0.0.AppImage`

---

## 🛠️ Setup (one-time, ~10 minutes)

### Step 1 — Install tools
1. Download and install **Node.js** from https://nodejs.org (choose LTS version)
2. Download and install **Git** from https://git-scm.com
3. Create a free account at **https://github.com**

### Step 2 — Create your GitHub repo
1. Go to github.com → click **New repository**
2. Name it `reelnorth-angler`
3. Set it to **Public**
4. Do NOT add README (you already have one)
5. Click **Create repository**

### Step 3 — Push this project to GitHub
Open a terminal (Command Prompt on Windows, Terminal on Mac) in this folder:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/reelnorth-angler.git
git push -u origin main
```

### Step 4 — Enable GitHub Pages
1. Go to your repo on GitHub
2. Click **Settings** → **Pages** (left sidebar)
3. Under **Source** select **GitHub Actions**
4. Save

GitHub will automatically build and deploy your app. After ~2 minutes, it'll be live at:
```
https://YOUR-USERNAME.github.io/reelnorth-angler/
```

### Step 5 — Build desktop installer (optional)
To build the Windows `.exe` installer locally:
```bash
npm install
npm run electron:build:win
```
The installer appears in the `dist-electron/` folder.

Or push a tag to GitHub and it builds automatically for all platforms:
```bash
git tag v1.0.0
git push origin v1.0.0
```
Then download from the **Actions** tab → latest build → Artifacts.

---

## 📱 Mobile Install (no app store needed)

**iPhone/iPad:**
1. Open the link in Safari
2. Tap the Share button → "Add to Home Screen"
3. Tap Add — it installs like a real app

**Android:**
1. Open the link in Chrome
2. Tap the three dots → "Add to Home Screen" or "Install App"
3. Tap Install

---

## 🔑 Note on AI Fish ID

The AI Fish ID feature calls the Anthropic Claude API. It works automatically in the web version (hosted on GitHub Pages). For the desktop version, it calls the same API — users need an internet connection for that feature only. Everything else (catch log, maps, regulations, encyclopedia, shop) works fully offline.

