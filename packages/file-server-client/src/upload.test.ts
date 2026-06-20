import { describe, expect, it } from 'vitest';
import { buildFileUploadUrl } from './upload';

const BASE = 'https://files.example.test';

describe('buildFileUploadUrl', () => {
  it('adds baseOnPersonal for personal target', () => {
    const url = buildFileUploadUrl({
      baseUrl: BASE,
      bucket: 'Udemoab1',
      uploadTarget: 'personal',
      baseOnPersonal: true,
    });
    expect(url).toBe(`${BASE}/core-api/v1/idm-panel/files-upload/Udemoab1?baseOnPersonal=true`);
  });

  it('omits baseOnPersonal for app-folder target', () => {
    const url = buildFileUploadUrl({
      baseUrl: BASE,
      bucket: 'EXAMPLE_APP_FOLDER',
      uploadTarget: 'app-folder',
      baseOnPersonal: false,
    });
    expect(url).toBe(`${BASE}/core-api/v1/idm-panel/files-upload/EXAMPLE_APP_FOLDER`);
  });
});
