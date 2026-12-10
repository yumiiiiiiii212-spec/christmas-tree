import { ChristmasTreeScene } from './treeScene.js';
import {
  DEFAULT_CARD_SETTINGS,
  DEFAULT_GIFT_BOXES,
  MAX_PHOTOS,
  createPhotoId,
  deletePhoto as dbDeletePhoto,
  loadCardSettings,
  loadCloudShareMeta,
  loadGiftBoxes,
  loadMetaFlag,
  loadPhotos,
  replaceAllPhotos,
  saveCardSettings,
  saveCloudShareMeta,
  saveGiftBoxes,
  saveMetaFlag,
  savePhoto,
} from './storage.js';
import {
  deriveTitleFromFilename,
  formatPhotoDate,
  isLikelyImageFile,
  processUploadedImage,
} from './imageUtils.js';
import { createSamplePhotos } from './samples.js';
import {
  CARD_PRESETS,
  downloadPostcardPng,
  renderPostcardToCanvas,
} from './postcardExport.js';

const el = {
  stageRoot: document.getElementById('stageRoot'),
  canvasHost: document.getElementById('canvasHost'),
  batchFileInput: document.getElementById('batchFileInput'),
  batchFileFallbackInput: document.getElementById('batchFileFallbackInput'),
  replaceFileInput: document.getElementById('replaceFileInput'),
  giftFileInput: document.getElementById('giftFileInput'),
  btnUpload: document.getElementById('btnUpload'),
  btnGallery: document.getElementById('btnGallery'),
  btnShare: document.getElementById('btnShare'),
  btnExport: document.getElementById('btnExport'),
  btnToggleHud: document.getElementById('btnToggleHud'),
  btnRestoreHud: document.getElementById('btnRestoreHud'),
  photoCountBadge: document.getElementById('photoCountBadge'),
  modeDock: document.getElementById('modeDock'),
  modeSwitch: document.querySelector('.mode-switch'),
  btnModeTree: document.getElementById('btnModeTree'),
  btnModeRing: document.getElementById('btnModeRing'),
  dockHint: document.getElementById('dockHint'),
  sampleTip: document.getElementById('sampleTip'),
  focusBar: document.getElementById('focusBar'),
  focusTitle: document.getElementById('focusTitle'),
  focusIndex: document.getElementById('focusIndex'),
  focusNote: document.getElementById('focusNote'),
  focusDate: document.getElementById('focusDate'),
  btnPrevPhoto: document.getElementById('btnPrevPhoto'),
  btnNextPhoto: document.getElementById('btnNextPhoto'),
  btnInspectFocused: document.getElementById('btnInspectFocused'),
  btnEditFocused: document.getElementById('btnEditFocused'),
  btnCloseFocus: document.getElementById('btnCloseFocus'),
  toast: document.getElementById('toast'),
  dropOverlay: document.getElementById('dropOverlay'),
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  galleryDrawer: document.getElementById('galleryDrawer'),
  drawerSub: document.getElementById('drawerSub'),
  drawerGrid: document.getElementById('drawerGrid'),
  btnCloseDrawer: document.getElementById('btnCloseDrawer'),
  btnDrawerUpload: document.getElementById('btnDrawerUpload'),
  btnDrawerFileMulti: document.getElementById('btnDrawerFileMulti'),
  webviewUploadTip: document.getElementById('webviewUploadTip'),
  btnDrawerSecondary: document.getElementById('btnDrawerSecondary'),
  btnExportBundle: document.getElementById('btnExportBundle'),
  editModal: document.getElementById('editModal'),
  editForm: document.getElementById('editForm'),
  editPreviewImg: document.getElementById('editPreviewImg'),
  editPreviewTitle: document.getElementById('editPreviewTitle'),
  editPreviewNote: document.getElementById('editPreviewNote'),
  editPreviewDate: document.getElementById('editPreviewDate'),
  inputPhotoTitle: document.getElementById('inputPhotoTitle'),
  inputPhotoNote: document.getElementById('inputPhotoNote'),
  inputPhotoDate: document.getElementById('inputPhotoDate'),
  btnReplacePhoto: document.getElementById('btnReplacePhoto'),
  btnDeletePhoto: document.getElementById('btnDeletePhoto'),
  btnCancelEdit: document.getElementById('btnCancelEdit'),
  btnCloseEdit: document.getElementById('btnCloseEdit'),
  exportModal: document.getElementById('exportModal'),
  postcardPreviewCanvas: document.getElementById('postcardPreviewCanvas'),
  inputCardRecipient: document.getElementById('inputCardRecipient'),
  inputCardHeadline: document.getElementById('inputCardHeadline'),
  inputCardMessage: document.getElementById('inputCardMessage'),
  inputCardSignature: document.getElementById('inputCardSignature'),
  ratioBtns: Array.from(document.querySelectorAll('.ratio-btn')),
  btnRecapture: document.getElementById('btnRecapture'),
  btnDownloadPng: document.getElementById('btnDownloadPng'),
  btnCloseExport: document.getElementById('btnCloseExport'),
  lightboxModal: document.getElementById('lightboxModal'),
  lightboxCard: document.getElementById('lightboxCard'),
  lightboxImg: document.getElementById('lightboxImg'),
  lightboxTitle: document.getElementById('lightboxTitle'),
  lightboxNote: document.getElementById('lightboxNote'),
  lightboxDate: document.getElementById('lightboxDate'),
  lightboxIndex: document.getElementById('lightboxIndex'),
  btnCloseLightbox: document.getElementById('btnCloseLightbox'),
  btnLightboxPrev: document.getElementById('btnLightboxPrev'),
  btnLightboxNext: document.getElementById('btnLightboxNext'),
  btnLightboxEdit: document.getElementById('btnLightboxEdit'),
  giftModal: document.getElementById('giftModal'),
  giftBoxBadge: document.getElementById('giftBoxBadge'),
  giftModalTitle: document.getElementById('giftModalTitle'),
  btnCloseGift: document.getElementById('btnCloseGift'),
  giftViewPane: document.getElementById('giftViewPane'),
  giftViewPhotoWrap: document.getElementById('giftViewPhotoWrap'),
  giftViewImg: document.getElementById('giftViewImg'),
  giftViewTitle: document.getElementById('giftViewTitle'),
  giftViewMessage: document.getElementById('giftViewMessage'),
  giftViewFrom: document.getElementById('giftViewFrom'),
  btnGiftHangToTree: document.getElementById('btnGiftHangToTree'),
  btnGiftSwitchEdit: document.getElementById('btnGiftSwitchEdit'),
  btnGiftDone: document.getElementById('btnGiftDone'),
  giftEditForm: document.getElementById('giftEditForm'),
  giftUploadTrigger: document.getElementById('giftUploadTrigger'),
  giftDraftImg: document.getElementById('giftDraftImg'),
  giftUploadEmpty: document.getElementById('giftUploadEmpty'),
  btnGiftPickPhoto: document.getElementById('btnGiftPickPhoto'),
  btnGiftRemovePhoto: document.getElementById('btnGiftRemovePhoto'),
  inputGiftTitle: document.getElementById('inputGiftTitle'),
  inputGiftMessage: document.getElementById('inputGiftMessage'),
  inputGiftFrom: document.getElementById('inputGiftFrom'),
  btnClearGift: document.getElementById('btnClearGift'),
  btnCancelGift: document.getElementById('btnCancelGift'),
  shareModal: document.getElementById('shareModal'),
  btnCloseShare: document.getElementById('btnCloseShare'),
  shareStatusDot: document.getElementById('shareStatusDot'),
  shareStatusTitle: document.getElementById('shareStatusTitle'),
  shareStatusDesc: document.getElementById('shareStatusDesc'),
  shareUrlRow: document.getElementById('shareUrlRow'),
  inputShareUrl: document.getElementById('inputShareUrl'),
  btnCopyShareUrl: document.getElementById('btnCopyShareUrl'),
  shareProgressText: document.getElementById('shareProgressText'),
  btnSyncCloud: document.getElementById('btnSyncCloud'),
  btnNewShareLink: document.getElementById('btnNewShareLink'),
  webglFallback: document.getElementById('webglFallback'),
  webglFallbackText: document.getElementById('webglFallbackText'),
};

