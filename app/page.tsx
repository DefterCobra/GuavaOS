'use client';
import { Fragment, useEffect, useRef, useState } from 'react';

/* ================= types & registry ================= */

type AppId = 'chrome' | 'terminal' | 'files' | 'calc' | 'notes' | 'sets' | 'snake' | 'paint';
type Win = { id: number; app: AppId; x: number; y: number; w: number; h: number; z: number; min: boolean; max: boolean; extra?: string };

const APPS: Record<AppId, { name: string; w: number; h: number; minW: number; minH: number }> = {
  chrome:   { name: 'Google Chrome', w: 900, h: 560, minW: 420, minH: 300 },
  terminal: { name: 'Terminal',      w: 640, h: 420, minW: 380, minH: 240 },
  files:    { name: 'Files',         w: 720, h: 470, minW: 460, minH: 300 },
  calc:     { name: 'Calculator',    w: 330, h: 460, minW: 280, minH: 380 },
  notes:    { name: 'Notepad',       w: 580, h: 430, minW: 340, minH: 260 },
  sets:     { name: 'Settings',      w: 660, h: 470, minW: 460, minH: 320 },
  snake:    { name: 'Guava Snake',   w: 460, h: 540, minW: 380, minH: 460 },
  paint:    { name: 'Paint',         w: 720, h: 500, minW: 420, minH: 320 },
};

const WALLPAPERS = [
  { name: 'Silk', bg: 'url("wallpapers/silk.jpg") center / cover no-repeat' },
  { name: 'Guava', bg: 'radial-gradient(ellipse 55% 65% at 78% 78%, #ff5d8f 0%, #c2447a 40%, transparent 74%), radial-gradient(ellipse 50% 45% at 15% 20%, #6abf4b 0%, #3e8f43 45%, transparent 75%), radial-gradient(ellipse 40% 50% at 90% 12%, #ffb84d 0%, transparent 65%), linear-gradient(135deg, #7a3b6e 0%, #4a2c5e 45%, #1c1330 100%)' },
  { name: 'Ocean', bg: 'radial-gradient(ellipse 45% 70% at 80% 75%, #e9a35a 0%, #b9703a 40%, transparent 75%), radial-gradient(ellipse 60% 40% at 90% 10%, #c98c8a 0%, transparent 70%), radial-gradient(ellipse 55% 85% at 25% 70%, #3f6fc0 0%, #1d3a78 45%, transparent 80%), linear-gradient(135deg, #9a7a90 0%, #3a4a85 40%, #101a3c 100%)' },
  { name: 'Mint', bg: 'radial-gradient(ellipse 50% 60% at 80% 80%, #ffdf6b 0%, transparent 65%), radial-gradient(ellipse 60% 70% at 20% 25%, #35c46a 0%, #1d8f45 45%, transparent 80%), linear-gradient(135deg, #67c7a0 0%, #2f7f6f 45%, #10302e 100%)' },
  { name: 'Midnight', bg: 'radial-gradient(ellipse 55% 55% at 75% 25%, #35538f 0%, transparent 65%), radial-gradient(ellipse 45% 45% at 25% 80%, #6a3f8f 0%, transparent 70%), linear-gradient(135deg, #1b2340 0%, #10152a 50%, #0a0c16 100%)' },
  { name: 'Sunset', bg: 'radial-gradient(ellipse 60% 50% at 50% 85%, #ff8a65 0%, #e0567a 40%, transparent 75%), radial-gradient(ellipse 50% 40% at 80% 15%, #ffc46b 0%, transparent 70%), linear-gradient(135deg, #ff9a8b 0%, #a14e7a 45%, #3c1a4e 100%)' },
];

/* ============ virtual file system (indexed in localStorage) ============ */

type FsKind = 'folder' | 'doc' | 'code' | 'img' | 'audio';
type FsNode = { id: string; name: string; kind: FsKind; parent: string; content?: string; size?: string; mtime: number };

const FS_KEY = 'guavaos.fs.v2';
let nidCounter = 0;
const nid = () => 'n' + Date.now().toString(36) + (nidCounter++).toString(36);

const fsChildren = (fs: FsNode[], parent: string) =>
  fs.filter((n) => n.parent === parent)
    .sort((a, b) => (a.kind === 'folder' ? 0 : 1) - (b.kind === 'folder' ? 0 : 1) || a.name.localeCompare(b.name));

const pathOf = (fs: FsNode[], id: string): FsNode[] => {
  const out: FsNode[] = [];
  let cur: FsNode | undefined = fs.find((n) => n.id === id);
  while (cur) { out.unshift(cur); cur = fs.find((n) => n.id === cur!.parent); }
  return out;
};

const descendantIds = (fs: FsNode[], id: string): string[] => {
  const out: string[] = [];
  fs.filter((n) => n.parent === id).forEach((n) => { out.push(n.id, ...descendantIds(fs, n.id)); });
  return out;
};

const uniqueName = (taken: string[], base: string) => {
  if (!taken.includes(base)) return base;
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : '';
  for (let i = 2; ; i++) { const c = `${stem} (${i})${ext}`; if (!taken.includes(c)) return c; }
};

const fmtText = (s: string) => (s.length < 1024 ? `${Math.max(1, Math.ceil(s.length / 10) * 10)} B` : `${(s.length / 1024).toFixed(1)} KB`);
const nodeSize = (n: FsNode) => (n.content !== undefined ? fmtText(n.content) : n.size ?? '?');

function loadFs(): FsNode[] {
  if (typeof window === 'undefined') return seedFs();
  try {
    const raw = window.localStorage.getItem(FS_KEY);
    if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed) && parsed.length) return parsed; }
  } catch { /* corrupt index — reseed below */ }
  const seeded = seedFs();
  try { window.localStorage.setItem(FS_KEY, JSON.stringify(seeded)); } catch { /* storage full/unavailable */ }
  return seeded;
}
const saveFs = (fs: FsNode[]) => { try { window.localStorage.setItem(FS_KEY, JSON.stringify(fs)); } catch { /* ignore */ } };

