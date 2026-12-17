'use client';
import { useEffect, useRef, useState } from 'react';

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

/* fake filesystem */
type FileKind = 'doc' | 'code' | 'img' | 'audio';
const FILES: Record<string, { name: string; kind: FileKind; size: string; content?: string }[]> = {
  Desktop: [
    { name: 'readme.txt', kind: 'doc', size: '2 KB', content: 'Welcome to GuavaOS!\n\nThis is a little desktop that lives entirely in your browser tab.\n\nThings to try:\n  - Drag windows by their titlebar (drag one to the very top to maximize)\n  - Resize from the bottom-right corner\n  - Open the Terminal and type "help" or "neofetch"\n  - Right-click the desktop\n  - Change the wallpaper in Settings > Personalisation\n  - Play a round of Guava Snake\n\nHave fun!\n- GuavaOS' },
    { name: 'guava-os.png', kind: 'img', size: '1.2 MB' },
  ],
  Documents: [
    { name: 'todo.txt', kind: 'doc', size: '1 KB', content: '[x] boot without a kernel panic\n[x] make the terminal say nice things\n[x] ship a fruit-themed OS\n[ ] convince mom this is a real job\n[ ] add multiplayer snake\n[ ] world domination' },
    { name: 'numpy.py', kind: 'code', size: '3 KB', content: 'import numpy as np\n\n# stochastic guava ripeness model\ndef ripeness(days, sun=0.8):\n    r = 1 - np.exp(-sun * days / 6)\n    return np.round(r, 2)\n\nprint("ripe in", np.argmax(ripeness(np.arange(30)) == 1.0), "days")' },
    { name: 'calc.cpp', kind: 'code', size: '4 KB', content: '#include <iostream>\n\n// classic: does this leak?\nint main() {\n    int* guava = new int(42);\n    std::cout << "the answer is " << *guava << "\\n";\n    delete guava;  // of course not\n    return 0;\n}' },
    { name: 'notes.md', kind: 'doc', size: '1 KB', content: '# Meeting notes\n\n- The dock feels nice. Keep the bounce.\n- Terminal green: #6ee787\n- Someone asked if GuavaOS runs Doom.\n  Answer: it runs a browser. The browser runs Doom.' },
  ],
  Pictures: [
    { name: 'wallpaper-guava.png', kind: 'img', size: '2.4 MB' },
    { name: 'sunset.jpg', kind: 'img', size: '1.8 MB' },
    { name: 'logo.png', kind: 'img', size: '56 KB' },
    { name: 'cat-meme.png', kind: 'img', size: '900 KB' },
  ],
  Music: [
    { name: 'lofi-beats.mp3', kind: 'audio', size: '5.2 MB' },
    { name: 'synthwave-drive.mp3', kind: 'audio', size: '7.8 MB' },
    { name: 'fruit-salad.wav', kind: 'audio', size: '31 MB' },
  ],
};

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