const state = {
  photos: [],
  selectedId: null,
  mode: 'tree',
  drawerOpen: false,
  cleanView: false,
  editingId: null,
  editingImageDraft: null,
  exportOpen: false,
  lightboxOpen: false,
  gifts: DEFAULT_GIFT_BOXES.map((g) => ({ ...g, imageData: '', title: '', message: '', from: '', updatedAt: 0 })),
  activeGiftId: null,
  giftDraftImage: '',
  giftEditingMode: false,
  shareOpen: false,
  shareBusy: false,
  viewingShareId: '',
  cloudShare: { shareId: '', editToken: '', lastSyncedAt: 0 },
  cardSettings: { ...DEFAULT_CARD_SETTINGS },
  snapshots: { portrait: null, landscape: null },
  clearConfirmTimer: null,
  clearConfirmArmed: false,
  toastTimer: null,
  cardSaveTimer: null,
  dragDepth: 0,
  isUploading: false,
  storageAvailable: true,
};

const IS_TOUCH_PRIMARY =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches;

let scene = null;

function showToast(message, duration = 2600) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, duration);
}

function disarmClearConfirm() {
  state.clearConfirmArmed = false;
  clearTimeout(state.clearConfirmTimer);
  el.btnDrawerSecondary.classList.remove('is-confirming');
}

function hasAnySamples() {
  return state.photos.some((p) => p.isSample);
}

function isOnlySamples() {
  return state.photos.length > 0 && state.photos.every((p) => p.isSample);
}

function updateCountsAndHints() {
  const count = state.photos.length;
  el.photoCountBadge.textContent = `${count}/${MAX_PHOTOS}`;
  el.sampleTip.hidden = !isOnlySamples();

  const limitReached = count >= MAX_PHOTOS && !isOnlySamples();
  el.btnUpload.classList.toggle('is-disabled', limitReached);
  el.btnUpload.setAttribute('aria-disabled', String(limitReached));
  el.btnDrawerUpload.textContent = limitReached ? `已达上限 (${MAX_PHOTOS} 张)` : '批量添加照片';
  el.btnDrawerUpload.classList.toggle('is-disabled', limitReached);
  el.btnDrawerUpload.setAttribute('aria-disabled', String(limitReached));
  el.btnDrawerFileMulti.classList.toggle('is-disabled', limitReached);
  el.btnDrawerFileMulti.setAttribute('aria-disabled', String(limitReached));

  el.drawerSub.textContent = state.storageAvailable
    ? `已挂 ${count} / ${MAX_PHOTOS} 张 · 自动保存在本机浏览器`
    : `已挂 ${count} / ${MAX_PHOTOS} 张 · 当前为临时会话模式`;

  disarmClearConfirm();
  if (count === 0) {
    el.btnDrawerSecondary.textContent = '恢复示例';
  } else if (hasAnySamples()) {
    el.btnDrawerSecondary.textContent = '清空示例';
  } else {
    el.btnDrawerSecondary.textContent = '全部清空';
  }
}

function updateModeUi() {
  const isRing = state.mode === 'ring';
  el.modeSwitch.classList.toggle('is-ring', isRing);
  el.btnModeTree.classList.toggle('is-active', !isRing);
  el.btnModeRing.classList.toggle('is-active', isRing);
  el.btnModeTree.setAttribute('aria-selected', String(!isRing));
  el.btnModeRing.setAttribute('aria-selected', String(isRing));
}

function updateFocusBar() {
  const index = state.photos.findIndex((p) => p.id === state.selectedId);
  if (index === -1) {
    el.focusBar.hidden = true;
    el.modeDock.hidden = false;
    return;
  }

  const photo = state.photos[index];
  el.modeDock.hidden = true;
  el.focusBar.hidden = false;
  el.focusTitle.textContent = photo.title || '冬日瞬间';
  el.focusIndex.textContent = `${index + 1} / ${state.photos.length}`;
  el.focusNote.textContent = photo.note || '';
  el.focusNote.hidden = !photo.note;
  el.focusDate.textContent = photo.date || '';
  el.focusDate.hidden = !photo.date;

  const canStep = state.photos.length > 1;
  el.btnPrevPhoto.disabled = !canStep;
  el.btnNextPhoto.disabled = !canStep;
}

function renderDrawerGrid() {
  el.drawerGrid.replaceChildren();

  if (state.photos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'drawer-empty';
    empty.innerHTML = `
      <span class="brand-star">✦</span>
      <p>圣诞树正静静等待第一张照片。<br />点击上方按钮上传，或直接把图片拖进页面。</p>
    `;
    el.drawerGrid.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const photo of state.photos) {
    const card = document.createElement('article');
    card.className = `thumb-card${photo.id === state.selectedId ? ' is-selected' : ''}`;
    card.dataset.id = photo.id;

    const imgWrap = document.createElement('div');
    imgWrap.className = 'thumb-img-wrap';

    const img = document.createElement('img');
    img.src = photo.imageData;
    img.alt = photo.title || '圣诞树照片';
    img.loading = 'lazy';
    imgWrap.appendChild(img);

    if (photo.isSample) {
      const tag = document.createElement('span');
      tag.className = 'thumb-tag';
      tag.textContent = '示例';
      imgWrap.appendChild(tag);
    }

    const actions = document.createElement('div');
    actions.className = 'thumb-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'thumb-action-btn';
    editBtn.title = '编辑文案';
    editBtn.setAttribute('aria-label', `编辑 ${photo.title || '照片'}`);
    editBtn.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5v-4L15.5 4.5Z"/></svg>';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(photo.id);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'thumb-action-btn is-del';
    delBtn.title = '移除照片';
    delBtn.setAttribute('aria-label', `删除 ${photo.title || '照片'}`);
    delBtn.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M6.5 6.5 17.5 17.5M17.5 6.5l-11 11"/></svg>';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeletePhoto(photo.id);
    });

    actions.append(editBtn, delBtn);
    imgWrap.appendChild(actions);

    const caption = document.createElement('div');
    caption.className = 'thumb-caption';

    const title = document.createElement('span');
    title.className = 'thumb-title';
    title.textContent = photo.title || '冬日瞬间';

    const date = document.createElement('span');
    date.className = 'thumb-date';
    date.textContent = photo.date || 'NOËL';

    caption.append(title, date);
    card.append(imgWrap, caption);

    card.addEventListener('click', () => {
      closeDrawer();
      scene?.focusPhoto(photo.id);
    });

    fragment.appendChild(card);
  }

  el.drawerGrid.appendChild(fragment);
}

async function syncUiAndScene() {
  updateCountsAndHints();
  updateFocusBar();
  if (state.lightboxOpen) {
    if (state.selectedId && state.photos.some((p) => p.id === state.selectedId)) {
      syncLightboxContent();
    } else {
      closeLightbox();
    }
  }
  renderDrawerGrid();
  if (scene) {
    await scene.setPhotos(state.photos);
  }
}

