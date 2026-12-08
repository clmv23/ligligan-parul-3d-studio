import { useState } from 'react';
import { useStudio, type Tab } from '../state/store';
import { Icon } from './controls';

export const TABS: { id: Tab; label: string; icon: Parameters<typeof Icon>[0]['name']; mobileLabel?: string }[] = [
  { id: 'build', label: 'Build', icon: 'build' },
  { id: 'design', label: 'Design', icon: 'palette' },
  { id: 'lights', label: 'Lights', icon: 'bulb' },
  { id: 'animate', label: 'Animate', icon: 'play', mobileLabel: 'Show' },
  { id: 'preview', label: 'Preview', icon: 'eye' },
];

export function Logo() {
  return (
    <svg className="logo" width="44" height="44" viewBox="0 0 64 64" aria-hidden focusable="false">
      <defs>
        <radialGradient id="lg" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="1" stopColor="#ffb02e" />
        </radialGradient>
      </defs>
      {Array.from({ length: 12 }, (_, i) => (
        <polygon key={i} points="32,4 36,18 28,18" fill={['#ff3cba', '#17daff', '#ffbb36'][i % 3]} transform={`rotate(${i * 30} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="15" fill="#2a1660" stroke="#b677ff" strokeWidth="2" />
      <polygon points="32,19 35.5,28 45,28 37.5,34 40,43 32,37.5 24,43 26.5,34 19,28 28.5,28" fill="url(#lg)" />
    </svg>
  );
}

export function TopBar() {
  const tab = useStudio((s) => s.tab);
  const set = useStudio((s) => s.set);
  const [menu, setMenu] = useState(false);
  const open = (m: 'gallery' | 'help' | 'tutorial' | 'settings') => {
    set('modal', m);
    setMenu(false);
  };
  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <div>
          <h1>
            Ligligan Parul <span className="gold">3D Studio</span>
          </h1>
          <p className="subtitle">Giant lantern creator · inspired by San Fernando, Pampanga</p>
        </div>
      </div>
      <nav className="tabs" aria-label="Studio modes">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`tab ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => set('tab', t.id)} data-testid={`tab-${t.id}`}>
            <Icon name={t.icon} size={20} />
            <span className="tab-label">{t.label}</span>
            {t.mobileLabel && <span className="tab-label-mobile">{t.mobileLabel}</span>}
          </button>
        ))}
      </nav>
      <div className="top-actions">
        <button type="button" className="btn ghost" onClick={() => open('gallery')} data-testid="open-gallery">
          <Icon name="folder" /> <span className="hide-sm">Projects</span>
        </button>
        <button type="button" className="btn ghost" onClick={() => open('tutorial')} data-testid="open-tutorial">
          <Icon name="star" /> <span className="hide-sm">First Parol</span>
        </button>
        <button type="button" className="icon-btn round" aria-label="Help and shortcuts" title="Help and shortcuts" onClick={() => open('help')}>
          <Icon name="help" />
        </button>
        <button type="button" className="icon-btn round" aria-label="Settings" title="Settings" onClick={() => open('settings')} data-testid="open-settings">
          <Icon name="gear" />
        </button>
      </div>
      <button type="button" className="icon-btn round menu-btn" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)} data-testid="menu-btn">
        <Icon name="menu" />
      </button>
      {menu && (
        <div className="mobile-menu" role="menu">
          <button role="menuitem" type="button" onClick={() => open('gallery')}>
            <Icon name="folder" /> Projects
          </button>
          <button role="menuitem" type="button" onClick={() => open('tutorial')}>
            <Icon name="star" /> First Parol tutorial
          </button>
          <button role="menuitem" type="button" onClick={() => open('help')}>
            <Icon name="help" /> Help & shortcuts
          </button>
          <button role="menuitem" type="button" onClick={() => open('settings')}>
            <Icon name="gear" /> Settings
          </button>
          <button role="menuitem" type="button" onClick={() => (set('tab', 'preview'), setMenu(false))}>
            <Icon name="eye" /> Preview & export
          </button>
          <p className="menu-credit">Made by <strong>CLMV</strong></p>
        </div>
      )}
    </header>
  );
}
