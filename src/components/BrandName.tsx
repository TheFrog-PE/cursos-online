/**
 * BrandName.tsx
 * ----------------------------------------------------------------------------
 * Muestra el nombre de la empresa configurado desde Administración.
 * ----------------------------------------------------------------------------
 */
import React from 'react';
import { useBrand } from '../contexts/BrandContext';

interface BrandNameProps {
  className?: string;
  style?: React.CSSProperties;
}

export const BrandName: React.FC<BrandNameProps> = ({ className, style }) => {
  const { brand } = useBrand();
  return <span className={className} style={style}>{brand.name}</span>;
};
