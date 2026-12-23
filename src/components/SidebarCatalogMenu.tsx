import React, { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SidebarCatalogItem {
  id: string | number;
  title: string;
  isActive?: boolean;
  onSelect: () => void;
}

export interface SidebarCatalogGroup {
  key: 'courses' | 'events';
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onSelectGeneral: () => void;
  items: SidebarCatalogItem[];
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  emptyLabel: string;
  navStyle: React.CSSProperties;
}

interface MarqueeItemProps {
  item: SidebarCatalogItem;
  accentColor: string;
  badgeBg: string;
}

/**
 * Dropdown item that pans long titles back and forth smoothly only while hovered.
 */
const MarqueeDropdownItem: React.FC<MarqueeItemProps> = ({ item, accentColor, badgeBg }) => {
  const clipRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [panDistance, setPanDistance] = useState(0);

  const handleMouseEnter = () => {
    setHovered(true);
    if (clipRef.current && textRef.current) {
      const overflow = textRef.current.scrollWidth - clipRef.current.clientWidth;
      setPanDistance(overflow > 2 ? overflow + 10 : 0);
    }
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setPanDistance(0);
  };

  const shouldPan = hovered && panDistance > 0;
  const durationSec = Math.max(3.2, panDistance / 28);

  return (
    <button
      type="button"
      onClick={item.onSelect}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      title={item.title}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '7px 10px',
        borderRadius: '6px',
        border: 'none',
        backgroundColor: hovered || item.isActive ? badgeBg : 'transparent',
        color: hovered ? 'var(--text-main)' : item.isActive ? accentColor : 'var(--text-muted)',
        fontSize: '12px',
        fontWeight: item.isActive ? 600 : 500,
        cursor: 'pointer',
        textAlign: 'left',
        width: '100%',
        minWidth: 0,
        overflow: 'hidden',
        transition: 'background-color 0.15s ease, color 0.15s ease',
      }}
    >
      <span
        style={{
          width: '5px',
          height: '5px',
          borderRadius: '50%',
          backgroundColor: accentColor,
          flexShrink: 0,
          opacity: 0.85,
        }}
      />
      <div
        ref={clipRef}
        style={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          ref={textRef}
          style={{
            display: shouldPan ? 'inline-block' : 'block',
            overflow: shouldPan ? 'visible' : 'hidden',
            textOverflow: shouldPan ? 'clip' : 'ellipsis',
            whiteSpace: 'nowrap',
            ...(shouldPan
              ? ({
                  '--pan-x': `-${panDistance}px`,
                  animation: `sidebar-marquee-pan ${durationSec.toFixed(2)}s ease-in-out infinite`,
                } as React.CSSProperties)
              : {}),
          }}
        >
          {item.title}
        </span>
      </div>
    </button>
  );
};

interface SidebarCatalogMenuProps {
  groups: SidebarCatalogGroup[];
  pinnedMenu?: 'courses' | 'events' | null;
  onTogglePin?: (key: 'courses' | 'events') => void;
  collapsed?: boolean;
}

/**
 * Collapsible sidebar groups for Cursos and Eventos:
 * - Hovering opens the animated submenu smoothly (or a floating flyout bubble when sidebar is minimized).
 * - Clicking the chevron button pins/unpins that submenu until another arrow is clicked.
 * - Clicking the group label navigates directly to the general view.
 */
