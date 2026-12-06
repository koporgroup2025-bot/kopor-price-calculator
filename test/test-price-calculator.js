// Verifies calculatePrice() against the confirmed price anchors (grand
// total, shipping, and — for the cases below that specify it — the exact
// customer-readable `steps` text from docs/relay/STEPTEXT-PLAN.md section
// 4.4), plus a full-range invariant sweep and formatShippingLine() checks.
// Run with: node test/test-price-calculator.js
const {
  calculatePrice,
  calculateOrderPrice,
  calculateOrderQuote,
  calculatePickupQuote,
  formatShippingLine,
} = require('../price-calculator.js');

const cases = [
  { name: 'หมึกอย่างเดียว 2 กระปุก', qtys: { squidQty: 2, mooQty: 0, kwabeeQty: 0 }, grand: 419 },
  { name: 'หมึกอย่างเดียว 3 กระปุก', qtys: { squidQty: 3, mooQty: 0, kwabeeQty: 0 }, grand: 597 },
  { name: 'cold อย่างเดียว 3 กระปุก', qtys: { squidQty: 0, mooQty: 3, kwabeeQty: 0 }, grand: 529 },
  { name: 'cold อย่างเดียว 5 กระปุก', qtys: { squidQty: 0, mooQty: 5, kwabeeQty: 0 }, grand: 739 },
  { name: 'คละ cold 2 + หมึก 1', qtys: { squidQty: 1, mooQty: 2, kwabeeQty: 0 }, grand: 579 },
  { name: 'คละ cold 4 + หมึก 1', qtys: { squidQty: 1, mooQty: 4, kwabeeQty: 0 }, grand: 789 },
  { name: 'คละ cold 6 + หมึก 3', qtys: { squidQty: 3, mooQty: 6, kwabeeQty: 0 }, grand: 1417 },
  {
    // = 4.4 #5 (0 moo, 1 kwabee, 2 squid).
    name: 'LINE OA จริง: หมึก 2 แตงกวา 1',
    qtys: { squidQty: 2, mooQty: 0, kwabeeQty: 1 },
    grand: 629,
    shipping: 150,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 3 กระปุก 379 + หมึกคละ 2×50 = 479 บาท\n   กวาบี่กวาบอง 1 + หมึกกังฟู 2',
    ],
  },
  {
    // = 4.4 #1 (2 moo, 4 kwabee, 3 squid).
    name: 'LINE OA จริง: หมู 2 แตงกวา 4 หมึก 3',
    qtys: { squidQty: 3, mooQty: 2, kwabeeQty: 4 },
    grand: 1417,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก = 739 บาท (ส่งฟรี)\n   หมูหมัดฮุค 2 + กวาบี่กวาบอง 3',
      '2) โปรหมู/แตงกวา [ส่งเย็น] 3 กระปุก 379 + หมึกคละ 2×50 = 479 บาท\n   กวาบี่กวาบอง 1 + หมึกกังฟู 2',
      '3) หมู/แตงกวา ราคาปกติ 1 กระปุก 149 + หมึกคละ 1×50 = 199 บาท\n   หมึกกังฟู 1',
    ],
  },
  {
    // Merged (total=4 into cold table) would give 796 — but cold's own
    // 3-กระปุก promo (379) + squid full price (199) + one shipping (150)
    // = 728 is cheaper, so "separate" must win here.
    name: 'คละ cold 3 (แตงกวา) + หมึก 1 (แยกตารางต้องถูกกว่า)',
    qtys: { squidQty: 1, mooQty: 0, kwabeeQty: 3 },
    grand: 728,
    shipping: 150,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 3 กระปุก = 379 บาท (ปกติ 447 บาท)\n   กวาบี่กวาบอง 3',
      '2) หมึกกังฟู ราคาปกติ 1 กระปุก = 199 บาท\n   หมึกกังฟู 1',
    ],
  },
  {
    // total=5 hits the cold table's real base-5 free-ship promo (739 vs
    // linear 745) — that must win even though separate (cold3's own
    // 379-promo + squid2's own 369-promo = 748) computes lower.
    name: 'คละ cold 3 (หมู1+แตงกวา2) + หมึก 2 (โปรฐาน 5 ต้องชนะแม้แยกตารางถูกกว่า)',
    qtys: { squidQty: 2, mooQty: 1, kwabeeQty: 2 },
    grand: 839,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก 739 + หมึกคละ 2×50 = 839 บาท (ส่งฟรี)\n   หมูหมัดฮุค 1 + กวาบี่กวาบอง 2 + หมึกกังฟู 2',
    ],
  },
  {
    name: 'หมึกอย่างเดียว 6 กระปุก (โปรฐาน 5 + 1 กระปุก ต้องชนะ 2 repeat-base 3)',
    qtys: { squidQty: 6, mooQty: 0, kwabeeQty: 0 },
    grand: 1138,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 939 บาท (ส่งฟรี)\n   หมึกกังฟู 5',
      '2) หมึกกังฟู ราคาปกติ 1 กระปุก = 199 บาท\n   หมึกกังฟู 1',
    ],
  },
  {
    name: 'หมึกอย่างเดียว 9 กระปุก (โปรฐาน 5 + 2 คู่ = 1677)',
    qtys: { squidQty: 9, mooQty: 0, kwabeeQty: 0 },
    grand: 1677,
  },
  {
    // Beyond cold's own base(5), a repeat-base block (583/5 units) beats
    // a set-of-3 plus 2 leftovers (379+298=677) — confirmed with owner.
    name: 'cold อย่างเดียว 10 กระปุก (repeat-base block ต้องชนะชุด3+เศษ)',
    qtys: { squidQty: 0, mooQty: 10, kwabeeQty: 0 },
    grand: 1322,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก = 739 บาท (ส่งฟรี)\n   หมูหมัดฮุค 5',
      '2) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก ชุดที่ 2 = 583 บาท (ไม่คิดค่าส่งซ้ำ)\n   หมูหมัดฮุค 5',
    ],
  },
  {
    // Candidate A: total=7 hits cold 7 promo 979 + 5×50 = 1229 (cheaper than candidate B's 1258).
    name: 'คละ cold 2 (แตงกวา) + หมึก 5 (ยอดรวม 7 ได้โปร cold 7 = 979 + 5×50)',
    qtys: { squidQty: 5, mooQty: 0, kwabeeQty: 2 },
    grand: 1229,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 7 กระปุก 979 + หมึกคละ 5×50 = 1,229 บาท (ส่งฟรี)\n   กวาบี่กวาบอง 2 + หมึกกังฟู 5',
    ],
  },
  {
    // cold(5) already meets its own base alone (borrowed=0, all 3 squid
    // would be "pure excess" under candidate B = 739+547=1,286), but
    // candidate A (merge total=8 into the cold table: 739+379=1,118, +3×50
    // squid surcharge = 1,268) is cheaper and must win — this is the case
    // that showed candidate B can't be applied unconditionally once cold
    // itself already reaches/exceeds its own base.
    name: 'คละ cold 5 + หมึก 3 (cold คุมฐานเองแล้ว candidate A ต้องชนะ B)',
    qtys: { squidQty: 3, mooQty: 5, kwabeeQty: 0 },
    grand: 1268,
  },

  // --- the remaining 8 expected outputs from STEPTEXT-PLAN.md section 4.4 ---
  {
    name: '4.4 #2: squid 2',
    qtys: { squidQty: 2, mooQty: 0, kwabeeQty: 0 },
    grand: 419,
    shipping: 50,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 2 กระปุก = 369 บาท (ปกติ 398 บาท)\n   หมึกกังฟู 2',
    ],
  },
  {
    name: '4.4 #3: squid 6',
    qtys: { squidQty: 6, mooQty: 0, kwabeeQty: 0 },
    grand: 1138,
    shipping: 0,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 939 บาท (ส่งฟรี)\n   หมึกกังฟู 5',
      '2) หมึกกังฟู ราคาปกติ 1 กระปุก = 199 บาท\n   หมึกกังฟู 1',
    ],
  },
  {
    name: '4.4 #4: moo 4 + kwabee 6',
    qtys: { squidQty: 0, mooQty: 4, kwabeeQty: 6 },
    grand: 1322,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก = 739 บาท (ส่งฟรี)\n   หมูหมัดฮุค 4 + กวาบี่กวาบอง 1',
      '2) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก ชุดที่ 2 = 583 บาท (ไม่คิดค่าส่งซ้ำ)\n   กวาบี่กวาบอง 5',
    ],
  },
  {
    name: '4.4 #6: moo 3 + squid 1',
    qtys: { squidQty: 1, mooQty: 3, kwabeeQty: 0 },
    grand: 728,
    shipping: 150,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 3 กระปุก = 379 บาท (ปกติ 447 บาท)\n   หมูหมัดฮุค 3',
      '2) หมึกกังฟู ราคาปกติ 1 กระปุก = 199 บาท\n   หมึกกังฟู 1',
    ],
  },
  {
    name: '4.4 #7: moo 2 + squid 5',
    qtys: { squidQty: 5, mooQty: 2, kwabeeQty: 0 },
    grand: 1229,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 7 กระปุก 979 + หมึกคละ 5×50 = 1,229 บาท (ส่งฟรี)\n   หมูหมัดฮุค 2 + หมึกกังฟู 5',
    ],
  },
  {
    name: '4.4 #8: moo 1 + kwabee 1',
    qtys: { squidQty: 0, mooQty: 1, kwabeeQty: 1 },
    grand: 448,
    shipping: 150,
    steps: [
      '1) หมู/แตงกวา ราคาปกติ 2 กระปุก = 298 บาท\n   หมูหมัดฮุค 1 + กวาบี่กวาบอง 1',
    ],
  },
  {
    name: '4.4 #9: squid 15',
    qtys: { squidQty: 15, mooQty: 0, kwabeeQty: 0 },
    grand: 2717,
    shipping: 0,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 939 บาท (ส่งฟรี)\n   หมึกกังฟู 5',
      '2) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก ชุดที่ 2–3 = 2 × 889 = 1,778 บาท (ไม่คิดค่าส่งซ้ำ)\n   หมึกกังฟู 10',
    ],
  },
  {
    name: '4.4 #10: squid 10',
    qtys: { squidQty: 10, mooQty: 0, kwabeeQty: 0 },
    grand: 1828,
    shipping: 0,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 939 บาท (ส่งฟรี)\n   หมึกกังฟู 5',
      '2) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก ชุดที่ 2 = 889 บาท (ไม่คิดค่าส่งซ้ำ)\n   หมึกกังฟู 5',
    ],
  },

  // --- New 1,000-Baht tier promo test cases ---
  {
    name: 'หมึกอย่างเดียว 5 กระปุก (โปร 939 ส่งฟรี)',
    qtys: { squidQty: 5, mooQty: 0, kwabeeQty: 0 },
    grand: 939,
    shipping: 0,
    steps: [
      '1) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 939 บาท (ส่งฟรี)\n   หมึกกังฟู 5',
    ],
  },
  {
    name: 'หมึกอย่างเดียว 7 กระปุก (โปร 5 [939] + 1 คู่ [369])',
    qtys: { squidQty: 7, mooQty: 0, kwabeeQty: 0 },
    grand: 1308,
    shipping: 0,
  },
  {
    name: 'หมึกอย่างเดียว 8 กระปุก (โปร 5 [939] + repeat 3 [547])',
    qtys: { squidQty: 8, mooQty: 0, kwabeeQty: 0 },
    grand: 1486,
    shipping: 0,
  },
  {
    name: 'cold 7 กระปุก (หมู 4 + แตงกวา 3 โปร 979 ส่งฟรี)',
    qtys: { squidQty: 0, mooQty: 4, kwabeeQty: 3 },
    grand: 979,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 7 กระปุก = 979 บาท (ส่งฟรี)\n   หมูหมัดฮุค 4 + กวาบี่กวาบอง 3',
    ],
  },
  {
    name: 'คละ cold 6 + หมึก 1 (ยอดรวม 7 ได้โปร cold 7)',
    qtys: { squidQty: 1, mooQty: 6, kwabeeQty: 0 },
    grand: 1029,
    shipping: 0,
  },
  {
    name: 'คละ cold 5 + หมึก 2 (ยอดรวม 7 ได้โปร cold 7)',
    qtys: { squidQty: 2, mooQty: 5, kwabeeQty: 0 },
    grand: 1079,
    shipping: 0,
  },
  {
    name: 'D14 คละ cold 5 + หมึก 5 (repeat หมึกล้วนคิดเรตหมึก 889)',
    qtys: { squidQty: 5, mooQty: 5, kwabeeQty: 0 },
    grand: 1628,
    shipping: 0,
    steps: [
      '1) โปรหมู/แตงกวา [ส่งเย็น] 5 กระปุก = 739 บาท (ส่งฟรี)\n   หมูหมัดฮุค 5',
      '2) โปรหมึกกังฟู [ส่งปกติ] 5 กระปุก = 889 บาท (ไม่คิดค่าส่งซ้ำ)\n   หมึกกังฟู 5',
    ],
  },
  {
    name: 'D14 คละ cold 1 + หมึก 9 (ไม่ถูกกว่าหมึก 9)',
    qtys: { squidQty: 9, mooQty: 1, kwabeeQty: 0 },
    grand: 1828,
    shipping: 0,
  },
  {
    name: 'D14 คละ cold 1 + หมึก 19 (ไม่ถูกกว่าหมึก 19)',
    qtys: { squidQty: 19, mooQty: 1, kwabeeQty: 0 },
    grand: 3606,
    shipping: 0,
  },
];