function updateScenePauseState() {
  if (!scene) return;
  scene.setAutoRotatePaused(
    state.drawerOpen ||
      state.editingId !== null ||
      state.exportOpen ||
      state.lightboxOpen ||
      state.activeGiftId !== null ||
      state.shareOpen,
  );
}

function openDrawer() {
  state.drawerOpen = true;
  el.drawerBackdrop.hidden = false;
  el.galleryDrawer.classList.add('is-open');
  el.galleryDrawer.setAttribute('aria-hidden', 'false');
  renderDrawerGrid();
  updateScenePauseState();
}

function closeDrawer() {
  state.drawerOpen = false;
  disarmClearConfirm();
  el.drawerBackdrop.hidden = true;
  el.galleryDrawer.classList.remove('is-open');
  el.galleryDrawer.setAttribute('aria-hidden', 'true');
  updateScenePauseState();
}

function setCleanView(active) {
  state.cleanView = active;
  el.stageRoot.classList.toggle('is-clean-view', active);
  el.btnRestoreHud.hidden = !active;
  if (active) closeDrawer();
}

function setMode(nextMode) {
  state.mode = nextMode === 'ring' ? 'ring' : 'tree';
  updateModeUi();
  scene?.setMode(state.mode);
}

function stepFocusedPhoto(delta) {
  if (state.photos.length <= 1 || !state.selectedId) return;
  const idx = state.photos.findIndex((p) => p.id === state.selectedId);
  if (idx === -1) return;
  const nextIdx = (idx + delta + state.photos.length) % state.photos.length;
  const nextId = state.photos[nextIdx].id;
  scene?.focusPhoto(nextId);
  if (state.lightboxOpen) {
    state.selectedId = nextId;
    syncLightboxContent();
  }
}

function syncLightboxContent() {
  const index = state.photos.findIndex((p) => p.id === state.selectedId);
  if (index === -1) {
    closeLightbox();
    return;
  }
  const photo = state.photos[index];
  el.lightboxImg.src = photo.imageData;
  el.lightboxImg.alt = photo.title || '高清照片';
  el.lightboxTitle.textContent = photo.title || '冬日瞬间';
  el.lightboxNote.textContent = photo.note || '';
  el.lightboxNote.hidden = !photo.note;
  el.lightboxDate.textContent = photo.date ? `✦  ${photo.date}  ✦` : '✦   NOËL   ✦';
  el.lightboxIndex.textContent = `${index + 1} / ${state.photos.length}`;
  const canStep = state.photos.length > 1;
  el.btnLightboxPrev.disabled = !canStep;
  el.btnLightboxNext.disabled = !canStep;
}

function openLightbox(id = state.selectedId) {
  if (!id) return;
  state.selectedId = id;
  state.lightboxOpen = true;
  syncLightboxContent();
  el.lightboxModal.hidden = false;
  updateScenePauseState();
}

function closeLightbox() {
  if (!state.lightboxOpen) return;
  state.lightboxOpen = false;
  el.lightboxModal.hidden = true;
  updateScenePauseState();
}

/* Interactive Gift Box Modal */
function isGiftFilled(gift) {
  return Boolean(gift && (gift.imageData || gift.title || gift.message));
}

function getGiftById(id) {
  return state.gifts.find((g) => g.id === id) || null;
}

function syncGiftDraftPreview() {
  const hasImg = Boolean(state.giftDraftImage);
  el.giftDraftImg.hidden = !hasImg;
  el.giftUploadEmpty.hidden = hasImg;
  el.btnGiftRemovePhoto.hidden = !hasImg;
  el.btnGiftPickPhoto.textContent = hasImg ? '更换照片' : '选择照片';
  if (hasImg) {
    el.giftDraftImg.src = state.giftDraftImage;
  } else {
    el.giftDraftImg.removeAttribute('src');
  }
}

function renderGiftModal() {
  const gift = getGiftById(state.activeGiftId);
  if (!gift) return;

  const filled = isGiftFilled(gift);
  el.giftBoxBadge.textContent = `✦ ${gift.label}`;

  if (filled && !state.giftEditingMode) {
    el.giftModalTitle.textContent = '拆开圣诞礼盒';
    el.giftViewPane.hidden = false;
    el.giftEditForm.hidden = true;

    const hasPhoto = Boolean(gift.imageData);
    el.giftViewPhotoWrap.hidden = !hasPhoto;
    el.btnGiftHangToTree.hidden = !hasPhoto;
    if (hasPhoto) el.giftViewImg.src = gift.imageData;

    el.giftViewTitle.textContent = gift.title || '一份藏在树底的小惊喜';
    el.giftViewMessage.textContent = gift.message || '';
    el.giftViewMessage.hidden = !gift.message;
    el.giftViewFrom.textContent = gift.from || '';
    el.giftViewFrom.hidden = !gift.from;
  } else {
    el.giftModalTitle.textContent = filled ? '编辑圣诞礼盒' : '往礼盒里装入惊喜';
    el.giftViewPane.hidden = true;
    el.giftEditForm.hidden = false;
    el.btnClearGift.hidden = !filled;

    el.inputGiftTitle.value = gift.title || '';
    el.inputGiftMessage.value = gift.message || '';
    el.inputGiftFrom.value = gift.from || '';
    state.giftDraftImage = gift.imageData || '';
    syncGiftDraftPreview();
  }
}

function openGiftModal(id) {
  const gift = getGiftById(id);
  if (!gift) return;
  if (state.drawerOpen) closeDrawer();
  state.activeGiftId = id;
  state.giftEditingMode = !isGiftFilled(gift);
  renderGiftModal();
  el.giftModal.hidden = false;
  scene?.setActiveGift(id);
  updateScenePauseState();
}

function closeGiftModal() {
  if (!state.activeGiftId) return;
  state.activeGiftId = null;
  state.giftEditingMode = false;
  state.giftDraftImage = '';
  el.giftModal.hidden = true;
  scene?.setActiveGift(null);
  updateScenePauseState();
}

async function handleGiftImageFile(file) {
  if (!file || !isLikelyImageFile(file)) {
    showToast('请选择有效的图片文件');
    return;
  }
  try {
    state.giftDraftImage = await processUploadedImage(file);
    syncGiftDraftPreview();
    showToast('惊喜照片已载入，点击“封存进礼盒”即可保存');
  } catch {
    showToast('图片解析失败，请换一张图片再试');
  }
}

async function handleSaveGift(event) {
  event.preventDefault();
  const idx = state.gifts.findIndex((g) => g.id === state.activeGiftId);
  if (idx === -1) {
    closeGiftModal();
    return;
  }

  const title = el.inputGiftTitle.value.trim().slice(0, 24);
  const message = el.inputGiftMessage.value.trim().slice(0, 120);
  const from = el.inputGiftFrom.value.trim().slice(0, 24);
  const imageData = state.giftDraftImage || '';

  if (!imageData && !title && !message) {
    showToast('请至少放入一张照片，或写下一句祝福');
    return;
  }

  state.gifts[idx] = {
    ...state.gifts[idx],
    imageData,
    cloudUrl: imageData === state.gifts[idx].imageData ? state.gifts[idx].cloudUrl || '' : '',
    title: title || '树底的小惊喜',
    message,
    from,
    updatedAt: Date.now(),
  };

  if (state.storageAvailable) {
    try {
      await saveGiftBoxes(state.gifts);
    } catch {
      showToast('已封存礼盒，但本机浏览器存储空间受限', 3200);
    }
  }

  scene?.setGiftStates(state.gifts);
  state.giftEditingMode = false;
  renderGiftModal();
  showToast('已封存进圣诞礼盒，树底礼盒已点亮微光 ✦');
}

