import { FABRICS, GARMENTS, SIZES, formatIDR } from './catalog-data.js';
import { createHeroAtelierStage } from './hero3d.js';
import { createGarmentStudio } from './garment3d.js';

const CART_STORAGE_KEY = 'kora_atelier_demo_bag_v1';

const state = {
  garmentId: GARMENTS[0].id,
  fabricId: GARMENTS[0].defaultFabric,
  sizeId: 'M',
  camPreset: 'front',
  wireframe: false,
  paused: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  bag: loadBag(),
  heroStage: null,
  studio: null
};

function loadBag() {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBag() {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.bag));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function getActiveGarment() {
  return GARMENTS.find((g) => g.id === state.garmentId) || GARMENTS[0];
}

function getActiveFabric() {
  return FABRICS.find((f) => f.id === state.fabricId) || FABRICS[0];
}

function getActiveSize() {
  return SIZES.find((s) => s.id === state.sizeId) || SIZES[1];
}

// DOM References
const els = {
  siteHeader: document.getElementById('site-header'),
  heroCanvas: document.getElementById('hero-3d-canvas'),
  heroBlockReadout: document.getElementById('hero-block-readout'),
  globalPauseBtn: document.getElementById('global-pause-btn'),
  editorialIndex: document.getElementById('editorial-index'),
  showcaseActiveCopy: document.getElementById('showcase-active-copy'),
  showcaseOpenStudioBtn: document.getElementById('showcase-open-studio-btn'),
  canvas: document.getElementById('garment-canvas'),
  stageShell: document.getElementById('stage-shell'),
  stageLoading: document.getElementById('stage-loading'),
  stageError: document.getElementById('stage-error'),
  stageErrorMsg: document.getElementById('stage-error-msg'),
  stageRetryBtn: document.getElementById('stage-retry-btn'),
  hudCode: document.getElementById('hud-code'),
  hudFabric: document.getElementById('hud-fabric'),
  hudTelemetry: document.getElementById('hud-telemetry'),
  camButtons: Array.from(document.querySelectorAll('[data-cam]')),
  wireframeBtn: document.getElementById('wireframe-btn'),
  motionPauseBtn: document.getElementById('motion-pause-btn'),
  resetViewBtn: document.getElementById('reset-view-btn'),
  activeSummary: document.getElementById('active-summary'),
  activeCategory: document.getElementById('active-category'),
  activeFabricName: document.getElementById('active-fabric-name'),
  activeFabricNote: document.getElementById('active-fabric-note'),
  activeSizeSpec: document.getElementById('active-size-spec'),
  activePrice: document.getElementById('active-price'),
  silhouetteList: document.getElementById('silhouette-list'),
  swatchRow: document.getElementById('swatch-row'),
  sizeRow: document.getElementById('size-row'),
  specGsm: document.getElementById('spec-gsm'),
  specComposition: document.getElementById('spec-composition'),
  specHardware: document.getElementById('spec-hardware'),
  addToBagBtn: document.getElementById('add-to-bag-btn'),
  addFeedback: document.getElementById('add-feedback'),
  bagOpenBtn: document.getElementById('bag-open-btn'),
  bagCount: document.getElementById('bag-count'),
  bagBackdrop: document.getElementById('bag-backdrop'),
  bagDrawer: document.getElementById('bag-drawer'),
  bagCloseBtn: document.getElementById('bag-close-btn'),
  bagItemsContainer: document.getElementById('bag-items-container'),
  bagFooter: document.getElementById('bag-footer'),
  bagSubtotal: document.getElementById('bag-subtotal'),
  openCheckoutBtn: document.getElementById('open-checkout-btn'),
  checkoutBackdrop: document.getElementById('checkout-backdrop'),
  checkoutCloseBtn: document.getElementById('checkout-close-btn'),
  checkoutCancelBtn: document.getElementById('checkout-cancel-btn'),
  checkoutConfirmBtn: document.getElementById('checkout-confirm-btn'),
  checkoutBody: document.getElementById('checkout-body'),
  inquiryForm: document.getElementById('inquiry-form'),
  inquirySubmitBtn: document.getElementById('inquiry-submit-btn'),
  inquiryStatus: document.getElementById('inquiry-status'),
  mobileMenuBtn: document.getElementById('mobile-menu-btn'),
  mobileNavPanel: document.getElementById('mobile-nav-panel'),
  navLinks: Array.from(document.querySelectorAll('.nav-link')),
  cursorReticle: document.getElementById('cursor-reticle'),
  cursorReadout: document.getElementById('cursor-readout')
};

