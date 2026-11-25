/* Pani Puri Shop POS — product catalogue */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const state = {
    items: [],
    loaded: false,
  };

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

  function imagePath(product) {
    return product && product.imagePath
      ? product.imagePath
      : 'assets/images/fallback-food.svg';
  }

  function imageTag(product, className = '', alt = '') {
    const src = imagePath(product);
    return `<img src="${src}" alt="${POS.utils.escapeHTML(alt || product.name)}" class="${className}" loading="eager" decoding="async" onerror="this.onerror=null;this.src='assets/images/fallback-food.svg'" />`;
  }

  POS.products = {
    load,
    all,
    byId,
    imagePath,
    imageTag,
    invalidate() {
      state.loaded = false;
    },
  };
})();
