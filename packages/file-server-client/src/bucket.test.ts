import { describe, expect, it } from 'vitest';
import { personRandIdToFavaPersonalDriveBucket, resolveUploadBucket } from './bucket';

describe('personRandIdToFavaPersonalDriveBucket', () => {
  it('maps rand_id to users-drive bucket id', () => {
    expect(personRandIdToFavaPersonalDriveBucket('cll:demo.ab1')).toBe('Udemoab1');
  });

  it('rejects empty id', () => {
    expect(() => personRandIdToFavaPersonalDriveBucket('')).toThrow(/خالی/);
  });
});

describe('resolveUploadBucket', () => {
  it('uses override when provided', () => {
    expect(
      resolveUploadBucket({
        override: 'EXAMPLE_APP_FOLDER',
      }),
    ).toBe('EXAMPLE_APP_FOLDER');
  });

  it('derives personal bucket from personRandId', () => {
    expect(
      resolveUploadBucket({
        uploadTarget: 'personal',
        personRandId: 'cll:demo.ab1',
      }),
    ).toBe('Udemoab1');
  });
});