function renderConfiguratorControls() {
  els.silhouetteList.innerHTML = GARMENTS.map((item) => {
    const active = item.id === state.garmentId;
    return `
      <button
        type="button"
        class="silhouette-btn${active ? ' is-active' : ''}"
        role="radio"
        aria-checked="${active}"
        data-garment="${item.id}"
      >
        <span class="silhouette-main">
          <span class="silhouette-code">${item.code}</span>
          <span class="silhouette-name">${item.name}</span>
        </span>
        <span class="silhouette-price">${formatIDR(item.price)}</span>
      </button>
    `;
  }).join('');

  els.swatchRow.innerHTML = FABRICS.map((fab) => {
    const active = fab.id === state.fabricId;
    return `
      <button
        type="button"
        class="swatch-btn${active ? ' is-active' : ''}"
        role="radio"
        aria-checked="${active}"
        data-fabric="${fab.id}"
      >
        <span class="swatch-dot" style="background-color: ${fab.swatch}" aria-hidden="true"></span>
        <span>${fab.name}</span>
      </button>
    `;
  }).join('');

  els.sizeRow.innerHTML = SIZES.map((sz) => {
    const active = sz.id === state.sizeId;
    return `
      <button
        type="button"
        class="size-btn${active ? ' is-active' : ''}"
        role="radio"
        aria-checked="${active}"
        data-size="${sz.id}"
      >${sz.label}</button>
    `;
  }).join('');
}

function syncProductDetails() {
  const garment = getActiveGarment();
  const fabric = getActiveFabric();
  const size = getActiveSize();

  els.hudCode.textContent = garment.code;
  els.hudFabric.textContent = fabric.name;
  els.activeSummary.textContent = garment.summary;
  els.activeCategory.textContent = garment.category;
  els.activeFabricName.textContent = `${fabric.name} (${fabric.code})`;
  els.activeFabricNote.textContent = fabric.note;
  els.activeSizeSpec.textContent = `Dada ${size.chest}, Panjang ${size.length}`;
  els.activePrice.textContent = formatIDR(garment.price);
  els.specGsm.textContent = garment.gsm;
  els.specComposition.textContent = garment.composition;
  els.specHardware.textContent = garment.hardware;
  els.showcaseActiveCopy.textContent = garment.summary;

  // Keep dark editorial index highlight synced
  const rows = els.editorialIndex.querySelectorAll('[data-preview-garment]');
  rows.forEach((row) => {
    row.classList.toggle('is-active', row.dataset.previewGarment === garment.id);
  });

  renderConfiguratorControls();
}

function selectGarment(garmentId, optionalFabricId = null) {
  const found = GARMENTS.find((g) => g.id === garmentId);
  if (!found) return;
  state.garmentId = found.id;
  if (optionalFabricId && FABRICS.some((f) => f.id === optionalFabricId)) {
    state.fabricId = optionalFabricId;
  }
  syncProductDetails();
  if (state.heroStage) {
    state.heroStage.setShowcaseGarment(found.id);
  }
  if (state.studio) {
    state.studio.setGarment(found, getActiveFabric());
    const size = getActiveSize();
    state.studio.setSizeScale(size.scaleX, size.scaleY);
  }
}

function selectFabric(fabricId) {
  const found = FABRICS.find((f) => f.id === fabricId);
  if (!found) return;
  state.fabricId = found.id;
  syncProductDetails();
  if (state.studio) {
    state.studio.updateFabric(getActiveGarment(), found);
  }
}

function selectSize(sizeId) {
  const found = SIZES.find((s) => s.id === sizeId);
  if (!found) return;
  state.sizeId = found.id;
  syncProductDetails();
  if (state.studio) {
    state.studio.setSizeScale(found.scaleX, found.scaleY);
  }
}

