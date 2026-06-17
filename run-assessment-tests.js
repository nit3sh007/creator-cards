// run-assessment-tests.js
// usage: BASE_URL=https://your-app.onrender.com node run-assessment-tests.js
// defaults to http://localhost:3000 if BASE_URL isn't set

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const REF = 'crt_8f2k1m9x4p7w3q5z';
const REF2 = 'crt_a1b2c3d4e5f6g7h8';
const REF3 = 'crt_x9y8z7w6v5u4t3s2';
const REF4 = 'crt_q1w2e3r4t5y6u7i8';

let pass = 0;
let fail = 0;

async function req(method, path, body) {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

function check(name, condition, details) {
  if (condition) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}  ${details || ''}`);
  }
}

async function cleanup() {
  // best effort, ignore results - lets this script be rerun against the same db
  await req('DELETE', '/creator-cards/george-cooks', { creator_reference: REF });
  await req('DELETE', '/creator-cards/ada-designs-things', { creator_reference: REF2 });
  await req('DELETE', '/creator-cards/vip-rate-card', { creator_reference: REF3 });
  await req('DELETE', '/creator-cards/my-draft-card', { creator_reference: REF4 });
  await req('DELETE', '/creator-cards/another-george', { creator_reference: REF4 });
  await req('DELETE', '/creator-cards/secret-card', { creator_reference: REF4 });
  await req('DELETE', '/creator-cards/public-card', { creator_reference: REF4 });
  await req('DELETE', '/creator-cards/bad-status-card', { creator_reference: REF4 });
}

async function run() {
  console.log(`Testing ${BASE_URL}\n`);
  await cleanup();

  // TC1
  let r = await req('POST', '/creator-cards', {
    title: 'George Cooks',
    description: 'Weekly cooking podcast',
    slug: 'george-cooks',
    creator_reference: REF,
    links: [{ title: 'YouTube', url: 'https://youtube.com/@georgecooks' }],
    service_rates: {
      currency: 'NGN',
      rates: [{ name: 'IG Story Post', description: 'One story mention', amount: 5000000 }],
    },
    status: 'published',
  });
  check(
    'TC1 full creation',
    r.status === 200 && r.json.data.access_type === 'public' && r.json.data.id && !r.json.data._id,
    JSON.stringify(r.json)
  );

  // TC2
  r = await req('POST', '/creator-cards', {
    title: 'Ada Designs Things',
    creator_reference: REF2,
    status: 'published',
  });
  check('TC2 slug auto-generation', r.status === 200 && r.json.data.slug === 'ada-designs-things', JSON.stringify(r.json));

  // TC3
  r = await req('POST', '/creator-cards', {
    title: 'VIP Rate Card',
    creator_reference: REF3,
    status: 'published',
    access_type: 'private',
    access_code: 'A1B2C3',
  });
  check('TC3 private card creation', r.status === 200 && r.json.data.access_code === 'A1B2C3', JSON.stringify(r.json));

  // setup: draft card for TC12
  await req('POST', '/creator-cards', {
    title: 'My Draft Card',
    creator_reference: REF4,
    status: 'draft',
  });

  // TC4
  r = await req('GET', '/creator-cards/george-cooks');
  check('TC4 retrieve public published', r.status === 200 && r.json.data.id && !('access_code' in r.json.data), JSON.stringify(r.json));

  // TC5
  r = await req('GET', '/creator-cards/vip-rate-card?access_code=A1B2C3');
  check('TC5 retrieve private correct pin', r.status === 200 && !('access_code' in r.json.data), JSON.stringify(r.json));

  // TC6
  r = await req('DELETE', '/creator-cards/ada-designs-things', { creator_reference: REF2 });
  check('TC6 delete a card', r.status === 200 && r.json.data.deleted !== null, JSON.stringify(r.json));

  // TC7
  r = await req('POST', '/creator-cards', {
    title: 'Another George',
    slug: 'george-cooks',
    creator_reference: REF4,
    status: 'published',
  });
  check('TC7 duplicate slug -> SL02', r.status === 400 && r.json.code === 'SL02', JSON.stringify(r.json));

  // TC8
  r = await req('POST', '/creator-cards', {
    title: 'Secret Card',
    creator_reference: REF4,
    status: 'published',
    access_type: 'private',
  });
  check('TC8 missing access_code -> AC01', r.status === 400 && r.json.code === 'AC01', JSON.stringify(r.json));

  // TC9
  r = await req('POST', '/creator-cards', {
    title: 'Public Card',
    creator_reference: REF4,
    status: 'published',
    access_type: 'public',
    access_code: 'A1B2C3',
  });
  check('TC9 access_code on public -> AC05', r.status === 400 && r.json.code === 'AC05', JSON.stringify(r.json));

  // TC10
  r = await req('POST', '/creator-cards', {
    title: 'Bad Status Card',
    creator_reference: REF4,
    status: 'archived',
  });
  check('TC10 invalid status enum -> 400', r.status === 400, JSON.stringify(r.json));

  // TC11
  r = await req('GET', '/creator-cards/does-not-exist-123');
  check('TC11 non-existent -> NF01', r.status === 404 && r.json.code === 'NF01', JSON.stringify(r.json));

  // TC12
  r = await req('GET', '/creator-cards/my-draft-card');
  check('TC12 draft -> NF02', r.status === 404 && r.json.code === 'NF02', JSON.stringify(r.json));

  // TC13
  r = await req('GET', '/creator-cards/vip-rate-card');
  check('TC13 private no pin -> AC03', r.status === 403 && r.json.code === 'AC03', JSON.stringify(r.json));

  // TC14
  r = await req('GET', '/creator-cards/vip-rate-card?access_code=WRONG1');
  check('TC14 private wrong pin -> AC04', r.status === 403 && r.json.code === 'AC04', JSON.stringify(r.json));

  // TC15
  r = await req('DELETE', '/creator-cards/does-not-exist-123', { creator_reference: REF4 });
  check('TC15 delete non-existent -> NF01', r.status === 404 && r.json.code === 'NF01', JSON.stringify(r.json));

  // TC16
  r = await req('GET', '/creator-cards/ada-designs-things');
  check('TC16 retrieve deleted -> NF01', r.status === 404 && r.json.code === 'NF01', JSON.stringify(r.json));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

run();