let totalChecks = 0;
let failures = 0;

for (const c of cases) {
  totalChecks++;
  const result = calculatePrice(c.qtys);
  let pass = result.grand === c.grand;
  if (c.shipping !== undefined && result.shipping !== c.shipping) pass = false;
  if (c.steps && JSON.stringify(result.steps) !== JSON.stringify(c.steps)) pass = false;
  if (!pass) failures++;
  console.log(
    `${pass ? 'PASS' : 'FAIL'} - ${c.name}: expected ${c.grand}, got ${result.grand}`
  );
  if (!pass) {
    console.log('  steps:', result.steps);
  }
}

// Sums the {price + surcharge} of every bucket in `buckets` after
// allocating mooQty/kwabeeQty/squidQty units into them in the same order
// formatOrderSteps() would — i.e. the sum of every group's T value, which
// must always equal `total` (the surcharge is folded into the buckets,
// never added or dropped).
function sumBucketsWithSurcharge(buckets, mooQty, kwabeeQty, squidQty) {
  const queue = [];
  for (let i = 0; i < mooQty; i++) queue.push('moo');
  for (let i = 0; i < kwabeeQty; i++) queue.push('kwabee');
  for (let i = 0; i < squidQty; i++) queue.push('squid');

  let consumed = 0;
  let sum = 0;
  for (const bucket of buckets) {
    let squidCount = 0;
    for (let i = 0; i < bucket.size; i++) {
      if (queue[consumed] === 'squid') squidCount++;
      consumed++;
    }
    const surcharge = bucket.family === 'cold' ? squidCount * 50 : 0;
    sum += bucket.price + surcharge;
  }
  return sum;
}

