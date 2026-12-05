import PublicHeader, { PublicFooter } from "./PublicHeader.jsx";

/**
 * Layout for public text pages (About, Contact, policies, Guides):
 * header, navy title band, readable column, footer.
 */
export default function InfoPage({ eyebrow, title, intro, meta, children, wide = false }) {
  return (
    <div className="flex min-h-screen flex-col bg-app">
      <PublicHeader />
      <section className="bg-navy px-4 py-12 text-white sm:px-8 sm:py-16">
        <div className={`mx-auto flex flex-col gap-3 ${wide ? "max-w-[1100px]" : "max-w-[760px]"}`}>
          {eyebrow && (
            <span className="rise text-xs font-semibold uppercase tracking-[0.1em] text-[#9FDCF3]">
              {eyebrow}
            </span>
          )}
          <h1 style={{ "--d": 90 }} className="rise font-display text-[32px] font-extrabold leading-[1.15] tracking-[-0.02em] [overflow-wrap:anywhere] sm:text-[42px]">
            {title}
          </h1>
          {intro && <p style={{ "--d": 200 }} className="rise max-w-[620px] text-lg leading-relaxed text-[#D7D6F0]">{intro}</p>}
          {meta && <p style={{ "--d": 300 }} className="rise text-sm text-[#B9B7E3]">{meta}</p>}
        </div>
      </section>
      <main
        style={{ "--d": 320 }}
        className={`rise mx-auto w-full px-4 py-10 sm:px-8 sm:py-14 ${wide ? "max-w-[1100px]" : "max-w-[760px]"}`}
      >
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
