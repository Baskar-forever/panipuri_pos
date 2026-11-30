/* Pani Puri Shop POS — product catalogue and menu management */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const FALLBACK_IMAGE = 'assets/images/fallback-food.svg';
  const state = {
    items: [],
    loaded: false,
  };

  let editingId = null;
  let draftImageData = null;
  let draftRemoveImage = false;
  let originalImagePath = null;
  let savingProduct = false;

  async function load(force) {
    if (state.loaded && !force) return state.items;
    state.items = await POS.database.getProducts();
    state.loaded = true;
    return state.items;
  }

  function all() {
    return state.items.slice();
  }

  function byId(id) {
    return state.items.find((product) => product.id === Number(id)) || null;
  }

  function invalidate() {
    state.loaded = false;
  }

  function imagePath(product) {
    if (!product) return FALLBACK_IMAGE;
    return product.imageData || product.imagePath || FALLBACK_IMAGE;
  }

  function imageTag(product, className = '', alt = '') {
    const src = imagePath(product);
    return `<img src="${POS.utils.escapeHTML(src)}" alt="${POS.utils.escapeHTML(
      alt || product.name,
    )}" class="${className}" loading="eager" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'" />`;
  }

  function slugify(name) {
    const base = String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36);
    return `${base || 'item'}-${Date.now().toString(36)}`;
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read that photo.'));
      reader.readAsDataURL(file);
    });
  }

  function resizeToSquare(dataUrl, size = 640) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, size, size);

        const scale = Math.max(size / image.width, size / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(
          image,
          (size - width) / 2,
          (size - height) / 2,
          width,
          height,
        );
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      image.onerror = () => reject(new Error('That photo could not be loaded.'));
      image.src = dataUrl;
    });
  }

  function productRow(product) {
    return `
      <div class="flex items-center gap-3 rounded-2xl border border-brand-100 bg-white p-3">
        ${imageTag(product, 'h-14 w-14 shrink-0 rounded-xl object-cover', product.name)}
        <div class="min-w-0 flex-1">
          <p class="truncate text-[14px] font-extrabold text-ink-900">${POS.utils.escapeHTML(
            product.name,
          )}</p>
          <p class="mt-0.5 text-[12px] font-bold text-brand-700">${POS.utils.formatINR(
            product.price,
          )}</p>
        </div>
        <button type="button" class="icon-btn !h-9 !w-9 !rounded-lg" data-action="product-edit" data-product-id="${
          product.id
        }" aria-label="Edit ${POS.utils.escapeHTML(product.name)}">
          ${POS.icon('pencil', 'h-4 w-4')}
        </button>
        <button type="button" class="icon-btn !h-9 !w-9 !rounded-lg !border-danger-100 !text-danger-600" data-action="product-remove" data-product-id="${
          product.id
        }" aria-label="Remove ${POS.utils.escapeHTML(product.name)}">
          ${POS.icon('trash-2', 'h-4 w-4')}
        </button>
      </div>
    `;
  }

  async function openManager() {
    editingId = null;
    draftImageData = null;
    draftRemoveImage = false;
    originalImagePath = null;
    const products = await load(true);

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Menu products',
        subtitle: 'Add or edit what you sell',
        iconName: 'utensils',
      })}
      <div class="space-y-2.5">
        ${
          products.length
            ? products.map(productRow).join('')
            : `<div class="rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-6 text-center">
                <p class="text-[14px] font-extrabold text-ink-900">No products yet</p>
                <p class="mt-1 text-[12px] font-semibold text-ink-500">Add your first item to start billing.</p>
              </div>`
        }

        <button type="button" class="btn-primary" data-action="product-add">
          ${POS.icon('plus', 'h-5 w-5')}
          Add product
        </button>

        <p class="rounded-xl bg-canvas px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-ink-500">
          Removing a product only hides it from new bills. Past bills keep their item names and prices.
        </p>
      </div>
    `);
  }

  async function openForm(productId) {
    const product = productId ? await POS.database.getProductById(productId) : null;
    editingId = product ? product.id : null;
    draftImageData = product && product.imageData ? product.imageData : null;
    draftRemoveImage = false;
    originalImagePath = product && product.imagePath ? product.imagePath : null;

    const preview = imagePath(product);
    const title = product ? 'Edit product' : 'Add product';

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title,
        subtitle: product ? 'Changes apply to new bills' : 'Add an item to your menu',
        iconName: product ? 'pencil' : 'plus',
      })}
      <div class="space-y-4">
        <div>
          <label for="product-name" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Product name</label>
          <input
            id="product-name"
            type="text"
            maxlength="40"
            autocomplete="off"
            value="${POS.utils.escapeHTML(product ? product.name : '')}"
            placeholder="e.g. Masala Puri"
            data-autofocus
            class="input-field !text-[15px]"
          />
        </div>

        <div>
          <label for="product-price" class="mb-1.5 block text-[12px] font-extrabold text-ink-700">Price</label>
          <div class="relative">
            <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[22px] font-extrabold text-ink-400">₹</span>
            <input
              id="product-price"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              maxlength="5"
              autocomplete="off"
              value="${product ? Math.round(product.price) : ''}"
              placeholder="0"
              data-input="product-price"
              class="h-[58px] w-full rounded-2xl border-[1.5px] border-brand-200 bg-white pl-10 pr-4 text-[24px] font-extrabold tabular-nums text-ink-900 placeholder:text-ink-300 focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label class="mb-1.5 block text-[12px] font-extrabold text-ink-700">
            Photo <span class="font-medium text-ink-400">(optional)</span>
          </label>
          <div class="flex items-center gap-3 rounded-2xl border border-brand-100 bg-white p-3">
            <img
              id="product-image-preview"
              src="${POS.utils.escapeHTML(preview)}"
              alt=""
              class="h-16 w-16 shrink-0 rounded-xl border border-brand-50 object-cover"
            />
            <div class="min-w-0 flex-1">
              <button type="button" class="btn-secondary !min-h-[42px] !rounded-xl !px-3 !text-[12.5px]" data-action="product-pick-image">
                ${POS.icon('image-plus', 'h-4 w-4')}
                Choose photo
              </button>
              <button type="button" class="mt-1.5 block w-full text-center text-[11px] font-bold text-ink-400 underline decoration-brand-200 underline-offset-2" data-action="product-clear-image">
                Remove photo
              </button>
            </div>
          </div>
          <input
            id="product-image-file"
            type="file"
            accept="image/*"
            class="hidden"
            data-change="product-image"
          />
          <p class="mt-1.5 text-[10.5px] font-semibold leading-relaxed text-ink-400">
            Photos are resized and stored on this phone. A placeholder is used if you skip this.
          </p>
        </div>

        <p id="product-error" class="hidden rounded-xl bg-danger-50 px-3 py-2 text-[11.5px] font-bold text-danger-700"></p>

        <button type="button" class="btn-primary" data-action="save-product">
          ${POS.icon('check', 'h-5 w-5')}
          ${product ? 'Save changes' : 'Add product'}
        </button>
      </div>
    `);
  }

  async function handleImageChange(input) {
    const file = input.files && input.files[0];
    const errorBox = document.getElementById('product-error');
    const preview = document.getElementById('product-image-preview');
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
      if (errorBox) {
        errorBox.textContent = 'Choose an image file.';
        errorBox.classList.remove('hidden');
      }
      input.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      if (errorBox) {
        errorBox.textContent = 'That photo is too large. Choose one under 8 MB.';
        errorBox.classList.remove('hidden');
      }
      input.value = '';
      return;
    }

    try {
      const raw = await readFileAsDataURL(file);
      draftImageData = await resizeToSquare(raw);
      draftRemoveImage = false;
      if (preview) preview.src = draftImageData;
      if (errorBox) errorBox.classList.add('hidden');
    } catch (error) {
      if (errorBox) {
        errorBox.textContent = error.message || 'Could not process that photo.';
        errorBox.classList.remove('hidden');
      }
    } finally {
      input.value = '';
    }
  }

  function clearDraftImage() {
    draftImageData = null;
    draftRemoveImage = true;
    const preview = document.getElementById('product-image-preview');
    if (preview) preview.src = originalImagePath || FALLBACK_IMAGE;
  }

  async function saveProduct() {
    if (savingProduct) return;

    const nameInput = document.getElementById('product-name');
    const priceInput = document.getElementById('product-price');
    const errorBox = document.getElementById('product-error');
    const name = nameInput ? nameInput.value.trim() : '';
    const price = Math.round(Number(priceInput && priceInput.value));

    function fail(message) {
      if (errorBox) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');
      }
    }

    if (!name) {
      fail('Enter a product name.');
      if (nameInput) nameInput.focus();
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 99999) {
      fail('Enter a price between ₹1 and ₹99,999.');
      if (priceInput) priceInput.focus();
      return;
    }

    const products = await POS.database.db.products.toArray();
    const duplicate = products.find(
      (product) =>
        product.active &&
        product.id !== editingId &&
        String(product.name).toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      fail('A product with that name already exists.');
      return;
    }

    savingProduct = true;
    const button = document.querySelector('[data-action="save-product"]');
    const buttonLabel = editingId ? 'Save changes' : 'Add product';
    if (button) {
      button.disabled = true;
      button.textContent = 'Saving…';
    }

    try {
      if (editingId) {
        const updates = { name, price };
        if (draftImageData) {
          updates.imageData = draftImageData;
        } else if (draftRemoveImage) {
          updates.imageData = null;
          updates.imagePath = originalImagePath || null;
        }
        await POS.database.db.products.update(editingId, updates);
      } else {
        const maxOrder = products.reduce(
          (max, product) => Math.max(max, Number(product.sortOrder) || 0),
          0,
        );
        await POS.database.db.products.add({
          slug: slugify(name),
          name,
          price,
          imageData: draftImageData || null,
          imagePath: null,
          sortOrder: maxOrder + 1,
          active: 1,
        });
      }

      invalidate();
      await load(true);
      if (POS.backup) POS.backup.schedule();
      if (POS.state.activeView === 'billing') await POS.billing.render();
      POS.toast(editingId ? 'Product updated' : 'Product added');
      await openManager();
    } catch (error) {
      console.error(error);
      fail(error.message || 'Could not save this product.');
      if (button && document.contains(button)) {
        button.disabled = false;
        button.textContent = buttonLabel;
      }
    } finally {
      savingProduct = false;
    }
  }

  async function confirmRemove(productId) {
    const product = await POS.database.getProductById(productId);
    if (!product) return;

    POS.openSheet(`
      ${POS.ui.sheetHeader({
        title: 'Remove product?',
        subtitle: 'This only affects new bills',
        iconName: 'triangle-alert',
        light: 'bg-danger-100 text-danger-600',
      })}
      <div class="rounded-2xl border border-danger-100 bg-danger-50 p-4 text-[13px] font-medium leading-relaxed text-danger-700">
        <strong>${POS.utils.escapeHTML(product.name)}</strong> will be hidden from billing.
        Past bills keep their item names and prices.
      </div>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="btn-secondary" data-action="close-sheet">Cancel</button>
        <button type="button" class="btn-danger" data-action="product-remove-confirm" data-product-id="${
          product.id
        }">Remove</button>
      </div>
    `);
  }

  async function removeProduct(productId) {
    await POS.database.db.products.update(Number(productId), { active: 0 });
    invalidate();
    await load(true);
    if (POS.backup) POS.backup.schedule();
    if (POS.state.activeView === 'billing') await POS.billing.render();
    POS.toast('Product removed');
    await openManager();
  }

  POS.registerAction('manage-products', async () => {
    POS.closeSheet(true);
    await openManager();
  });
  POS.registerAction('product-add', async () => {
    await openForm(null);
  });
  POS.registerAction('product-edit', async (element) => {
    await openForm(element.dataset.productId);
  });
  POS.registerAction('product-remove', async (element) => {
    await confirmRemove(element.dataset.productId);
  });
  POS.registerAction('product-remove-confirm', async (element) => {
    element.disabled = true;
    await removeProduct(element.dataset.productId);
  });
  POS.registerAction('product-pick-image', () => {
    const input = document.getElementById('product-image-file');
    if (input) input.click();
  });
  POS.registerAction('product-clear-image', () => {
    clearDraftImage();
  });
  POS.registerAction('save-product', saveProduct);
  POS.registerChange('product-image', handleImageChange);
  POS.registerInput('product-price', (input) => {
    input.value = input.value.replace(/[^\d]/g, '').slice(0, 5);
  });

  POS.products = {
    load,
    all,
    byId,
    imagePath,
    imageTag,
    invalidate() {
      state.loaded = false;
    },
    openManager,
    openForm,
  };
})();
