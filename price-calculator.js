/**
 * KoPor price calculator — pure functions only, no DOM access.
 * Exported both as CommonJS (for tests) and as `window.PriceCalculator`
 * (for the browser UI), so the exact same code path is what gets tested
 * and what runs live.
 *
 * Pricing model (confirmed with Bank/owner across several sessions,
 * latest revision 2026-09-06):
 *
 * Both products ("squid" = หมึกกังฟู, "cold" = หมู/แตงกวา combined) unlock
 * free shipping at a base quantity (squid: 3, cold: 5). Past the base,
 * extra units group into discounted "blocks" — pairs/sets at their usual
 * promo rate, PLUS a "repeat-base" block (another whole base-sized batch,
 * priced at the base rate minus the shipping value already earned once)
 * — and bestBlockCombo() finds whichever combination of blocks + leftover
 * singles is cheapest for any given excess quantity, instead of a fixed
 * "divide by one number" rule. This matters once orders get large enough
 * that a repeat-base block beats plain pairs/sets (confirmed cases:
 * squid6→1144, squid9→1691, cold10→1322).
 *
 * Mixed orders (both products in one order) are priced by computing three
 * independently-justified candidates and keeping whichever is cheapest:
 *   A) merged — combined qty drives the cold table, squid units surcharge
 *      +50/กระปุก each (199-149 price difference). Original formula.
 *   B) borrow-then-excess — only valid when coldQty ≤ 5 and the combined
 *      total ≥ 5 (i.e. cold alone can't reach its own base, and hasn't
 *      overshot it either): pay the 739 base once, surcharge only the
 *      squid units actually needed to complete it, then price any
 *      leftover *pure* squid excess via squid's own block table.
 *   C) separate — each product prices independently off its own table,
 *      sharing one shipping charge.
 * Candidate B only applies in the narrow "cold hasn't formed its own
 * excess" window; outside it, A and C alone already reproduce every
 * confirmed value (this is what stops "excess squid gets its own promo"
 * from wrongly discounting cold6+squid3, where cold itself already has
 * excess — verified against every anchor below).
 *
 * Confirmed anchors this must reproduce exactly:
 *   squid2→419, squid3→597, cold3→529, cold5→739 (original Bank set)
 *   cold2+squid1→579, cold4+squid1→789, cold6+squid3→1417 (Bank-confirmed)
 *   squid2+kwabee1→629, squid3+moo2+kwabee4→1417 (real LINE OA transcripts)
 *   cold3+squid1→728 (candidate C wins — linear zone, no promo to protect)
 *   cold3+squid2→839 (candidate A/B tie — promo zone, protects the base)
 *   cold2+squid5→1258 (candidate B wins — pure squid excess earns its own pair discount)
 *   squid6→1144, squid9→1691, cold10→1322 (repeat-base blocks beat plain pairs/sets)
 *
 * Customer-readable text (2026-09-23 revision): the pricing functions
 * above no longer build any text themselves — they return `buckets`, a
 * plain description of which promo tier(s) were used and how much each
 * one costs (see the bucket shape in formatOrderSteps() below). A single
 * formatter, formatOrderSteps(), turns those buckets plus the customer's
 * actual product quantities into the numbered, per-product breakdown
 * shown to customers — allocating real product units into each bucket,
 * folding the squid +50 surcharge into the promo line it belongs to, and
 * merging repeated identical blocks into one "× N ชุด" line. This keeps
 * the money math and the wording completely separate: changing the text
 * can never change a price, and every price still flows through exactly
 * the same candidate logic described above.
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = mod;
  }
  if (root) {
    root.PriceCalculator = mod;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function formatBaht(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  // Repeat-base block value = base price − the shipping value already
  // earned once (squid base 597 unlocks 50-baht shipping; cold base 739
  // unlocks 150-baht shipping AND already includes a 6-baht product
  // discount vs linear 5×149=745, so a repeat block gives up both: 745-156=589...
  // confirmed by Bank as 739-156=583, i.e. the repeat also forgoes the
  // small product discount, not just the shipping value).
  const SQUID_BLOCKS = [
    { size: 5, value: 889, label: 'ชุดใหญ่ (ชุดละ 5 กระปุก)' }, // repeat-base block: 939-50
    { size: 3, value: 547, label: 'ชุด (ชุดละ 3 กระปุก)' }, // repeat-base block: 597-50
    { size: 2, value: 369, label: 'คู่ (คู่ละ 2 กระปุก)' },
  ];
  const COLD_BLOCKS = [
    { size: 7, value: 829, label: 'ชุดใหญ่ (ชุดละ 7 กระปุก)' }, // repeat-base block: 979-150
    { size: 5, value: 583, label: 'ชุดฐาน (ชุดละ 5 กระปุก)' }, // repeat-base block: 739-156
    { size: 3, value: 379, label: 'ชุด (ชุดละ 3 กระปุก)' },
  ];

  /**
   * Finds the cheapest way to price R extra units given a set of
   * repeatable discount blocks, with any uncovered remainder priced at
   * unitPrice each. Plain DP (R is always a small realistic order size),
   * so mixed combinations (e.g. 1 pair + 1 triple for R=5) are found
   * correctly, not just "divide by a single block size".
   * @return {{cost:number, counts:Object<number,number>, units:number}}
   */
  function bestBlockCombo(R, blocks, unitPrice) {
    const dp = new Array(R + 1);
    dp[0] = { cost: 0, from: null };
    for (let i = 1; i <= R; i++) {
      let best = { cost: dp[i - 1].cost + unitPrice, from: 'unit' };
      for (const b of blocks) {
        if (i >= b.size) {
          const cost = dp[i - b.size].cost + b.value;
          if (cost < best.cost) best = { cost, from: b.size };
        }
      }
      dp[i] = best;
    }
    const counts = {};
    let units = 0;
    let i = R;
    while (i > 0) {
      const step = dp[i].from;
      if (step === 'unit') {
        units += 1;
        i -= 1;
      } else {
        counts[step] = (counts[step] || 0) + 1;
        i -= step;
      }
    }
    return { cost: dp[R].cost, counts, units };
  }

  /**
   * Turns a bestBlockCombo() result (for squid's own block table) into
   * buckets: one `repeat` bucket (size 3, 547) per 3-block found, then one
   * `block` bucket (size 2, 369) per 2-block found, then — if any single
   * units are left over — ONE `plain` bucket covering all of them.
   */
  function squidTailBuckets(R) {
    const combo = bestBlockCombo(R, SQUID_BLOCKS, 199);
    const buckets = [];
    const repeat5Count = combo.counts[5] || 0;
    for (let i = 0; i < repeat5Count; i++) {
      buckets.push({ family: 'squid', kind: 'repeat', size: 5, price: 889 });
    }
    const repeatCount = combo.counts[3] || 0;
    for (let i = 0; i < repeatCount; i++) {
      buckets.push({ family: 'squid', kind: 'repeat', size: 3, price: 547 });
    }
    const blockCount = combo.counts[2] || 0;
    for (let i = 0; i < blockCount; i++) {
      buckets.push({ family: 'squid', kind: 'block', size: 2, price: 369 });
    }
    if (combo.units > 0) {
      buckets.push({ family: 'squid', kind: 'plain', size: combo.units, price: combo.units * 199 });
    }
    return { buckets, cost: combo.cost };
  }

  /**
   * Same idea as squidTailBuckets(), for cold's own block table: one
   * `repeat` bucket (size 7, 829) per 7-block, then one `repeat` bucket
   * (size 5, 583) per 5-block, then one `block` bucket (size 3, 379)
   * per 3-block, then one `plain` bucket for any leftover.
   */
  function coldTailBuckets(R) {
    const combo = bestBlockCombo(R, COLD_BLOCKS, 149);
    const buckets = [];
    const repeat7Count = combo.counts[7] || 0;
    for (let i = 0; i < repeat7Count; i++) {
      buckets.push({ family: 'cold', kind: 'repeat', size: 7, price: 829 });
    }
    const repeatCount = combo.counts[5] || 0;
    for (let i = 0; i < repeatCount; i++) {
      buckets.push({ family: 'cold', kind: 'repeat', size: 5, price: 583 });
    }
    const blockCount = combo.counts[3] || 0;
    for (let i = 0; i < blockCount; i++) {
      buckets.push({ family: 'cold', kind: 'block', size: 3, price: 379 });
    }
    if (combo.units > 0) {
      buckets.push({ family: 'cold', kind: 'plain', size: combo.units, price: combo.units * 149 });
    }
    return { buckets, cost: combo.cost };
  }

  /**
   * หมึกกังฟูอย่างเดียว. Base promo unlocks at qty 3 (597 บาท, free shipping)
   * and qty 5 (939 บาท, free shipping); past that, the cheapest combination
   * of blocks and repeat-base blocks is used, with any leftover single at 199.
   * @return {{total:number, shipping:number, grand:number, buckets:Array}}
   */
  function calculateSquidPrice(qty) {
    qty = Math.max(0, Math.floor(qty || 0));
    if (!qty || qty <= 0) {
      return { total: 0, shipping: 0, grand: 0, buckets: [] };
    }
    if (qty === 1) {
      return { total: 199, shipping: 50, grand: 249, buckets: [{ family: 'squid', kind: 'plain', size: 1, price: 199 }] };
    }
    if (qty === 2) {
      return { total: 369, shipping: 50, grand: 419, buckets: [{ family: 'squid', kind: 'intro', size: 2, price: 369 }] };
    }
    if (qty === 3 || qty === 4) {
      const tail = squidTailBuckets(qty - 3);
      const buckets = [{ family: 'squid', kind: 'base', size: 3, price: 597 }].concat(tail.buckets);
      const total = 597 + tail.cost;
      return { total, shipping: 0, grand: total, buckets };
    }

    const tail5 = squidTailBuckets(qty - 5);
    const total5 = 939 + tail5.cost;
    const buckets5 = [{ family: 'squid', kind: 'base', size: 5, price: 939 }].concat(tail5.buckets);

    const tail3 = squidTailBuckets(qty - 3);
    const total3 = 597 + tail3.cost;
    const buckets3 = [{ family: 'squid', kind: 'base', size: 3, price: 597 }].concat(tail3.buckets);

    if (total5 <= total3) {
      return { total: total5, shipping: 0, grand: total5, buckets: buckets5 };
    }
    return { total: total3, shipping: 0, grand: total3, buckets: buckets3 };
  }

  /**
   * หมู/แตงกวา รวมกัน (คละกันเองได้อิสระ). Base promo unlocks at qty 5
   * (739 บาท, free shipping) and qty 7 (979 บาท, free shipping); past that,
   * the cheapest combination of blocks and repeat-base blocks is used, with
   * any leftover single(s) at 149.
   * @return {{total:number, shipping:number, grand:number, buckets:Array}}
   */
  function calculateColdPrice(qty) {
    qty = Math.max(0, Math.floor(qty || 0));
    if (!qty || qty <= 0) {
      return { total: 0, shipping: 0, grand: 0, buckets: [] };
    }
    if (qty === 1) {
      return { total: 149, shipping: 150, grand: 299, buckets: [{ family: 'cold', kind: 'plain', size: 1, price: 149 }] };
    }
    if (qty === 2) {
      return { total: 298, shipping: 150, grand: 448, buckets: [{ family: 'cold', kind: 'plain', size: 2, price: 298 }] };
    }
    if (qty === 3) {
      return { total: 379, shipping: 150, grand: 529, buckets: [{ family: 'cold', kind: 'intro', size: 3, price: 379 }] };
    }
    if (qty === 4) {
      return { total: 596, shipping: 150, grand: 746, buckets: [{ family: 'cold', kind: 'plain', size: 4, price: 596 }] };
    }
    if (qty === 5 || qty === 6) {
      const tail = coldTailBuckets(qty - 5);
      const buckets = [{ family: 'cold', kind: 'base', size: 5, price: 739 }].concat(tail.buckets);
      const total = 739 + tail.cost;
      return { total, shipping: 0, grand: total, buckets };
    }

    const tail7 = coldTailBuckets(qty - 7);
    const total7 = 979 + tail7.cost;
    const buckets7 = [{ family: 'cold', kind: 'base', size: 7, price: 979 }].concat(tail7.buckets);

    const tail5 = coldTailBuckets(qty - 5);
    const total5 = 739 + tail5.cost;
    const buckets5 = [{ family: 'cold', kind: 'base', size: 5, price: 739 }].concat(tail5.buckets);

    if (total7 <= total5) {
      return { total: total7, shipping: 0, grand: total7, buckets: buckets7 };
    }
    return { total: total5, shipping: 0, grand: total5, buckets: buckets5 };
  }

  /**
   * คละ (มีทั้งหมึกและ cold ในออเดอร์เดียว): computes three independently
   * justified candidates and returns whichever is cheapest — see the
   * file-level comment above for the full reasoning and the confirmed
   * anchor values this must reproduce.
   * @return {{total:number, shipping:number, grand:number, buckets:Array}}
   */
  function calculateMixedPrice(coldQty, squidQty) {
    coldQty = Math.max(0, Math.floor(coldQty || 0));
    squidQty = Math.max(0, Math.floor(squidQty || 0));
    const total = coldQty + squidQty;
    const base = calculateColdPrice(total);

    // Candidate A: merged — combined qty into the cold table, flat +50/กระปุก
    // squid surcharge. However, any `repeat` bucket (size 5 or 7) that ends
    // up containing 100% pure squid (0 cold units) must NOT claim cold's
    // -156 repeat-shipping discount (833 vs squid's 889); route those pure
    // squid units through squidTailBuckets() so all cold buckets stay first
    // and adding a cold jar never makes an order cheaper at large quantities.
    let remCold = coldQty;
    const coldBuckets = [];
    let aTotal = 0;
    let pureSquidRepeatQty = 0;
    for (const b of base.buckets) {
      const usedCold = Math.min(remCold, b.size);
      remCold -= usedCold;
      const usedSquid = b.size - usedCold;
      if (b.family === 'cold' && b.kind === 'repeat' && usedCold === 0) {
        pureSquidRepeatQty += b.size;
      } else {
        coldBuckets.push(b);
        aTotal += b.price + usedSquid * 50;
      }
    }
    let aBuckets = coldBuckets;
    if (pureSquidRepeatQty > 0) {
      const sqTail = squidTailBuckets(pureSquidRepeatQty);
      aBuckets = coldBuckets.concat(sqTail.buckets);
      aTotal += sqTail.cost;
    }
    const candidateA = {
      total: aTotal,
      shipping: base.shipping,
      grand: aTotal + base.shipping,
      buckets: aBuckets,
    };

    const candidates = [candidateA];

    // Candidate C: separate — each product prices off its own table, one
    // shared shipping charge. Only allowed when the combined total earns
    // NO real discount from the cold table at all (isPromoZone false) —
    // otherwise it would bypass the genuine combo tier the customer only
    // gets by reaching that *combined* qty (e.g. the base-5 free-ship
    // tier), which is exactly the bug this replaced (cold3+squid2 would
    // wrongly drop to 748 instead of the correct 839 if C were allowed
    // to compete here).
    const isPromoZone = base.total !== total * 149;
    if (!isPromoZone) {
      const coldPart = calculateColdPrice(coldQty);
      const squidPart = calculateSquidPrice(squidQty);
      candidates.push({
        total: coldPart.total + squidPart.total,
        shipping: base.shipping,
        grand: coldPart.total + squidPart.total + base.shipping,
        buckets: coldPart.buckets.concat(squidPart.buckets),
      });
    }

    // Candidate B: borrow-then-excess — only when cold hasn't already
    // formed its own excess (coldQty ≤ 5) and the order reaches the
    // shared base (total ≥ 5) at all. Unlike C, B always keeps the 739
    // base intact, so it can never undercut the protected combo tier.
    // Note: no squid `base` bucket here — the excess buckets are built
    // straight off squid's own block table with no base tier of its own.
    if (coldQty <= 5 && total >= 5) {
      const borrowed = Math.min(squidQty, 5 - coldQty);
      const excessSquid = squidQty - borrowed;
      const excessTail = excessSquid > 0 ? squidTailBuckets(excessSquid) : { buckets: [], cost: 0 };
      const bTotal = 739 + borrowed * 50 + excessTail.cost;
      const bBuckets = [{ family: 'cold', kind: 'base', size: 5, price: 739 }].concat(excessTail.buckets);
      candidates.push({ total: bTotal, shipping: 0, grand: bTotal, buckets: bBuckets });
    }

    let bestCandidate = candidates[0];
    for (const c of candidates) {
      if (c.grand < bestCandidate.grand) bestCandidate = c;
    }
    return bestCandidate;
  }

  /**
   * @param {number} coldQty จำนวนกระปุกหมู/แตงกวารวมกัน (0 ได้ถ้าไม่มี)
   * @param {number} squidQty จำนวนกระปุกหมึก (0 ได้ถ้าไม่มี)
   * @return {{total:number, shipping:number, grand:number, buckets:Array}}
   */
  function calculateOrderPrice(coldQty, squidQty) {
    coldQty = Math.max(0, Math.floor(coldQty || 0));
    squidQty = Math.max(0, Math.floor(squidQty || 0));

    if (coldQty === 0 && squidQty === 0) {
      return { total: 0, shipping: 0, grand: 0, buckets: [] };
    }
    if (coldQty === 0) {
      return calculateSquidPrice(squidQty);
    }
    if (squidQty === 0) {
      return calculateColdPrice(coldQty);
    }
    return calculateMixedPrice(coldQty, squidQty);
  }

  // Family/delivery-type labels + own list price, used by formatOrderSteps().
  const FAM = { cold: 'หมู/แตงกวา', squid: 'หมึกกังฟู' };
  const SHIP = { cold: 'ส่งเย็น', squid: 'ส่งปกติ' };
  const UNIT_PRICE = { cold: 149, squid: 199 };
  const CONTENT_LABELS = [
    { key: 'moo', name: 'หมูหมัดฮุค' },
    { key: 'kwabee', name: 'กวาบี่กวาบอง' },
    { key: 'squid', name: 'หมึกกังฟู' },
  ];

  /**
   * Turns the `buckets` from calculateOrderPrice()/calculateMixedPrice()
   * into the customer-readable numbered breakdown: every promo line names
   * its product family + delivery type, lists which actual products (and
   * how many of each) landed inside it, and folds the +50/กระปุก squid
   * surcharge straight into the line it belongs to instead of showing it
   * as a separate line.
   *
   * (a) Allocation: build one queue of units — mooQty × หมูหมัดฮุค, then
   *     kwabeeQty × กวาบี่กวาบอง, then squidQty × หมึกกังฟู — and walk the
   *     buckets in order, each one taking `size` units off the front of
   *     the queue.
   * (b) Surcharge: for a `cold`-family bucket, S = the number of หมึกกังฟู
   *     units it received; surcharge = S*50. Squid-family buckets never
   *     surcharge.
   * (c) Merging: consecutive buckets with identical family/kind/size and
   *     identical per-product counts collapse into one group of `m`
   *     buckets (only `repeat`/`block` kinds ever produce m > 1).
   * (d)-(g): see docs/relay/STEPTEXT-PLAN.md section 4.3 for the exact
   *     text rules this implements; docs/relay/STEPTEXT-OUTPUT.md carries
   *     the verification against the 10 expected outputs in section 4.4.
   *
   * @param {Array} buckets
   * @param {number} mooQty
   * @param {number} kwabeeQty
   * @param {number} squidQty
   * @return {string[]}
   */
  function formatOrderSteps(buckets, mooQty, kwabeeQty, squidQty) {
    mooQty = mooQty || 0;
    kwabeeQty = kwabeeQty || 0;
    squidQty = squidQty || 0;
    const totalUnits = mooQty + kwabeeQty + squidQty;

    const queue = [];
    for (let i = 0; i < mooQty; i++) queue.push('moo');
    for (let i = 0; i < kwabeeQty; i++) queue.push('kwabee');
    for (let i = 0; i < squidQty; i++) queue.push('squid');

    let consumed = 0;
    const allocated = buckets.map((bucket) => {
      const counts = { moo: 0, kwabee: 0, squid: 0 };
      for (let i = 0; i < bucket.size; i++) {
        const unit = queue[consumed];
        if (unit === undefined) {
          throw new Error('formatOrderSteps: bucket sizes exceed the total number of units');
        }
        if (bucket.family === 'squid' && unit !== 'squid') {
          throw new Error('formatOrderSteps: squid-family bucket received a non-squid unit');
        }
        counts[unit] += 1;
        consumed += 1;
      }
      return { bucket, counts };
    });
    if (consumed !== totalUnits) {
      throw new Error('formatOrderSteps: bucket sizes do not sum to the total number of units');
    }

    // (c) Merge consecutive buckets with identical family/kind/size/counts.
    const groups = [];
    allocated.forEach((item) => {
      const last = groups[groups.length - 1];
      if (
        last &&
        last.bucket.family === item.bucket.family &&
        last.bucket.kind === item.bucket.kind &&
        last.bucket.size === item.bucket.size &&
        last.counts.moo === item.counts.moo &&
        last.counts.kwabee === item.counts.kwabee &&
        last.counts.squid === item.counts.squid
      ) {
        last.m += 1;
      } else {
        groups.push({ bucket: item.bucket, counts: item.counts, m: 1 });
      }
    });

    const baseSeen = {};
    const nextRepeatNum = {};

    return groups.map((group, index) => {
      const bucket = group.bucket;
      const m = group.m;
      const family = bucket.family;
      const N = bucket.size;
      const S = family === 'cold' ? group.counts.squid * m : 0;
      const P = m * bucket.price;
      const T = P + S * 50;

      if (bucket.kind === 'base') baseSeen[family] = true;

      // (d) PRICEPART — see plan section 4.3(d) for the exact rules.
      let pricePart;
      if (bucket.kind === 'repeat' && m > 1) {
        const mult = m + ' × ' + formatBaht(bucket.price);
        pricePart = S > 0
          ? mult + ' + หมึกคละ ' + S + '×50 = ' + formatBaht(T) + ' บาท'
          : '= ' + mult + ' = ' + formatBaht(P) + ' บาท';
      } else {
        pricePart = S > 0
          ? formatBaht(P) + ' + หมึกคละ ' + S + '×50 = ' + formatBaht(T) + ' บาท'
          : '= ' + formatBaht(P) + ' บาท';
      }

      const fam = FAM[family];
      const ship = SHIP[family];
      let header;
      if (bucket.kind === 'plain') {
        header = fam + ' ราคาปกติ ' + N + ' กระปุก ' + pricePart;
      } else if (bucket.kind === 'intro') {
        header = 'โปร' + fam + ' [' + ship + '] ' + N + ' กระปุก ' + pricePart;
        if (S === 0) header += ' (ปกติ ' + formatBaht(N * UNIT_PRICE[family]) + ' บาท)';
      } else if (bucket.kind === 'base') {
        header = 'โปร' + fam + ' [' + ship + '] ' + N + ' กระปุก ' + pricePart + ' (ส่งฟรี)';
      } else if (bucket.kind === 'repeat') {
        let label = '';
        if (baseSeen[family]) {
          const start = nextRepeatNum[family] || 2;
          const end = start + m - 1;
          label = m > 1 ? 'ชุดที่ ' + start + '–' + end + ' ' : 'ชุดที่ ' + start + ' ';
          nextRepeatNum[family] = end + 1;
        }
        header = 'โปร' + fam + ' [' + ship + '] ' + N + ' กระปุก ' + label + pricePart + ' (ไม่คิดค่าส่งซ้ำ)';
      } else {
        // block
        header = m > 1
          ? 'โปร' + fam + ' [' + ship + '] ' + N + ' กระปุก × ' + m + ' ชุด ' + pricePart
          : 'โปร' + fam + ' [' + ship + '] ' + N + ' กระปุก ' + pricePart;
      }

      // (e) Contents line.
      const contents = CONTENT_LABELS
        .map((c) => ({ name: c.name, count: group.counts[c.key] * m }))
        .filter((c) => c.count > 0)
        .map((c) => c.name + ' ' + c.count)
        .join(' + ');

      // (f) Final line.
      return (index + 1) + ') ' + header + '\n   ' + contents;
    });
  }

  /**
   * `150` → "ค่าจัดส่ง (ส่งเย็น) = 150 บาท", `50` → "ค่าจัดส่ง (ส่งปกติ) = 50 บาท",
   * `0` → "ค่าจัดส่ง = ฟรี 🎉", any other value → "ค่าจัดส่ง = X บาท".
   */
  function formatShippingLine(shipping) {
    if (shipping === 150) return 'ค่าจัดส่ง (ส่งเย็น) = 150 บาท';
    if (shipping === 50) return 'ค่าจัดส่ง (ส่งปกติ) = 50 บาท';
    if (shipping === 0) return 'ค่าจัดส่ง = ฟรี 🎉';
    return 'ค่าจัดส่ง = ' + formatBaht(shipping) + ' บาท';
  }

  /**
   * Adapts calculateOrderPrice to the app's product names and turns the
   * result's buckets into customer-readable steps text.
   * @param {{squidQty:number, mooQty:number, kwabeeQty:number}} qtys
   * @returns {{steps:string[], shipping:number, grand:number}}
   */
  function calculatePrice(qtys) {
    const squidQty = Math.max(0, Math.floor(qtys.squidQty || 0));
    const mooQty = Math.max(0, Math.floor(qtys.mooQty || 0));
    const kwabeeQty = Math.max(0, Math.floor(qtys.kwabeeQty || 0));
    const coldQty = mooQty + kwabeeQty;

    const r = calculateOrderPrice(coldQty, squidQty);
    return { steps: formatOrderSteps(r.buckets, mooQty, kwabeeQty, squidQty), shipping: r.shipping, grand: r.grand };
  }

  /**
   * Same computation as calculatePrice(), taking the three quantities
   * directly instead of a qtys object, and also returning `total`.
   * @param {number} mooQty
   * @param {number} kwabeeQty
   * @param {number} squidQty
   * @returns {{total:number, shipping:number, grand:number, steps:string[]}}
   */
  function calculateOrderQuote(mooQty, kwabeeQty, squidQty) {
    mooQty = Math.max(0, Math.floor(mooQty || 0));
    kwabeeQty = Math.max(0, Math.floor(kwabeeQty || 0));
    squidQty = Math.max(0, Math.floor(squidQty || 0));
    const coldQty = mooQty + kwabeeQty;

    const r = calculateOrderPrice(coldQty, squidQty);
    return {
      total: r.total,
      shipping: r.shipping,
      grand: r.grand,
      steps: formatOrderSteps(r.buckets, mooQty, kwabeeQty, squidQty),
    };
  }

  /**
   * Store-pickup mode (PWA only — the LINE bot always prices for delivery,
   * this function does not exist there). Owner-approved rule (2026-09-24):
   * price the order EXACTLY like delivery (same promos, same steps), but
   * pickup never pays the courier — if the delivery shipping charge was
   * already 0 (a free-shipping promo was reached), refund that shipping
   * value once as an explicit discount (150 if any moo/kwabee in the
   * order, else 50) instead of charging it.
   * @param {number} mooQty
   * @param {number} kwabeeQty
   * @param {number} squidQty
   * @returns {{total:number, discount:number, grand:number, steps:string[], pickupLine:string}}
   */
  function calculatePickupQuote(mooQty, kwabeeQty, squidQty) {
    const q = calculateOrderQuote(mooQty, kwabeeQty, squidQty);
    const moo = Math.max(0, Math.floor(mooQty || 0));
    const kwabee = Math.max(0, Math.floor(kwabeeQty || 0));
    const squid = Math.max(0, Math.floor(squidQty || 0));

    if (moo + kwabee + squid === 0) {
      return { total: 0, discount: 0, grand: 0, steps: [], pickupLine: '' };
    }
    if (q.shipping > 0) {
      return { total: q.total, discount: 0, grand: q.total, steps: q.steps, pickupLine: 'รับเองที่ร้าน: ไม่มีค่าจัดส่ง' };
    }
    if (moo + kwabee > 0) {
      return {
        total: q.total,
        discount: 150,
        grand: q.total - 150,
        steps: q.steps,
        pickupLine: 'รับเองที่ร้าน: คืนค่าส่งเย็นที่รวมในโปร = -150 บาท',
      };
    }
    return {
      total: q.total,
      discount: 50,
      grand: q.total - 50,
      steps: q.steps,
      pickupLine: 'รับเองที่ร้าน: คืนค่าส่งปกติที่รวมในโปร = -50 บาท',
    };
  }

  return {
    calculateSquidPrice,
    calculateColdPrice,
    calculateMixedPrice,
    calculateOrderPrice,
    calculatePrice,
    calculateOrderQuote,
    calculatePickupQuote,
    formatOrderSteps,
    formatShippingLine,
    formatBaht,
  };
});