// Full-range invariant sweep: calculateOrderQuote() must never throw, and
// the buckets it's built from must always sum (price + surcharge) to the
// same `total` calculateOrderPrice() reports.
for (let moo = 0; moo <= 8; moo++) {
  for (let kwabee = 0; kwabee <= 8; kwabee++) {
    for (let squid = 0; squid <= 12; squid++) {
      totalChecks++;
      let pass = true;
      let detail = '';
      try {
        calculateOrderQuote(moo, kwabee, squid);
        const r = calculateOrderPrice(moo + kwabee, squid);
        const computed = sumBucketsWithSurcharge(r.buckets, moo, kwabee, squid);
        if (computed !== r.total) {
          pass = false;
          detail = `bucket sum ${computed} !== total ${r.total}`;
        }
      } catch (err) {
        pass = false;
        detail = 'threw: ' + err;
      }
      if (!pass) {
        failures++;
        console.log(`FAIL - sweep moo=${moo} kwabee=${kwabee} squid=${squid}: ${detail}`);
      }
    }
  }
}
console.log(`Sweep done: moo 0..8 x kwabee 0..8 x squid 0..12 (${9 * 9 * 13} combinations checked).`);

// formatShippingLine() checks.
const shippingChecks = [
  { shipping: 150, want: 'ค่าจัดส่ง (ส่งเย็น) = 150 บาท' },
  { shipping: 50, want: 'ค่าจัดส่ง (ส่งปกติ) = 50 บาท' },
  { shipping: 0, want: 'ค่าจัดส่ง = ฟรี 🎉' },
];
for (const c of shippingChecks) {
  totalChecks++;
  const got = formatShippingLine(c.shipping);
  const pass = got === c.want;
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} - formatShippingLine(${c.shipping}): expected ${JSON.stringify(c.want)}, got ${JSON.stringify(got)}`);
}

// calculatePickupQuote() checks — store-pickup mode (PWA only). Exact
// grand/pickupLine expectations confirmed by owner 2026-09-24.
const pickupCases = [
  { args: [3, 0, 0], grand: 379, pickupLine: 'รับเองที่ร้าน: ไม่มีค่าจัดส่ง' },
  { args: [4, 0, 0], grand: 596, pickupLine: 'รับเองที่ร้าน: ไม่มีค่าจัดส่ง' },
  { args: [5, 0, 0], grand: 589, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [10, 0, 0], grand: 1172, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [0, 0, 2], grand: 369, pickupLine: 'รับเองที่ร้าน: ไม่มีค่าจัดส่ง' },
  { args: [0, 0, 3], grand: 547, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งปกติที่รวมในโปร = -50 บาท' },
  { args: [0, 0, 5], grand: 889, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งปกติที่รวมในโปร = -50 บาท' },
  { args: [0, 0, 6], grand: 1088, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งปกติที่รวมในโปร = -50 บาท' },
  { args: [4, 3, 0], grand: 829, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [2, 4, 3], grand: 1267, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [3, 0, 1], grand: 578, pickupLine: 'รับเองที่ร้าน: ไม่มีค่าจัดส่ง' },
  { args: [0, 0, 0], grand: 0, pickupLine: '' },
  { args: [1, 0, 9], grand: 1678, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [1, 0, 14], grand: 2567, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
  { args: [1, 0, 19], grand: 3456, pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท' },
];
for (const c of pickupCases) {
  totalChecks++;
  const result = calculatePickupQuote(c.args[0], c.args[1], c.args[2]);
  const pass = result.grand === c.grand && result.pickupLine === c.pickupLine;
  if (!pass) failures++;
  console.log(
    `${pass ? 'PASS' : 'FAIL'} - calculatePickupQuote(${c.args.join(',')}): expected grand=${c.grand} pickupLine=${JSON.stringify(c.pickupLine)}, got grand=${result.grand} pickupLine=${JSON.stringify(result.pickupLine)}`
  );
}

// Sweep: pickup steps must equal delivery steps, and pickup.grand must
// equal delivery.grand minus the exact refund/no-charge rule for every
// non-empty combo moo 0..8 x kwabee 0..8 x squid 0..12.
for (let moo = 0; moo <= 8; moo++) {
  for (let kwabee = 0; kwabee <= 8; kwabee++) {
    for (let squid = 0; squid <= 12; squid++) {
      if (moo + kwabee + squid === 0) continue;
      totalChecks++;
      const delivery = calculateOrderQuote(moo, kwabee, squid);
      const pickup = calculatePickupQuote(moo, kwabee, squid);
      const expectedDelta = delivery.shipping > 0 ? delivery.shipping : (moo + kwabee > 0 ? 150 : 50);
      let pass = true;
      let detail = '';
      if (JSON.stringify(pickup.steps) !== JSON.stringify(delivery.steps)) {
        pass = false;
        detail = 'steps mismatch';
      }
      if (pickup.grand !== delivery.grand - expectedDelta) {
        pass = false;
        detail += ` grand ${pickup.grand} !== ${delivery.grand - expectedDelta}`;
      }
      if (pickup.grand > delivery.grand) {
        pass = false;
        detail += ' pickup.grand > delivery.grand';
      }
      if (!pass) {
        failures++;
        console.log(`FAIL - pickup sweep moo=${moo} kwabee=${kwabee} squid=${squid}: ${detail}`);
      }
    }
  }
}
console.log(`Pickup sweep done: moo 0..8 x kwabee 0..8 x squid 0..12, non-empty combos checked.`);

// Sweep: bucket-order & monotonicity invariants across cold 0..20 x squid 0..20.
// All `cold`-family buckets must appear strictly before any `squid`-family bucket,
// and for non-empty orders the ONLY transitions where +1 cold or +1 squid lowers
// `grand` (in delivery OR pickup) are the two intentional 4->5 free-shipping
// thresholds: (4, 0) -> (5, 0) and (1, 3) -> (2, 3).
const allowedColdDrops = new Set(['4,0', '1,3']);
for (let c = 0; c <= 20; c++) {
  for (let s = 0; s <= 20; s++) {
    totalChecks++;
    const r = calculateOrderPrice(c, s);
    let seenSquidBucket = false;
    for (const b of r.buckets) {
      if (b.family === 'squid') {
        seenSquidBucket = true;
      } else if (seenSquidBucket) {
        failures++;
        console.log(`FAIL - bucket order c=${c} s=${s}: cold bucket after squid bucket`);
        break;
      }
    }

    if (c + s === 0) continue;
    const p = calculatePickupQuote(c, 0, s);

    if (c < 20) {
      totalChecks++;
      const rNextC = calculateOrderPrice(c + 1, s);
      const pNextC = calculatePickupQuote(c + 1, 0, s);
      const isAllowed = allowedColdDrops.has(`${c},${s}`);
      if (rNextC.grand < r.grand && !isAllowed) {
        failures++;
        console.log(`FAIL - delivery +1 cold drop (${c},${s})->(${c + 1},${s}): ${r.grand} -> ${rNextC.grand}`);
      }
      if (pNextC.grand < p.grand && !isAllowed) {
        failures++;
        console.log(`FAIL - pickup +1 cold drop (${c},${s})->(${c + 1},${s}): ${p.grand} -> ${pNextC.grand}`);
      }
    }

    if (s < 20) {
      totalChecks++;
      const rNextS = calculateOrderPrice(c, s + 1);
      const pNextS = calculatePickupQuote(c, 0, s + 1);
      if (rNextS.grand < r.grand) {
        failures++;
        console.log(`FAIL - delivery +1 squid drop (${c},${s})->(${c},${s + 1}): ${r.grand} -> ${rNextS.grand}`);
      }
      if (pNextS.grand < p.grand) {
        failures++;
        console.log(`FAIL - pickup +1 squid drop (${c},${s})->(${c},${s + 1}): ${p.grand} -> ${pNextS.grand}`);
      }
    }
  }
}
console.log(`Monotonicity & bucket-order sweep done: cold 0..20 x squid 0..20 checked.`);

if (failures > 0) {
  console.log(`\n${failures} test(s) failed.`);
  process.exit(1);
} else {
  console.log(`\nAll ${totalChecks} test cases passed.`);
}
