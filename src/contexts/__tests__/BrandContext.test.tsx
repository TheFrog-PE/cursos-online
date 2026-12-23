import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import { BrandProvider, useBrand } from '../BrandContext';
import { BLANK_BRAND, type BrandSettings } from '../../services/brandingService';

function BrandConsumer() {
  const { brand, setBrand, applyBrandCategory, resetToBlank, resetBrand, applyPrimaryColor } =
    useBrand();
  return (
    <div>
      <span data-testid="brand-name">{brand.name}</span>
      <span data-testid="brand-color">{brand.primaryColor}</span>
      <span data-testid="brand-configured">{String(brand.isConfigured)}</span>
      <span data-testid="brand-category">{String(brand.category)}</span>
      <button
        type="button"
        onClick={() => setBrand({ name: 'Nova Corp', primaryColor: '#059669' })}
      >
        Save Emerald
      </button>
      <button type="button" onClick={() => applyBrandCategory('empresas')}>
        Apply Empresas
      </button>
      <button type="button" onClick={() => applyBrandCategory('educativas')}>
        Apply Educativas
      </button>
      <button type="button" onClick={() => applyPrimaryColor('invalid-hex')}>
        Apply Invalid
      </button>
      <button type="button" onClick={() => resetToBlank()}>
        Reset To Blank
      </button>
      <button type="button" onClick={() => resetBrand()}>
        Reset Brand
      </button>
    </div>
  );
}

describe('BrandContext', () => {
  beforeEach(() => {
    localStorage.clear();
    document.title = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-brand-configured');
    document.documentElement.removeAttribute('style');
  });

  it('applies neutral BLANK_BRAND CSS variables, title, and data-brand-configured on mount and updates', () => {
    render(
      <BrandProvider>
        <BrandConsumer />
      </BrandProvider>,
    );

    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue('--brand-primary')).toBe(BLANK_BRAND.primaryColor);
    expect(rootStyle.getPropertyValue('--primary')).toBe('#52525B');
    expect(rootStyle.getPropertyValue('--primary-rgb')).toBe('82, 82, 91');
    expect(rootStyle.getPropertyValue('--primary-foreground')).toBe('#ffffff');
    expect(rootStyle.getPropertyValue('--primary-hover')).not.toBe('');
    expect(rootStyle.getPropertyValue('--primary-text')).not.toBe('');
    expect(rootStyle.getPropertyValue('--accent')).not.toBe('');
    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
    expect(document.title).toBe('The Frog');

    fireEvent.click(screen.getByText('Save Emerald'));

    expect(screen.getByTestId('brand-color')).toHaveTextContent('#059669');
    expect(screen.getByTestId('brand-configured')).toHaveTextContent('true');
    expect(rootStyle.getPropertyValue('--primary')).toBe('#059669');
    expect(rootStyle.getPropertyValue('--primary-rgb')).toBe('5, 150, 105');
    expect(rootStyle.getPropertyValue('--primary-foreground')).toBe('#0f172a');
    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('true');
    expect(document.title).toBe('Nova Corp');
  });

  it('supports applyBrandCategory and resetToBlank with live CSS and document.title updates', () => {
    render(
      <BrandProvider>
        <BrandConsumer />
      </BrandProvider>,
    );

    fireEvent.click(screen.getByText('Apply Empresas'));
    expect(screen.getByTestId('brand-name')).toHaveTextContent('Instituto Peruano de Compliance');
    expect(screen.getByTestId('brand-color')).toHaveTextContent('#004EBB');
    expect(screen.getByTestId('brand-category')).toHaveTextContent('empresas');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#004EBB');
    expect(document.title).toBe('Instituto Peruano de Compliance');

    fireEvent.click(screen.getByText('Apply Educativas'));
    expect(screen.getByTestId('brand-category')).toHaveTextContent('educativas');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#0369A1');

    fireEvent.click(screen.getByText('Reset To Blank'));
    expect(screen.getByTestId('brand-name')).toHaveTextContent('The Frog');
    expect(screen.getByTestId('brand-configured')).toHaveTextContent('false');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#52525B');
    expect(document.title).toBe('The Frog');
  });

  it('recomputes derived light/dark tokens when data-theme attribute mutates', async () => {
    render(
      <BrandProvider>
        <BrandConsumer />
      </BrandProvider>,
    );

    const rootStyle = document.documentElement.style;
    const darkTextToken = rootStyle.getPropertyValue('--primary-text');
    const darkHoverToken = rootStyle.getPropertyValue('--primary-hover');

    act(() => {
      document.documentElement.setAttribute('data-theme', 'light');
    });

    await waitFor(() => {
      expect(rootStyle.getPropertyValue('--primary-text')).not.toBe(darkTextToken);
    });
    expect(rootStyle.getPropertyValue('--primary-hover')).not.toBe(darkHoverToken);
  });

  it('ignores invalid hex in applyPrimaryColor and syncs on storage event', () => {
    render(
      <BrandProvider>
        <BrandConsumer />
      </BrandProvider>,
    );

    fireEvent.click(screen.getByText('Apply Invalid'));
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#52525B');

    localStorage.setItem('ipc_brand_name', JSON.stringify('Synced Org'));
    localStorage.setItem('ipc_brand_primary_color', JSON.stringify('#4F46E5'));
    localStorage.setItem('ipc_brand_configured', 'true');

    act(() => {
      window.dispatchEvent(new Event('storage'));
    });

    expect(screen.getByTestId('brand-name')).toHaveTextContent('Synced Org');
    expect(screen.getByTestId('brand-color')).toHaveTextContent('#4F46E5');
    expect(document.documentElement.style.getPropertyValue('--primary-rgb')).toBe('79, 70, 229');

    fireEvent.click(screen.getByText('Reset Brand'));
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#52525B');
    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
  });

  it('preserves the brand object reference when unrelated storage events fire without brand key changes', () => {
    const observedBrands: BrandSettings[] = [];
    function BrandRefTracker() {
      const { brand } = useBrand();
      observedBrands.push(brand);
      return <span data-testid="ref-brand-name">{brand.name}</span>;
    }

    render(
      <BrandProvider>
        <BrandRefTracker />
      </BrandProvider>,
    );

    expect(observedBrands.length).toBeGreaterThanOrEqual(1);
    const initialBrandRef = observedBrands[observedBrands.length - 1];

    localStorage.setItem('ipc_benefits', JSON.stringify([{ id: '1', title: 'Benefit' }]));
    act(() => {
      window.dispatchEvent(new Event('storage'));
    });

    expect(observedBrands[observedBrands.length - 1]).toBe(initialBrandRef);
  });
});
