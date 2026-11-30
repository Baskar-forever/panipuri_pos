/* Pani Puri Shop POS — UI language layer */
(function () {
  'use strict';

  const POS = (window.POS = window.POS || {});

  const LANGUAGES = [
    { code: 'en', label: 'English', native: 'English', locale: 'en-IN' },
    { code: 'ta', label: 'Tamil', native: 'தமிழ்', locale: 'ta-IN' },
    { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', locale: 'kn-IN' },
    { code: 'te', label: 'Telugu', native: 'తెలుగు', locale: 'te-IN' },
    { code: 'hi', label: 'Hindi', native: 'हिन्दी', locale: 'hi-IN' },
    { code: 'ml', label: 'Malayalam', native: 'മലയാളം', locale: 'ml-IN' },
  ];

  const LANGUAGE_BY_CODE = new Map(LANGUAGES.map((language) => [language.code, language]));
  const dictionaries = new Map();

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
  const TRANSLATED_ATTRIBUTES = ['placeholder', 'aria-label', 'title'];

  let current = 'en';
  let observer = null;
  let scheduled = false;
  let translating = false;

  const originalText = new WeakMap();
  const lastText = new WeakMap();
  const originalAttributes = new WeakMap();
  const lastAttributes = new WeakMap();
  const listeners = new Set();

  function register(code, dictionary) {
    if (!LANGUAGE_BY_CODE.has(code)) return;
    dictionaries.set(code, {
      strings: (dictionary && dictionary.strings) || {},
      patterns: (dictionary && dictionary.patterns) || [],
    });
  }

  function normalize(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function preserveWhitespace(source, translated) {
    const leading = source.match(/^\s*/)[0];
    const trailing = source.match(/\s*$/)[0];
    return `${leading}${translated}${trailing}`;
  }

  function translateText(source) {
    const text = normalize(source);
    if (!text || current === 'en') return source;

    const dictionary = dictionaries.get(current);
    if (!dictionary) return source;

    if (Object.prototype.hasOwnProperty.call(dictionary.strings, text)) {
      return preserveWhitespace(source, dictionary.strings[text]);
    }

    for (const [pattern, replacement] of dictionary.patterns) {
      if (pattern.test(text)) {
        return preserveWhitespace(source, text.replace(pattern, replacement));
      }
    }

    return source;
  }

  function shouldSkip(element) {
    if (!element) return true;
    if (SKIP_TAGS.has(element.tagName)) return true;
    if (element.closest('[data-no-i18n], .notranslate')) return true;
    return false;
  }

  function translateTextNode(node) {
    const parent = node.parentElement;
    if (!parent || shouldSkip(parent)) return;

    const value = node.nodeValue;
    const cachedOriginal = originalText.get(node);
    const previous = lastText.get(node);

    // If the app replaced the text after our last pass, that new value is the
    // new English source. Otherwise keep the original so language changes can
    // translate the same node again.
    if (cachedOriginal === undefined || (previous !== undefined && value !== previous)) {
      originalText.set(node, value);
    }

    const source = originalText.get(node);
    const next = translateText(source);
    lastText.set(node, next);

    if (value !== next) node.nodeValue = next;
  }

  function translateAttribute(element, name) {
    const value = element.getAttribute(name);
    if (value == null) return;

    let originals = originalAttributes.get(element);
    let previousValues = lastAttributes.get(element);
    if (!originals) {
      originals = {};
      originalAttributes.set(element, originals);
    }
    if (!previousValues) {
      previousValues = {};
      lastAttributes.set(element, previousValues);
    }

    if (!(name in originals) || (name in previousValues && value !== previousValues[name])) {
      originals[name] = value;
    }

    const next = translateText(originals[name]);
    previousValues[name] = next;

    if (value !== next) element.setAttribute(name, next);
  }

  function translateElementAttributes(element) {
    if (!element || shouldSkip(element)) return;
    for (const name of TRANSLATED_ATTRIBUTES) {
      if (element.hasAttribute(name)) translateAttribute(element, name);
    }
  }

  function translateDOM(root) {
    if (!root || translating) return;
    translating = true;
    try {
      if (root.nodeType === Node.TEXT_NODE) {
        translateTextNode(root);
        return;
      }

      translateElementAttributes(root);

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent || shouldSkip(parent)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      let node = walker.nextNode();
      while (node) {
        translateTextNode(node);
        node = walker.nextNode();
      }

      if (root.querySelectorAll) {
        root.querySelectorAll('[placeholder], [aria-label], [title]').forEach(translateElementAttributes);
      }
    } finally {
      translating = false;
    }
  }

  function scheduleTranslate() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(() => {
      scheduled = false;
      translateDOM(document.body);
    });
  }

  function observe() {
    if (observer || !document.body) return;
    observer = new MutationObserver(scheduleTranslate);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATED_ATTRIBUTES,
    });
  }

  function applyDocumentLanguage() {
    const language = LANGUAGE_BY_CODE.get(current) || LANGUAGE_BY_CODE.get('en');
    document.documentElement.lang = language.code;
    document.documentElement.dir = 'ltr';
  }

  function isSupported(code) {
    return LANGUAGE_BY_CODE.has(String(code || ''));
  }

  function getLanguage() {
    return current;
  }

  function getLocale() {
    const language = LANGUAGE_BY_CODE.get(current);
    return language ? language.locale : 'en-IN';
  }

  async function init() {
    let saved = 'en';
    try {
      saved = await POS.database.getSetting('language', 'en');
    } catch (error) {
      // Language selection is optional; the app still works in English.
      console.warn('Could not read the saved language', error);
    }
    current = isSupported(saved) ? String(saved) : 'en';
    applyDocumentLanguage();
    translateDOM(document.body);
    observe();
    return current;
  }

  async function setLanguage(code) {
    const next = isSupported(code) ? String(code) : 'en';
    if (next === current) return current;
    current = next;
    try {
      await POS.database.setSetting('language', current);
    } catch (error) {
      console.warn('Could not save the language', error);
    }
    applyDocumentLanguage();
    translateDOM(document.body);
    listeners.forEach((listener) => {
      try {
        listener(current);
      } catch (error) {
        console.warn('Language listener failed', error);
      }
    });
    return current;
  }

  function t(text) {
    return normalize(translateText(text));
  }

  function onChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  POS.i18n = {
    languages: LANGUAGES,
    register,
    init,
    setLanguage,
    getLanguage,
    getLocale,
    isSupported,
    t,
    translate: translateText,
    translateDOM,
    onChange,
  };
})();
