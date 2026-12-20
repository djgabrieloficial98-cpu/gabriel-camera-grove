import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: vi.fn(), setResponseHeader: vi.fn() }));
import { encryptPassword } from '@/lib/cloud.server';
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe('Camera password encryption', () => {
  it('encrypts passwords with a unique IV and preserves the original only for server decryption', async () => {
    vi.stubGlobal('crypto', webcrypto);
    vi.stubEnv('CAMERA_CREDENTIAL_SECRET', 'unit-test-only-secret-not-a-production-key');
    const password = 'test-camera-password';
    const first = await encryptPassword(password);
    const second = await encryptPassword(password);
    expect(first).not.toContain(password);
    expect(first).not.toBe(second);
    const bytes = Uint8Array.from(atob(first), c => c.charCodeAt(0));
    const raw = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode('unit-test-only-secret-not-a-production-key'));
    const key = await webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const decrypted = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
    expect(new TextDecoder().decode(decrypted)).toBe(password);
  });
  it('refuses to store a password when the encryption secret is missing', async () => {
    vi.stubEnv('CAMERA_CREDENTIAL_SECRET', '');
    await expect(encryptPassword('test-password')).rejects.toThrow('O armazenamento seguro não está configurado.');
  });
});