async function handleClearGift() {
  const idx = state.gifts.findIndex((g) => g.id === state.activeGiftId);
  if (idx === -1) return;
  state.gifts[idx] = {
    ...state.gifts[idx],
    imageData: '',
    cloudUrl: '',
    title: '',
    message: '',
    from: '',
    updatedAt: 0,
  };
  if (state.storageAvailable) {
    try {
      await saveGiftBoxes(state.gifts);
    } catch {
      // Ignore storage error
    }
  }
  scene?.setGiftStates(state.gifts);
  closeGiftModal();
  showToast('已清空该礼盒');
}

async function fetchDeployedGiftPreset() {
  try {
    const res = await fetch('./gift-data.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.photos)) return null;
    return data;
  } catch {
    return null;
  }
}

function normalizePresetGifts(presetGifts) {
  const byId = new Map();
  if (Array.isArray(presetGifts)) {
    for (const item of presetGifts) {
      if (item && typeof item === 'object' && item.id) byId.set(item.id, item);
    }
  }
  return DEFAULT_GIFT_BOXES.map((base) => {
    const saved = byId.get(base.id);
    return {
      id: base.id,
      label: base.label,
      theme: base.theme,
      imageData: saved?.imageData || '',
      title: saved?.title || '',
      message: saved?.message || '',
      from: saved?.from || '',
      updatedAt: saved?.updatedAt || 0,
    };
  });
}

function exportGiftBundle() {
  const payload = {
    version: 1,
    exportedAt: Date.now(),
    photos: state.photos.slice(0, MAX_PHOTOS).map((p, index) => ({
      id: p.id || createPhotoId(),
      title: p.title || '',
      note: p.note || '',
      date: p.date || '',
      imageData: p.imageData || '',
      isSample: Boolean(p.isSample),
      order: index,
      createdAt: p.createdAt || Date.now(),
    })),
    gifts: state.gifts.map((g) => ({
      id: g.id,
      imageData: g.imageData || '',
      title: g.title || '',
      message: g.message || '',
      from: g.from || '',
      updatedAt: g.updatedAt || 0,
    })),
    cardSettings: {
      ...DEFAULT_CARD_SETTINGS,
      ...state.cardSettings,
    },
  };

  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'gift-data.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('已导出 gift-data.json，放进 dist/ 重新上传即可发给对方', 4200);
}

async function handleHangGiftPhotoToTree() {
  const gift = getGiftById(state.activeGiftId);
  if (!gift || !gift.imageData) return;

  const replacingSamples = isOnlySamples();
  const basePhotos = replacingSamples ? [] : [...state.photos];
  if (basePhotos.length >= MAX_PHOTOS) {
    showToast(`树上已挂满 ${MAX_PHOTOS} 张照片，请先在相册移除一张`);
    return;
  }

  const newPhoto = {
    id: createPhotoId(),
    title: (gift.title || '礼盒惊喜').slice(0, 18),
    note: (gift.message || '').replace(/\s+/g, ' ').slice(0, 48),
    date: formatPhotoDate(gift.updatedAt || Date.now()),
    imageData: gift.imageData,
    isSample: false,
    order: basePhotos.length,
    createdAt: Date.now(),
  };

  state.photos = [...basePhotos, newPhoto].map((p, i) => ({ ...p, order: i }));
  if (state.storageAvailable) {
    try {
      await replaceAllPhotos(state.photos);
      await saveMetaFlag('initialized', true);
    } catch {
      // Ignore storage error
    }
  }

  closeGiftModal();
  await syncUiAndScene();
  scene?.focusPhoto(newPhoto.id);
  showToast('已将礼盒里的惊喜照片同步挂上圣诞树 ✦');
}

async function handleBatchUpload(fileList) {
  const incoming = Array.from(fileList || []);
  if (incoming.length === 0) return;
  if (state.isUploading) {
    showToast('正在处理上一批照片，请稍候…');
    return;
  }

  const imageFiles = incoming.filter(isLikelyImageFile);
  const skippedNonImage = incoming.length - imageFiles.length;
  if (imageFiles.length === 0) {
    showToast('未识别到图片文件，请选择 JPG / PNG / WebP 等常见格式');
    return;
  }

  const replacingSamples = isOnlySamples();
  const basePhotos = replacingSamples ? [] : [...state.photos];
  const remainingSlots = MAX_PHOTOS - basePhotos.length;

  if (remainingSlots <= 0) {
    showToast(`最多可挂 ${MAX_PHOTOS} 张照片，请先在相册中移除部分照片`);
    openDrawer();
    return;
  }

  const batch = imageFiles.slice(0, remainingSlots);
  const skippedOverflow = imageFiles.length - batch.length;

  state.isUploading = true;
  const created = [];
  let failedCount = 0;
  const now = Date.now();

  try {
    for (let i = 0; i < batch.length; i++) {
      const file = batch[i];
      showToast(`正在装框处理 ${i + 1} / ${batch.length} 张照片…`, 10000);
      if (batch.length > 1) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      try {
        const imageData = await processUploadedImage(file);
        created.push({
          id: createPhotoId(),
          title: deriveTitleFromFilename(file.name),
          note: '',
          date: formatPhotoDate(file.lastModified || now),
          imageData,
          isSample: false,
          order: basePhotos.length + created.length,
          createdAt: now + i,
        });
      } catch {
        failedCount++;
      }
    }

    if (created.length === 0) {
      showToast('图片解析失败，建议换用 JPG / PNG / WebP 格式再试');
      return;
    }

    const nextPhotos = [...basePhotos, ...created].map((p, idx) => ({ ...p, order: idx }));
    state.photos = nextPhotos;

    if (state.storageAvailable) {
      try {
        await replaceAllPhotos(nextPhotos);
        await saveMetaFlag('initialized', true);
      } catch {
        state.storageAvailable = false;
        showToast('照片已挂上树，但本机浏览器存储空间受限，刷新后可能无法保留', 4000);
      }
    }

    if (replacingSamples && state.selectedId) {
      scene?.clearSelection(false);
      state.selectedId = null;
    }

    await syncUiAndScene();

    const notes = [];
    if (replacingSamples) {
      notes.push(`已替换示例卡，挂上 ${created.length} 张你的照片`);
    } else {
      notes.push(`已挂上 ${created.length} 张照片`);
    }
    if (skippedOverflow > 0) notes.push(`超出 ${MAX_PHOTOS} 张上限的 ${skippedOverflow} 张未添加`);
    if (skippedNonImage + failedCount > 0) notes.push(`${skippedNonImage + failedCount} 个文件无法读取已跳过`);
    showToast(notes.join(' · '), 3400);
  } finally {
    state.isUploading = false;
  }
}

async function handleDeletePhoto(id) {
  const idx = state.photos.findIndex((p) => p.id === id);
  if (idx === -1) return;
  const nextPhotos = state.photos.filter((p) => p.id !== id).map((p, i) => ({ ...p, order: i }));
  state.photos = nextPhotos;

  if (state.editingId === id) {
    closeEditModal();
  }

  if (state.storageAvailable) {
    try {
      await dbDeletePhoto(id);
      await saveMetaFlag('initialized', true);
    } catch {
      // Continue cleanly in memory
    }
  }

  if (state.selectedId === id) {
    scene?.clearSelection(true);
    state.selectedId = null;
  }

  await syncUiAndScene();
  showToast('已从圣诞树取下这张照片');
}

async function handleDrawerSecondaryAction() {
  if (state.photos.length === 0) {
    const samples = createSamplePhotos();
    state.photos = samples;
    if (state.storageAvailable) {
      try {
        await replaceAllPhotos(samples);
      } catch {
        // Ignore storage failure
      }
    }
    await syncUiAndScene();
    showToast('已恢复 6 张暖金圣诞意境示例卡');
    return;
  }

  if (hasAnySamples()) {
    state.photos = state.photos.filter((p) => !p.isSample).map((p, i) => ({ ...p, order: i }));
    if (state.storageAvailable) {
      try {
        await replaceAllPhotos(state.photos);
        await saveMetaFlag('initialized', true);
      } catch {
        // Ignore storage failure
      }
    }
    if (state.selectedId && !state.photos.some((p) => p.id === state.selectedId)) {
      scene?.clearSelection(true);
      state.selectedId = null;
    }
    await syncUiAndScene();
    showToast('已清空示例卡');
    return;
  }

  if (!state.clearConfirmArmed) {
    state.clearConfirmArmed = true;
    el.btnDrawerSecondary.textContent = '确认清空？';
    el.btnDrawerSecondary.classList.add('is-confirming');
    clearTimeout(state.clearConfirmTimer);
    state.clearConfirmTimer = setTimeout(() => {
      updateCountsAndHints();
    }, 3200);
    return;
  }

  disarmClearConfirm();
  state.photos = [];
  if (state.storageAvailable) {
    try {
      await replaceAllPhotos([]);
      await saveMetaFlag('initialized', true);
    } catch {
      // Ignore storage failure
    }
  }
  scene?.clearSelection(true);
  state.selectedId = null;
  await syncUiAndScene();
  showToast('已清空树上的全部照片');
}

/* Edit modal */
function syncEditPreview() {
  el.editPreviewTitle.textContent = el.inputPhotoTitle.value.trim() || '冬日瞬间';
  el.editPreviewNote.textContent = el.inputPhotoNote.value.trim();
  el.editPreviewDate.textContent = el.inputPhotoDate.value.trim() || 'NOËL';
}

function openEditModal(id) {
  const photo = state.photos.find((p) => p.id === id);
  if (!photo) return;
  state.editingId = id;
  state.editingImageDraft = null;
  el.editPreviewImg.src = photo.imageData;
  el.inputPhotoTitle.value = photo.title || '';
  el.inputPhotoNote.value = photo.note || '';
  el.inputPhotoDate.value = photo.date || '';
  syncEditPreview();
  el.editModal.hidden = false;
  updateScenePauseState();
  el.inputPhotoTitle.focus();
}

function closeEditModal() {
  state.editingId = null;
  state.editingImageDraft = null;
  el.editModal.hidden = true;
  updateScenePauseState();
}

async function handleSaveEdit(event) {
  event.preventDefault();
  const idx = state.photos.findIndex((p) => p.id === state.editingId);
  if (idx === -1) {
    closeEditModal();
    return;
  }

  const prev = state.photos[idx];
  const updated = {
    ...prev,
    title: el.inputPhotoTitle.value.trim().slice(0, 18) || '冬日瞬间',
    note: el.inputPhotoNote.value.trim().slice(0, 48),
    date: el.inputPhotoDate.value.trim().slice(0, 16),
    imageData: state.editingImageDraft || prev.imageData,
    cloudUrl: state.editingImageDraft ? '' : prev.cloudUrl || '',
    isSample: state.editingImageDraft ? false : prev.isSample,
  };

  state.photos[idx] = updated;
  if (state.storageAvailable) {
    try {
      await savePhoto(updated);
    } catch {
      // Ignore storage error
    }
  }

  closeEditModal();
  await syncUiAndScene();
  showToast('拍立得已更新');
}

async function handleReplaceImageFile(file) {
  if (!file || !isLikelyImageFile(file)) {
    showToast('请选择有效的图片文件');
    return;
  }
  try {
    const processed = await processUploadedImage(file);
    state.editingImageDraft = processed;
    el.editPreviewImg.src = processed;
    showToast('新图片已载入，点击“保存修改”即可上树');
  } catch {
    showToast('图片解析失败，请换一张图片再试');
  }
}

/* Cloud Share & Sync Modal */
function buildShareUrl(shareId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('gift', shareId);
  return url.toString();
}

function formatSyncTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

function canUpdateActiveShare() {
  if (!state.cloudShare.shareId || !state.cloudShare.editToken) return false;
  if (state.viewingShareId && state.viewingShareId !== state.cloudShare.shareId) return false;
  return true;
}

function renderShareModal() {
  const ownsShare = canUpdateActiveShare();
  const activeId = ownsShare ? state.cloudShare.shareId : state.viewingShareId;

  el.shareStatusDot.classList.toggle('is-live', Boolean(activeId));
  if (ownsShare) {
    const timeStr = formatSyncTime(state.cloudShare.lastSyncedAt);
    el.shareStatusTitle.textContent = `已连接云端分享${timeStr ? ` · 上次同步 ${timeStr}` : ''}`;
    el.shareStatusDesc.textContent = '你修改照片、文案或树底礼盒后，点击下方“同步最新改动”，对方刷新链接即可看到最新效果。';
    el.shareUrlRow.hidden = false;
    el.inputShareUrl.value = buildShareUrl(state.cloudShare.shareId);
    el.btnSyncCloud.textContent = state.shareBusy ? '正在同步…' : '同步最新改动到云端';
    el.btnNewShareLink.hidden = false;
  } else if (state.viewingShareId) {
    el.shareStatusTitle.textContent = '正在查看好友分享的圣诞树';
    el.shareStatusDesc.textContent = '当前为只读分享链接；你也可以直接修改后点击下方按钮，生成属于你自己的新分享链接。';
    el.shareUrlRow.hidden = false;
    el.inputShareUrl.value = buildShareUrl(state.viewingShareId);
    el.btnSyncCloud.textContent = state.shareBusy ? '正在生成…' : '生成我的新分享链接';
    el.btnNewShareLink.hidden = true;
  } else {
    el.shareStatusTitle.textContent = '尚未同步到云端';
    el.shareStatusDesc.textContent = '一键上传树上照片与 4 只树底礼盒，生成任何手机都能直接打开的专属链接。';
    el.shareUrlRow.hidden = true;
    el.btnSyncCloud.textContent = state.shareBusy ? '正在上传…' : '生成云端分享链接';
    el.btnNewShareLink.hidden = true;
  }

  el.btnSyncCloud.disabled = state.shareBusy;
  el.btnNewShareLink.disabled = state.shareBusy;
}

function openShareModal() {
  if (state.drawerOpen) closeDrawer();
  state.shareOpen = true;
  el.shareProgressText.hidden = true;
  renderShareModal();
  el.shareModal.hidden = false;
  updateScenePauseState();
}

function closeShareModal() {
  if (!state.shareOpen) return;
  state.shareOpen = false;
  el.shareModal.hidden = true;
  updateScenePauseState();
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);base64/i.exec(header || '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function uploadImageToCloud(imageData) {
  if (!imageData) return '';
  if (imageData.startsWith('/api/gift-image/')) return imageData;
  const blob = dataUrlToBlob(imageData);
  const res = await fetch('/api/gift-image', {
    method: 'POST',
    headers: { 'content-type': blob.type || 'image/jpeg' },
    body: blob,
  });
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    throw new Error('NO_CLOUD_BACKEND');
  }
  if (!res.ok) {
    throw new Error(`图片上传失败 (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data?.url) throw new Error('云端未返回图片地址');
  return data.url;
}

async function syncToCloud({ forceNew = false } = {}) {
  if (state.shareBusy) return;
  state.shareBusy = true;
  renderShareModal();

  try {
    const photosToUpload = state.photos.filter(
      (p) => p.imageData && !p.cloudUrl && !p.imageData.startsWith('/api/gift-image/'),
    );
    const giftsToUpload = state.gifts.filter(
      (g) => g.imageData && !g.cloudUrl && !g.imageData.startsWith('/api/gift-image/'),
    );
    const totalUploads = photosToUpload.length + giftsToUpload.length;
    let uploadedCount = 0;

    const updateProgress = (text) => {
      el.shareProgressText.textContent = text;
      el.shareProgressText.hidden = false;
    };

    const syncedPhotos = [];
    for (const p of state.photos.slice(0, MAX_PHOTOS)) {
      let cloudRef = p.cloudUrl || (p.imageData?.startsWith('/api/gift-image/') ? p.imageData : '');
      if (!cloudRef && p.imageData) {
        uploadedCount++;
        updateProgress(`正在上传照片 ${uploadedCount} / ${totalUploads}…`);
        cloudRef = await uploadImageToCloud(p.imageData);
        p.cloudUrl = cloudRef;
      }
      syncedPhotos.push({
        id: p.id,
        title: p.title || '',
        note: p.note || '',
        date: p.date || '',
        imageData: cloudRef,
        isSample: Boolean(p.isSample),
        order: p.order,
        createdAt: p.createdAt,
      });
    }

    const syncedGifts = [];
    for (const g of state.gifts) {
      let cloudRef = g.cloudUrl || (g.imageData?.startsWith('/api/gift-image/') ? g.imageData : '');
      if (!cloudRef && g.imageData) {
        uploadedCount++;
        updateProgress(`正在上传礼盒惊喜照片 ${uploadedCount} / ${totalUploads}…`);
        cloudRef = await uploadImageToCloud(g.imageData);
        g.cloudUrl = cloudRef;
      }
      syncedGifts.push({
        id: g.id,
        imageData: cloudRef,
        title: g.title || '',
        message: g.message || '',
        from: g.from || '',
        updatedAt: g.updatedAt || Date.now(),
      });
    }

    updateProgress('正在保存云端圣诞树配置…');
    const isUpdate = !forceNew && canUpdateActiveShare();
    const endpoint = isUpdate
      ? `/api/gift-share/${encodeURIComponent(state.cloudShare.shareId)}`
      : '/api/gift-share';
    const headers = { 'content-type': 'application/json' };
    if (isUpdate) headers['x-edit-token'] = state.cloudShare.editToken;

    const res = await fetch(endpoint, {
      method: isUpdate ? 'PUT' : 'POST',
      headers,
      body: JSON.stringify({
        photos: syncedPhotos,
        gifts: syncedGifts,
        cardSettings: state.cardSettings,
      }),
    });

    if ((res.status === 404 || res.status === 405 || res.status === 501) && !isUpdate) {
      throw new Error('NO_CLOUD_BACKEND');
    }
    if (!res.ok) {
      throw new Error(`云端保存失败 (HTTP ${res.status})`);
    }

    const result = await res.json();
    const nextShare = {
      shareId: result.id || state.cloudShare.shareId,
      editToken: result.editToken || state.cloudShare.editToken,
      lastSyncedAt: result.updatedAt || Date.now(),
    };
    state.cloudShare = nextShare;
    state.viewingShareId = nextShare.shareId;

    if (state.storageAvailable) {
      try {
        await Promise.all([
          replaceAllPhotos(state.photos),
          saveGiftBoxes(state.gifts),
          saveCloudShareMeta(nextShare),
        ]);
      } catch {
        // Ignore local persistence error after cloud sync succeeded
      }
    }

    el.shareProgressText.hidden = true;
    renderShareModal();
    showToast(isUpdate ? '已同步最新改动到云端，对方刷新链接即可看到 ✦' : '专属分享链接已生成，快复制发给对方吧 ✦', 3600);
  } catch (err) {
    el.shareProgressText.hidden = false;
    if (err?.message === 'NO_CLOUD_BACKEND') {
      el.shareProgressText.textContent =
        '当前页面运行在本地或纯静态模式，未启用 Netlify 云函数。请通过 Git 或 Netlify CLI 部署到 Netlify 后使用云端同步。';
    } else {
      el.shareProgressText.textContent = err?.message || '同步失败，请稍后重试';
    }
  } finally {
    state.shareBusy = false;
    renderShareModal();
  }
}

async function fetchCloudShare(shareId) {
  try {
    const res = await fetch(`/api/gift-share/${encodeURIComponent(shareId)}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== 'object' || !Array.isArray(data.photos)) return null;
    return data;
  } catch {
    return null;
  }
}