export const SidebarCatalogMenu: React.FC<SidebarCatalogMenuProps> = ({
  groups,
  pinnedMenu: controlledPinned,
  onTogglePin,
  collapsed = false,
}) => {
  const [hoveredMenu, setHoveredMenu] = useState<'courses' | 'events' | null>(null);
  const [internalPinned, setInternalPinned] = useState<'courses' | 'events' | null>(null);
  const pinnedMenu = controlledPinned !== undefined ? controlledPinned : internalPinned;
  const hoverTimeoutRef = useRef<number | null>(null);

  const openHoverMenu = (menu: 'courses' | 'events') => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setHoveredMenu(menu);
  };

  const closeHoverMenu = () => {
    if (hoverTimeoutRef.current) {
      window.clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredMenu(null);
    }, 120);
  };

  const togglePin = (e: React.MouseEvent, key: 'courses' | 'events') => {
    e.preventDefault();
    e.stopPropagation();
    if (onTogglePin) {
      onTogglePin(key);
    } else {
      setInternalPinned(prev => (prev === key ? null : key));
    }
  };

  return (
    <>
      {groups.map(group => {
        const isPinned = pinnedMenu === group.key;
        const isOpen = isPinned || hoveredMenu === group.key;

        if (collapsed) {
          const isFlyoutOpen = hoveredMenu === group.key;
          return (
            <div
              key={group.key}
              className="sidebar-item-wrap"
              onMouseEnter={() => openHoverMenu(group.key)}
              onMouseLeave={closeHoverMenu}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
            >
              <button
                type="button"
                onClick={group.onSelectGeneral}
                aria-label={group.label}
                style={{
                  ...group.navStyle,
                  justifyContent: 'center',
                  padding: '11px',
                  width: '44px',
                  height: '44px',
                  position: 'relative',
                }}
                className={`hover-nav ${group.isActive ? 'active' : ''}`}
              >
                {group.icon}
                {group.items.length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '6px',
                      right: '6px',
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: group.accentColor,
                    }}
                  />
                )}
              </button>

              {isFlyoutOpen && (
                <div className="sidebar-flyout-bubble">
                  <button
                    type="button"
                    onClick={group.onSelectGeneral}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: group.badgeBg,
                      color: 'var(--text-main)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      width: '100%',
                      textAlign: 'left',
                      marginBottom: '4px',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {group.icon}
                      {group.label}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '999px',
                        color: group.accentColor,
                        border: `1px solid ${group.badgeBorder}`,
                      }}
                    >
                      {group.items.length}
                    </span>
                  </button>
                  {group.items.length === 0 ? (
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)', padding: '6px 10px', fontStyle: 'italic' }}>
                      {group.emptyLabel}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', maxHeight: '260px', overflowY: 'auto' }}>
                      {group.items.map(item => (
                        <MarqueeDropdownItem
                          key={item.id}
                          item={item}
                          accentColor={group.accentColor}
                          badgeBg={group.badgeBg}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            key={group.key}
            onMouseEnter={() => openHoverMenu(group.key)}
            onMouseLeave={closeHoverMenu}
            style={{ display: 'flex', flexDirection: 'column' }}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={group.onSelectGeneral}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  group.onSelectGeneral();
                }
              }}
              style={{ ...group.navStyle, justifyContent: 'space-between' }}
              className={`hover-nav ${group.isActive ? 'active' : ''}`}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                {group.icon}
                <span>{group.label}</span>
              </span>

              <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                {group.items.length > 0 && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: group.badgeBg,
                      color: group.accentColor,
                      border: `1px solid ${group.badgeBorder}`,
                    }}
                  >
                    {group.items.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={e => togglePin(e, group.key)}
                  title={isPinned ? 'Desfijar menú' : 'Fijar menú desplegado'}
                  aria-label={isPinned ? `Desfijar ${group.label}` : `Fijar ${group.label}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '22px',
                    height: '22px',
                    borderRadius: '6px',
                    border: isPinned ? `1px solid ${group.badgeBorder}` : '1px solid transparent',
                    backgroundColor: isPinned ? group.badgeBg : 'transparent',
                    color: isPinned ? group.accentColor : 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <ChevronDown
                    size={13}
                    style={{
                      transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </button>
              </span>
            </div>

            <div
              style={{
                maxHeight: isOpen ? '250px' : '0px',
                opacity: isOpen ? 1 : 0,
                overflow: 'hidden',
                transition: 'max-height 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, margin-top 0.22s ease',
                marginTop: isOpen ? '4px' : '0px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  maxHeight: '236px',
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  marginLeft: '18px',
                  paddingLeft: '10px',
                  paddingRight: '4px',
                  borderLeft: `1px solid ${group.badgeBorder}`,
                }}
              >
                {group.items.length === 0 ? (
                  <div style={{ padding: '7px 10px', fontSize: '11px', color: 'var(--text-dim)' }}>
                    {group.emptyLabel}
                  </div>
                ) : (
                  group.items.map(item => (
                    <MarqueeDropdownItem
                      key={item.id}
                      item={item}
                      accentColor={group.accentColor}
                      badgeBg={group.badgeBg}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
};
