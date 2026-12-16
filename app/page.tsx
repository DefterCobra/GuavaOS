'use client';
import { useEffect, useRef, useState } from 'react';

type Win = { id: number; app: 'chrome'; x: number; y: number; w: number; h: number; z: number; min: boolean; max: boolean };

const HOME = 'https://en.wikipedia.org/wiki/Special:Random';
const toUrl = (q: string) => {
  const s = q.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(s)) return 'https://' + s;
  return 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(s);
};

function ChromeIcon({ size = 40 }: { size?: number }) {
  return (
    <div className="chrome-icon" style={{ width: size, height: size }}>
      <div className="chrome-core" />
    </div>
  );
}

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

export default function Desktop() {
  const [wins, setWins] = useState<Win[]>([]);
  const [startOpen, setStartOpen] = useState(false);
  const [pinPage, setPinPage] = useState(0);
  const [query, setQuery] = useState('');
  const [off, setOff] = useState<null | 'sleep' | 'off'>(null);
  const [time, setTime] = useState('');
  const zTop = useRef(10);
  const nextId = useRef(1);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    tick();
    const t = setInterval(tick, 10000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      setWins((ws) => ws.map((w) => (w.id === d.id ? { ...w, x: e.clientX - d.dx, y: Math.max(0, e.clientY - d.dy) } : w)));
    };
    const up = () => (drag.current = null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const focus = (id: number) => setWins((ws) => ws.map((w) => (w.id === id ? { ...w, z: ++zTop.current, min: false } : w)));
  const openChrome = () => {
    setStartOpen(false);
    const existing = wins[0];
    if (existing) {
      // taskbar behavior: minimized -> restore, else minimize if on top
      const top = Math.max(...wins.map((w) => w.z));
      if (!existing.min && existing.z === top) setWins((ws) => ws.map((w) => ({ ...w, min: true })));
      else focus(existing.id);
      return;
    }
    const w = Math.min(900, window.innerWidth - 40), h = Math.min(560, window.innerHeight - 140);
    setWins([{ id: nextId.current++, app: 'chrome', x: (window.innerWidth - w) / 2, y: 30, w, h, z: ++zTop.current, min: false, max: false }]);
  };
  const patch = (id: number, p: Partial<Win>) => setWins((ws) => ws.map((w) => (w.id === id ? { ...w, ...p } : w)));
  const close = (id: number) => setWins((ws) => ws.filter((w) => w.id !== id));

  const noop = () => setStartOpen(false);

  return (
    <div className="desktop" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.start, .dock-start')) setStartOpen(false); }}>
      <div className="wallpaper" />

      <div className="desk-icon" onDoubleClick={openChrome} onClick={() => {}}>
        <ChromeIcon size={52} />
        <span>Google Chrome</span>
      </div>

      {wins.map((w) => (
        <div
          key={w.id}
          className={'window' + (w.max ? ' max' : '') + (w.min ? ' min' : '')}
          style={w.max ? { zIndex: w.z } : { left: w.x, top: w.y, width: w.w, height: w.h, zIndex: w.z }}
          onPointerDown={() => focus(w.id)}
        >
          <div
            className="titlebar"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button') || w.max) return;
              drag.current = { id: w.id, dx: e.clientX - w.x, dy: e.clientY - w.y };
            }}
            onDoubleClick={() => patch(w.id, { max: !w.max })}
          >
            <ChromeIcon size={16} />
            <span className="title">Google Chrome</span>
            <div className="ctrls">
              <button onClick={() => patch(w.id, { min: true })}>—</button>
              <button onClick={() => patch(w.id, { max: !w.max })}>{w.max ? '❐' : '☐'}</button>
              <button className="x" onClick={() => close(w.id)}>✕</button>
            </div>
          </div>
          <Browser />
        </div>
      ))}

      {startOpen && (
        <div className="start glass">
          <div className="start-left">
            <div className="sec">RECENT</div>
            <div className="recent">
              <button onClick={noop}><b>numpy.py</b><small>12 D AGO</small></button>
              <button onClick={noop}><b>calc.cpp</b><small>15 D AGO</small></button>
            </div>
            <hr />
            <div className="sec">PINNED</div>
            <div className="pinned">
              <div className="pins">
                {pinPage === 0 ? (
                  <>
                    <button onClick={openChrome} title="Chrome"><ChromeIcon size={46} /></button>
                    <button onClick={noop} title="Phone"><span className="phone">✆</span></button>
                    <button onClick={noop} title="YouTube"><span className="yt"><i /></span></button>
                  </>
                ) : (
                  <>
                    <button onClick={noop} title="Files"><div className="ico folder big" /></button>
                    <button onClick={noop} title="Store"><div className="ico store big" /></button>
                    <button onClick={noop} title="Recycle Bin"><div className="ico bin big" /></button>
                  </>
                )}
              </div>
              <button className="next" onClick={() => setPinPage((p) => 1 - p)} title="Next">›</button>
            </div>
            <div className="dots"><i className={pinPage === 0 ? 'on' : ''} /><i className={pinPage === 1 ? 'on' : ''} /></div>
            <hr />
            <div className="start-foot">
              <div className="pwr">
                <button onClick={() => { setStartOpen(false); setOff('off'); }} title="Shut down">⏻</button>
                <button onClick={() => { setStartOpen(false); setOff('sleep'); }} title="Sleep">☾</button>
                <button onClick={() => location.reload()} title="Restart">↻</button>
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
              <input className="start-search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="applist">
              {[
                { n: 'Chrome', i: <ChromeIcon size={26} />, f: openChrome },
                { n: 'Files', i: <div className="ico folder sm" />, f: noop },
                { n: 'Store', i: <div className="ico store sm" />, f: noop },
                { n: 'Recycle Bin', i: <div className="ico bin sm" />, f: noop },
              ]
                .filter((a) => a.n.toLowerCase().includes(query.trim().toLowerCase()))
                .map((a) => (
                  <button key={a.n} onClick={a.f}>{a.i}<span>{a.n}</span></button>
                ))}
            </div>
          </div>
        </div>
      )}

      {off && (
        <div className="off" onClick={() => setOff(null)} onKeyDown={() => setOff(null)}>
          <span>{off === 'off' ? 'Powered off. Click to power on' : 'Sleeping. Click to wake'}</span>
        </div>
      )}

      <div className="widget">
        <span className="sun">⛅</span><b>32 ℃</b>
      </div>

      <div className="dock glass">
        <button className="dock-start" onClick={() => setStartOpen((s) => !s)} title="Start">
          <div className="winlogo"><i /><i /><i /><i /></div>
        </button>
        <button onClick={noop} title="Search"><div className="ring" /></button>
        <button onClick={noop} title="Menu"><div className="burger"><i /><i /><i /></div></button>
        <button className={'app' + (wins.length ? ' running' : '')} onClick={openChrome} title="Chrome"><ChromeIcon size={34} /></button>
        <button onClick={noop} title="Files"><div className="ico folder" /></button>
        <button onClick={noop} title="Store"><div className="ico store" /></button>
        <button onClick={noop} title="Recycle Bin"><div className="ico bin" /></button>
      </div>

      <div className="tray">
        <span>⌃</span><b>{time}</b><span>⚙</span>
      </div>
    </div>
  );
}