/* Postcard export modal */
function ensureSnapshotForAspect(aspect, force = false) {
  const key = aspect === 'landscape' ? 'landscape' : 'portrait';
  if (!force && state.snapshots[key]) return state.snapshots[key];
  const preset = CARD_PRESETS[key];
  const snap = scene ? scene.captureFrame(preset.captureWidth, preset.captureHeight) : null;
  state.snapshots[key] = snap;
  return snap;
}

function refreshPostcardPreview(forceCapture = false) {
  const aspect = state.cardSettings.aspect;
  const snap = ensureSnapshotForAspect(aspect, forceCapture);
  renderPostcardToCanvas(el.postcardPreviewCanvas, snap, state.cardSettings);
}

function scheduleSaveCardSettings() {
  if (!state.storageAvailable) return;
  clearTimeout(state.cardSaveTimer);
  state.cardSaveTimer = setTimeout(() => {
    saveCardSettings(state.cardSettings);
  }, 260);
}

function syncExportControls() {
  el.inputCardRecipient.value = state.cardSettings.recipient;
  el.inputCardHeadline.value = state.cardSettings.headline;
  el.inputCardMessage.value = state.cardSettings.message;
  el.inputCardSignature.value = state.cardSettings.signature;
  el.ratioBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.aspect === state.cardSettings.aspect);
  });
}

