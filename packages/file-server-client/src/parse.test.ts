import { describe, expect, it } from 'vitest';
import {
  buildFavaFileGetUrl,
  ensureFavaFilesListStorageKey,
  extractFavaDrivePathFromStorageKey,
  extractUploadedFileUrl,
  isLoginRequiredResponse,
  loginRequiredMessage,
  parseFavaDeleteResponse,
  parseFavaUploadResponse,
} from './parse';

const BASE = 'https://files.example.test';
const EXAMPLE_BUCKET = 'Udemoab1';
const EXAMPLE_FILE = 'sample-file.jpg';
const EXAMPLE_STORAGE_KEY = `f@#DRFB#/users-drive/${EXAMPLE_BUCKET}/${EXAMPLE_FILE}`;
const EXAMPLE_USER_RAND = 'cll:demo.ab1';

const SUCCESS_PAYLOAD = {
  Result: {
    filesList: [EXAMPLE_STORAGE_KEY],
    IsUserLogin: true,
    IsOrgLogin: false,
    IsLogin: false,
    LoginUser: { username: EXAMPLE_USER_RAND },
    serverMessage: { text: 'آپلود فایل  با موفقیت انجام شد', type: 'success' },
  },
};

describe('file-server-client parse (fava)', () => {
  it('does not treat successful upload as login required', () => {
    expect(isLoginRequiredResponse(SUCCESS_PAYLOAD)).toBe(false);
  });

  it('detects login required when needToLogin', () => {
    expect(
      isLoginRequiredResponse({
        Result: { needToLogin: true, IsUserLogin: false },
      }),
    ).toBe(true);
  });

  it('login message does not embed hostnames', () => {
    const msg = loginRequiredMessage(
      { Result: { needToLogin: true, IsUserLogin: false } },
      { uploadBaseUrl: 'https://app.example.test' },
    );
    expect(msg).toContain('needToLogin');
    expect(msg).not.toContain('example.test');
  });

  it('parses filesList into file-get display URL', () => {
    const parsed = parseFavaUploadResponse(SUCCESS_PAYLOAD, BASE);
    expect(parsed.storageKey).toBe(EXAMPLE_STORAGE_KEY);
    expect(parsed.displayUrl).toBe(
      `${BASE}/core-api/v1/idm-panel/file-get/users-drive/${EXAMPLE_BUCKET}/${EXAMPLE_FILE}`,
    );
  });

  it('buildFavaFileGetUrl matches inbox app link', () => {
    expect(buildFavaFileGetUrl(BASE, EXAMPLE_STORAGE_KEY)).toBe(
      `${BASE}/core-api/v1/idm-panel/file-get/users-drive/${EXAMPLE_BUCKET}/${EXAMPLE_FILE}`,
    );
  });

  it('extractUploadedFileUrl prefers filesList', () => {
    expect(extractUploadedFileUrl(SUCCESS_PAYLOAD, BASE)).toBe(
      `${BASE}/core-api/v1/idm-panel/file-get/users-drive/${EXAMPLE_BUCKET}/${EXAMPLE_FILE}`,
    );
  });

  it('ensureFavaFilesListStorageKey adds prefix for users-drive paths', () => {
    expect(ensureFavaFilesListStorageKey('users-drive/Uk664y4z4zh/a.png')).toBe(
      'f@#DRFB#/users-drive/Uk664y4z4zh/a.png',
    );
  });

  it('extractFavaDrivePathFromStorageKey reads bucket segment', () => {
    expect(
      extractFavaDrivePathFromStorageKey(
        'f@#DRFB#/users-drive/Uk664y4z4zh/kzjqyyre-78q.png',
      ),
    ).toBe('Uk664y4z4zh');
  });

  it('parseFavaDeleteResponse accepts Result.done', () => {
    expect(
      parseFavaDeleteResponse({
        Result: {
          done: true,
          serverMessage: { text: 'فایل به سطل بازیافت انتقال یافت.', type: 'success' },
        },
      }),
    ).toEqual({
      done: true,
      serverMessage: 'فایل به سطل بازیافت انتقال یافت.',
    });
  });

  it('parseFavaDeleteResponse treats in-trash as already deleted', () => {
    expect(
      parseFavaDeleteResponse({
        Result: {
          done: false,
          status: 'in-trash',
          serverMessage: { text: 'فایل در سطل بازیافت است.', type: 'error' },
        },
      }),
    ).toEqual({
      done: true,
      serverMessage: 'فایل در سطل بازیافت است.',
    });
  });
});
