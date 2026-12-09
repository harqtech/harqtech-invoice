import { createContext, useContext, useEffect } from "react";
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

/** The full tab title, description and address of a page. */
export function pageMeta(title, description = SITE.description, path = "/") {
  return {
    title: title ? `${title} | ${SITE.name}` : `${SITE.name}: free invoice and receipt maker`,
    description,
    url: `${SITE.url}${path}`,
  };
}

/**
 * Set only while the build saves pages as finished HTML (no browser there):
 * each page hands its title and description to it, for the page's <head>.
 */
export const PageMetaReport = createContext(null);

/**
 * Sets the browser-tab title, the search-result description and the
 * canonical link for the current page.
 * usePageMeta("Pricing", "Plans and prices…", "/pricing")
 */
export function usePageMeta(title, description = SITE.description, path) {
  const report = useContext(PageMetaReport);
  report?.({ title, description, path });
  useEffect(() => {
    const m = pageMeta(title, description, path ?? window.location.pathname);
    document.title = m.title;
    setMeta('meta[name="description"]', "name", "description", m.description);
    setMeta('meta[property="og:title"]', "property", "og:title", m.title);
    setMeta('meta[property="og:description"]', "property", "og:description", m.description);
    setMeta('meta[property="og:url"]', "property", "og:url", m.url);
    setMeta('link[rel="canonical"]', "rel", "canonical", m.url);
  }, [title, description, path]);
}
