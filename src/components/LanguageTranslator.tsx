import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../context/AuthContext.tsx';
import { getCachedTranslation, isTranslatableText, translateTexts } from '../lib/autoTranslate.ts';
import type { Language } from '../../shared/contracts.ts';

interface TextRecord {
  source: string;
  applied: string;
  lang: Language;
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYGON',
  'TEXTAREA',
  'CANVAS',
  'CODE',
  'PRE',
  'KBD',
]);

const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

const textRecords = new WeakMap<Text, TextRecord>();
const attrRecords = new WeakMap<Element, Map<string, TextRecord>>();

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest('[translate="no"], [data-no-translate="true"], svg, code, pre, script, style')) {
    return true;
  }
  return false;
}

function splitWhitespace(raw: string): { lead: string; core: string; trail: string } {
  const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m) return { lead: '', core: raw, trail: '' };
  return { lead: m[1], core: m[2], trail: m[3] };
}

function collectNodes(
  root: Node,
  lang: Language,
  pendingTexts: Map<string, Text[]>,
  pendingAttrs: Map<string, Array<{ el: Element; attr: string }>>,
) {
  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (shouldSkipElement(el)) return;

    // Attributes on root element
    for (const attr of TRANSLATABLE_ATTRS) {
      const current = el.getAttribute(attr);
      if (!current) continue;
      let elMap = attrRecords.get(el);
      if (!elMap) {
        elMap = new Map();
        attrRecords.set(el, elMap);
      }
      let rec = elMap.get(attr);
      if (!rec || (current !== rec.applied && current !== rec.source)) {
        rec = { source: current, applied: current, lang: 'en' };
        elMap.set(attr, rec);
      }
      if (lang === 'en') {
        if (current !== rec.source) {
          el.setAttribute(attr, rec.source);
          rec.applied = rec.source;
          rec.lang = 'en';
        }
        continue;
      }
      if (!isTranslatableText(rec.source)) continue;
      if (rec.lang === lang && current === rec.applied) continue;

      const cached = getCachedTranslation(rec.source.trim(), lang);
      if (cached) {
        el.setAttribute(attr, cached);
        rec.applied = cached;
        rec.lang = lang;
      } else {
        const key = rec.source.trim();
        const arr = pendingAttrs.get(key) ?? [];
        arr.push({ el, attr });
        pendingAttrs.set(key, arr);
      }
    }
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node as Text;
      const parent = txt.parentElement;
      if (!shouldSkipElement(parent)) {
        const raw = txt.nodeValue ?? '';
        const { lead, core, trail } = splitWhitespace(raw);
        let rec = textRecords.get(txt);
        if (!rec || (raw !== rec.applied && raw !== rec.source)) {
          rec = { source: raw, applied: raw, lang: 'en' };
          textRecords.set(txt, rec);
        }

        if (lang === 'en') {
          if (raw !== rec.source) {
            txt.nodeValue = rec.source;
            rec.applied = rec.source;
            rec.lang = 'en';
          }
        } else {
          const origParts = splitWhitespace(rec.source);
          const origCore = origParts.core;
          if (origCore && isTranslatableText(origCore)) {
            if (!(rec.lang === lang && raw === rec.applied)) {
              const cached = getCachedTranslation(origCore, lang);
              if (cached) {
                const nextVal = `${origParts.lead}${cached}${origParts.trail}`;
                txt.nodeValue = nextVal;
                rec.applied = nextVal;
                rec.lang = lang;
              } else {
                const list = pendingTexts.get(origCore) ?? [];
                list.push(txt);
                pendingTexts.set(origCore, list);
              }
            }
          } else if (core && isTranslatableText(core)) {
            const list = pendingTexts.get(core) ?? [];
            list.push(txt);
            pendingTexts.set(core, list);
          }
        }
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (!shouldSkipElement(el)) {
        for (const attr of TRANSLATABLE_ATTRS) {
          const current = el.getAttribute(attr);
          if (!current) continue;
          let elMap = attrRecords.get(el);
          if (!elMap) {
            elMap = new Map();
            attrRecords.set(el, elMap);
          }
          let rec = elMap.get(attr);
          if (!rec || (current !== rec.applied && current !== rec.source)) {
            rec = { source: current, applied: current, lang: 'en' };
            elMap.set(attr, rec);
          }
          if (lang === 'en') {
            if (current !== rec.source) {
              el.setAttribute(attr, rec.source);
              rec.applied = rec.source;
              rec.lang = 'en';
            }
            continue;
          }
          if (!isTranslatableText(rec.source)) continue;
          if (rec.lang === lang && current === rec.applied) continue;

          const key = rec.source.trim();
          const cached = getCachedTranslation(key, lang);
          if (cached) {
            el.setAttribute(attr, cached);
            rec.applied = cached;
            rec.lang = lang;
          } else {
            const arr = pendingAttrs.get(key) ?? [];
            arr.push({ el, attr });
            pendingAttrs.set(key, arr);
          }
        }
      }
    }
    node = walker.nextNode();
  }
}