function setCameraMode(camPreset) {
  state.camPreset = camPreset;
  for (const btn of els.camButtons) {
    const active = btn.dataset.cam === camPreset;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  if (state.studio) {
    state.studio.setCameraPreset(camPreset);
  }
}

function setWireframeMode(enabled) {
  state.wireframe = Boolean(enabled);
  els.wireframeBtn.classList.toggle('is-active', state.wireframe);
  els.wireframeBtn.setAttribute('aria-pressed', String(state.wireframe));
  if (state.studio) {
    state.studio.setWireframe(state.wireframe);
  }
}

function setGlobalPaused(paused) {
  state.paused = Boolean(paused);
  if (state.heroStage) state.heroStage.setPaused(state.paused);
  if (state.studio) state.studio.setPaused(state.paused);

  els.motionPauseBtn.setAttribute('aria-pressed', String(state.paused));
  els.motionPauseBtn.classList.toggle('is-active', state.paused);
  els.motionPauseBtn.textContent = state.paused ? 'Lanjut Gerak' : 'Jeda Gerak';

  if (els.globalPauseBtn) {
    els.globalPauseBtn.setAttribute('aria-pressed', String(state.paused));
    els.globalPauseBtn.textContent = state.paused ? 'Lanjut Gerak' : 'Jeda Gerak';
  }
}

// Bag & Checkout Management
function getBagTotalQty() {
  return state.bag.reduce((sum, item) => sum + item.qty, 0);
}

function getBagSubtotal() {
  return state.bag.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function renderBag() {
  els.bagCount.textContent = String(getBagTotalQty());

  if (state.bag.length === 0) {
    els.bagFooter.hidden = true;
    els.bagItemsContainer.innerHTML = `
      <div class="bag-empty">
        <p class="bag-empty-title">Tas belanja masih kosong</p>
        <p class="bag-empty-desc">Pilih siluet, warna kain, dan ukuran pada ruang pas lalu tekan Tambah ke Tas untuk menguji alur belanja.</p>
        <button type="button" class="btn btn-secondary" id="bag-explore-btn">Buka Ruang Pas</button>
      </div>
    `;
    const exploreBtn = document.getElementById('bag-explore-btn');
    if (exploreBtn) {
      exploreBtn.addEventListener('click', () => {
        closeBagDrawer();
        document.getElementById('studio').scrollIntoView({ behavior: 'smooth' });
      });
    }
    return;
  }

  els.bagFooter.hidden = false;
  els.bagSubtotal.textContent = formatIDR(getBagSubtotal());
  els.bagItemsContainer.innerHTML = state.bag
    .map(
      (item) => `
      <div class="bag-item" data-bag-key="${item.key}">
        <div class="bag-item-top">
          <div>
            <p class="bag-item-name">${item.name}</p>
            <p class="bag-item-meta">${item.code} / ${item.fabricName} / Ukuran ${item.size}</p>
          </div>
          <span class="bag-item-price">${formatIDR(item.price * item.qty)}</span>
        </div>
        <div class="bag-item-controls">
          <div class="qty-group">
            <button type="button" class="qty-btn" data-qty-action="dec" data-bag-key="${item.key}" aria-label="Kurangi jumlah ${item.name}">-</button>
            <span class="qty-num" aria-live="polite">${item.qty}</span>
            <button type="button" class="qty-btn" data-qty-action="inc" data-bag-key="${item.key}" aria-label="Tambah jumlah ${item.name}">+</button>
          </div>
          <button type="button" class="bag-remove-btn" data-remove-key="${item.key}">Hapus</button>
        </div>
      </div>
    `
    )
    .join('');
}

function addActiveToBag() {
  const garment = getActiveGarment();
  const fabric = getActiveFabric();
  const size = getActiveSize();
  const key = `${garment.id}__${fabric.id}__${size.id}`;

  const existing = state.bag.find((item) => item.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    state.bag.push({
      key,
      garmentId: garment.id,
      code: garment.code,
      name: garment.name,
      fabricName: fabric.name,
      size: size.id,
      price: garment.price,
      qty: 1
    });
  }

  saveBag();
  renderBag();
  els.addFeedback.textContent = `${garment.name} (${fabric.name}, ukuran ${size.id}) ditambahkan ke tas.`;
  openBagDrawer();
}

let lastFocusBeforeOverlay = null;

function openBagDrawer() {
  lastFocusBeforeOverlay = document.activeElement;
  els.bagBackdrop.hidden = false;
  els.bagDrawer.hidden = false;
  els.bagCloseBtn.focus();
}

function closeBagDrawer() {
  els.bagBackdrop.hidden = true;
  els.bagDrawer.hidden = true;
  if (lastFocusBeforeOverlay && typeof lastFocusBeforeOverlay.focus === 'function') {
    lastFocusBeforeOverlay.focus();
  }
}

function openCheckoutModal() {
  if (state.bag.length === 0) return;
  closeBagDrawer();
  lastFocusBeforeOverlay = els.bagOpenBtn;

  const listMarkup = state.bag
    .map(
      (item) => `
      <li>
        <span>${item.name} (${item.fabricName}, ${item.size}) x${item.qty}</span>
        <strong>${formatIDR(item.price * item.qty)}</strong>
      </li>
    `
    )
    .join('');

  els.checkoutBody.innerHTML = `
    <p class="bag-disclaimer">Halaman ini adalah simulasi checkout untuk etalase konsep. Tidak ada data kartu atau penagihan nyata.</p>
    <ul class="checkout-list">${listMarkup}</ul>
    <div class="checkout-total">
      <span>Total Simulasi</span>
      <span>${formatIDR(getBagSubtotal())}</span>
    </div>
  `;
  els.checkoutConfirmBtn.hidden = false;
  els.checkoutConfirmBtn.disabled = false;
  els.checkoutConfirmBtn.textContent = 'Konfirmasi Simulasi';
  els.checkoutBackdrop.hidden = false;
  els.checkoutCloseBtn.focus();
}

function closeCheckoutModal() {
  els.checkoutBackdrop.hidden = true;
  if (lastFocusBeforeOverlay && typeof lastFocusBeforeOverlay.focus === 'function') {
    lastFocusBeforeOverlay.focus();
  }
}

function confirmDemoCheckout() {
  const refCode = `KORA-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
  state.bag = [];
  saveBag();
  renderBag();
  els.checkoutBody.innerHTML = `
    <div class="checkout-confirmed" role="status">
      <strong>Simulasi pesanan selesai (${refCode}).</strong><br>
      Tas belanja telah dikosongkan. Jika Anda ingin etalase interaktif seperti ini untuk merek Anda, buka tautan portofolio di bagian bawah halaman.
    </div>
  `;
  els.checkoutConfirmBtn.hidden = true;
}

function setupInquiryForm() {
  const nameInput = document.getElementById('inq-name');
  const emailInput = document.getElementById('inq-email');
  const notesInput = document.getElementById('inq-notes');
  const errName = document.getElementById('err-name');
  const errEmail = document.getElementById('err-email');
  const errNotes = document.getElementById('err-notes');

  const clearErrors = () => {
    [nameInput, emailInput, notesInput].forEach((input) => input.removeAttribute('aria-invalid'));
    errName.textContent = '';
    errEmail.textContent = '';
    errNotes.textContent = '';
    els.inquiryStatus.textContent = '';
    els.inquiryStatus.classList.remove('is-error');
  };

  els.inquiryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();

    let valid = true;
    const nameVal = nameInput.value.trim();
    const emailVal = emailInput.value.trim();
    const notesVal = notesInput.value.trim();

    if (nameVal.length < 2) {
      valid = false;
      nameInput.setAttribute('aria-invalid', 'true');
      errName.textContent = 'Masukkan minimal 2 karakter untuk nama Anda.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      valid = false;
      emailInput.setAttribute('aria-invalid', 'true');
      errEmail.textContent = 'Masukkan alamat email yang valid, contohnya nama@domain.com.';
    }

    if (notesVal.length < 8) {
      valid = false;
      notesInput.setAttribute('aria-invalid', 'true');
      errNotes.textContent = 'Tulis catatan singkat minimal 8 karakter.';
    }

    if (!valid) {
      els.inquiryStatus.textContent = 'Periksa kembali kolom yang ditandai sebelum mengirim.';
      els.inquiryStatus.classList.add('is-error');
      const firstInvalid = els.inquiryForm.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    els.inquirySubmitBtn.disabled = true;
    els.inquirySubmitBtn.textContent = 'Memproses simulasi...';
    els.inquiryStatus.textContent = 'Menyiapkan konfirmasi demo...';

    window.setTimeout(() => {
      const selectedGarment = document.getElementById('inq-garment').value;
      els.inquirySubmitBtn.disabled = false;
      els.inquirySubmitBtn.textContent = 'Kirim Simulasi Permintaan';
      els.inquiryStatus.textContent = `Simulasi tercatat untuk ${nameVal} (${selectedGarment}). Tidak ada data yang dikirim ke server luar.`;
      els.inquiryForm.reset();
    }, 450);
  });
}

function setupCursorReticle() {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canHover || reduced || !els.cursorReticle) return;

  let targetX = -100;
  let targetY = -100;
  let curX = -100;
  let curY = -100;
  let active = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!active) {
        active = true;
        curX = targetX;
        curY = targetY;
        els.cursorReticle.classList.add('is-visible');
      }

      const overStudio = Boolean(e.target && e.target.closest && e.target.closest('#stage-shell'));
      const overHero = Boolean(e.target && e.target.closest && e.target.closest('#hero'));
      const overInteractive = Boolean(
        e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')
      );
      els.cursorReticle.classList.toggle('is-stage', (overStudio || overHero) && !overInteractive);
      els.cursorReticle.classList.toggle('is-interactive', overInteractive);
      if (overStudio && !overInteractive) {
        els.cursorReadout.textContent = 'PUTAR';
      } else if (overHero && !overInteractive) {
        els.cursorReadout.textContent = 'SERET / KLIK';
      }
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    active = false;
    els.cursorReticle.classList.remove('is-visible');
  });

  function tick() {
    if (active) {
      curX += (targetX - curX) * 0.24;
      curY += (targetY - curY) * 0.24;
      els.cursorReticle.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Header Light -> Dark switch + Active Nav sync
function setupScrollNavigation() {
  const heroEl = document.getElementById('hero');
  const sections = ['hero', 'koleksi', 'studio', 'pesanan']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function syncHeaderTheme() {
    if (!heroEl) return;
    const isDarkZone = window.scrollY > heroEl.offsetHeight * 0.72;
    els.siteHeader.classList.toggle('is-dark', isDarkZone);
    els.siteHeader.classList.toggle('is-light', !isDarkZone);
  }

  window.addEventListener('scroll', syncHeaderTheme, { passive: true });
  syncHeaderTheme();

  if (!('IntersectionObserver' in window) || sections.length === 0) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          for (const link of els.navLinks) {
            link.classList.toggle('is-active', link.dataset.nav === id);
          }
        }
      }
    },
    { rootMargin: '-30% 0px -55% 0px' }
  );
  sections.forEach((sec) => observer.observe(sec));
}

async function initHeroChrome() {
  try {
    state.heroStage = await createHeroAtelierStage({
      canvas: els.heroCanvas,
      onTagHover: (item) => {
        if (item) {
          els.heroBlockReadout.textContent = `Tag ${item.code} (${item.label}, ${item.detail}): klik untuk muat ke ruang pas.`;
          els.cursorReadout.textContent = `PILIH ${item.code}`;
        } else {
          els.heroBlockReadout.textContent =
            'Seret panggung atau klik salah satu tag gantung untuk memilih siluet busana.';
        }
      },
      onTagSelect: (item) => {
        selectGarment(item.garmentId, item.fabricId);
        const garment = getActiveGarment();
        els.heroBlockReadout.textContent = `Terpilih: ${garment.name} (${getActiveFabric().name}). Gulir ke Ruang Pas untuk inspeksi penuh.`;
      }
    });
    state.heroStage.setPaused(state.paused);
  } catch {
    els.heroCanvas.style.display = 'none';
  }
}

async function initGarmentStudio() {
  els.stageLoading.hidden = false;
  els.stageError.hidden = true;

  if (state.studio) {
    state.studio.dispose();
    state.studio = null;
  }

  try {
    state.studio = await createGarmentStudio({
      canvas: els.canvas,
      onReady: () => {
        els.stageLoading.hidden = true;
      },
      onError: (msg) => {
        els.stageLoading.hidden = true;
        els.stageError.hidden = false;
        els.stageErrorMsg.textContent = msg;
      },
      onTelemetry: (nx, ny) => {
        const px = Math.round(nx * 45);
        const py = Math.round(ny * 30);
        const sx = `${px >= 0 ? '+' : ''}${px}`;
        const sy = `${py >= 0 ? '+' : ''}${py}`;
        els.hudTelemetry.textContent = `CAHAYA X ${sx} / Y ${sy}`;
      }
    });

    state.studio.setGarment(getActiveGarment(), getActiveFabric());
    const size = getActiveSize();
    state.studio.setSizeScale(size.scaleX, size.scaleY);
    state.studio.setWireframe(state.wireframe);
    state.studio.setPaused(state.paused);
  } catch {
    els.stageLoading.hidden = true;
    els.stageError.hidden = false;
  }
}

// Event Wiring
els.editorialIndex.addEventListener('pointerover', (e) => {
  const row = e.target.closest('[data-preview-garment]');
  if (!row) return;
  selectGarment(row.dataset.previewGarment, row.dataset.previewFabric);
});

els.editorialIndex.addEventListener('click', (e) => {
  const row = e.target.closest('[data-preview-garment]');
  if (!row) return;
  selectGarment(row.dataset.previewGarment, row.dataset.previewFabric);
});

els.showcaseOpenStudioBtn.addEventListener('click', () => {
  document.getElementById('studio').scrollIntoView({ behavior: 'smooth' });
});

els.silhouetteList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-garment]');
  if (!btn) return;
  selectGarment(btn.dataset.garment);
});

els.swatchRow.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fabric]');
  if (!btn) return;
  selectFabric(btn.dataset.fabric);
});

els.sizeRow.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-size]');
  if (!btn) return;
  selectSize(btn.dataset.size);
});

els.camButtons.forEach((btn) => {
  btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
});

els.wireframeBtn.addEventListener('click', () => setWireframeMode(!state.wireframe));
els.motionPauseBtn.addEventListener('click', () => setGlobalPaused(!state.paused));
if (els.globalPauseBtn) {
  els.globalPauseBtn.addEventListener('click', () => setGlobalPaused(!state.paused));
}

els.resetViewBtn.addEventListener('click', () => {
  setCameraMode('front');
  setWireframeMode(false);
  if (state.studio) state.studio.resetView();
});

els.stageRetryBtn.addEventListener('click', () => initGarmentStudio());
els.addToBagBtn.addEventListener('click', addActiveToBag);

// Bag Drawer & Checkout Events
els.bagOpenBtn.addEventListener('click', openBagDrawer);
els.bagCloseBtn.addEventListener('click', closeBagDrawer);
els.bagBackdrop.addEventListener('click', closeBagDrawer);
els.openCheckoutBtn.addEventListener('click', openCheckoutModal);

els.bagItemsContainer.addEventListener('click', (e) => {
  const qtyBtn = e.target.closest('[data-qty-action]');
  if (qtyBtn) {
    const key = qtyBtn.dataset.bagKey;
    const item = state.bag.find((entry) => entry.key === key);
    if (!item) return;
    if (qtyBtn.dataset.qtyAction === 'inc') {
      item.qty += 1;
    } else {
      item.qty -= 1;
      if (item.qty <= 0) {
        state.bag = state.bag.filter((entry) => entry.key !== key);
      }
    }
    saveBag();
    renderBag();
    return;
  }

  const removeBtn = e.target.closest('[data-remove-key]');
  if (removeBtn) {
    state.bag = state.bag.filter((entry) => entry.key !== removeBtn.dataset.removeKey);
    saveBag();
    renderBag();
  }
});

els.checkoutCloseBtn.addEventListener('click', closeCheckoutModal);
els.checkoutCancelBtn.addEventListener('click', () => {
  closeCheckoutModal();
  openBagDrawer();
});
els.checkoutConfirmBtn.addEventListener('click', confirmDemoCheckout);
els.checkoutBackdrop.addEventListener('click', (e) => {
  if (e.target === els.checkoutBackdrop) closeCheckoutModal();
});

// Mobile Navigation Drawer
els.mobileMenuBtn.addEventListener('click', () => {
  const isOpen = els.mobileMenuBtn.getAttribute('aria-expanded') === 'true';
  els.mobileMenuBtn.setAttribute('aria-expanded', String(!isOpen));
  els.mobileNavPanel.hidden = isOpen;
});

els.mobileNavPanel.addEventListener('click', (e) => {
  if (e.target.closest('a')) {
    els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
    els.mobileNavPanel.hidden = true;
  }
});

// Global Escape closes active dialog/drawer/menu
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!els.checkoutBackdrop.hidden) {
    closeCheckoutModal();
  } else if (!els.bagDrawer.hidden) {
    closeBagDrawer();
  } else if (!els.mobileNavPanel.hidden) {
    els.mobileMenuBtn.setAttribute('aria-expanded', 'false');
    els.mobileNavPanel.hidden = true;
    els.mobileMenuBtn.focus();
  }
});

// Boot
syncProductDetails();
renderBag();
setupInquiryForm();
setupCursorReticle();
setupScrollNavigation();
setGlobalPaused(state.paused);
initHeroChrome();
initGarmentStudio();
