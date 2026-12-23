import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'ipc_sidebar_collapsed';

function readInitial(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState<boolean>(readInitial);

  useEffect(() => {
    try {
      document.documentElement.setAttribute(
        'data-sidebar-collapsed',
        collapsed ? 'true' : 'false',
      );
      localStorage.setItem(STORAGE_KEY, collapsed ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [collapsed]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  return { collapsed, toggleCollapsed };
}
