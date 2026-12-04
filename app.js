/**
 * UI glue: reads the qty inputs, calls PriceCalculator.calculatePrice
 * (price-calculator.js), and renders the result. All money math lives
 * in price-calculator.js — nothing here computes a price.
 */
(function () {
  'use strict';

  function safeGetStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  // Soft access gate: keeps casual passersby out, NOT real security —
  // this is a static site, so anyone determined to look can read this
  // value straight out of the page source. Deliberately synchronous and
  // dependency-free (no Web Crypto) so it can't silently fail in
  // restrictive in-app browsers (LINE, Messenger, etc.) that block APIs
  // like crypto.subtle without raising a visible error.
  // Intentionally NOT persisted (no localStorage): the passcode prompt
  // must reappear every time the app is opened or reloaded.
  const PASSCODE = '250707';

  const lockScreen = document.getElementById('lockScreen');
  const appContent = document.getElementById('appContent');
  const lockForm = document.getElementById('lockForm');
  const passcodeInput = document.getElementById('passcodeInput');
  const lockError = document.getElementById('lockError');
  const lockAgainBtn = document.getElementById('lockAgainBtn');

  function showApp() {
    lockScreen.hidden = true;
    appContent.hidden = false;
  }

  function showLock() {
    lockScreen.hidden = false;
    appContent.hidden = true;
    passcodeInput.value = '';
    passcodeInput.focus();
  }

  lockForm.addEventListener('submit', (e) => {
    e.preventDefault();
    // Trim + lowercase before comparing: some mobile keyboards/in-app
    // browsers auto-capitalize the first letter or add a trailing space,
    // which would otherwise fail the match silently from the user's POV.
    const entered = passcodeInput.value.trim().toLowerCase();
    if (entered === PASSCODE) {
      lockError.hidden = true;
      showApp();
    } else {
      lockError.hidden = false;
      passcodeInput.value = '';
      passcodeInput.focus();
    }
  });

  lockAgainBtn.addEventListener('click', () => {
    showLock();
  });

  // Tabs: "เครื่องคำนวณ" and "ชุดข้อความ" share one page, toggled by hiding panels.
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabBtns.forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.hidden = panel.id !== btn.dataset.tab;
      });
    });
  });

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      // Fallback for browsers/contexts without Clipboard API permission
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.readOnly = true;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      try {
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        return Boolean(ok);
      } catch (fallbackErr) {
        return false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  function flashCopied(btn, defaultLabel, ok = true) {
    clearTimeout(btn._copyResetTimer);
    if (ok) {
      btn.textContent = 'คัดลอกแล้ว ✓';
      btn.classList.add('copied');
      btn.classList.remove('copy-failed');
      btn._copyResetTimer = setTimeout(() => {
        btn.textContent = defaultLabel;
        btn.classList.remove('copied');
      }, 1800);
    } else {
      btn.textContent = 'คัดลอกไม่สำเร็จ กรุณาคัดลอกเอง';
      btn.classList.add('copy-failed');
      btn.classList.remove('copied');
      btn._copyResetTimer = setTimeout(() => {
        btn.textContent = defaultLabel;
        btn.classList.remove('copy-failed');
      }, 2500);
    }
  }

  // Canned reply messages: stored as one editable list (title + text per
  // set), so the team can add or remove sets themselves instead of the
  // count being fixed in the HTML. `legacyKey` lets a first-time migration
  // pick up any edits already saved under the old per-box storage scheme.
  const MESSAGE_SETS_KEY = 'kopor.messageSets';
  const PROMO_MIGRATED_KEY = 'kopor.promoMigratedV15';
  const DEFAULT_MESSAGE_SETS = [
    {
      id: 'tracking', legacyKey: 'msg-tracking', title: 'แจ้ง Tracking',
      text: 'ถ้าหากทางร้านจัดส่งแล้วจะส่ง tracking no. ให้เลยน้าาาา',
    },
    {
      id: 'payment', legacyKey: 'msg-payment', title: 'ข้อมูลการโอนเงิน',
      text: 'สามารถโอนได้ที่บัญชี\n414-224975-0\nธนาคารไทยพาณิชย์ SCB\nศุภกร นิธิวรนันท์',
    },
    {
      id: 'packaging', legacyKey: 'msg-packaging', title: 'ประกาศแพ็กเกจใหม่',
      text: 'โก๋ขออัปเดตแพ็กเกจใหม่ของ "หมึกกังฟู" และ "กวาบี่กวาบอง" ค้าบบบ 🦑🥒\n\nกระปุกใหม่: รูปทรงอ้วนขึ้น สูงน้อยลง แต่ปริมาณกรัมเท่าเดิม! ยังคงเต็มอิ่มครับ! 💯⚖️\n\nเราเพิ่มการซีลฝาอลูมิเนียม (แทนแผ่นโฟมแบบเดิม) เพื่อล็อกความสดใหม่ และรักษาคุณภาพอาหารให้ดีที่สุดจนถึงมือคุณลูกค้าครับ\n"ปลอดภัย แน่นหนา แน่นอน!" 🔒\n\nขอบพระคุณคุณลูกค้าที่อุดหนุนและซัพพอร์ตทางร้านมาโดยตลอดนะค้าบบบ 😎🙏💖',
    },
    {
      id: 'moo', legacyKey: 'msg-moo', title: 'หมูหมัดฮุค (สินค้า)',
      text: '🐷หมูหมัดฮุค🐷\nเริ่มต้นกระปุกละ 149 บาท\n\nหมูหมักซอสสเต๊ก เนื้อสันในนุ่มละลายในปาก มันน้อย เสิร์ฟพร้อมน้ำจิ้มซีฟู้ดสูตรคุณแม่ อร่อยครบรสไม่เหมือนใคร\n\nค่าส่ง 150 บาท\nจัดส่งแบบเย็น ราคาเหมา\nรับสินค้าทันที 1-2 วัน\nSAMEDAY-DELIVERY',
    },
    {
      id: 'squid', legacyKey: 'msg-squid', title: 'หมึกกังฟู (สินค้า)',
      text: '🦑 หมึกกังฟู 🦑\nเริ่มต้นกระปุกละ 199 บาท\n\nหมึกกังฟู กรอบพรีเมียม โปรตีนล้วนๆไม่มีแป้ง หอมรสชีสแบบโรงหนัง ดิปด้วยซอสทรัฟเฟิลสุดลงตัว\n\nค่าส่ง 50 บาท\nNORMAL-DELIVERY',
    },
    {
      id: 'kwabee', legacyKey: 'msg-kwabee', title: 'กวาบี่กวาบอง (สินค้า)',
      text: '🥒 กวาบี่กวาบอง 🥒\nเริ่มต้นกระปุกละ 149 บาท\n\nแตงกวาดองซอสโชยุราดด้วยน้ำจิ้มเสฉวน คำเดียวสดชื่น ครบรส เปรี้ยว เค็ม หวาน หอมน้ำมันงาเลย\n\nค่าส่ง 150 บาท\nจัดส่งแบบเย็น ราคาเหมา\nรับสินค้าทันที 1-2 วัน\nSAMEDAY-DELIVERY',
    },
    {
      id: 'promo', legacyKey: 'msg-promo', title: 'โปรโมชั่น (2 สินค้า)',
      text: '🥒🥒🆚🐷🐷\nPromotion : กวาบี่กวาบอง/หมูหมัดฮุค\n🔸 3 กระปุก 379 บาท\n(ปกติ 447 บาท)\n💰 ประหยัดทันที 68 บาท\n\n🔥 5 กระปุก 739 บาท\nส่งฟรีทั่วประเทศ\n(ปกติ 895 บาท)\n💰 ประหยัดรวม 156 บาท\nไม่มีค่าส่งอีกต่อไป\n\n🔥 7 กระปุก 979 บาท\nส่งฟรีทั่วประเทศ\n(ปกติ 1,193 บาท)\n💰 ประหยัดรวม 214 บาท\nไม่มีค่าส่งอีกต่อไป\n\n===============\n🦑🦑🦑🦑🦑\nPromotion : หมึกกังฟู\n🔸 2 กระปุก 369 บาท\n(ปกติ 398 บาท)\n💰 ประหยัดทันที 29 บาท\n\n🔥 3 กระปุก 597 บาท\nส่งฟรีทั่วประเทศ\n(ปกติ 647 บาท)\n💰 ประหยัดรวม 50 บาท\nไม่มีค่าส่งอีกต่อไป\n\n🔥 5 กระปุก 939 บาท\nส่งฟรีทั่วประเทศ\n(ปกติ 1,045 บาท)\n💰 ประหยัดรวม 106 บาท\nไม่มีค่าส่งอีกต่อไป\n\n🎉Promotion ข้างต้นสามารถคละได้ แต่จะยึดราคาเป็นโปรของแตงกวาเลยครับ แต่จะ +50 บาทในทุกๆจำนวนหมึกที่คละเข้าไปแทนครับ',
    },
    {
      id: 'cookMoo', legacyKey: 'msg-cook-moo', title: 'วิธีทำหมู',
      text: '🐷 วิธีการทำหมู (อัปเดตใหม่เพื่อความนุ่มฟินกว่าเดิม!)\n\n▶️ เนื่องจาก Feedback จากคุณลูกค้า ทางร้านจึงได้ปรับเปลี่ยนรูปแบบใหม่นะครับ จากเดิมที่เป็นชิ้นเล็กร้านหั่นให้ เปลี่ยนเป็นชิ้นใหญ่เพื่อให้คุณลูกค้าทำเสร็จแล้วนำมาหั่นเอง ✨วิธีนี้จะได้เนื้อหมูที่นุ่มชุ่มฉ่ำกว่าเดิม และหน้าตาตรงปกตรงตามภาพขายเลยครับ 🤤\n\n──────────\n\n⏱️ ปรับเวลาการทำใหม่ (ข้างกระปุก)\n\n- เปลี่ยนจาก: อบพลิกฝั่งละ 4 นาที\n- เปลี่ยนเป็น: อบพลิกฝั่งละ 8 นาที\n- ⌛ รวมเวลา Cooking ทั้งหมด 16 นาทีครับ\n\n──────────\n\n💡 ทริคความอร่อยเพิ่มเติม\n\n- 🔪 คุณลูกค้าสามารถลองหั่นตรงกลางเพื่อเช็กความสุกได้เลยครับ\n- ▶️ เนื่องจากส่วนหมูที่ร้านใช้เป็น "สันใน" เมื่อสุกแล้วเนื้ออาจจะมีสีอมชมพูหรือแดงได้บ้างนิดหน่อยนะครับ ให้เช็กดูแค่ว่าไม่มีเลือดซึมออกมาก็ถือว่าสุกพร้อมทานแล้วครับ\n- ⚠️ ไม่แนะนำให้อบนานเกินไป ไม่งั้นเนื้อหมูอาจจะแห้งเกินไป (Overcooked) ได้ครับ',
    },
    {
      id: 'noCod', title: 'ไม่มีเก็บเงินปลายทาง (COD)',
      text: 'ขออภัยค่าคุณลูกค้า ทางร้านเรายังไม่มีชำระปลายทางนะคะ แต่มั่นใจได้ค่า ร้านเรามีหน้าร้านอยู่ที่อุดมสุข ร้าน craftfiti bkk ค่า\n\nhttps://maps.app.goo.gl/2i9QsoDT8qX4Nsuj9?g_st=ic',
    },
  ];

  function loadMessageSets() {
    let result = null;
    const saved = safeGetStorage(MESSAGE_SETS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) result = parsed;
      } catch (err) {
        // fall through to defaults below on corrupt data
      }
    }
    if (!result) {
      // First run: carry over any edits saved under the old per-box keys.
      result = DEFAULT_MESSAGE_SETS.map((m) => {
        const legacy = m.legacyKey ? safeGetStorage('kopor.msg.' + m.legacyKey) : null;
        return { id: m.id, title: m.title, text: legacy !== null ? legacy : m.text };
      });
    }

    // One-time migration for legacy 'promo' text so future user edits are never overwritten
    if (!safeGetStorage(PROMO_MIGRATED_KEY)) {
      const defaultPromo = DEFAULT_MESSAGE_SETS.find((m) => m.id === 'promo');
      if (defaultPromo) {
        const promoItem = result.find((m) => m.id === 'promo');
        if (promoItem && (!promoItem.text.includes('979 บาท') || !promoItem.text.includes('939 บาท'))) {
          promoItem.text = defaultPromo.text;
        }
      }
      safeSetStorage(PROMO_MIGRATED_KEY, '1');
    }

    return result;
  }

  let messageSets = loadMessageSets();

  function saveMessageSets() {
    safeSetStorage(MESSAGE_SETS_KEY, JSON.stringify(messageSets));
  }
  saveMessageSets(); // normalize onto the new storage key right away

  let isMessagesUnlocked = false;
  const toggleEditMessagesBtn = document.getElementById('toggleEditMessagesBtn');
  const messagesHint = document.getElementById('messagesHint');
  const messagesList = document.getElementById('messagesList');
  const addMessageBtn = document.getElementById('addMessageBtn');
  const messageSearchInput = document.getElementById('messageSearchInput');
  let messageSearchQuery = '';

  if (messageSearchInput) {
    messageSearchInput.addEventListener('input', () => {
      messageSearchQuery = messageSearchInput.value.trim().toLowerCase();
      renderMessageSets();
    });
  }

  if (toggleEditMessagesBtn) {
    toggleEditMessagesBtn.addEventListener('click', () => {
      if (isMessagesUnlocked) {
        // Currently unlocked -> save and lock
        saveMessageSets();
        isMessagesUnlocked = false;
        toggleEditMessagesBtn.textContent = '✏️ แก้ไขชุดข้อความ';
        toggleEditMessagesBtn.classList.remove('unlocked');
        if (messagesHint) {
          messagesHint.textContent = 'ล็อกอยู่เพื่อกันกดผิด — กด "✏️ แก้ไขชุดข้อความ" หากต้องการแก้ เลื่อนลำดับ หรือเพิ่ม/ลบ';
        }
        if (addMessageBtn) addMessageBtn.hidden = true;
      } else {
        // Currently locked -> unlock
        isMessagesUnlocked = true;
        toggleEditMessagesBtn.textContent = '🔒 บันทึกและล็อก';
        toggleEditMessagesBtn.classList.add('unlocked');
        if (messagesHint) {
          messagesHint.textContent = 'โหมดแก้ไข (บันทึกอัตโนมัติทันที): แก้ชื่อ/ข้อความ กด ▲▼ เลื่อนลำดับ หรือเพิ่ม/ลบ แล้วกด "🔒 บันทึกและล็อก"';
        }
        if (addMessageBtn) addMessageBtn.hidden = false;
      }
      renderMessageSets();
    });
  }

  function renderMessageSets() {
    messagesList.innerHTML = '';
    if (messageSets.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'messages-empty';

      const emptyText = document.createElement('p');
      emptyText.textContent = 'ยังไม่มีชุดข้อความ';

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'restore-defaults-btn';
      restoreBtn.textContent = 'คืนค่าชุดข้อความเริ่มต้น (9 ชุด)';
      restoreBtn.addEventListener('click', () => {
        if (window.confirm('คืนค่าชุดข้อความเริ่มต้นทั้ง 9 ชุดใช่ไหม?')) {
          messageSets = DEFAULT_MESSAGE_SETS.map((m) => ({
            id: m.id,
            title: m.title,
            text: m.text,
          }));
          saveMessageSets();
          renderMessageSets();
        }
      });

      emptyBox.appendChild(emptyText);
      emptyBox.appendChild(restoreBtn);
      messagesList.appendChild(emptyBox);
      return;
    }

    const isFiltering = Boolean(messageSearchQuery);
    const filtered = messageSets
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => {
        if (!isFiltering) return true;
        const title = (set.title || '').toLowerCase();
        const text = (set.text || '').toLowerCase();
        return title.includes(messageSearchQuery) || text.includes(messageSearchQuery);
      });

    if (filtered.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'messages-empty';

      const emptyText = document.createElement('p');
      emptyText.textContent = 'ไม่พบชุดข้อความที่ตรงกับคำค้น';

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'clear-search-btn';
      clearBtn.textContent = 'ล้างคำค้น';
      clearBtn.addEventListener('click', () => {
        messageSearchQuery = '';
        if (messageSearchInput) {
          messageSearchInput.value = '';
          messageSearchInput.focus();
        }
        renderMessageSets();
      });

      emptyBox.appendChild(emptyText);
      emptyBox.appendChild(clearBtn);
      messagesList.appendChild(emptyBox);
      return;
    }

    filtered.forEach(({ set, index }) => {
      const section = document.createElement('section');
      section.className = 'message-set';

      const header = document.createElement('div');
      header.className = 'message-set-header';

      const badge = document.createElement('span');
      badge.className = 'message-set-index';
      badge.textContent = String(index + 1);

      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'message-title';
      titleInput.value = set.title;
      titleInput.readOnly = !isMessagesUnlocked;
      titleInput.setAttribute('aria-label', 'ชื่อชุดข้อความ');
      titleInput.addEventListener('input', () => {
        set.title = titleInput.value;
        saveMessageSets();
      });

      header.appendChild(badge);
      header.appendChild(titleInput);

      const editActions = document.createElement('div');
      editActions.className = 'msg-edit-actions';
      editActions.hidden = !isMessagesUnlocked;

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'msg-move-btn';
      upBtn.dataset.dir = 'up';
      upBtn.setAttribute('aria-label', 'เลื่อนขึ้น');
      upBtn.textContent = '▲';
      upBtn.hidden = !isMessagesUnlocked;
      upBtn.disabled = index === 0 || isFiltering;
      upBtn.addEventListener('click', () => {
        if (index > 0) {
          const temp = messageSets[index];
          messageSets[index] = messageSets[index - 1];
          messageSets[index - 1] = temp;
          saveMessageSets();
          renderMessageSets();
        }
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'msg-move-btn';
      downBtn.dataset.dir = 'down';
      downBtn.setAttribute('aria-label', 'เลื่อนลง');
      downBtn.textContent = '▼';
      downBtn.hidden = !isMessagesUnlocked;
      downBtn.disabled = index === messageSets.length - 1 || isFiltering;
      downBtn.addEventListener('click', () => {
        if (index < messageSets.length - 1) {
          const temp = messageSets[index];
          messageSets[index] = messageSets[index + 1];
          messageSets[index + 1] = temp;
          saveMessageSets();
          renderMessageSets();
        }
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'msg-delete-btn';
      deleteBtn.setAttribute('aria-label', 'ลบชุดข้อความนี้');
      deleteBtn.textContent = '🗑';
      deleteBtn.hidden = !isMessagesUnlocked;
      deleteBtn.addEventListener('click', () => {
        if (window.confirm('ลบชุดข้อความ "' + (set.title || 'ไม่มีชื่อ') + '" ใช่ไหม?')) {
          messageSets = messageSets.filter((m) => m !== set);
          saveMessageSets();
          renderMessageSets();
        }
      });

      editActions.appendChild(upBtn);
      editActions.appendChild(downBtn);
      editActions.appendChild(deleteBtn);

      const textarea = document.createElement('textarea');
      textarea.className = 'message-text';
      textarea.rows = 6;
      textarea.value = set.text;
      textarea.readOnly = !isMessagesUnlocked;
      textarea.setAttribute('aria-label', 'เนื้อหาชุดข้อความ ' + (set.title || (index + 1)));
      textarea.addEventListener('input', () => {
        set.text = textarea.value;
        saveMessageSets();
      });

      const copyMsgBtn = document.createElement('button');
      copyMsgBtn.type = 'button';
      copyMsgBtn.className = 'msg-copy-btn';
      copyMsgBtn.textContent = 'คัดลอก';
      copyMsgBtn.addEventListener('click', async () => {
        const ok = await copyToClipboard(textarea.value);
        flashCopied(copyMsgBtn, 'คัดลอก', ok);
      });

      section.appendChild(header);
      section.appendChild(editActions);
      section.appendChild(textarea);
      section.appendChild(copyMsgBtn);
      messagesList.appendChild(section);
    });
  }

  addMessageBtn.addEventListener('click', () => {
    messageSets.push({ id: 'custom-' + Date.now(), title: 'ชุดข้อความใหม่', text: '' });
    messageSearchQuery = '';
    if (messageSearchInput) messageSearchInput.value = '';
    saveMessageSets();
    renderMessageSets();
    const lastTextarea = messagesList.querySelector('.message-set:last-child .message-text');
    if (lastTextarea) lastTextarea.focus();
  });

  renderMessageSets();

  const PAYMENT_INFO_KEY = 'kopor.paymentInfo';
  const DEFAULT_PAYMENT_INFO =
    'สามารถโอนได้ที่บัญชี\n' +
    '414-224975-0\n' +
    'ธนาคารไทยพาณิชย์ SCB\n' +
    'ศุภกร นิธิวรนันท์';

  const PRODUCT_LABELS = {
    squidQty: 'หมึกกังฟู',
    mooQty: 'หมูหมัดฮุค',
    kwabeeQty: 'กวาบี่กวาบอง',
  };

  const inputs = {
    squidQty: document.getElementById('squidQty'),
    mooQty: document.getElementById('mooQty'),
    kwabeeQty: document.getElementById('kwabeeQty'),
  };
  const emptyState = document.getElementById('emptyState');
  const resultBody = document.getElementById('resultBody');
  const stepsList = document.getElementById('stepsList');
  const shippingLine = document.getElementById('shippingLine');
  const grandAmount = document.getElementById('grandAmount');
  const copyBtn = document.getElementById('copyBtn');
  const resetBtn = document.getElementById('resetBtn');
  const paymentInfo = document.getElementById('paymentInfo');
  const syncPaymentMsgBtn = document.getElementById('syncPaymentMsgBtn');

  const MAX_QTY = 999;

  let lastSummaryText = '';

  // Fulfillment mode toggle: "delivery" (default, priced/texted exactly as
  // before) or "pickup" (PWA-only — see calculatePickupQuote() in
  // price-calculator.js for the pricing rule). Never persisted: always
  // resets to delivery on load/reset, same as the passcode.
  let fulfillment = 'delivery';
  const modeBtns = document.querySelectorAll('.mode-btn');
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      fulfillment = btn.dataset.mode;
      modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });
  });

  function getQty(id) {
    const n = parseInt(inputs[id].value, 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_QTY) : 0;
  }

  function readQtys() {
    return {
      squidQty: getQty('squidQty'),
      mooQty: getQty('mooQty'),
      kwabeeQty: getQty('kwabeeQty'),
    };
  }

  function fmt(n) {
    return n.toLocaleString('en-US');
  }

  function buildSummaryText(qtys, delivery, pickup) {
    const lines = ['สรุปรายการค่ะ 🧾'];
    for (const key of ['squidQty', 'mooQty', 'kwabeeQty']) {
      if (qtys[key] > 0) {
        lines.push(`- ${PRODUCT_LABELS[key]} x${qtys[key]}`);
      }
    }
    lines.push('');
    lines.push('รายละเอียดราคา:');
    for (const step of delivery.steps) {
      lines.push(step);
    }
    if (fulfillment === 'pickup') {
      lines.push('- ' + pickup.pickupLine);
    } else {
      lines.push('- ' + window.PriceCalculator.formatShippingLine(delivery.shipping));
    }
    lines.push('');
    lines.push(`ยอดชำระทั้งหมด: ${fmt(fulfillment === 'pickup' ? pickup.grand : delivery.grand)} บาท`);
    lines.push('');
    lines.push(paymentInfo.value.trim());
    lines.push('');
    lines.push('โอนแล้วส่งรูปสลิปกลับมาในแชทนี้ได้เลยนะคะ 🙏');
    return lines.join('\n');
  }

  function render() {
    const qtys = readQtys();
    const delivery = window.PriceCalculator.calculatePrice(qtys);
    const hasOrder = qtys.squidQty + qtys.mooQty + qtys.kwabeeQty > 0;

    if (!hasOrder) {
      emptyState.hidden = false;
      resultBody.hidden = true;
      lastSummaryText = '';
      return;
    }

    emptyState.hidden = true;
    resultBody.hidden = false;

    stepsList.innerHTML = '';
    for (const step of delivery.steps) {
      const li = document.createElement('li');
      li.textContent = step;
      stepsList.appendChild(li);
    }

    let pickup = null;
    if (fulfillment === 'pickup') {
      pickup = window.PriceCalculator.calculatePickupQuote(qtys.mooQty, qtys.kwabeeQty, qtys.squidQty);
      shippingLine.textContent = pickup.pickupLine;
      shippingLine.classList.toggle('free', pickup.discount > 0);
      grandAmount.textContent = fmt(pickup.grand);
    } else {
      shippingLine.textContent = window.PriceCalculator.formatShippingLine(delivery.shipping);
      shippingLine.classList.toggle('free', delivery.shipping === 0);
      grandAmount.textContent = fmt(delivery.grand);
    }

    lastSummaryText = buildSummaryText(qtys, delivery, pickup);
  }

  function clampInput(el) {
    let n = parseInt(el.value, 10);
    if (!Number.isFinite(n) || n < 0) n = 0;
    else if (n > MAX_QTY) n = MAX_QTY;
    el.value = n;
  }

  Object.values(inputs).forEach((el) => {
    el.addEventListener('focus', () => {
      setTimeout(() => el.select(), 0);
    });
    el.addEventListener('input', () => {
      const parsed = parseInt(el.value, 10);
      if (Number.isFinite(parsed) && parsed > MAX_QTY) {
        el.value = MAX_QTY;
      }
      render();
    });
    el.addEventListener('blur', () => {
      clampInput(el);
      render();
    });
  });

  document.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = inputs[btn.dataset.target];
      const current = getQty(btn.dataset.target);
      const delta = btn.dataset.action === 'inc' ? 1 : -1;
      target.value = Math.min(MAX_QTY, Math.max(0, current + delta));
      render();
    });
  });

  resetBtn.addEventListener('click', () => {
    Object.values(inputs).forEach((el) => {
      el.value = 0;
    });
    fulfillment = 'delivery';
    modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === 'delivery'));
    render();
  });

  copyBtn.addEventListener('click', async () => {
    if (!lastSummaryText) return;
    const ok = await copyToClipboard(lastSummaryText);
    flashCopied(copyBtn, 'คัดลอกข้อความสรุป', ok);
  });

  // Payment info: load from localStorage, save on every edit.
  const savedPayment = safeGetStorage(PAYMENT_INFO_KEY);
  paymentInfo.value = savedPayment !== null ? savedPayment : DEFAULT_PAYMENT_INFO;
  paymentInfo.addEventListener('input', () => {
    safeSetStorage(PAYMENT_INFO_KEY, paymentInfo.value);
    render();
  });

  if (syncPaymentMsgBtn) {
    const defaultSyncLabel = syncPaymentMsgBtn.textContent;
    syncPaymentMsgBtn.addEventListener('click', () => {
      const paymentCard = messageSets.find((m) => m.id === 'payment');
      if (paymentCard) {
        paymentCard.text = paymentInfo.value;
      } else {
        messageSets.push({
          id: 'payment',
          title: 'ข้อมูลการโอนเงิน',
          text: paymentInfo.value,
        });
      }
      saveMessageSets();
      renderMessageSets();
      clearTimeout(syncPaymentMsgBtn._syncTimer);
      syncPaymentMsgBtn.textContent = 'อัปเดตการ์ดแล้ว ✓';
      syncPaymentMsgBtn._syncTimer = setTimeout(() => {
        syncPaymentMsgBtn.textContent = defaultSyncLabel;
      }, 1800);
    });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(() => {});
    });
  }

  render();
})();