function openExportModal() {
  if (state.drawerOpen) closeDrawer();
  state.exportOpen = true;
  state.snapshots.portrait = null;
  state.snapshots.landscape = null;
  syncExportControls();
  el.exportModal.hidden = false;
  updateScenePauseState();
  refreshPostcardPreview(true);
}

function closeExportModal() {
  state.exportOpen = false;
  el.exportModal.hidden = true;
  updateScenePauseState();
}

function bindEvents() {
  const canStartBatchUpload = () => {
    if (state.isUploading) {
      showToast('正在处理上一批照片，请稍候…');
      return false;
    }
    if (state.photos.length >= MAX_PHOTOS && !isOnlySamples()) {
      showToast(`最多可挂 ${MAX_PHOTOS} 张照片，请先在相册中移除部分照片`);
      openDrawer();
      return false;
    }
    return true;
  };

  const bindUploadLabel = (labelEl, inputEl) => {
    if (!labelEl || !inputEl) return;
    labelEl.addEventListener('click', (e) => {
      if (!canStartBatchUpload()) {
        e.preventDefault();
      }
    });
    labelEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (canStartBatchUpload()) {
          inputEl.click();
        }
      }
    });
  };

  const handleFileInputChange = (e) => {
    const input = e.target;
    const files = Array.from(input.files || []);
    input.value = '';
    if (files.length > 0) {
      handleBatchUpload(files);
    }
  };

  bindUploadLabel(el.btnUpload, el.batchFileInput);
  bindUploadLabel(el.btnDrawerUpload, el.batchFileInput);
  bindUploadLabel(el.btnDrawerFileMulti, el.batchFileFallbackInput);
  el.batchFileInput.addEventListener('change', handleFileInputChange);
  el.batchFileFallbackInput.addEventListener('change', handleFileInputChange);

  el.btnGallery.addEventListener('click', openDrawer);
  el.btnCloseDrawer.addEventListener('click', closeDrawer);
  el.drawerBackdrop.addEventListener('click', closeDrawer);
  el.btnDrawerSecondary.addEventListener('click', handleDrawerSecondaryAction);
  el.btnExportBundle.addEventListener('click', exportGiftBundle);

  el.btnToggleHud.addEventListener('click', () => setCleanView(true));
  el.btnRestoreHud.addEventListener('click', () => setCleanView(false));

  el.btnModeTree.addEventListener('click', () => setMode('tree'));
  el.btnModeRing.addEventListener('click', () => setMode('ring'));

  el.btnPrevPhoto.addEventListener('click', () => stepFocusedPhoto(-1));
  el.btnNextPhoto.addEventListener('click', () => stepFocusedPhoto(1));
  el.btnCloseFocus.addEventListener('click', () => scene?.clearSelection(true));
  el.btnInspectFocused.addEventListener('click', () => {
    if (state.selectedId) openLightbox(state.selectedId);
  });
  el.btnEditFocused.addEventListener('click', () => {
    if (state.selectedId) openEditModal(state.selectedId);
  });

  // Lightbox listeners
  el.btnCloseLightbox.addEventListener('click', closeLightbox);
  el.lightboxModal.addEventListener('click', (e) => {
    if (e.target === el.lightboxModal) closeLightbox();
  });
  el.btnLightboxPrev.addEventListener('click', () => stepFocusedPhoto(-1));
  el.btnLightboxNext.addEventListener('click', () => stepFocusedPhoto(1));
  el.btnLightboxEdit.addEventListener('click', () => {
    if (state.selectedId) openEditModal(state.selectedId);
  });

  let lightboxSwipeStart = null;
  el.lightboxCard.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      lightboxSwipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true },
  );
  el.lightboxCard.addEventListener(
    'touchend',
    (e) => {
      if (!lightboxSwipeStart || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - lightboxSwipeStart.x;
      const dy = e.changedTouches[0].clientY - lightboxSwipeStart.y;
      lightboxSwipeStart = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        stepFocusedPhoto(dx < 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  // Swipe left/right on the focused caption bar to step between photos on touch screens
  let focusSwipeStart = null;
  el.focusBar.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      focusSwipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true },
  );
  el.focusBar.addEventListener(
    'touchend',
    (e) => {
      if (!focusSwipeStart || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - focusSwipeStart.x;
      const dy = e.changedTouches[0].clientY - focusSwipeStart.y;
      focusSwipeStart = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        stepFocusedPhoto(dx < 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  // Gift box modal listeners
  const triggerGiftUpload = () => {
    el.giftFileInput.value = '';
    el.giftFileInput.click();
  };
  el.btnCloseGift.addEventListener('click', closeGiftModal);
  el.btnGiftDone.addEventListener('click', closeGiftModal);
  el.btnCancelGift.addEventListener('click', () => {
    const gift = getGiftById(state.activeGiftId);
    if (isGiftFilled(gift)) {
      state.giftEditingMode = false;
      renderGiftModal();
    } else {
      closeGiftModal();
    }
  });
  el.giftModal.addEventListener('click', (e) => {
    if (e.target === el.giftModal) closeGiftModal();
  });
  el.btnGiftSwitchEdit.addEventListener('click', () => {
    state.giftEditingMode = true;
    renderGiftModal();
  });
  el.btnGiftHangToTree.addEventListener('click', handleHangGiftPhotoToTree);
  el.btnGiftPickPhoto.addEventListener('click', triggerGiftUpload);
  el.giftUploadTrigger.addEventListener('click', triggerGiftUpload);
  el.giftUploadTrigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerGiftUpload();
    }
  });
  el.giftFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleGiftImageFile(file);
  });
  el.btnGiftRemovePhoto.addEventListener('click', () => {
    state.giftDraftImage = '';
    syncGiftDraftPreview();
  });
  el.giftEditForm.addEventListener('submit', handleSaveGift);
  el.btnClearGift.addEventListener('click', handleClearGift);

  // Edit modal listeners
  el.editForm.addEventListener('submit', handleSaveEdit);
  el.inputPhotoTitle.addEventListener('input', syncEditPreview);
  el.inputPhotoNote.addEventListener('input', syncEditPreview);
  el.inputPhotoDate.addEventListener('input', syncEditPreview);
  el.btnCancelEdit.addEventListener('click', closeEditModal);
  el.btnCloseEdit.addEventListener('click', closeEditModal);
  el.editModal.addEventListener('click', (e) => {
    if (e.target === el.editModal) closeEditModal();
  });
  el.btnReplacePhoto.addEventListener('click', () => {
    el.replaceFileInput.value = '';
    el.replaceFileInput.click();
  });
  el.replaceFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleReplaceImageFile(file);
  });
  el.btnDeletePhoto.addEventListener('click', () => {
    if (state.editingId) handleDeletePhoto(state.editingId);
  });

  // Cloud share modal listeners
  el.btnShare.addEventListener('click', openShareModal);
  el.btnCloseShare.addEventListener('click', closeShareModal);
  el.shareModal.addEventListener('click', (e) => {
    if (e.target === el.shareModal) closeShareModal();
  });
  el.btnSyncCloud.addEventListener('click', () => syncToCloud({ forceNew: false }));
  el.btnNewShareLink.addEventListener('click', () => syncToCloud({ forceNew: true }));
  el.btnCopyShareUrl.addEventListener('click', async () => {
    const url = el.inputShareUrl.value;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast('已复制专属分享链接 ✦');
    } catch {
      el.inputShareUrl.focus();
      el.inputShareUrl.select();
      showToast('请长按或按 Ctrl+C 复制链接');
    }
  });

  // Export modal listeners
  el.btnExport.addEventListener('click', openExportModal);
  el.btnCloseExport.addEventListener('click', closeExportModal);
  el.exportModal.addEventListener('click', (e) => {
    if (e.target === el.exportModal) closeExportModal();
  });
  el.ratioBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextAspect = btn.dataset.aspect === 'landscape' ? 'landscape' : 'portrait';
      if (state.cardSettings.aspect === nextAspect) return;
      state.cardSettings.aspect = nextAspect;
      syncExportControls();
      refreshPostcardPreview(false);
      scheduleSaveCardSettings();
    });
  });

  const bindCardField = (input, key) => {
    input.addEventListener('input', () => {
      state.cardSettings[key] = input.value;
      refreshPostcardPreview(false);
      scheduleSaveCardSettings();
    });
  };
  bindCardField(el.inputCardRecipient, 'recipient');
  bindCardField(el.inputCardHeadline, 'headline');
  bindCardField(el.inputCardMessage, 'message');
  bindCardField(el.inputCardSignature, 'signature');

  el.btnRecapture.addEventListener('click', () => {
    refreshPostcardPreview(true);
    showToast('已按当前 3D 视角刷新画面');
  });

  el.btnDownloadPng.addEventListener('click', async () => {
    try {
      el.btnDownloadPng.disabled = true;
      el.btnDownloadPng.textContent = '正在生成…';
      refreshPostcardPreview(false);
      const result = await downloadPostcardPng(el.postcardPreviewCanvas, IS_TOUCH_PRIMARY);
      if (result.method === 'share') {
        showToast('已打开系统分享，可直接保存到相册或发送好友', 3200);
      } else if (result.method === 'download') {
        showToast(`高清贺卡已保存：${result.filename}`, 3200);
      }
    } catch {
      showToast('导出失败，请稍后重试');
    } finally {
      el.btnDownloadPng.disabled = false;
      el.btnDownloadPng.textContent = '下载高清 PNG';
    }
  });

  // Fullscreen file drag & drop
  const isFileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    state.dragDepth++;
    el.dropOverlay.hidden = false;
  });
  window.addEventListener('dragover', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragleave', (e) => {
    if (!isFileDrag(e)) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) el.dropOverlay.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    state.dragDepth = 0;
    el.dropOverlay.hidden = true;
    handleBatchUpload(e.dataTransfer.files);
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;

    if (e.key === 'Escape') {
      if (state.editingId !== null) closeEditModal();
      else if (state.shareOpen) closeShareModal();
      else if (state.activeGiftId !== null) closeGiftModal();
      else if (state.lightboxOpen) closeLightbox();
      else if (state.exportOpen) closeExportModal();
      else if (state.drawerOpen) closeDrawer();
      else if (state.cleanView) setCleanView(false);
      else if (state.selectedId) scene?.clearSelection(true);
      return;
    }

    if (
      isTyping ||
      state.exportOpen ||
      state.editingId !== null ||
      state.drawerOpen ||
      state.activeGiftId !== null ||
      state.shareOpen
    ) {
      return;
    }
    if (e.key === 'ArrowLeft') stepFocusedPhoto(-1);
    else if (e.key === 'ArrowRight') stepFocusedPhoto(1);
  });
}