export function LanguageTranslator() {
  const { lang } = useApp();
  const location = useLocation();

  useEffect(() => {
    let alive = true;
    let applying = false;
    let timerId: number | null = null;

    const runPass = async () => {
      if (!alive || applying) return;
      applying = true;
      const pendingTexts = new Map<string, Text[]>();
      const pendingAttrs = new Map<string, Array<{ el: Element; attr: string }>>();

      try {
        collectNodes(document.body, lang, pendingTexts, pendingAttrs);
      } finally {
        applying = false;
      }

      if (lang === 'en') return;

      const allKeys = [...new Set([...pendingTexts.keys(), ...pendingAttrs.keys()])];
      if (allKeys.length === 0) return;

      const translatedMap = await translateTexts(allKeys, lang);
      if (!alive) return;

      applying = true;
      try {
        for (const [origCore, nodes] of pendingTexts.entries()) {
          const translated = translatedMap.get(origCore);
          if (!translated) continue;
          for (const txt of nodes) {
            if (!txt.isConnected || shouldSkipElement(txt.parentElement)) continue;
            const rec = textRecords.get(txt);
            if (!rec) continue;
            const origParts = splitWhitespace(rec.source);
            const nextVal = `${origParts.lead}${translated}${origParts.trail}`;
            if (txt.nodeValue !== nextVal) {
              txt.nodeValue = nextVal;
            }
            rec.applied = nextVal;
            rec.lang = lang;
          }
        }

        for (const [origKey, entries] of pendingAttrs.entries()) {
          const translated = translatedMap.get(origKey);
          if (!translated) continue;
          for (const { el, attr } of entries) {
            if (!el.isConnected || shouldSkipElement(el)) continue;
            const rec = attrRecords.get(el)?.get(attr);
            if (!rec) continue;
            if (el.getAttribute(attr) !== translated) {
              el.setAttribute(attr, translated);
            }
            rec.applied = translated;
            rec.lang = lang;
          }
        }
      } finally {
        applying = false;
      }
    };

    const schedulePass = (delay = 70) => {
      if (!alive) return;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        timerId = null;
        void runPass();
      }, delay);
    };

    // Run immediately on mount / route / language change
    schedulePass(25);
    // Secondary catch-up pass for lazy/async fetched content
    const catchUpId = window.setTimeout(() => schedulePass(40), 750);

    const observer = new MutationObserver((mutations) => {
      if (applying || document.hidden) return;
      const relevant = mutations.some((m) => {
        const targetEl =
          m.target.nodeType === Node.ELEMENT_NODE ? (m.target as Element) : m.target.parentElement;
        if (!targetEl) return false;
        if (targetEl.closest('[translate="no"], [data-no-translate="true"], [aria-hidden="true"], svg, canvas')) {
          return false;
        }
        return true;
      });
      if (!relevant) return;
      schedulePass(320);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      alive = false;
      if (timerId !== null) window.clearTimeout(timerId);
      window.clearTimeout(catchUpId);
      observer.disconnect();
    };
  }, [lang, location.pathname, location.search]);

  return null;
}
