// @ts-check
import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const klasor = dirname(fileURLToPath(import.meta.url));
const sunucuKokunu = resolve(klasor, '..');
const semaYolu = resolve(sunucuKokunu, 'prisma/schema.prisma');
const prismaGirisi = createRequire(import.meta.url).resolve('prisma/build/index.js');

describe('Prisma şeması', () => {
  test('prisma validate başarılı olur', () => {
    const cikti = execFileSync(process.execPath, [prismaGirisi, 'validate', '--schema', semaYolu], {
      cwd: sunucuKokunu,
      env: { ...process.env, DATABASE_URL: 'mysql://kullanici:sifre@localhost:3306/sahte' },
      encoding: 'utf8',
    });
    expect(cikti).toContain('is valid');
  });

  test('dokuz model ve karakter seti notu bulunur', () => {
    const sema = readFileSync(semaYolu, 'utf8');
    const modeller = [...sema.matchAll(/^model\s+(\w+)\s*\{/gm)].map((e) => e[1]);
    expect(modeller.sort()).toEqual(
      [
        'Admin',
        'BaslicaEserKurali',
        'FaaliyetTuru',
        'Kategori',
        'Kosul',
        'KuralSeti',
        'PuanSecenegi',
        'Tavan',
        'YazarCarpani',
      ].sort(),
    );
    expect(sema).toContain('utf8mb4_turkish_ci');
  });
});
