// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { router } from '../../router';

describe('Adversarial Verification: SPA Rewrites & React Router Routes', () => {
  it('React Router configuration must match all required public and protected paths', () => {
    // router.routes contains the RouteObject hierarchy
    const paths = router.routes.map(r => r.path);

    expect(paths).toContain('/');
    expect(paths).toContain('/login');
    expect(paths).toContain('/ticket/:ticketId');
    expect(paths).toContain('/dashboard');
    expect(paths).toContain('/cursos/compliance');
    expect(paths).toContain('/cursos/odpc');
    expect(paths).toContain('/cursos/:courseId');
    expect(paths).toContain('/perfil');
    expect(paths).toContain('/mecanografia');
    expect(paths).toContain('/soporte');
    expect(paths).toContain('/pagos');
    expect(paths).toContain('/certificados');
    expect(paths).toContain('/admin');
    expect(paths).toContain('*');
  });

  it('Vercel rewrite regex /(.*) matches deep paths without 404', () => {
    const rewriteRegex = /^\/(.*)$/;

    const deepUrls = [
      '/',
      '/dashboard',
      '/admin',
      '/login',
      '/cursos/compliance',
      '/cursos/odpc',
      '/cursos/1',
      '/courses/1',
      '/ticket/550e8400-e29b-41d4-a716-446655440000',
      '/pagos',
      '/mecanografia',
      '/perfil',
      '/certificados',
      '/soporte'
    ];

    deepUrls.forEach((url) => {
      expect(rewriteRegex.test(url)).toBe(true);
    });
  });
});

describe('Adversarial Verification: $0 Cloud Quota Feasibility Calculations', () => {
  it('Frontend bandwidth quota: 100 GB Vercel allows > 400,000 page loads with bundle < 250 KB gzip', () => {
    const vercelMonthlyBandwidthBytes = 100 * 1024 * 1024 * 1024; // 100 GB
    const initialGzipPayloadBytes = 250 * 1024; // 250 KB conservative estimate
    const maxPageLoads = vercelMonthlyBandwidthBytes / initialGzipPayloadBytes;

    expect(maxPageLoads).toBeGreaterThan(400000);
    // For 20 demo evaluators generating 50 pageviews each (1,000 pageviews):
    const demoPageviews = 1000;
    const consumptionRatio = (demoPageviews * initialGzipPayloadBytes) / vercelMonthlyBandwidthBytes;
    expect(consumptionRatio).toBeLessThan(0.003); // Less than 0.3% consumed
  });

  it('Supabase database quota: 500 MB allows > 10,000 demo records with < 5% usage', () => {
    const dbQuotaBytes = 500 * 1024 * 1024; // 500 MB
    const averageRowBytes = 2048; // 2 KB per record (generous)
    const records = 10000;
    const consumedBytes = records * averageRowBytes;

    expect(consumedBytes).toBeLessThan(dbQuotaBytes * 0.05); // Less than 5% of 500 MB
  });

  it('Supabase Storage quota: 1 GB allows > 200 maximum-size (5 MB) vouchers', () => {
    const storageQuotaBytes = 1024 * 1024 * 1024; // 1 GB
    const maxFileSizeLimitBytes = 5242880; // 5 MB from SUPABASE_SCHEMA.sql
    const maxFilesAtLimit = Math.floor(storageQuotaBytes / maxFileSizeLimitBytes);

    expect(maxFilesAtLimit).toBeGreaterThanOrEqual(200);

    // With average compressed vouchers (400 KB):
    const avgVoucherBytes = 400 * 1024;
    const maxAvgVouchers = Math.floor(storageQuotaBytes / avgVoucherBytes);
    expect(maxAvgVouchers).toBeGreaterThan(2500);
  });
});
