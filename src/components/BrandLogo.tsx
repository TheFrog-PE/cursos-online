/**
 * BrandLogo.tsx
 * ----------------------------------------------------------------------------
 * Muestra el logo de la empresa configurado desde Administración.
 * Si no hay logo personalizado, renderiza un círculo con las iniciales del
 * nombre de la marca (fallback visual consistente para cualquier empresa).
 * ----------------------------------------------------------------------------
 */
import React from 'react';
import { useBrand } from '../contexts/BrandContext';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 36, className }) => {
  const { brand } = useBrand();
  const initials = brand.name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  const style: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    backgroundColor: 'var(--brand-primary, var(--primary))',
    color: 'var(--primary-foreground, #ffffff)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: Math.round(size * 0.35),
    flexShrink: 0,
    overflow: 'hidden',
    ...(className ? {} : {}),
  };

  if (brand.logoUrl) {
    return (
      <img
        src={brand.logoUrl}
        alt={`${brand.name} logo`}
        className={className}
        style={{
          ...style,
          objectFit: 'cover',
          backgroundColor: 'transparent',
          color: 'transparent',
        }}
      />
    );
  }

  return <div className={className} style={style}>{initials}</div>;
};
