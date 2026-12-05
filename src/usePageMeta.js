import { useEffect } from "react";
import { SITE } from "./site.js";

function setMeta(selector, attr, key, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(attr === "rel" ? "link" : "meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute(attr === "rel" ? "href" : "content", value);
}

/**
 * Sets the browser-tab title, the search-result description and the
 * canonical link for the current page.
 * usePageMeta("Pricing", "Plans and prices…", "/pricing")
 */
export function usePageMeta(title, description = SITE.description, path) {
  useEffect(() => {
    const full = title ? `${title} | ${SITE.name}` : `${SITE.name}: free invoice and receipt maker`;
    document.title = full;
    setMeta('meta[name="description"]', "name", "description", description);
    setMeta('meta[property="og:title"]', "property", "og:title", full);
    setMeta('meta[property="og:description"]', "property", "og:description", description);
    const url = `${SITE.url}${path ?? window.location.pathname}`;
    setMeta('meta[property="og:url"]', "property", "og:url", url);
    setMeta('link[rel="canonical"]', "rel", "canonical", url);
  }, [title, description, path]);
}