function seedFs(): FsNode[] {
  const t = 1734489600000;
  return [
    { id: 'f-desktop', name: 'Desktop', kind: 'folder', parent: 'root', mtime: t },
    { id: 'f-docs', name: 'Documents', kind: 'folder', parent: 'root', mtime: t },
    { id: 'f-pics', name: 'Pictures', kind: 'folder', parent: 'root', mtime: t },
    { id: 'f-music', name: 'Music', kind: 'folder', parent: 'root', mtime: t },
    { id: 'f-projects', name: 'Projects', kind: 'folder', parent: 'f-docs', mtime: t },
    { id: 'f-shots', name: 'Screenshots', kind: 'folder', parent: 'f-pics', mtime: t },
    { id: 'f-readme', name: 'readme.txt', kind: 'doc', parent: 'f-desktop', mtime: t, content: 'Welcome to GuavaOS!\n\nThis is a little desktop that lives entirely in your browser tab.\n\nThings to try:\n  - Drag windows by their titlebar (drag one to the very top to maximize)\n  - Resize from the bottom-right corner\n  - Open the Terminal and type "help" or "neofetch"\n  - In Files: right-click for New / Rename / Delete, drag on empty space to rubber-band select\n  - Files created or edited are saved in localStorage and survive a reload\n  - Change the wallpaper or theme in Settings > Personalisation\n  - Play a round of Guava Snake\n\nHave fun!\n- GuavaOS' },
    { id: 'f-guavaos', name: 'guava-os.png', kind: 'img', parent: 'f-desktop', size: '1.2 MB', mtime: t },
    { id: 'f-todo', name: 'todo.txt', kind: 'doc', parent: 'f-docs', mtime: t, content: '[x] boot without a kernel panic\n[x] make the terminal say nice things\n[x] ship a fruit-themed OS\n[ ] convince mom this is a real job\n[ ] add multiplayer snake\n[ ] world domination' },
    { id: 'f-numpy', name: 'numpy.py', kind: 'code', parent: 'f-docs', mtime: t, content: 'import numpy as np\n\n# stochastic guava ripeness model\ndef ripeness(days, sun=0.8):\n    r = 1 - np.exp(-sun * days / 6)\n    return np.round(r, 2)\n\nprint("ripe in", np.argmax(ripeness(np.arange(30)) == 1.0), "days")' },
    { id: 'f-calc', name: 'calc.cpp', kind: 'code', parent: 'f-docs', mtime: t, content: '#include <iostream>\n\n// classic: does this leak?\nint main() {\n    int* guava = new int(42);\n    std::cout << "the answer is " << *guava << "\\n";\n    delete guava;  // of course not\n    return 0;\n}' },
    { id: 'f-notes', name: 'notes.md', kind: 'doc', parent: 'f-docs', mtime: t, content: '# Meeting notes\n\n- The dock feels nice. Keep the bounce.\n- Terminal green: #6ee787\n- Someone asked if GuavaOS runs Doom.\n  Answer: it runs a browser. The browser runs Doom.' },
    { id: 'f-guavajs', name: 'guava.js', kind: 'code', parent: 'f-projects', mtime: t, content: '// the whole kernel, basically\nexport const boot = () => {\n  console.log("guavaOS is waking up...");\n  return Promise.resolve("ripe");\n};' },
    { id: 'f-ideas', name: 'ideas.txt', kind: 'doc', parent: 'f-projects', mtime: t, content: 'shower thoughts:\n- a file manager is just a tree with opinions\n- localStorage is a garage with infinite shelves\n- guavas are berries. technically.' },
    { id: 'f-wall', name: 'wallpaper-guava.png', kind: 'img', parent: 'f-pics', size: '2.4 MB', mtime: t },
    { id: 'f-sunset', name: 'sunset.jpg', kind: 'img', parent: 'f-pics', size: '1.8 MB', mtime: t },
    { id: 'f-logo', name: 'logo.png', kind: 'img', parent: 'f-pics', size: '56 KB', mtime: t },
    { id: 'f-meme', name: 'cat-meme.png', kind: 'img', parent: 'f-pics', size: '900 KB', mtime: t },
    { id: 'f-shot1', name: 'shot-001.png', kind: 'img', parent: 'f-shots', size: '480 KB', mtime: t },
    { id: 'f-shot2', name: 'snake-highscore.png', kind: 'img', parent: 'f-shots', size: '310 KB', mtime: t },
    { id: 'f-lofi', name: 'lofi-beats.mp3', kind: 'audio', parent: 'f-music', size: '5.2 MB', mtime: t },
    { id: 'f-synth', name: 'synthwave-drive.mp3', kind: 'audio', parent: 'f-music', size: '7.8 MB', mtime: t },
    { id: 'f-salad', name: 'fruit-salad.wav', kind: 'audio', parent: 'f-music', size: '31 MB', mtime: t },
  ];
}

/* ================= small shared bits ================= */

function ChromeIcon({ size = 40 }: { size?: number }) {
  return (
    <div className="chrome-icon" style={{ width: size, height: size }}>
      <div className="chrome-core" />
    </div>
  );
}

function GuavaLogo({ size = 40 }: { size?: number }) {
  return <div className="guava-logo" style={{ width: size, height: size }} />;
}

function AppIcon({ app, size }: { app: AppId; size: number }) {
  const box = { width: size, height: size } as const;
  const glyph = (cls: string, ch: string, ratio = 0.3) => (
    <div className={'appicon ' + cls} style={{ ...box, fontSize: Math.round(size * ratio) }}>{ch}</div>
  );
  if (app === 'chrome') return <ChromeIcon size={size} />;
  if (app === 'terminal') return glyph('term', '>_', 0.26);
  if (app === 'files') return <div className="appicon files" style={box} />;
  if (app === 'calc') return glyph('calc', '%÷', 0.3);
  if (app === 'notes') return glyph('notes', 'Aa', 0.3);
  if (app === 'sets') return <div className="appicon sets" style={box}><div className="gear" /></div>;
  if (app === 'snake') return glyph('snake', '〜', 0.34);
  return glyph('paint', '✎', 0.3);
}

/* ================= browser (chrome) ================= */

const HOME = 'https://en.wikipedia.org/wiki/Special:Random';
const toUrl = (q: string) => {
  const s = q.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(s)) return 'https://' + s;
  return 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(s);
};

function Browser() {
  const [url, setUrl] = useState(HOME);
  const [input, setInput] = useState(HOME);
  const [hist, setHist] = useState<string[]>([HOME]);
  const [i, setI] = useState(0);
  const [nonce, setNonce] = useState(0);
  const go = (q: string) => {
    const u = toUrl(q);
    const h = [...hist.slice(0, i + 1), u];
    setHist(h); setI(h.length - 1); setUrl(u); setInput(u);
  };
  const jump = (n: number) => {
    if (n < 0 || n >= hist.length) return;
    setI(n); setUrl(hist[n]); setInput(hist[n]);
  };
  return (
    <div className="browser">
      <div className="toolbar">
        <button onClick={() => jump(i - 1)} disabled={i === 0}>←</button>
        <button onClick={() => jump(i + 1)} disabled={i >= hist.length - 1}>→</button>
        <button onClick={() => setNonce(nonce + 1)}>⟳</button>
        <button onClick={() => go(HOME)}>⌂</button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && go(input)}
          placeholder="Search Wikipedia or type a URL"
          spellCheck={false}
        />
        <a href={url} target="_blank" rel="noreferrer" title="Open in real tab">↗</a>
      </div>
      <iframe key={nonce + url} src={url} className="frame" title="browser" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
      <div className="hint">Some sites (Google, YouTube, GitHub…) refuse to be embedded; use ↗ for those.</div>
    </div>
  );
}

/* ================= terminal ================= */

const NEOFETCH_ART =
'      ,@.\n' +
'     ,@@@,    guest@guavaos\n' +
'    @@@@@@@   ----------\n' +
'   @@@@@@@@@  OS: GuavaOS 0.2 (web)\n' +
'    @@@@@@@   Shell: React 18\n' +
"     '@@@'    Kernel: Next.js 14 (static)\n" +
'       \'      Uptime: since you opened the tab\n' +
'              Theme: Pink & Guava Green';

