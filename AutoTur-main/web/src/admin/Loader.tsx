// Loading panel admin (sama perannya dengan LogoLoader di Rutusmaps): logo Ototechpedia berputar di dalam cincin oranye.
// CSS ikut di komponen (tag <style>, diizinkan CSP admin 'unsafe-inline'). Menghormati prefers-reduced-motion.
const CSS = `
.rl{display:grid;place-items:center;gap:14px;color:#011640;padding:28px 12px;text-align:center}
.rl.full{min-height:70vh}.rl.screen{position:fixed;inset:0;min-height:100vh;background:#F3F6FB;z-index:50}
.rl-stage{position:relative;width:var(--s,96px);aspect-ratio:379/320;perspective:600px}
.rl-glow{position:absolute;inset:-70%;border-radius:50%;background:conic-gradient(from 0deg,rgba(255,138,0,0),rgba(255,138,0,.5),rgba(11,42,102,.35),rgba(255,138,0,0) 70%);filter:blur(22px);animation:rl-orbit 2.4s linear infinite;opacity:.8;-webkit-mask:radial-gradient(circle,#000 25%,transparent 68%);mask:radial-gradient(circle,#000 25%,transparent 68%)}
.rl-ring{position:absolute;inset:-34%;border-radius:50%;border:2px solid transparent;border-top-color:#FF8A00;border-right-color:rgba(255,138,0,.5);animation:rl-orbit 1.3s cubic-bezier(.6,.1,.4,.9) infinite}
.rl-ring.b{inset:-52%;border-top-color:transparent;border-bottom-color:rgba(11,42,102,.4);border-left-color:rgba(255,138,0,.35);animation-duration:2.1s;animation-direction:reverse}
.rl-mark{position:relative;width:100%;height:100%;display:block;object-fit:contain;transform-style:preserve-3d;animation:rl-spin 2.4s cubic-bezier(.65,0,.35,1) infinite;filter:drop-shadow(0 8px 14px rgba(255,138,0,.3))}
.rl-txt{font:500 13px/1 var(--body,Inter,system-ui,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#5A6478;display:flex;gap:2px;align-items:center}
.rl-txt i{font-style:normal;animation:rl-dot 1.2s infinite both}.rl-txt i:nth-of-type(2){animation-delay:.2s}.rl-txt i:nth-of-type(3){animation-delay:.4s}
@keyframes rl-spin{0%{transform:rotateY(0)}55%{transform:rotateY(360deg)}100%{transform:rotateY(720deg)}}
@keyframes rl-orbit{to{transform:rotate(360deg)}}
@keyframes rl-dot{0%,80%,100%{opacity:.2;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){.rl-glow,.rl-ring,.rl-mark{animation:none}.rl-mark{animation:rl-calm 1.6s ease-in-out infinite}@keyframes rl-calm{50%{opacity:.45}}}
`;

export function LogoLoader({ label = 'Memuat', size = 96, mode = 'inline' }: { label?: string; size?: number; mode?: 'inline' | 'full' | 'screen' }) {
  return (
    <div className={'rl' + (mode === 'inline' ? '' : ' ' + mode)} role="status" aria-live="polite" aria-label={label + '…'}>
      <style>{CSS}</style>
      <div className="rl-stage" style={{ ['--s' as string]: size + 'px' }}>
        <span className="rl-glow" aria-hidden="true" /><span className="rl-ring" aria-hidden="true" /><span className="rl-ring b" aria-hidden="true" />
        <img className="rl-mark" src="/logo-mark.png" alt="" width="379" height="320" />
      </div>
      <div className="rl-txt" aria-hidden="true">{label}<i>.</i><i>.</i><i>.</i></div>
    </div>
  );
}
