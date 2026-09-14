/**
 * Smoke-test stays Neshan geo proxy with a real Tehran address.
 */
const BASE = process.env.STAYS_API_BASE || 'http://127.0.0.1:4013/api/v1/stays';
const ADDRESS = process.env.NESHAN_TEST_ADDRESS || 'تهران ونک خیابان ملاصدرا';

async function main() {
  console.log('[geo-test] search', ADDRESS);
  const searchUrl = `${BASE}/geo/search?${new URLSearchParams({ address: ADDRESS })}`;
  const searchRes = await fetch(searchUrl);
  const searchJson = await searchRes.json();
  console.log('[geo-test] search status', searchRes.status, searchJson);
  if (!searchRes.ok || !searchJson.ok) {
    throw new Error(`geo/search failed: ${JSON.stringify(searchJson)}`);
  }
  const { latitude, longitude } = searchJson;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('missing coordinates');
  }
  // Rough Tehran bbox sanity check
  if (latitude < 35.5 || latitude > 35.9 || longitude < 51.1 || longitude > 51.7) {
    console.warn('[geo-test] coords outside expected Tehran bbox — still ok if address differs');
  }

  const reverseUrl = `${BASE}/geo/reverse?${new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  })}`;
  const reverseRes = await fetch(reverseUrl);
  const reverseJson = await reverseRes.json();
  console.log('[geo-test] reverse status', reverseRes.status, reverseJson);
  if (!reverseRes.ok || !reverseJson.ok) {
    throw new Error(`geo/reverse failed: ${JSON.stringify(reverseJson)}`);
  }
  console.log('\nGEO PROXY CHECK PASSED');
  console.log(`  lat=${latitude} lng=${longitude}`);
  console.log(`  address=${reverseJson.formatted_address || '(none)'}`);
}

main().catch((err) => {
  console.error('FAILED', err);
  process.exitCode = 1;
});