function Terminal({ onExit, fs, updateFs }: {
  onExit: () => void;
  fs: FsNode[];
  updateFs: (fn: (n: FsNode[]) => FsNode[]) => void;
}) {
  const [lines, setLines] = useState<{ t: string; c?: string }[]>([
    { t: 'GuavaOS Terminal [v0.3]', c: 'ok' },
    { t: "Type 'help' to see available commands.", c: 'dim' },
  ]);
  const [cwd, setCwd] = useState('root');
  const [cmd, setCmd] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [lines]);
  useEffect(() => { inRef.current?.focus(); }, []);

  const push = (...l: { t: string; c?: string }[]) => setLines((ls) => [...ls, ...l]);
  const pathStr = (id: string) => (id === 'root' ? '~' : '~/' + pathOf(fs, id).map((n) => n.name).join('/'));

  const run = (raw: string) => {
    const input = raw.trim();
    push({ t: `guest@guavaos:${pathStr(cwd)}$ ${raw}`, c: 'dim' });
    if (!input) return;
    const [c, ...args] = input.split(/\s+/);
    const a = args.join(' ');
    const kids = fsChildren(fs, cwd);
    switch (c) {
      case 'help':
        push(
          { t: 'available commands:' },
          { t: '  help          this menu' },
          { t: '  neofetch      system info, very important' },
          { t: '  ls [dir]      list files (folders get a trailing /)' },
          { t: '  cd <dir>      change directory (~, .., Desktop, Documents/Projects...)' },
          { t: '  cat <file>    print a text file' },
          { t: '  mkdir <dir>   create a folder' },
          { t: '  touch <file>  create an empty text file' },
          { t: '  rm <name>     delete a file or folder' },
          { t: '  echo <text>   repeat after me' },
          { t: '  date          current date & time' },
          { t: '  whoami        identity crisis resolver' },
          { t: '  coffee        brew one' },
          { t: '  clear         wipe the screen' },
          { t: '  exit          close this terminal' },
        );
        break;
      case 'neofetch':
        push({ t: NEOFETCH_ART, c: 'glogo' });
        break;
      case 'about':
        push({ t: 'GuavaOS — a tiny desktop living in a browser tab. Fruit-based computing since 2025.', c: 'acc' });
        break;
      case 'ls': {
        const target = a ? kids.find((n) => n.kind === 'folder' && n.name === a) : null;
        if (a && !target) { push({ t: `ls: no such directory: ${a}`, c: 'err' }); break; }
        const list = fsChildren(fs, target ? target.id : cwd);
        push({ t: list.map((n) => (n.kind === 'folder' ? n.name + '/' : n.name)).join('   ') || '(empty)', c: 'ok' });
        break;
      }
      case 'cd': {
        if (!a || a === '~' || a === '/') { setCwd('root'); break; }
        if (a === '..') { const p = fs.find((n) => n.id === cwd)?.parent; if (p) setCwd(p); break; }
        const t = kids.find((n) => n.kind === 'folder' && n.name === a);
        if (!t) push({ t: `cd: no such directory: ${a}`, c: 'err' });
        else setCwd(t.id);
        break;
      }
      case 'cat': {
        const f = kids.find((n) => n.name === a);
        if (!f) push({ t: `cat: ${a || 'missing operand'}: no such file in ${pathStr(cwd)}`, c: 'err' });
        else if (f.kind === 'folder') push({ t: `cat: ${a}: is a directory`, c: 'err' });
        else if (f.content === undefined) push({ t: `cat: ${a}: binary file (cat refuses)`, c: 'err' });
        else f.content.split('\n').forEach((l) => push({ t: l }));
        break;
      }
      case 'mkdir': {
        if (!a) { push({ t: 'mkdir: missing operand', c: 'err' }); break; }
        const name = uniqueName(kids.map((n) => n.name), a);
        updateFs((n) => [...n, { id: nid(), name, kind: 'folder', parent: cwd, mtime: Date.now() }]);
        push({ t: `created ${name}/`, c: 'ok' });
        break;
      }
      case 'touch': {
        if (!a) { push({ t: 'touch: missing operand', c: 'err' }); break; }
        const name = uniqueName(kids.map((n) => n.name), a);
        updateFs((n) => [...n, { id: nid(), name, kind: 'doc', parent: cwd, content: '', mtime: Date.now() }]);
        push({ t: `created ${name}`, c: 'ok' });
        break;
      }
      case 'rm': {
        if (!a) { push({ t: 'rm: missing operand', c: 'err' }); break; }
        const t = kids.find((n) => n.name === a);
        if (!t) { push({ t: `rm: no such file or directory: ${a}`, c: 'err' }); break; }
        const doomed = new Set([t.id, ...descendantIds(fs, t.id)]);
        updateFs((n) => n.filter((x) => !doomed.has(x.id)));
        push({ t: `removed ${a}`, c: 'ok' });
        break;
      }
      case 'echo': push({ t: a || '' }); break;
      case 'date': push({ t: new Date().toString(), c: 'ok' }); break;
      case 'whoami': push({ t: 'guest (the only user GuavaOS has ever known)', c: 'acc' }); break;
      case 'coffee':
        push({ t: '      ( (\n       ) )\n    ........\n    |      |]\n    \\      /\n     `----\'', c: 'glogo' }, { t: 'coffee ready. enjoy.', c: 'ok' });
        break;
      case 'sudo': push({ t: 'guest is not in the sudoers file. This incident will be reported (to no one).', c: 'err' }); break;
      case 'matrix': push({ t: 'Wake up... the tab has you... follow the white guava.', c: 'ok' }); break;
      case 'clear': setLines([]); break;
      case 'exit': onExit(); return;
      default: push({ t: `${c}: command not found. try 'help'`, c: 'err' });
    }
  };

  return (
    <div className="termapp" ref={boxRef} onClick={() => inRef.current?.focus()}>
      {lines.map((l, k) => <div key={k} className={'ln ' + (l.c || '')}>{l.t}</div>)}
      <div className="promptline">
        <span className="prompt">guest@guavaos:{pathStr(cwd)}$</span>
        <input
          ref={inRef}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { run(cmd); setCmd(''); } }}
          spellCheck={false}
          autoFocus
        />
      </div>
    </div>
  );
}

/* ================= files ================= */

const FICO: Record<FsKind, string> = { folder: 'folder', doc: 'doc', code: 'code', img: 'img', audio: 'img' };

