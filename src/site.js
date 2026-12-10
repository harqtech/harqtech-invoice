// Public details shown on the About, Contact, Privacy, Terms and Refund
// pages, and used for page titles and the sitemap. Change them here only.
export const SITE = {
  name: "Harqtech Invoice",
  company: "Harqtech",
  url: "https://hartechinvoice.com",
  email: "techharq@gmail.com",
  phone: "+234 902 465 8871",
  phoneHref: "tel:+2349024658871",
  // WhatsApp chat with support (country code, digits only).
  whatsapp: "2349024658871",
  country: "Nigeria",
  // Shown as "Last updated" on the policy pages.
  policiesUpdated: "10 December 2026",
  description:
    "Create professional invoices and receipts in minutes. Free invoice generator with PDF download, customer list and payment tracking. Works on phone and desktop.",
};

// Public pages (the guides are added from src/guides/articles.js). They go in
// the sitemap, and the build saves each one as a finished page for search
// engines and link previews (scripts/prerender.mjs).
export const PUBLIC_PAGES = ["/", "/create", "/templates", "/pricing", "/guides", "/about", "/contact", "/support", "/privacy", "/terms", "/refunds"];

// Footer links on public pages: [heading, [[path, label], ...]].
export const FOOTER_LINKS = [
  ["Product", [["/create", "Create invoice"], ["/templates", "Templates"], ["/pricing", "Pricing"], ["/guides", "Guides"]]],
  ["Company", [["/about", "About us"], ["/contact", "Contact us"], ["/support", "Help & feedback"]]],
  ["Legal", [["/privacy", "Privacy policy"], ["/terms", "Terms of service"], ["/refunds", "Refund policy"]]],
];
