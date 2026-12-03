import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

describe('Profil Beasiswa', () => {
  test('switches themes without losing a draft and remembers the choice on the next page', async ({ app, screen, browser }) => {
    await app.open('/profil');
    const picker = screen.getByRole('combobox', { name: 'Tema' });
    const major = screen.getByLabel('Program studi');
    await expect(picker).toHaveValue('dark');
    await major.fill('Draf program studi');
    for (const theme of ['light', 'blue']) {
      await picker.selectOption({ value: theme });
      await expect(browser.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(major).toHaveValue('Draf program studi');
    }
    await app.open('/cari');
    await expect(picker).toHaveValue('blue');
    await expect(browser.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0f1926');
  });

  test('autofills profile fields from a local PDF', async ({ app, screen, browser }) => {
    await app.open('/profil');
    await screen.getByRole('button', 'Upload CV (PDF)').waitFor();

    await browser.locator('#cvfile').setInputFiles('tests/fixtures/contoh-cv.pdf');

    await expect(browser.locator('#cvstatus')).toContainText('kolom terisi dari CV');
    await expect(screen.getByLabel('Program studi')).toHaveValue('Teknik Elektro');
    await expect(browser.locator('[name=ipk]')).toHaveValue('3.62');
    await expect(browser.locator('[name=prestasi]')).toHaveValue(/Juara/i);
  });

  test('keeps the form available after an unreadable CV', async ({ app, screen, browser }) => {
    await app.open('/profil');
    await screen.getByRole('button', 'Upload CV (PDF)').waitFor();

    await browser.locator('#cvfile').setInputFiles({
      name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('CV contoh dalam format teks'),
    });

    await expect(browser.locator('#cvstatus')).toContainText('File harus PDF.');
    await expect(screen.getByRole('button', 'Upload CV (PDF)')).toBeEnabled();
  });

  test('renders stored profile text literally after saving', async ({ app, screen, browser }) => {
    await app.open('/profil');
    const major = 'Teknik <Energi> & "Sistem"';
    await screen.getByLabel('Program studi').fill(major);
    await browser.locator('[name=ipk]').fill('3.62');
    await screen.getByLabel('Semester').fill('7');
    await browser.locator('[name=skor_bahasa]').fill('6');

    await screen.getByRole('button', 'Simpan profil').tap();

    await expect(screen.getByRole('heading', { name: 'Cari Beasiswa' })).toBeVisible();
    await expect(screen.getByText(major, { exact: false })).toBeVisible();
  });

  test('saves a profile without a language test and preserves optional fields when folded', async ({ app, screen, browser }) => {
    await app.open('/profil');
    await screen.getByLabel('Program studi').fill('Teknik Elektro');
    await browser.locator('[name=ipk]').fill('3.62');
    await screen.getByLabel('Semester').fill('7');
    const noTest = screen.getByRole('checkbox', { name: 'Belum ikut tes bahasa' });
    const score = browser.locator('[name=skor_bahasa]');
    await noTest.uncheck();
    await score.fill('6.5');
    await noTest.check();
    await expect(score).toHaveCount(0);
    await noTest.uncheck();
    await expect(score).toHaveValue('6.5');
    await noTest.check();

    const preferences = browser.locator('form summary');
    const country = browser.locator('[name=negara_tujuan]');
    await expect(country).not.toBeVisible();
    await preferences.press('Enter');
    await country.fill('Jepang');
    await preferences.tap();
    await screen.getByRole('button', 'Simpan profil').tap();
    await expect(screen.getByRole('heading', { name: 'Cari Beasiswa' })).toBeVisible();

    await app.open('/profil');
    await expect(noTest).toBeChecked();
    await expect(score).toHaveCount(0);
    await preferences.tap();
    await expect(country).toHaveValue('Jepang');
  });
});
