# GuavaOS
A web OS prototype. Next.js static export, deployed via GitHub Actions.

## What's inside (v0.2 "Ripened")
- Boot screen, lock screen, sleep & shut-down states
- Multi-app window manager: drag, resize (bottom-right corner), drag-to-top snap maximize, minimize/maximize/close, focus z-order, taskbar running indicators
- Apps: Chrome (live Wikipedia browsing in an iframe), Terminal (`help`, `neofetch`, `ls`, `cd`, `cat`, `coffee`…), Files (fake filesystem, opens text files in Notepad), Notepad, Calculator, Paint (canvas drawing), Guava Snake (arrow keys / WASD), Settings (5 wallpapers, About with live uptime)
- Desktop icons, right-click context menu, redesigned Start menu with app + file search, weather widget, clock tray, guava favicon

Dev: `npm install && npm run dev`
Deploy: push to `main`; in repo Settings → Pages set Source to **GitHub Actions**.
Live at https://deftercobra.github.io/GuavaOS/
