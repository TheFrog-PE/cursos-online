import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrandProvider } from '../../contexts/BrandContext';
import { AdminSettingsPage } from '../AdminSettingsPage';
import { BRAND_COLOR_PALETTES } from '../../utils/brandColor';
import { brandingService, BLANK_BRAND } from '../../services/brandingService';

function renderSettings() {
  return render(
    <BrandProvider>
      <AdminSettingsPage />
    </BrandProvider>,
  );
}

describe('AdminSettingsPage — Identidad de la Empresa', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-brand-configured');
    document.documentElement.removeAttribute('style');
  });

  it('renders predefined palettes, visual color picker, synced hex input, and live preview card from blank defaults', () => {
    renderSettings();

    const palettesGroup = screen.getByRole('group', { name: /paletas predefinidas/i });
    expect(palettesGroup.querySelectorAll('button')).toHaveLength(BRAND_COLOR_PALETTES.length);

    const visualPicker = screen.getByLabelText(/selector visual de color primario/i) as HTMLInputElement;
    const hexInput = screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement;
    const previewCard = screen.getByTestId('brand-live-preview');

    expect(visualPicker.value.toUpperCase()).toBe(BLANK_BRAND.primaryColor);
    expect(hexInput.value.toUpperCase()).toBe(BLANK_BRAND.primaryColor);
    expect(previewCard).toHaveTextContent(BLANK_BRAND.primaryColor);
  });

  it('loads configured IPC preset color when already configured', () => {
    brandingService.applyPreset('empresas');
    renderSettings();

    const visualPicker = screen.getByLabelText(/selector visual de color primario/i) as HTMLInputElement;
    const hexInput = screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement;
    expect(visualPicker.value.toUpperCase()).toBe('#004EBB');
    expect(hexInput.value.toUpperCase()).toBe('#004EBB');
  });

  it('updates draft inputs and live preview when selecting a palette without persisting until save', () => {
    renderSettings();

    const emeraldBtn = screen.getByRole('button', { name: /verde esmeralda/i });
    fireEvent.click(emeraldBtn);

    const visualPicker = screen.getByLabelText(/selector visual de color primario/i) as HTMLInputElement;
    const hexInput = screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement;
    const previewCard = screen.getByTestId('brand-live-preview');

    expect(visualPicker.value.toUpperCase()).toBe('#059669');
    expect(hexInput.value).toBe('#059669');
    expect(previewCard).toHaveTextContent('#059669');
    expect(previewCard.style.getPropertyValue('--primary')).toBe('#059669');

    // Global CSS & localStorage stay unchanged before clicking GUARDAR CAMBIOS
    expect(localStorage.getItem('ipc_brand_primary_color')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(BLANK_BRAND.primaryColor);
  });

  it('syncs valid 3-char and 6-char hex input and safely rejects invalid hex without corrupting theme or storage', () => {
    renderSettings();

    const visualPicker = screen.getByLabelText(/selector visual de color primario/i) as HTMLInputElement;
    const hexInput = screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement;
    const previewCard = screen.getByTestId('brand-live-preview');

    fireEvent.change(hexInput, { target: { value: '#0a0' } });
    expect(visualPicker.value.toUpperCase()).toBe('#00AA00');
    expect(previewCard).toHaveTextContent('#00AA00');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.change(hexInput, { target: { value: '#ZZZZZZ' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/inválido/i);
    // Visual picker & preview stay on the last valid color
    expect(visualPicker.value.toUpperCase()).toBe('#00AA00');
    expect(previewCard).toHaveTextContent('#00AA00');

    // Attempting to save with invalid hex blocks persistence and leaves global theme intact
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(localStorage.getItem('ipc_brand_primary_color')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(BLANK_BRAND.primaryColor);
  });

  it('persists saved brand color globally and across remounts', () => {
    const { unmount } = renderSettings();

    const nameInput = screen.getByLabelText(/nombre de la empresa/i) as HTMLInputElement;
    const hexInput = screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: 'Estudio Jurídico Andino' } });
    fireEvent.change(hexInput, { target: { value: 'be123c' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(screen.getByText(/cambios guardados/i)).toBeInTheDocument();
    expect(localStorage.getItem('ipc_brand_primary_color')).toBe(JSON.stringify('#BE123C'));
    expect(localStorage.getItem('ipc_brand_configured')).toBe('true');
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#BE123C');
    expect(document.documentElement.style.getPropertyValue('--primary-rgb')).toBe('190, 18, 60');

    unmount();

    renderSettings();
    expect((screen.getByLabelText(/nombre de la empresa/i) as HTMLInputElement).value).toBe(
      'Estudio Jurídico Andino',
    );
    expect((screen.getByLabelText(/código hexadecimal del color primario/i) as HTMLInputElement).value).toBe(
      '#BE123C',
    );
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#BE123C');
  });

  it('contains zero emoji characters in rendered UI (R4 Lucide-only compliance)', () => {
    const { container } = renderSettings();
    const emojiRegex = /\p{Extended_Pictographic}/u;
    expect(emojiRegex.test(container.textContent || '')).toBe(false);
  });
});
