import { Link } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { SITE } from "../../site.js";
import { AdminProblem, AdminTitle, Avatar } from "../ui.jsx";
import { useAdminList, useRole } from "../hooks.jsx";
import { DJANGO_USERS, personEmail, personName } from "../data.js";

function Section({ title, aside, children }) {
  return (
    <section className="panel flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default function SiteSettings() {
  const { me, superuser } = useRole();
  const staff = useAdminList("/users/", { is_staff: "true", ordering: "date_joined" });

  return (
    <>
      <AdminTitle title="Site settings" />

      <div className="flex max-w-[860px] flex-col gap-5">
        <Section
          title="Plans and prices"
          aside={
            <Link to="/admin/plans" className="btn h-10 text-sm">
              Open Plans
            </Link>
          }
        >
          <p className="text-sm text-ink-muted">
            Prices, limits, features and which plans are live are set on the Plans page
            {superuser ? "" : " (a superuser can change them)"}. The Pricing page reads them from the server.
          </p>
        </Section>

        <Section title="Payments">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="cap !text-[11px]">Provider</dt>
              <dd className="font-semibold">Paystack</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="cap !text-[11px]">Plans are charged in</dt>
              <dd className="font-semibold">Nigerian naira (NGN)</dd>
            </div>
          </dl>
          <p className="text-xs text-ink-muted">
            The Paystack keys live only on the server (Render environment variables), never on this website.
            See <Link to="/admin/payments" className="font-semibold text-sky-deep underline">Payments</Link> and{" "}
            <Link to="/admin/webhooks" className="font-semibold text-sky-deep underline">Webhook events</Link> to check that payments arrive.
          </p>
        </Section>

        <Section
          title="Admin team"
          aside={
            <a href={DJANGO_USERS} target="_blank" rel="noreferrer" className="btn h-10 text-sm">
              Make someone staff ↗
            </a>
          }
        >
          <AdminProblem missing={staff.missing} error={staff.error} />
          {staff.loading && !staff.data ? (
            <Loading label="Loading staff…" />
          ) : (
            staff.rows.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-4 text-[15px]">
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={personName(u)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">{personName(u)}</span>
                    <span className="truncate text-[13px] text-ink-muted">{personEmail(u)}</span>
                  </span>
                </span>
                <span className="flex shrink-0 gap-1.5">
                  {personEmail(u) === me?.email && <span className="chip chip-draft">You</span>}
                  <span className={`chip ${u.is_superuser ? "chip-pro" : "chip-biz"}`}>{u.is_superuser ? "Superuser" : "Staff"}</span>
                </span>
              </div>
            ))
          )}
          <p className="text-xs text-ink-muted">
            Staff can see everything here. Superusers can also change plans, templates and people&apos;s plans.
            Staff and superuser status is set in Django admin.
          </p>
        </Section>

        <Section title="Brand">
          <div className="flex flex-wrap items-center gap-5">
            <div className="rounded-xl border border-line bg-surface px-4 py-2.5">
              <img src="/logo.png" alt="Harqtech Invoice logo" className="h-12 w-auto" />
            </div>
            <dl className="flex flex-col gap-1 text-sm">
              <dt className="cap !text-[11px]">Site name</dt>
              <dd className="font-semibold">{SITE.name}</dd>
              <dt className="cap mt-2 !text-[11px]">Contact</dt>
              <dd>
                {SITE.email} · {SITE.phone}
              </dd>
            </dl>
          </div>
          <p className="text-xs text-ink-muted">The logo, name and contact details are part of the website code (src/site.js).</p>
        </Section>
      </div>
    </>
  );
}
