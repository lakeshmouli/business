/* =========================================================
   Niyansh Real Estates — Interactive Application Logic
   Zero external dependencies (Vanilla ES6)
   ========================================================= */
(function () {
  'use strict';

  const SITE_CONFIG = window.NIYANSH_CONFIG || {
    waNumber: '917013795769',
    googleSheetUrl: '',
    siteUrl: 'https://yourdomain.com'
  };
  const I18N = window.NIYANSH_I18N || { te: {}, metaTitle: {}, cardWaText: {} };
  const TE = I18N.te || {};
  const CARD_WA_TEXT = I18N.cardWaText || {};

  // 1. Dynamic footer year
  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // 2. Snapshot English text/placeholders/aria directly from DOM
  const META_TITLE = {
    en: document.title,
    te: (I18N.metaTitle && I18N.metaTitle.te) || document.title
  };

  const enTextCache = new Map();
  const enPhCache = new Map();
  const enAriaCache = new Map();

  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    enTextCache.set(el, el.textContent);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
    enPhCache.set(el, el.getAttribute('placeholder') || '');
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
    enAriaCache.set(el, el.getAttribute('aria-label') || '');
  });

  const langButtons = document.querySelectorAll('.lang-btn');
  let currentLang = 'en';
  let lastSheetState = 'none'; // 'none' | 'saved' | 'unset' | 'err'

  // Shared Helpers
  const inrExactFmt = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  });

  function formatIndianShort(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return '\u20B90';
    if (amount >= 1e7) {
      const val = (amount / 1e7).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
      return '\u20B9' + val + (currentLang === 'te' ? ' కోట్లు' : ' Cr');
    }
    if (amount >= 1e5) {
      const val = (amount / 1e5).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
      return '\u20B9' + val + (currentLang === 'te' ? ' లక్షలు' : ' Lakhs');
    }
    return inrExactFmt.format(Math.round(amount));
  }

  function formatPct(num) {
    if (!Number.isFinite(num) || num <= 0) return '0%';
    return num.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') + '%';
  }

  function copySummary(text, labelEl, copyKey, copiedKey, timerRef) {
    function flashCopied() {
      labelEl.textContent = currentLang === 'te' ? TE[copiedKey] : 'Copied!';
      clearTimeout(timerRef.id);
      timerRef.id = setTimeout(function () {
        labelEl.textContent = currentLang === 'te' ? TE[copyKey] : 'Copy';
      }, 1800);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(flashCopied).catch(function () {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        flashCopied();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  function renderSheetStatus() {
    const el = document.getElementById('sheet-status');
    if (!el) return;
    el.classList.remove('is-warn', 'is-err');
    if (lastSheetState === 'none') {
      el.textContent = '';
    } else if (lastSheetState === 'saved') {
      el.textContent = currentLang === 'te'
        ? TE['form.sheetSaved']
        : 'Enquiry logged to our Google Sheet.';
    } else if (lastSheetState === 'unset') {
      el.classList.add('is-warn');
      el.textContent = currentLang === 'te'
        ? TE['form.sheetUnset']
        : 'Note: Google Sheet URL not connected yet (WhatsApp message is ready).';
    } else {
      el.classList.add('is-err');
      el.textContent = currentLang === 'te'
        ? TE['form.sheetError']
        : 'Could not reach Google Sheet — please finish sending via WhatsApp.';
    }
  }

  // 3. Land Area Converter (exact Sq. Ft base)
  //    1 Sq. Yd = 9 Sq. Ft | 1 Cent = 435.6 Sq. Ft | 1 Acre = 43,560 Sq. Ft | 1 Sq. M = 1 / 0.09290304 Sq. Ft
  const TO_SQFT = {
    sqyd: 9,
    cent: 435.6,
    acre: 43560,
    sqft: 1,
    sqm: 1 / 0.09290304
  };

  const convValueEl = document.getElementById('conv-value');
  const convUnitEl = document.getElementById('conv-unit');
  const convRateEl = document.getElementById('conv-rate');
  const convRateUnitEl = document.getElementById('conv-rate-unit');
  const convPriceMainEl = document.getElementById('conv-price-main');
  const convPriceSubEl = document.getElementById('conv-price-sub');
  const convWaLink = document.getElementById('conv-wa-link');
  const convCopyBtn = document.getElementById('conv-copy');
  const convCopyLabel = document.getElementById('conv-copy-label');
  const convResetBtn = document.getElementById('conv-reset');
  const unitCards = document.querySelectorAll('[data-unit-card]');
  const presetChips = document.querySelectorAll('[data-preset-val]');

  const outEls = {
    sqyd: document.getElementById('out-sqyd'),
    cent: document.getElementById('out-cent'),
    acre: document.getElementById('out-acre'),
    sqft: document.getElementById('out-sqft'),
    sqm: document.getElementById('out-sqm')
  };

  let lastConverterTotal = 0;

  const numFmtCache = new Map();
  function formatArea(value) {
    if (!Number.isFinite(value) || value === 0) return '0';
    const abs = Math.abs(value);
    let maxFrac = 3;
    if (abs >= 1000) maxFrac = 2;
    else if (abs < 0.01) maxFrac = 6;
    else if (abs < 1) maxFrac = 5;

    if (!numFmtCache.has(maxFrac)) {
      numFmtCache.set(maxFrac, new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxFrac
      }));
    }
    return numFmtCache.get(maxFrac).format(value);
  }

  function unitLabel(code) {
    const key = 'unit.' + code;
    if (currentLang === 'te' && TE[key]) return TE[key];
    const fallback = {
      sqyd: 'Sq. Yards (Gajam)',
      cent: 'Cents',
      acre: 'Acres',
      sqft: 'Sq. Feet',
      sqm: 'Sq. Meters'
    };
    return fallback[code] || code;
  }

  function renderConverter() {
    if (!convValueEl || !convUnitEl) return;

    const rawVal = parseFloat(convValueEl.value);
    const srcUnit = convUnitEl.value;
    const safeVal = Number.isFinite(rawVal) && rawVal > 0 ? rawVal : 0;
    const sqft = safeVal * TO_SQFT[srcUnit];

    Object.keys(outEls).forEach(function (unit) {
      if (outEls[unit]) {
        outEls[unit].textContent = formatArea(sqft / TO_SQFT[unit]);
      }
    });

    unitCards.forEach(function (card) {
      card.classList.toggle('is-source', card.getAttribute('data-unit-card') === srcUnit);
    });

    const rawRate = convRateEl ? parseFloat(convRateEl.value) : NaN;
    const rateUnit = convRateUnitEl ? convRateUnitEl.value : 'sqyd';
    const validRate = Number.isFinite(rawRate) && rawRate > 0 && safeVal > 0;

    if (validRate) {
      lastConverterTotal = (sqft / TO_SQFT[rateUnit]) * rawRate;
      if (convPriceMainEl) convPriceMainEl.textContent = formatIndianShort(lastConverterTotal);
      if (convPriceSubEl) convPriceSubEl.textContent = inrExactFmt.format(Math.round(lastConverterTotal));
    } else {
      lastConverterTotal = 0;
      if (convPriceMainEl) convPriceMainEl.textContent = '\u2014';
      if (convPriceSubEl) {
        convPriceSubEl.textContent = currentLang === 'te'
          ? TE['conv.estHint']
          : 'Enter a rate to estimate total cost';
      }
    }

    if (convWaLink) {
      let waText;
      if (safeVal > 0) {
        waText = currentLang === 'te'
          ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, నేను సుమారు ' + formatArea(safeVal) + ' ' + unitLabel(srcUnit) + ' (' + formatArea(sqft / TO_SQFT.sqyd) + ' గజాలు / ' + formatArea(sqft / TO_SQFT.cent) + ' సెంట్లు) విస్తీర్ణం గల స్థలం కోసం చూస్తున్నాను. దయచేసి అందుబాటులో ఉన్న వివరాలు పంపండి.'
          : 'Hello Niyansh Real Estates, I am looking for a property around ' + formatArea(safeVal) + ' ' + unitLabel(srcUnit) + ' (' + formatArea(sqft / TO_SQFT.sqyd) + ' Sq. Yds / ' + formatArea(sqft / TO_SQFT.cent) + ' Cents) in Rajahmundry. Please share available options.';
      } else {
        waText = currentLang === 'te'
          ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, రాజమండ్రిలో అందుబాటులో ఉన్న ప్రాపర్టీల వివరాలు కావాలి.'
          : 'Hello Niyansh Real Estates, I am interested in properties in Rajahmundry.';
      }
      convWaLink.setAttribute('href', 'https://wa.me/' + SITE_CONFIG.waNumber + '?text=' + encodeURIComponent(waText));
    }
  }

  if (convValueEl) convValueEl.addEventListener('input', renderConverter);
  if (convUnitEl) convUnitEl.addEventListener('change', renderConverter);
  if (convRateEl) convRateEl.addEventListener('input', renderConverter);
  if (convRateUnitEl) convRateUnitEl.addEventListener('change', renderConverter);

  presetChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (!convValueEl || !convUnitEl) return;
      convValueEl.value = chip.getAttribute('data-preset-val') || '301';
      convUnitEl.value = chip.getAttribute('data-preset-unit') || 'sqyd';
      renderConverter();
    });
  });

  if (convResetBtn) {
    convResetBtn.addEventListener('click', function () {
      if (convValueEl) convValueEl.value = '';
      if (convRateEl) convRateEl.value = '';
      if (convUnitEl) convUnitEl.value = 'sqyd';
      renderConverter();
      if (convValueEl) convValueEl.focus();
    });
  }

  const convCopyTimer = { id: null };
  if (convCopyBtn && convCopyLabel) {
    convCopyBtn.addEventListener('click', function () {
      const lines = [
        currentLang === 'te' ? 'భూమి కొలతల వివరాలు:' : 'Land Area Conversion:',
        unitLabel('sqyd') + ': ' + (outEls.sqyd ? outEls.sqyd.textContent : '0'),
        unitLabel('cent') + ': ' + (outEls.cent ? outEls.cent.textContent : '0'),
        unitLabel('acre') + ': ' + (outEls.acre ? outEls.acre.textContent : '0'),
        unitLabel('sqft') + ': ' + (outEls.sqft ? outEls.sqft.textContent : '0'),
        unitLabel('sqm') + ': ' + (outEls.sqm ? outEls.sqm.textContent : '0')
      ];
      if (convPriceMainEl && convPriceMainEl.textContent !== '\u2014') {
        lines.push((currentLang === 'te' ? 'అంచనా విలువ: ' : 'Estimated Value: ') + convPriceMainEl.textContent + ' (' + convPriceSubEl.textContent + ')');
      }
      copySummary(lines.join('\n'), convCopyLabel, 'conv.copy', 'conv.copied', convCopyTimer);
    });
  }

  // 4. Compact AP Registration & Stamp Duty Estimator
  const regValueEl = document.getElementById('reg-value');
  const regSyncBtn = document.getElementById('reg-sync-btn');
  const regSyncMsg = document.getElementById('reg-sync-msg');
  const regPresetChips = document.querySelectorAll('.reg-preset-chip');
  const regStampPctEl = document.getElementById('reg-stamp-pct');
  const regTransferPctEl = document.getElementById('reg-transfer-pct');
  const regFeePctEl = document.getElementById('reg-fee-pct');
  const regMiscEl = document.getElementById('reg-misc');
  const regOutStamp = document.getElementById('reg-out-stamp');
  const regOutStampPct = document.getElementById('reg-out-stamp-pct');
  const regOutTransfer = document.getElementById('reg-out-transfer');
  const regOutTransferPct = document.getElementById('reg-out-transfer-pct');
  const regOutFee = document.getElementById('reg-out-fee');
  const regOutFeePct = document.getElementById('reg-out-fee-pct');
  const regOutMisc = document.getElementById('reg-out-misc');
  const regTotalMain = document.getElementById('reg-total-main');
  const regTotalSub = document.getElementById('reg-total-sub');
  const regAllInMain = document.getElementById('reg-allin-main');
  const regAllInSub = document.getElementById('reg-allin-sub');
  const regResetRatesBtn = document.getElementById('reg-reset-rates');
  const regCopyBtn = document.getElementById('reg-copy');
  const regCopyLabel = document.getElementById('reg-copy-label');
  const regWaLink = document.getElementById('reg-wa-link');

  let regSyncState = 'none';

  function safePct(inputEl) {
    if (!inputEl) return 0;
    const val = parseFloat(inputEl.value);
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.min(val, 100);
  }

  function safeAmount(inputEl) {
    if (!inputEl) return 0;
    const val = parseFloat(inputEl.value);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }

  function renderSyncMsg() {
    if (!regSyncMsg) return;
    if (regSyncState === 'none') {
      regSyncMsg.classList.add('hidden');
      return;
    }
    regSyncMsg.classList.remove('hidden');
    if (regSyncState === 'ok') {
      regSyncMsg.classList.remove('is-warn');
      regSyncMsg.textContent = currentLang === 'te'
        ? TE['stamp.syncOk']
        : 'Pulled estimated plot value from Land Area Converter.';
    } else {
      regSyncMsg.classList.add('is-warn');
      regSyncMsg.textContent = currentLang === 'te'
        ? TE['stamp.syncEmpty']
        : 'Enter an optional rate in the Land Area Converter above first.';
    }
  }

  function renderRegistration() {
    if (!regValueEl) return;

    const propVal = safeAmount(regValueEl);
    const stampPct = safePct(regStampPctEl);
    const transferPct = safePct(regTransferPctEl);
    const feePct = safePct(regFeePctEl);
    const miscAmt = safeAmount(regMiscEl);

    const stampAmt = propVal * (stampPct / 100);
    const transferAmt = propVal * (transferPct / 100);
    const feeAmt = propVal * (feePct / 100);
    const totalPct = stampPct + transferPct + feePct;
    const totalCharges = stampAmt + transferAmt + feeAmt + miscAmt;
    const allIn = propVal + totalCharges;

    if (regOutStamp) regOutStamp.textContent = formatIndianShort(stampAmt);
    if (regOutStampPct) regOutStampPct.textContent = formatPct(stampPct);
    if (regOutTransfer) regOutTransfer.textContent = formatIndianShort(transferAmt);
    if (regOutTransferPct) regOutTransferPct.textContent = formatPct(transferPct);
    if (regOutFee) regOutFee.textContent = formatIndianShort(feeAmt);
    if (regOutFeePct) regOutFeePct.textContent = formatPct(feePct);
    if (regOutMisc) regOutMisc.textContent = formatIndianShort(miscAmt);

    if (regTotalMain) regTotalMain.textContent = formatIndianShort(totalCharges);
    if (regTotalSub) {
      const pctPart = currentLang === 'te'
        ? 'విలువలో ' + formatPct(totalPct)
        : formatPct(totalPct) + ' of value';
      const miscPart = miscAmt > 0
        ? (currentLang === 'te' ? ' + ఇతర ఖర్చులు' : ' + misc.')
        : '';
      regTotalSub.textContent = inrExactFmt.format(Math.round(totalCharges)) + ' \u2022 ' + pctPart + miscPart;
    }

    if (regAllInMain) regAllInMain.textContent = formatIndianShort(allIn);
    if (regAllInSub) regAllInSub.textContent = inrExactFmt.format(Math.round(allIn));

    if (regWaLink) {
      let waText;
      if (propVal > 0) {
        waText = currentLang === 'te'
          ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, సుమారు ' + formatIndianShort(propVal) + ' విలువ గల ప్లాట్‌కు రిజిస్ట్రేషన్ ఖర్చు అంచనా ' + formatIndianShort(totalCharges) + ' (స్టాంప్ ' + formatPct(stampPct) + ' + ట్రాన్స్‌ఫర్ ' + formatPct(transferPct) + ' + రిజిస్ట్రేషన్ ' + formatPct(feePct) + ') వచ్చింది. దయచేసి ప్రస్తుత రేట్లు & రిజిస్ట్రేషన్ ప్రక్రియ తెలపండి.'
          : 'Hello Niyansh Real Estates, I estimated AP registration charges for a ' + formatIndianShort(propVal) + ' plot at approx. ' + formatIndianShort(totalCharges) + ' (' + formatPct(stampPct) + ' stamp + ' + formatPct(transferPct) + ' transfer + ' + formatPct(feePct) + ' reg. fee' + (miscAmt > 0 ? ' + misc.' : '') + '). Could you confirm current charges and assist with registration?';
      } else {
        waText = currentLang === 'te'
          ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, AP ప్లాట్ రిజిస్ట్రేషన్ ఖర్చులు మరియు ప్రక్రియ గురించి వివరాలు కావాలి.'
          : 'Hello Niyansh Real Estates, I need guidance on AP plot registration charges and formalities.';
      }
      regWaLink.setAttribute('href', 'https://wa.me/' + SITE_CONFIG.waNumber + '?text=' + encodeURIComponent(waText));
    }

    renderSyncMsg();
  }

  [regValueEl, regStampPctEl, regTransferPctEl, regFeePctEl, regMiscEl].forEach(function (el) {
    if (el) el.addEventListener('input', renderRegistration);
  });

  regPresetChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (!regValueEl) return;
      regValueEl.value = chip.getAttribute('data-reg-val') || '5000000';
      regSyncState = 'none';
      renderRegistration();
    });
  });

  if (regSyncBtn) {
    regSyncBtn.addEventListener('click', function () {
      if (lastConverterTotal > 0 && regValueEl) {
        regValueEl.value = String(Math.round(lastConverterTotal));
        regSyncState = 'ok';
        renderRegistration();
      } else {
        regSyncState = 'empty';
        renderSyncMsg();
      }
    });
  }

  if (regResetRatesBtn) {
    regResetRatesBtn.addEventListener('click', function () {
      if (regStampPctEl) regStampPctEl.value = '5';
      if (regTransferPctEl) regTransferPctEl.value = '1.5';
      if (regFeePctEl) regFeePctEl.value = '1';
      if (regMiscEl) regMiscEl.value = '0';
      renderRegistration();
    });
  }

  const regCopyTimer = { id: null };
  if (regCopyBtn && regCopyLabel) {
    regCopyBtn.addEventListener('click', function () {
      const propVal = safeAmount(regValueEl);
      const lines = [
        currentLang === 'te' ? 'AP రిజిస్ట్రేషన్ ఖర్చు అంచనా (సుమారు):' : 'AP Registration Estimate (approx.):',
        (currentLang === 'te' ? 'ప్రాపర్టీ విలువ: ' : 'Property Value: ') + formatIndianShort(propVal) + ' (' + inrExactFmt.format(Math.round(propVal)) + ')',
        (currentLang === 'te' ? 'స్టాంప్ డ్యూటీ' : 'Stamp Duty') + ' (' + (regOutStampPct ? regOutStampPct.textContent : '0%') + '): ' + (regOutStamp ? regOutStamp.textContent : '\u20B90'),
        (currentLang === 'te' ? 'ట్రాన్స్‌ఫర్ డ్యూటీ' : 'Transfer Duty') + ' (' + (regOutTransferPct ? regOutTransferPct.textContent : '0%') + '): ' + (regOutTransfer ? regOutTransfer.textContent : '\u20B90'),
        (currentLang === 'te' ? 'రిజిస్ట్రేషన్ ఫీజు' : 'Registration Fee') + ' (' + (regOutFeePct ? regOutFeePct.textContent : '0%') + '): ' + (regOutFee ? regOutFee.textContent : '\u20B90'),
        (currentLang === 'te' ? 'ఇతర ఖర్చులు: ' : 'User / Doc Charges: ') + (regOutMisc ? regOutMisc.textContent : '\u20B90'),
        (currentLang === 'te' ? 'మొత్తం రుసుములు: ' : 'Total Govt. & Reg. Charges: ') + (regTotalMain ? regTotalMain.textContent : '\u20B90') + ' (' + (regTotalSub ? regTotalSub.textContent : '') + ')',
        (currentLang === 'te' ? 'మొత్తం అంచనా బడ్జెట్: ' : 'All-In Estimate: ') + (regAllInMain ? regAllInMain.textContent : '\u20B90')
      ];
      copySummary(lines.join('\n'), regCopyLabel, 'stamp.copy', 'stamp.copied', regCopyTimer);
    });
  }

  // 5. Language Switcher
  function setDynamicWaLinks(lang) {
    const defaultText = lang === 'te'
      ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, రాజమండ్రిలోని ప్రాపర్టీల గురించి నాకు ఆసక్తి ఉంది.'
      : 'Hello Niyansh Real Estates, I am interested in properties in Rajahmundry.';
    const defaultUrl = 'https://wa.me/' + SITE_CONFIG.waNumber + '?text=' + encodeURIComponent(defaultText);
    ['header-wa-link', 'mobile-wa-link', 'fab-wa-link'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.setAttribute('href', defaultUrl);
    });

    Object.keys(CARD_WA_TEXT).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        const msg = CARD_WA_TEXT[id][lang] || CARD_WA_TEXT[id].en;
        el.setAttribute('href', 'https://wa.me/' + SITE_CONFIG.waNumber + '?text=' + encodeURIComponent(msg));
      }
    });
  }

  function applyLanguage(lang, savePref) {
    currentLang = lang === 'te' ? 'te' : 'en';
    document.documentElement.lang = currentLang;
    document.title = META_TITLE[currentLang];

    enTextCache.forEach(function (enVal, el) {
      const key = el.getAttribute('data-i18n');
      el.textContent = currentLang === 'te' && TE[key] ? TE[key] : enVal;
    });

    enPhCache.forEach(function (enVal, el) {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', currentLang === 'te' && TE[key] ? TE[key] : enVal);
    });

    enAriaCache.forEach(function (enVal, el) {
      const key = el.getAttribute('data-i18n-aria');
      el.setAttribute('aria-label', currentLang === 'te' && TE[key] ? TE[key] : enVal);
    });

    langButtons.forEach(function (btn) {
      const active = btn.getAttribute('data-lang') === currentLang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    setDynamicWaLinks(currentLang);
    renderConverter();
    renderRegistration();
    renderSheetStatus();

    if (savePref) {
      try {
        localStorage.setItem('niyansh_lang', currentLang);
      } catch (e) {}
    }
  }

  langButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyLanguage(btn.getAttribute('data-lang'), true);
    });
  });

  let savedLang = 'en';
  try {
    savedLang = localStorage.getItem('niyansh_lang') || 'en';
  } catch (e) {}
  applyLanguage(savedLang, false);

  // 6. Mobile navigation toggle
  const menuToggle = document.getElementById('menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const menuIconUse = document.getElementById('menu-icon-use');
  const mobileLinks = document.querySelectorAll('.mobile-nav-link');

  function setMenuOpen(isOpen) {
    if (!menuToggle || !mobileMenu || !menuIconUse) return;
    mobileMenu.classList.toggle('hidden', !isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuIconUse.setAttribute('href', isOpen ? '#i-xmark' : '#i-bars');
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', function () {
      setMenuOpen(mobileMenu.classList.contains('hidden'));
    });

    mobileLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !mobileMenu.classList.contains('hidden')) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && !mobileMenu.classList.contains('hidden')) {
        setMenuOpen(false);
      }
    });
  }

  // 7. Featured property category filtering
  const filterButtons = document.querySelectorAll('.filter-btn');
  const propertyCards = document.querySelectorAll('.property-card');

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const selected = btn.getAttribute('data-filter');

      filterButtons.forEach(function (otherBtn) {
        const active = otherBtn === btn;
        otherBtn.setAttribute('aria-pressed', String(active));
        otherBtn.classList.toggle('is-active', active);
      });

      propertyCards.forEach(function (card) {
        const category = card.getAttribute('data-category');
        card.classList.toggle('hidden', !(selected === 'all' || category === selected));
      });
    });
  });

  // 8. WhatsApp Lead Form + Google Sheets Logging (no-cors + keepalive)
  const form = document.getElementById('enquiry-form');
  if (form) {
    const nameInput = document.getElementById('lead-name');
    const phoneInput = document.getElementById('lead-phone');
    const interestSelect = document.getElementById('lead-interest');
    const locationSelect = document.getElementById('lead-location');
    const noteInput = document.getElementById('lead-note');
    const honeypotInput = document.getElementById('lead-website');
    const nameError = document.getElementById('name-error');
    const phoneError = document.getElementById('phone-error');
    const successBox = document.getElementById('form-success');
    const fallbackLink = document.getElementById('wa-fallback-link');

    function normalizeIndianMobile(raw) {
      let digits = raw.replace(/\D/g, '');
      if (digits.length === 12 && digits.startsWith('91')) {
        digits = digits.slice(2);
      } else if (digits.length === 11 && digits.startsWith('0')) {
        digits = digits.slice(1);
      }
      return digits;
    }

    function sendLeadToSheet(payload) {
      const endpoint = (SITE_CONFIG.googleSheetUrl || '').trim();
      if (!endpoint || endpoint.indexOf('script.google.com') === -1) {
        lastSheetState = 'unset';
        renderSheetStatus();
        return;
      }

      lastSheetState = 'saved';
      renderSheetStatus();

      fetch(endpoint, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).catch(function () {
        lastSheetState = 'err';
        renderSheetStatus();
      });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      if (honeypotInput && honeypotInput.value.trim() !== '') return;

      const name = nameInput.value.trim();
      const cleanedPhone = normalizeIndianMobile(phoneInput.value.trim());
      const interestText = currentLang === 'te' && interestSelect.selectedOptions[0]
        ? interestSelect.selectedOptions[0].textContent
        : interestSelect.value;
      const locationText = currentLang === 'te' && locationSelect.selectedOptions[0]
        ? locationSelect.selectedOptions[0].textContent
        : locationSelect.value;
      const note = noteInput ? noteInput.value.trim() : '';

      let valid = true;

      if (name.length < 2) {
        nameError.classList.remove('hidden');
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.focus();
        valid = false;
      } else {
        nameError.classList.add('hidden');
        nameInput.removeAttribute('aria-invalid');
      }

      if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
        phoneError.classList.remove('hidden');
        phoneInput.setAttribute('aria-invalid', 'true');
        if (valid) phoneInput.focus();
        valid = false;
      } else {
        phoneError.classList.add('hidden');
        phoneInput.removeAttribute('aria-invalid');
      }

      if (!valid) return;

      sendLeadToSheet({
        timestamp: new Date().toISOString(),
        name: name,
        phone: cleanedPhone,
        interest: interestSelect.value,
        location: locationSelect.value,
        note: note,
        language: currentLang.toUpperCase(),
        pageUrl: window.location.href,
        source: 'Niyansh Website Form'
      });

      const message = currentLang === 'te'
        ? 'నమస్కారం నియాన్ష్ రియల్ ఎస్టేట్స్, నా పేరు ' + name +
          '. నేను ' + interestText +
          ' (ప్రాంతం: ' + locationText + ')' +
          (note ? ' — వివరాలు: ' + note : '') +
          '. దయచేసి నాకు +91 ' + cleanedPhone + ' నంబర్‌కు కాల్ చేయండి.'
        : 'Hi Niyansh Real Estates, my name is ' + name +
          '. I am interested in ' + interestText +
          ' (Preferred area: ' + locationText + ')' +
          (note ? ' — Note: ' + note : '') +
          '. Please call me at +91 ' + cleanedPhone + '.';

      const waUrl = 'https://wa.me/' + SITE_CONFIG.waNumber + '?text=' + encodeURIComponent(message);

      fallbackLink.setAttribute('href', waUrl);
      successBox.classList.remove('hidden');

      const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
      if (!popup) {
        window.location.href = waUrl;
      }
    });
  }
})();