function Terminal({ onExit }: { onExit: () => void }) {
  const [lines, setLines] = useState<{ t: string; c?: string }[]>([
    { t: 'GuavaOS Terminal [v0.2]', c: 'ok' },
    { t: "Type 'help' to see available commands.", c: 'dim' },
  ]);
  const [cwd, setCwd] = useState('~');
  const [cmd, setCmd] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [lines]);
  useEffect(() => { inRef.current?.focus(); }, []);

  const push = (...l: { t: string; c?: string }[]) => setLines((ls) => [...ls, ...l]);

  const run = (raw: string) => {
    const input = raw.trim();
    push({ t: `guest@guavaos:${cwd}$ ${raw}`, c: 'dim' });
    if (!input) return;
    const [c, ...args] = input.split(/\s+/);
    const a = args.join(' ');
    switch (c) {
      case 'help':
        push(
          { t: 'available commands:' },
          { t: '  help          this menu' },
          { t: '  neofetch      system info, very important' },
          { t: '  ls [dir]      list files' },
          { t: '  cd <dir>      change directory (~, Desktop, Documents...)' },
          { t: '  cat <file>    print a file' },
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
        if (a && !(a in FILES)) { push({ t: `ls: no such directory: ${a}`, c: 'err' }); break; }
        const list = a ? FILES[a] : cwd === '~' ? [] : FILES[cwd];
        if (cwd === '~' && !a) push({ t: Object.keys(FILES).join('   '), c: 'ok' });
        else if (list) push({ t: list.map((f) => f.name).join('   ') || '(empty)', c: 'ok' });
        break;
      }
      case 'cd': {
        if (!a || a === '~') { setCwd('~'); break; }
        if (!(a in FILES)) { push({ t: `cd: no such directory: ${a}`, c: 'err' }); break; }
        setCwd(a);
        break;
      }
      case 'cat': {
        const dir = cwd === '~' ? '' : cwd;
        const f = dir ? FILES[dir]?.find((x) => x.name === a) : undefined;
        if (!f) push({ t: `cat: ${a || 'missing operand'}: no such file in ${cwd}`, c: 'err' });
        else if (f.content === undefined) push({ t: `cat: ${a}: binary file (cat refuses)`, c: 'err' });
        else f.content.split('\n').forEach((l) => push({ t: l }));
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
        <span className="prompt">guest@guavaos:{cwd}$</span>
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

function FilesApp({ onOpenFile }: { onOpenFile: (name: string) => void }) {
  const [dir, setDir] = useState('Documents');
  const [sel, setSel] = useState<string | null>(null);
  const items = FILES[dir];
  const f = items.find((x) => x.name === sel);
  return (
    <div className="filesapp">
      <div className="side">
        {Object.keys(FILES).map((d) => (
          <button key={d} className={d === dir ? 'on' : ''} onClick={() => { setDir(d); setSel(null); }}>
            <span className="fico folder" />{d}
          </button>
        ))}
      </div>
      <div className="main">
        <div className="crumb">Home / {dir}</div>
        <div className="grid">
          {items.map((it) => (
            <button key={it.name} className="item" onClick={() => setSel(it.name)} onDoubleClick={() => onOpenFile(it.name)}>
              <span className={'fico big ' + (it.kind === 'img' || it.kind === 'audio' ? 'img' : it.kind === 'code' ? 'code' : 'doc')}>
                {it.kind === 'code' ? '</>' : ''}
              </span>
              {it.name}
            </button>
          ))}
          {items.length === 0 && <div style={{ gridColumn: '1/-1', color: '#889', fontSize: 13 }}>This folder is empty.</div>}
        </div>
        <div className="status">
          {f ? `${f.name} — ${f.size}${f.content !== undefined ? ' · double-click to edit in Notepad' : ''}` : `${items.length} item${items.length === 1 ? '' : 's'}`}
        </div>
      </div>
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

function NotepadApp({ file }: { file?: string }) {
  const dir = file && Object.keys(FILES).find((d) => FILES[d].some((x) => x.name === file));
  const f = dir && file ? FILES[dir].find((x) => x.name === file) : undefined;
  const [text, setText] = useState(f?.content ?? '');
  const [name] = useState(f?.name ?? 'untitled.txt');
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <div className="notesapp">
      <div className="bar">
        <b>{name}</b>
        {f ? <span style={{ color: '#889' }}>· from {dir}</span> : <span style={{ color: '#889' }}>· new</span>}
        <span className="sp" />
        <span>{text.split('\n').length} lines · {words} words</span>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Start typing…" spellCheck={false} />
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

function AppBody({ w, openFile, closeWin, wall, setWall, theme, setTheme, uptime }: {
  w: Win; openFile: (name: string) => void; closeWin: (id: number) => void;
  wall: number; setWall: (i: number) => void;
  theme: 'light' | 'dark'; setTheme: (t: 'light' | 'dark') => void; uptime: number;
}) {
  switch (w.app) {
    case 'chrome': return <Browser />;
    case 'terminal': return <Terminal onExit={() => closeWin(w.id)} />;
    case 'files': return <FilesApp onOpenFile={openFile} />;
    case 'calc': return <CalcApp />;
    case 'notes': return <NotepadApp file={w.extra} />;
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
  ['readme.txt', 2],
  ['todo.txt', 5],
  ['notes.md', 12],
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
  const openFile = (name: string) => {
    const f = Object.values(FILES).flat().find((x) => x.name === name);
    if (f && f.content !== undefined) openApp('notes', name);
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
            <span className="title">{APPS[w.app].name}{w.app === 'notes' && w.extra ? ' — ' + w.extra : ''}</span>
            <div className="ctrls">
              <button onClick={() => patch(w.id, { min: true })}>—</button>
              <button onClick={() => patch(w.id, { max: !w.max })}>{w.max ? '❐' : '☐'}</button>
              <button className="x" onClick={() => close(w.id)}>✕</button>
            </div>
          </div>
          <AppBody w={w} openFile={openFile} closeWin={close} wall={wall} setWall={setWall} theme={theme} setTheme={setTheme} uptime={uptime} />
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
              {RECENT.map(([f, d]) => (
                <button key={f} onClick={() => openFile(f)}><b>{f}</b><small>{d} D AGO</small></button>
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
        <span className="chip" title="Weather">⛅ 32°</span>
        <span className="chip" title="Date">{time.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
        <span className="chip"><b>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</b></span>
        <span className="chip up" onClick={() => openApp('sets')} title="Settings">⚙</span>
      </div>

      {powerOverlay}
    </div>
  );
}