async function bootstrap() {
  bindEvents();
  updateModeUi();
  if (IS_TOUCH_PRIMARY) {
    el.dockHint.textContent = '单指旋转 · 双指缩放 · 点击拍立得或树底礼盒';
  }
  if (/MicroMessenger|QQ\/|Weibo|DingTalk/i.test(navigator.userAgent || '')) {
    el.webviewUploadTip.hidden = false;
  }

  try {
    scene = new ChristmasTreeScene(el.canvasHost, {
      onSelectChange: (id) => {
        state.selectedId = id;
        updateFocusBar();
        if (state.drawerOpen) renderDrawerGrid();
      },
      onInspectFocused: (id) => {
        openLightbox(id);
      },
      onGiftClick: (giftId) => {
        setTimeout(() => openGiftModal(giftId), 220);
      },
      onUserInteract: () => {
        el.dockHint.classList.add('is-subtle');
      },
    });
  } catch (err) {
    el.webglFallback.hidden = false;
    el.webglFallbackText.textContent = err?.message || '请确认浏览器支持 WebGL 后刷新页面。';
    return;
  }

  let initialPhotos = [];
  const urlGiftId = (new URLSearchParams(window.location.search).get('gift') || '').trim().toLowerCase();
  const [cloudRecord, deployedPreset] = await Promise.all([
    urlGiftId ? fetchCloudShare(urlGiftId) : Promise.resolve(null),
    urlGiftId ? Promise.resolve(null) : fetchDeployedGiftPreset(),
  ]);

  try {
    const [savedPhotos, initialized, savedCard, savedGifts, appliedPresetAt, savedCloudShare] = await Promise.all([
      loadPhotos(),
      loadMetaFlag('initialized', false),
      loadCardSettings(),
      loadGiftBoxes(),
      loadMetaFlag('appliedPresetAt', 0),
      loadCloudShareMeta(),
    ]);
    state.cloudShare = savedCloudShare;

    if (cloudRecord) {
      state.viewingShareId = urlGiftId;
      initialPhotos = cloudRecord.photos.slice(0, MAX_PHOTOS).map((p, idx) => ({
        id: p.id || createPhotoId(),
        title: p.title || '冬日瞬间',
        note: p.note || '',
        date: p.date || '',
        imageData: p.imageData || '',
        cloudUrl: p.imageData?.startsWith('/api/gift-image/') ? p.imageData : '',
        isSample: Boolean(p.isSample),
        order: idx,
        createdAt: p.createdAt || Date.now() + idx,
      }));
      state.gifts = normalizePresetGifts(cloudRecord.gifts).map((g) => ({
        ...g,
        cloudUrl: g.imageData?.startsWith('/api/gift-image/') ? g.imageData : '',
      }));
      state.cardSettings = {
        ...DEFAULT_CARD_SETTINGS,
        ...(cloudRecord.cardSettings && typeof cloudRecord.cardSettings === 'object'
          ? cloudRecord.cardSettings
          : {}),
      };
      showToast('已同步云端最新分享的圣诞树 ✦', 2800);
    } else {
      const presetTime = Number(deployedPreset?.exportedAt || 0);
      const shouldApplyPreset = Boolean(
        deployedPreset && (!initialized || (presetTime > 0 && presetTime > Number(appliedPresetAt || 0))),
      );

      if (shouldApplyPreset) {
        initialPhotos = deployedPreset.photos.slice(0, MAX_PHOTOS).map((p, idx) => ({
          id: p.id || createPhotoId(),
          title: p.title || '冬日瞬间',
          note: p.note || '',
          date: p.date || '',
          imageData: p.imageData || '',
          isSample: Boolean(p.isSample),
          order: idx,
          createdAt: p.createdAt || Date.now() + idx,
        }));
        state.gifts = normalizePresetGifts(deployedPreset.gifts);
        state.cardSettings = {
          ...DEFAULT_CARD_SETTINGS,
          ...(deployedPreset.cardSettings && typeof deployedPreset.cardSettings === 'object'
            ? deployedPreset.cardSettings
            : {}),
        };
        await Promise.all([
          replaceAllPhotos(initialPhotos),
          saveGiftBoxes(state.gifts),
          saveCardSettings(state.cardSettings),
          saveMetaFlag('initialized', true),
          saveMetaFlag('appliedPresetAt', presetTime || Date.now()),
        ]);
      } else {
        state.cardSettings = savedCard;
        state.gifts = savedGifts;
        if (savedPhotos.length > 0 || initialized) {
          initialPhotos = savedPhotos;
        } else {
          initialPhotos = createSamplePhotos();
          await replaceAllPhotos(initialPhotos);
          await saveMetaFlag('initialized', true);
        }
      }
      if (urlGiftId) {
        showToast('未找到对应的云端分享链接，已展示本地圣诞树', 3400);
      }
    }
    scene?.setGiftStates(state.gifts);
  } catch {
    state.storageAvailable = false;
    if (cloudRecord) {
      state.viewingShareId = urlGiftId;
      initialPhotos = cloudRecord.photos.slice(0, MAX_PHOTOS);
      state.gifts = normalizePresetGifts(cloudRecord.gifts);
      state.cardSettings = { ...DEFAULT_CARD_SETTINGS, ...(cloudRecord.cardSettings || {}) };
    } else if (deployedPreset) {
      initialPhotos = deployedPreset.photos.slice(0, MAX_PHOTOS);
      state.gifts = normalizePresetGifts(deployedPreset.gifts);
      state.cardSettings = { ...DEFAULT_CARD_SETTINGS, ...(deployedPreset.cardSettings || {}) };
    } else {
      initialPhotos = createSamplePhotos();
    }
    scene?.setGiftStates(state.gifts);
  }

  state.photos = initialPhotos;
  await syncUiAndScene();
}

bootstrap();
