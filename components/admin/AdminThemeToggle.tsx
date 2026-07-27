'use client';

import { useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export function AdminThemeToggle({ initialTheme }: { initialTheme: 'dark' | 'light' }) {
  const [light, setLight] = useState(initialTheme === 'light');

  const toggle = () => {
    const next = !light;
    setLight(next);
    const shell = document.querySelector<HTMLElement>('.admin-shell');
    if (next) {
      shell?.classList.add('admin-light');
      document.cookie = 'admin-theme=light; path=/; max-age=31536000';
    } else {
      shell?.classList.remove('admin-light');
      document.cookie = 'admin-theme=dark; path=/; max-age=31536000';
    }
  };

  return (
    <button
      onClick={toggle}
      className="a-icon-btn cursor-pointer shrink-0"
      title={light ? 'Mode sombre' : 'Mode clair'}
      aria-label={light ? 'Passer en mode sombre' : 'Passer en mode clair'}
    >
      {light ? <Moon size={15} /> : <Sun size={15} />}
    </button>
  );
}
