# afloppaguy portfolio

A static site with no build step. It's plain HTML, CSS and JS.

## Edit
- **Games and roles:** the game cards are plain HTML in `index.html`. If you add a game, also add its universe ID to `UNIVERSES` in `app.js` so its live numbers update
- **Timezone for the clock:** `TIMEZONE` in `app.js`
- **Colours and fonts:** the `:root` tokens at the top of `style.css`

Live player and visit counts come from Roblox through roproxy.com and refresh every 60 seconds. If that request fails, the snapshot numbers already written in `index.html` stay on the page.

## Pages
The site has clean URLs (`/work`, `/about`, `/contact`). After editing `index.html`, run `python tools/build-pages.py` to refresh `work.html`, `about.html` and `contact.html`.

## Preview locally
```
python -m http.server 5173
```
Then open http://localhost:5173

## Deploy to GitHub Pages
1. Create a repo named `<your-github-username>.github.io`.
2. Push this folder's contents to the `main` branch.
3. In the repo, go to Settings → Pages → Source: "Deploy from a branch", choose `main` and `/ (root)`.
4. Custom domain later: Settings → Pages → Custom domain, then add a CNAME record at your domain registrar.