function FilesApp({ onOpenFile, fs, updateFs }: {
  onOpenFile: (id: string) => void;
  fs: FsNode[];
  updateFs: (fn: (n: FsNode[]) => FsNode[]) => void;
}) {
  const [cwd, setCwd] = useState('root');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set(['f-docs']));
  const [menu, setMenu] = useState<null | { x: number; y: number; id: string | null }>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [hint, setHint] = useState('');
  const [band, setBand] = useState<null | { x: number; y: number; w: number; h: number }>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const items = fsChildren(fs, cwd);
  const flashHint = (t: string) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(t);
    hintTimer.current = setTimeout(() => setHint(''), 2600);
  };

  /* close the context menu on any click elsewhere */
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.fmenu')) setMenu(null); };
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [menu]);

  const nav = (id: string) => { setCwd(id); setSel(new Set()); setRenaming(null); };

  const openNode = (n: FsNode) => {
    if (n.kind === 'folder') { nav(n.id); return; }
    if (n.kind === 'doc' || n.kind === 'code') { onOpenFile(n.id); return; }
    flashHint(`${n.name} — no app can open ${n.kind} files yet (the fruit is still ripening)`);
  };

  /* ----- create / rename / delete ----- */
  const create = (kind: 'folder' | 'doc') => {
    const base = kind === 'folder' ? 'New Folder' : 'New Text.txt';
    const name = uniqueName(items.map((n) => n.name), base);
    const node: FsNode = kind === 'folder'
      ? { id: nid(), name, kind: 'folder', parent: cwd, mtime: Date.now() }
      : { id: nid(), name, kind: 'doc', parent: cwd, content: '', mtime: Date.now() };
    updateFs((ns) => [...ns, node]);
    setSel(new Set([node.id]));
    setRenaming(node.id);
    setRenameVal(name);
  };

  const commitRename = () => {
    if (!renaming) return;
    const node = fs.find((n) => n.id === renaming);
    const v = renameVal.trim();
    if (node && v && v !== node.name && !items.some((n) => n.name === v && n.id !== node.id)) {
      updateFs((ns) => ns.map((n) => (n.id === node.id ? { ...n, name: v, mtime: Date.now() } : n)));
    }
    setRenaming(null);
  };

  const delNodes = (ids: string[]) => {
    const doomed = new Set<string>();
    ids.forEach((id) => { doomed.add(id); descendantIds(fs, id).forEach((d) => doomed.add(d)); });
    updateFs((ns) => ns.filter((n) => !doomed.has(n.id)));
    setSel(new Set());
  };

  /* ----- rubber-band selection ----- */
  const startBand = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.item, .fmenu, input')) return;
    const g = gridRef.current;
    if (!g) return;
    const r = g.getBoundingClientRect();
    const p0 = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!e.ctrlKey && !e.metaKey) setSel(new Set());
    const move = (ev: PointerEvent) => {
      const p1 = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      const bx = Math.min(p0.x, p1.x), by = Math.min(p0.y, p1.y);
      const bw = Math.abs(p1.x - p0.x), bh = Math.abs(p1.y - p0.y);
      setBand({ x: bx, y: by, w: bw, h: bh });
      const ns = new Set<string>(e.ctrlKey || e.metaKey ? sel : []);
      g.querySelectorAll<HTMLElement>('.item').forEach((el) => {
        const ir = el.getBoundingClientRect();
        const ix = ir.left - r.left, iy = ir.top - r.top;
        if (ix < bx + bw && ix + ir.width > bx && iy < by + bh && iy + ir.height > by) ns.add(el.dataset.id ?? '');
      });
      ns.delete('');
      setSel(ns);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setBand(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const openCtx = (e: React.MouseEvent, id: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (id && !sel.has(id)) setSel(new Set([id]));
    setMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 260), id });
  };

  /* ----- folder tree (recursive) ----- */
  const renderTree = (parent: string, depth: number): JSX.Element[] =>
    fsChildren(fs, parent).filter((n) => n.kind === 'folder').map((n) => (
      <Fragment key={n.id}>
        <button
          className={'trow' + (cwd === n.id ? ' on' : '')}
          style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => nav(n.id)}
          onDoubleClick={() => setExpanded((s) => { const ns = new Set(s); ns.has(n.id) ? ns.delete(n.id) : ns.add(n.id); return ns; })}
          onContextMenu={(e) => openCtx(e, n.id)}
          title={n.name}
        >
          <span
            className="caret"
            onClick={(e) => { e.stopPropagation(); setExpanded((s) => { const ns = new Set(s); ns.has(n.id) ? ns.delete(n.id) : ns.add(n.id); return ns; }); }}
          >
            {expanded.has(n.id) ? '▾' : '▸'}
          </span>
          <span className="fico folder" />
          <span className="tname">{n.name}</span>
        </button>
        {expanded.has(n.id) && renderTree(n.id, depth + 1)}
      </Fragment>
    ));

  const crumb = cwd === 'root' ? [] : pathOf(fs, cwd);
  const menuNode = menu?.id ? fs.find((n) => n.id === menu.id) : undefined;

  return (
    <div className="filesapp">
      <div className="side">
        <div className="sidehead">FOLDERS</div>
        <button className={'trow' + (cwd === 'root' ? ' on' : '')} style={{ paddingLeft: 8 }} onClick={() => nav('root')}>
          <span className="caret" style={{ visibility: 'hidden' }}>▸</span>
          <span className="fico home" />
          <span className="tname">Home</span>
        </button>
        {renderTree('root', 1)}
      </div>
      <div className="main">
        <div className="ftoolbar">
          <button onClick={() => create('folder')} title="New folder">+ New folder</button>
          <button onClick={() => create('doc')} title="New text file">+ New file</button>
          <span className="sp" />
          <button
            disabled={!sel.size}
            onClick={() => { if (sel.size) delNodes([...sel]); }}
            title="Delete selected"
          >
            Delete{sel.size > 1 ? ` (${sel.size})` : ''}
          </button>
        </div>
        <div className="crumb">
          <button className={'crumbbtn' + (cwd === 'root' ? ' on' : '')} onClick={() => nav('root')}>Home</button>
          {crumb.map((n) => (
            <span key={n.id}> › <button className={'crumbbtn' + (cwd === n.id ? ' on' : '')} onClick={() => nav(n.id)}>{n.name}</button></span>
          ))}
        </div>
        <div className="grid" ref={gridRef} onPointerDown={startBand} onContextMenu={(e) => openCtx(e, null)}>
          {items.map((n) => (
            <div
              key={n.id}
              data-id={n.id}
              className={'item' + (sel.has(n.id) ? ' sel' : '')}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { if (e.ctrlKey || e.metaKey) setSel((s) => { const ns = new Set(s); ns.has(n.id) ? ns.delete(n.id) : ns.add(n.id); return ns; }); else setSel(new Set([n.id])); }}
              onDoubleClick={() => openNode(n)}
              onContextMenu={(e) => openCtx(e, n.id)}
              title={n.kind === 'folder' ? `${n.name} — double-click to open` : `${n.name} · ${nodeSize(n)}`}
            >
              <span className={'fico big ' + FICO[n.kind]}>{n.kind === 'code' ? '</>' : ''}</span>
              {renaming === n.id ? (
                <input
                  autoFocus
                  value={renameVal}
                  onChange={(e) => setRenameVal(e.target.value)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null); }}
                  onBlur={commitRename}
                />
              ) : (
                <span className="itemname">{n.name}</span>
              )}
              {n.kind !== 'folder' && <span className="itemsize">{nodeSize(n)}</span>}
            </div>
          ))}
          {items.length === 0 && <div style={{ gridColumn: '1/-1', color: '#889', fontSize: 13 }}>This folder is empty. Right-click → New to create something.</div>}
          {band && <div className="fselbox" style={{ left: band.x, top: band.y, width: band.w, height: band.h }} />}
        </div>
        <div className="status">
          {hint
            ? <span style={{ color: '#c2554f' }}>{hint}</span>
            : sel.size > 1
              ? `${sel.size} items selected`
              : sel.size === 1
                ? (() => { const n = items.find((x) => x.id === [...sel][0]); return n ? `${n.name} — ${n.kind === 'folder' ? 'folder' : nodeSize(n)}${n.content !== undefined ? ' · double-click to edit in Notepad' : ''}` : `${items.length} item${items.length === 1 ? '' : 's'}`; })()
                : `${items.length} item${items.length === 1 ? '' : 's'}`}
        </div>
      </div>
      {menu && (
        <div className="fmenu" style={{ left: menu.x, top: menu.y }} onContextMenu={(e) => e.preventDefault()}>
          {menuNode ? (
            <>
              <button onClick={() => { setMenu(null); openNode(menuNode); }}><span className="cico">↗</span>Open</button>
              {menuNode.kind === 'doc' || menuNode.kind === 'code' ? (
                <button onClick={() => { setMenu(null); onOpenFile(menuNode.id); }}><span className="cico">✎</span>Open in Notepad</button>
              ) : menuNode.kind === 'folder' ? (
                <button onClick={() => { setMenu(null); nav(menuNode.id); }}><span className="cico">▤</span>Open folder</button>
              ) : null}
              <button onClick={() => { setMenu(null); setRenaming(menuNode.id); setRenameVal(menuNode.name); }}><span className="cico">A</span>Rename</button>
              <hr />
              <button className="danger" onClick={() => { setMenu(null); delNodes([menuNode.id]); }}><span className="cico">✕</span>Delete</button>
            </>
          ) : (
            <>
              <button onClick={() => { setMenu(null); create('folder'); }}><span className="cico">▤</span>New folder</button>
              <button onClick={() => { setMenu(null); create('doc'); }}><span className="cico">✎</span>New text file</button>
              <hr />
              <button onClick={() => { setMenu(null); setSel(new Set(items.map((n) => n.id))); }}><span className="cico">☐</span>Select all</button>
              {sel.size > 0 && (
                <button className="danger" onClick={() => { setMenu(null); delNodes([...sel]); }}><span className="cico">✕</span>Delete selected ({sel.size})</button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ================= calculator ================= */

function CalcApp() {
  const [cur, setCur] = useState('0');
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const [hist, setHist] = useState('');
  const apply = (a: number, b: number, o: string) => (o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : b === 0 ? NaN : a / b);
  const digit = (d: string) => {
    if (fresh) { setCur(d === '.' ? '0.' : d); setFresh(false); return; }
    if (d === '.' && cur.includes('.')) return;
    setCur(cur === '0' && d !== '.' ? d : cur.length < 14 ? cur + d : cur);
  };
  const doOp = (o: string) => {
    const v = parseFloat(cur);
    if (op && !fresh && acc !== null) {
      const r = apply(acc, v, op);
      setAcc(r); setCur(String(r)); setHist(`${r} ${o}`);
    } else {
      setAcc(v); setHist(`${cur} ${o}`);
    }
    setOp(o); setFresh(true);
  };
  const eq = () => {
    if (op === null || acc === null) return;
    const v = parseFloat(cur);
    const r = apply(acc, v, op);
    setHist(`${acc} ${op} ${v} =`);
    setCur(Number.isFinite(r) ? String(r) : 'Error');
    setAcc(null); setOp(null); setFresh(true);
  };
  const ac = () => { setCur('0'); setAcc(null); setOp(null); setFresh(true); setHist(''); };
  const keys: { l: string; k?: 'fn' | 'op' | 'eq'; act: () => void }[] = [
    { l: 'AC', k: 'fn', act: ac }, { l: '±', k: 'fn', act: () => setCur(String(-parseFloat(cur))) }, { l: '%', k: 'fn', act: () => setCur(String(parseFloat(cur) / 100)) }, { l: '÷', k: 'op', act: () => doOp('÷') },
    { l: '7', act: () => digit('7') }, { l: '8', act: () => digit('8') }, { l: '9', act: () => digit('9') }, { l: '×', k: 'op', act: () => doOp('×') },
    { l: '4', act: () => digit('4') }, { l: '5', act: () => digit('5') }, { l: '6', act: () => digit('6') }, { l: '−', k: 'op', act: () => doOp('−') },
    { l: '1', act: () => digit('1') }, { l: '2', act: () => digit('2') }, { l: '3', act: () => digit('3') }, { l: '+', k: 'op', act: () => doOp('+') },
    { l: '0', act: () => digit('0') }, { l: '.', act: () => digit('.') }, { l: '⌫', k: 'fn', act: () => setCur(cur.length > 1 ? cur.slice(0, -1) : '0') }, { l: '=', k: 'eq', act: eq },
  ];
  return (
    <div className="calcapp">
      <div className="disp">
        <div className="hist">{hist}</div>
        <div className="cur">{cur}</div>
      </div>
      <div className="pad">
        {keys.map((k) => (
          <button key={k.l} className={k.k} onClick={k.act}>{k.l}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= notepad ================= */

function NotepadApp({ fileId, fs, updateFs }: {
  fileId?: string;
  fs: FsNode[];
  updateFs: (fn: (n: FsNode[]) => FsNode[]) => void;
}) {
  const f = fileId ? fs.find((n) => n.id === fileId) : undefined;
  const [text, setText] = useState(f?.content ?? '');
  const [saved, setSaved] = useState(true);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const parentName = f ? (f.parent === 'root' ? 'Home' : fs.find((n) => n.id === f.parent)?.name ?? '') : '';

  const save = () => {
    if (!f) return;
    updateFs((ns) => ns.map((n) => (n.id === f.id ? { ...n, content: text, mtime: Date.now() } : n)));
    setSaved(true);
  };

  return (
    <div className="notesapp">
      <div className="bar">
        <b>{f?.name ?? 'untitled.txt'}</b>
        {f ? <span style={{ color: '#889' }}>· {parentName}</span> : <span style={{ color: '#889' }}>· new</span>}
        <span className="sp" />
        {f && (
          <button className="savebtn" onClick={save} title="Save to localStorage (Ctrl+S)">
            {saved ? 'Saved' : 'Save'}
          </button>
        )}
        <span>{text.split('\n').length} lines · {words} words</span>
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setSaved(false); }}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } }}
        placeholder="Start typing…"
        spellCheck={false}
      />
    </div>
  );
}

/* ================= settings ================= */

function SettingsApp({ wall, setWall, theme, setTheme, uptime }: {
  wall: number; setWall: (i: number) => void;
  theme: 'light' | 'dark'; setTheme: (t: 'light' | 'dark') => void; uptime: number;
}) {
  const [pane, setPane] = useState<'look' | 'about'>('look');
  const mm = String(Math.floor(uptime / 60)).padStart(2, '0');
  const ss = String(uptime % 60).padStart(2, '0');
  return (
    <div className="setsapp">
      <div className="nav">
        <button className={pane === 'look' ? 'on' : ''} onClick={() => setPane('look')}>✦ Personalisation</button>
        <button className={pane === 'about' ? 'on' : ''} onClick={() => setPane('about')}>ⓘ About</button>
      </div>
      <div className="pane">
        {pane === 'look' ? (
          <>
            <h3>Personalisation</h3>
            <h4>Wallpaper</h4>
            <div className="wgrid">
              {WALLPAPERS.map((w, i) => (
                <div key={w.name} className={'wthumb' + (i === wall ? ' on' : '')} style={{ background: w.bg }} onClick={() => setWall(i)}>
                  <small>{w.name}</small>
                </div>
              ))}
            </div>
            <h4>System Theme</h4>
            <div className="themebtns">
              <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} title="Whitish blurs behind the start menu and dock">
                <span className="tswatch light" />Light
              </button>
              <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} title="Darkish blurs behind the start menu and dock">
                <span className="tswatch dark" />Dark
              </button>
            </div>
            <h4>Accent</h4>
            <div style={{ fontSize: 13, color: '#9aa5b8' }}>Pink & Guava Green (default). Dark mode ships when the fruit ripens.</div>
          </>
        ) : (
          <>
            <h3>About</h3>
            <div className="about">
              <div className="heroline">
                <GuavaLogo size={52} />
                <div>
                  <b>GuavaOS</b>
                  <small>Fruit-based computing, in a browser tab.</small>
                </div>
              </div>
              <div className="row"><span>Version</span><span>0.2.0 "Ripened"</span></div>
              <div className="row"><span>Kernel</span><span>Next.js 14 (static export)</span></div>
              <div className="row"><span>Shell</span><span>React 18</span></div>
              <div className="row"><span>Renderer</span><span>Your browser</span></div>
              <div className="row"><span>Memory</span><span>As much as your tab allows</span></div>
              <div className="row"><span>Session uptime</span><span>{mm}:{ss}</span></div>
              <div className="row"><span>Source</span><a href="https://github.com/deftercobra/GuavaOS" target="_blank" rel="noreferrer">github.com/deftercobra/GuavaOS</a></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ================= snake ================= */

const N = 17;
function SnakeApp() {
  const [snake, setSnake] = useState<number[]>([72, 71, 70]);
  const [food, setFood] = useState(120);
  const [dead, setDead] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [paused, setPaused] = useState(false);
  const dir = useRef(1);
  const nextDir = useRef(1);
  const foodRef = useRef(food);
  foodRef.current = food;

  const reset = () => {
    setSnake([72, 71, 70]); setFood(120); setScore(0);
    dir.current = 1; nextDir.current = 1; setDead(false); setPaused(false);
  };
  const spawn = (body: number[]) => {
    let f: number;
    do { f = Math.floor(Math.random() * N * N); } while (body.includes(f));
    setFood(f);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const d = dir.current;
      const nd = e.key === 'ArrowUp' || e.key === 'w' ? -N : e.key === 'ArrowDown' || e.key === 's' ? N : e.key === 'ArrowLeft' || e.key === 'a' ? -1 : e.key === 'ArrowRight' || e.key === 'd' ? 1 : d;
      if (nd !== -d) nextDir.current = nd;
      if (e.key.startsWith('Arrow')) e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  useEffect(() => {
    if (dead || paused) return;
    const t = setInterval(() => {
      setSnake((s) => {
        dir.current = nextDir.current;
        const head = s[0];
        const col = head % N;
        const nh = head + dir.current;
        if (nh < 0 || nh >= N * N || (dir.current === 1 && col === N - 1) || (dir.current === -1 && col === 0) || s.includes(nh)) {
          setDead(true);
          setBest((b) => Math.max(b, score));
          return s;
        }
        const grew = nh === foodRef.current;
        const ns = [nh, ...s];
        if (grew) { setScore((x) => x + 1); spawn(ns); } else ns.pop();
        return ns;
      });
    }, 130);
    return () => clearInterval(t);
  }, [dead, paused, score]);

  return (
    <div className="snakeapp">
      <div className="hud">
        <span>Score <b>{score}</b></span>
        <span>Best <b>{best}</b></span>
        <span className="sp" />
        <button onClick={() => setPaused((p) => !p)}>{paused ? 'Resume' : 'Pause'}</button>
        <button onClick={reset}>Restart</button>
      </div>
      <div className="snakegrid">
        {Array.from({ length: N * N }, (_, k) => (
          <i key={k} className={snake[0] === k ? 'h' : snake.includes(k) ? 's' : food === k ? 'f' : ''} />
        ))}
      </div>
      {dead && <div className="over">Game over — press Restart for another round</div>}
      <div className="keys">Arrow keys or WASD · eat the pink guavas</div>
    </div>
  );
}

/* ================= paint ================= */

const PAINT_COLORS = ['#222', '#e0567a', '#ff5d8f', '#6abf4b', '#4d8cff', '#ffb84d', '#b04dff', '#fff'];

function PaintApp() {
  const cv = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState(PAINT_COLORS[1]);
  const [size, setSize] = useState(4);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = cv.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true; last.current = pos(e);
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = cv.current!.getContext('2d')!;
    const p = pos(e);
    ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(last.current!.x, last.current!.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
  };
  const end = () => { drawing.current = false; last.current = null; };
  const clear = () => {
    const c = cv.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
  };
  return (
    <div className="paintapp">
      <div className="tools">
        {PAINT_COLORS.map((c) => (
          <div key={c} className={'sw' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} title={c} />
        ))}
        <label>Size <input type="range" min={1} max={30} value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        <button onClick={clear}>Clear</button>
      </div>
      <canvas ref={cv} width={900} height={520} onPointerDown={start} onPointerMove={move} onPointerUp={end} />
    </div>
  );
}

/* ================= app content switch ================= */

function AppBody({ w, openFile, closeWin, fs, updateFs, wall, setWall, theme, setTheme, uptime }: {
  w: Win; openFile: (id: string) => void; closeWin: (id: number) => void;
  fs: FsNode[]; updateFs: (fn: (n: FsNode[]) => FsNode[]) => void;
  wall: number; setWall: (i: number) => void;
  theme: 'light' | 'dark'; setTheme: (t: 'light' | 'dark') => void; uptime: number;
}) {
  switch (w.app) {
    case 'chrome': return <Browser />;
    case 'terminal': return <Terminal onExit={() => closeWin(w.id)} fs={fs} updateFs={updateFs} />;
    case 'files': return <FilesApp onOpenFile={openFile} fs={fs} updateFs={updateFs} />;
    case 'calc': return <CalcApp />;
    case 'notes': return <NotepadApp key={w.extra ?? 'blank'} fileId={w.extra} fs={fs} updateFs={updateFs} />;
    case 'sets': return <SettingsApp wall={wall} setWall={setWall} theme={theme} setTheme={setTheme} uptime={uptime} />;
    case 'snake': return <SnakeApp />;
    case 'paint': return <PaintApp />;
  }
}

/* ================= desktop ================= */

const DOCK: (AppId | 'sep')[] = ['chrome', 'sep', 'terminal', 'files', 'notes', 'calc', 'sep', 'paint', 'snake', 'sets'];

const PIN_PAGES: AppId[][] = [
  ['chrome', 'terminal', 'files', 'notes'],
  ['calc', 'paint', 'snake', 'sets'],
];

const RECENT: [string, number][] = [
  ['f-readme', 2],
  ['f-todo', 5],
  ['f-notes', 12],
];

export default function Desktop() {
  const [phase, setPhase] = useState<'boot' | 'lock' | 'desktop'>('boot');
  const [off, setOff] = useState<null | 'sleep' | 'off'>(null);
  const [wins, setWins] = useState<Win[]>([]);
  const [startOpen, setStartOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selIcon, setSelIcon] = useState<AppId | null>(null);
  const [pinPage, setPinPage] = useState(0);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [wall, setWall] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [appsOpen, setAppsOpen] = useState(false);
  const [fs, setFs] = useState<FsNode[]>(() => loadFs());
  const updateFs = (fn: (n: FsNode[]) => FsNode[]) =>
    setFs((prev) => { const next = fn(prev); saveFs(next); return next; });
  const [time, setTime] = useState(new Date());
  const [bootedAt] = useState(() => Date.now());
  const [uptime, setUptime] = useState(0);
  const zTop = useRef(10);
  const nextId = useRef(1);
  const drag = useRef<{ id: number; dx: number; dy: number; snap: boolean } | null>(null);
  const sizing = useRef<{ id: number; sx: number; sy: number; w: number; h: number } | null>(null);
  const [snapHint, setSnapHint] = useState(false);

  /* boot sequence */
  useEffect(() => {
    if (phase !== 'boot') return;
    const t = setTimeout(() => setPhase('lock'), 2600);
    return () => clearTimeout(t);
  }, [phase]);

  /* clock + uptime */
  useEffect(() => {
    const t = setInterval(() => { setTime(new Date()); setUptime(Math.floor((Date.now() - bootedAt) / 1000)); }, 1000);
    return () => clearInterval(t);
  }, [bootedAt]);

  /* unlock on any key */
  useEffect(() => {
    if (phase !== 'lock') return;
    const k = () => setPhase('desktop');
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [phase]);

  /* drag + resize */
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (d) {
        const x = e.clientX - d.dx;
        const y = Math.max(0, e.clientY - d.dy);
        const snap = e.clientY <= 8;
        if (snap !== d.snap) { d.snap = snap; setSnapHint(snap); }
        setWins((ws) => ws.map((w) => (w.id === d.id ? { ...w, x, y } : w)));
      }
      const s = sizing.current;
      if (s) {
        const win = wins.find((w) => w.id === s.id);
        if (win) {
          const app = APPS[win.app];
          const w = Math.max(app.minW, Math.min(window.innerWidth - win.x - 8, s.w + e.clientX - s.sx));
          const h = Math.max(app.minH, Math.min(window.innerHeight - win.y - 8, s.h + e.clientY - s.sy));
          setWins((ws) => ws.map((it) => (it.id === s.id ? { ...it, w, h } : it)));
        }
      }
    };
    const up = () => {
      if (drag.current?.snap) {
        const id = drag.current.id;
        setWins((ws) => ws.map((w) => (w.id === id ? { ...w, max: true } : w)));
      }
      drag.current = null; sizing.current = null; setSnapHint(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [wins]);

  const focus = (id: number) => setWins((ws) => ws.map((w) => (w.id === id ? { ...w, z: ++zTop.current, min: false } : w)));
  const patch = (id: number, p: Partial<Win>) => setWins((ws) => ws.map((w) => (w.id === id ? { ...w, ...p } : w)));
  const close = (id: number) => setWins((ws) => ws.filter((w) => w.id !== id));

  const openApp = (app: AppId, extra?: string) => {
    setStartOpen(false); setCtx(null); setSelIcon(null);
    const existing = wins.find((w) => w.app === app);
    if (existing) {
      if (extra !== undefined) patch(existing.id, { extra });
      const top = Math.max(...wins.map((w) => w.z));
      if (!existing.min && existing.z === top) setWins((ws) => ws.map((w) => (w.id === existing.id ? { ...w, min: true } : w)));
      else focus(existing.id);
      return;
    }
    const a = APPS[app];
    const n = wins.length;
    const w = Math.min(a.w, window.innerWidth - 40);
    const h = Math.min(a.h, window.innerHeight - 140);
    setWins((ws) => [...ws, {
      id: nextId.current++, app,
      x: Math.max(8, Math.min((window.innerWidth - w) / 2 + (n % 5) * 26 - 40, window.innerWidth - w - 12)),
      y: Math.max(16, 34 + (n % 5) * 24),
      w, h, z: ++zTop.current, min: false, max: false, extra,
    }]);
  };
  const openFile = (id: string) => {
    const f = fs.find((n) => n.id === id);
    if (f && (f.kind === 'doc' || f.kind === 'code')) openApp('notes', id);
    else openApp('files');
  };

  const toggleFromDock = (app: AppId) => {
    const w = wins.find((x) => x.app === app);
    if (!w) return openApp(app);
    if (w.min) return focus(w.id);
    const top = Math.max(...wins.map((x) => x.z));
    if (w.z === top) patch(w.id, { min: true });
    else focus(w.id);
  };

  const closeAllForApp = (app: AppId) => setWins((ws) => ws.filter((w) => w.app !== app));

  const DESK_ICONS: AppId[] = ['chrome', 'terminal', 'files', 'notes', 'calc', 'paint', 'snake', 'sets'];
  const lockWall = { background: WALLPAPERS[wall].bg };

  /* ---------- boot / lock / off screens ---------- */
  if (phase === 'boot') {
    return (
      <div className="boot">
        <GuavaLogo size={92} />
        <h1><b>Guava</b>OS</h1>
        <div className="loadbar"><i /></div>
        <small>ripening the fruit…</small>
      </div>
    );
  }

  if (phase === 'lock') {
    return (
      <div className="lock" style={lockWall} onClick={() => setPhase('desktop')}>
        <div className="ltime">{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <div className="ldate">{time.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="lavatar"><svg width="40" height="40" viewBox="0 0 24 24" fill="rgba(255,255,255,.85)"><circle cx="12" cy="8" r="4.5" /><path d="M3 22c0-5 4-8 9-8s9 3 9 8z" /></svg></div>
        <div className="luser">guest</div>
        <div className="lhint">Click anywhere or press any key to sign in</div>
      </div>
    );
  }

  const powerOverlay = off ? (
    <div className="off" onClick={() => setOff(null)}>
      <span>{off === 'off' ? 'Powered off. Click anywhere to power on' : 'Sleeping. Click anywhere to wake'}</span>
    </div>
  ) : null;

  if (off) return <>{powerOverlay}<div className="desktop" /> </>;

  /* ---------- desktop ---------- */
  const filtered = (Object.keys(APPS) as AppId[]).filter((a) => APPS[a].name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div
      className={'desktop theme-' + theme}
      onPointerDown={(e) => {
        const t = e.target as HTMLElement;
        if (!t.closest('.start, .dock, .ctx, .appsmenu')) { setStartOpen(false); setAppsOpen(false); setCtx(null); setSelIcon(null); }
      }}
      onContextMenu={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest('.window, .dock, .start, .tray, .widget')) return;
        e.preventDefault();
        setCtx({ x: Math.min(e.clientX, window.innerWidth - 230), y: Math.min(e.clientY, window.innerHeight - 260) });
      }}
    >
      <div className="wallpaper" style={{ background: WALLPAPERS[wall].bg }} />

      {/* desktop icons */}
      <div className="desk-icons">
        {DESK_ICONS.map((app) => (
          <div
            key={app}
            className={'desk-icon' + (selIcon === app ? ' sel' : '')}
            onClick={() => setSelIcon(app)}
            onDoubleClick={() => openApp(app)}
            title={APPS[app].name}
          >
            <AppIcon app={app} size={46} />
            <span>{APPS[app].name}</span>
          </div>
        ))}
      </div>

      {/* snap hint */}
      {snapHint && <div className="snapbar" />}

      {/* windows */}
      {wins.map((w) => (
        <div
          key={w.id}
          className={'window opening' + (w.max ? ' max' : '') + (w.min ? ' min' : '')}
          style={w.max ? { zIndex: w.z } : { left: w.x, top: w.y, width: w.w, height: w.h, zIndex: w.z }}
          onPointerDown={() => focus(w.id)}
        >
          <div
            className="titlebar"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button') || w.max) return;
              drag.current = { id: w.id, dx: e.clientX - w.x, dy: e.clientY - w.y, snap: false };
            }}
            onDoubleClick={() => patch(w.id, { max: !w.max })}
          >
            <AppIcon app={w.app} size={18} />
            <span className="title">{APPS[w.app].name}{w.app === 'notes' && w.extra ? ' — ' + (fs.find((n) => n.id === w.extra)?.name ?? 'untitled') : ''}</span>
            <div className="ctrls">
              <button onClick={() => patch(w.id, { min: true })}>—</button>
              <button onClick={() => patch(w.id, { max: !w.max })}>{w.max ? '❐' : '☐'}</button>
              <button className="x" onClick={() => close(w.id)}>✕</button>
            </div>
          </div>
          <AppBody w={w} openFile={openFile} closeWin={close} fs={fs} updateFs={updateFs} wall={wall} setWall={setWall} theme={theme} setTheme={setTheme} uptime={uptime} />
          {!w.max && (
            <div
              className="resize-h"
              onPointerDown={(e) => {
                e.stopPropagation();
                sizing.current = { id: w.id, sx: e.clientX, sy: e.clientY, w: w.w, h: w.h };
              }}
            />
          )}
        </div>
      ))}

      {/* start menu (classic two-panel) */}
      {startOpen && (
        <div className="start glass">
          <div className="start-left">
            <div className="sec">RECENT</div>
            <div className="recent">
              {RECENT.map(([id, d]) => (
                <button key={id} onClick={() => openFile(id)}><b>{fs.find((n) => n.id === id)?.name ?? id}</b><small>{d} D AGO</small></button>
              ))}
            </div>
            <hr />
            <div className="sec">PINNED</div>
            <div className="pinned">
              <div className="pins">
                {PIN_PAGES[pinPage].map((a) => (
                  <button key={a} onClick={() => openApp(a)} title={APPS[a].name}>
                    <AppIcon app={a} size={44} />
                  </button>
                ))}
              </div>
              <button className="next" onClick={() => setPinPage((p) => (p + 1) % PIN_PAGES.length)} title="Next">›</button>
            </div>
            <div className="dots">
              {PIN_PAGES.map((_, k) => <i key={k} className={k === pinPage ? 'on' : ''} />)}
            </div>
            <hr />
            <div className="start-foot">
              <div className="pwr">
                <button onClick={() => { setStartOpen(false); setPhase('lock'); }} title="Lock">⚿</button>
                <button onClick={() => { setStartOpen(false); setOff('sleep'); }} title="Sleep">☾</button>
                <button onClick={() => location.reload()} title="Restart">↻</button>
                <button onClick={() => { setStartOpen(false); setOff('off'); }} title="Shut down">⏻</button>
              </div>
              <button className="usr" title="Account">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.5" /><path d="M3 22c0-5 4-8 9-8s9 3 9 8z" /></svg>
              </button>
            </div>
          </div>
          <div className="vline" />
          <div className="start-right">
            <div className="allhead">
              <span className="sec">ALL APPS</span>
              <input
                className="start-search"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && filtered.length) { openApp(filtered[0]); setQuery(''); } }}
                spellCheck={false}
              />
            </div>
            <div className="applist">
              {(Object.keys(APPS) as AppId[])
                .filter((a) => a.toLowerCase().includes(query.trim().toLowerCase()) || APPS[a].name.toLowerCase().includes(query.trim().toLowerCase()))
                .map((a) => (
                  <button key={a} onClick={() => { openApp(a); setQuery(''); }}>
                    <AppIcon app={a} size={26} /><span>{APPS[a].name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* context menu */}
      {ctx && (
        <div className="ctx glass" style={{ left: ctx.x, top: ctx.y }} onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => { setCtx(null); openApp('terminal'); }}><span className="cico">&gt;_</span>Open Terminal</button>
          <button onClick={() => { setCtx(null); openApp('files'); }}><span className="cico">▤</span>Open Files</button>
          <button onClick={() => { setCtx(null); setWall((wall + 1) % WALLPAPERS.length); }}><span className="cico">✦</span>Change wallpaper</button>
          <button onClick={() => { setCtx(null); openApp('sets'); }}><span className="cico">⚙</span>Personalise</button>
          <hr />
          <button onClick={() => { setCtx(null); wins.forEach((w) => closeAllForApp(w.app)); setCtx(null); }}><span className="cico">✕</span>Close all windows</button>
        </div>
      )}

      {/* all-apps menu (hamburger) */}
      {appsOpen && (
        <div className="appsmenu glass" onPointerDown={(e) => e.stopPropagation()}>
          {(Object.keys(APPS) as AppId[]).map((a) => (
            <button key={a} onClick={() => { openApp(a); setAppsOpen(false); }} title={APPS[a].name}>
              <AppIcon app={a} size={24} /><span>{APPS[a].name}</span>
            </button>
          ))}
        </div>
      )}

      {/* weather widget */}
      <div className="widget">
        <span className="sun">⛅</span>
        <div className="wcol">
          <b>32 ℃</b>
          <small>Partly cloudy · Guava City</small>
        </div>
      </div>

      {/* dock */}
      <div className="dock glass">
        <button className="dock-start" onClick={() => { setStartOpen((s) => !s); setAppsOpen(false); }} title="Start">
          <div className="winlogo"><i /><i /><i /><i /></div>
        </button>
        <button onClick={() => { setStartOpen(true); setAppsOpen(false); }} title="Search"><div className="ring" /></button>
        <button onClick={() => { setAppsOpen((a) => !a); setStartOpen(false); }} title="Menu">
          <div className="burger"><i /><i /><i /></div>
        </button>
        <div className="sep" />
        {DOCK.map((d, k) =>
          d === 'sep' ? <div key={k} className="sep" /> : (
            <button
              key={d}
              className={wins.some((w) => w.app === d) ? 'running' : ''}
              onClick={() => toggleFromDock(d)}
              title={APPS[d].name}
            >
              <AppIcon app={d} size={34} />
            </button>
          ),
        )}
      </div>

      {/* tray */}
      <div className="tray">
        <span className="chip" title="Date">{time.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
        <span className="chip"><b>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</b></span>
        <span className="chip up" onClick={() => openApp('sets')} title="Settings">⚙</span>
      </div>

      {powerOverlay}
    </div>
  );
}
