"""
Admin API for the Harqtech Invoice admin pages (https://<your site>/admin).

Gives staff accounts site-wide numbers: users, plans, subscriptions, revenue,
documents and template usage. Read-only, except suspending / restoring a user.

Install (2 steps, see backend-addon/README.md):
  1. Put this file next to your project's main urls.py (the folder with settings.py).
  2. In that urls.py add, BEFORE the existing "api/v1/" line:
         path("api/v1/admin/", include("<that folder>.admin_api")),

Safe by design:
  * Models are looked up when a request comes in, never at import time, so this
    file cannot stop the server from starting.
  * Field names are discovered from your models (it does not assume them).
  * Each block of numbers is computed on its own; if one fails, the others are
    still returned and the failure is listed in "errors".
  * Only staff users (is_staff=True, e.g. your Django admin login) can call it.
"""

from datetime import date, datetime, timedelta
from decimal import Decimal

from django.apps import apps
from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.urls import path
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

# --------------------------------------------------------------------------
# Model discovery
# --------------------------------------------------------------------------

ENDED = ("cancelled", "canceled", "expired", "inactive", "failed", "past_due", "unpaid")
PAST_DUE = ("past_due", "unpaid", "failed")
CANCELLED = ("cancelled", "canceled", "expired", "inactive")


def _model(app_label, name):
    try:
        return apps.get_model(app_label, name)
    except LookupError:
        return None


def _field_names(model):
    if model is None:
        return set()
    return {f.name for f in model._meta.get_fields()}


def _first(model, *names):
    have = _field_names(model)
    return next((n for n in names if n in have), None)


def _fk_to(model, target):
    """Name of the forward FK / one-to-one on `model` that points at `target`."""
    if model is None or target is None:
        return None
    for f in model._meta.get_fields():
        if (
            getattr(f, "concrete", False)
            and (getattr(f, "many_to_one", False) or getattr(f, "one_to_one", False))
            and f.related_model is target
        ):
            return f.name
    return None


class M:
    """All the models this file uses (None when an app/model does not exist)."""

    def __init__(self):
        self.User = get_user_model()
        self.Plan = _model("billing", "Plan")
        self.Subscription = _model("billing", "Subscription")
        self.Transaction = _model("billing", "Transaction")
        self.Business = _model("businesses", "Business")
        self.Invoice = _model("documents", "Invoice")
        self.Receipt = _model("documents", "Receipt")
        self.Template = _model("templates_app", "DocumentTemplate")


def _num(v):
    if v is None:
        return 0
    if isinstance(v, Decimal):
        return float(round(v, 2))
    return v


def _user_name(u):
    name = (getattr(u, "full_name", "") or "").strip()
    if not name and hasattr(u, "get_full_name"):
        name = (u.get_full_name() or "").strip()
    return name or getattr(u, "email", "") or str(u)


# --------------------------------------------------------------------------
# Subscriptions: who is on which paid plan right now
# --------------------------------------------------------------------------


def _sub_info(m):
    S = m.Subscription
    if S is None:
        return None
    return {
        "user": _fk_to(S, m.User),
        "plan_fk": _fk_to(S, m.Plan) if m.Plan else None,
        "plan_char": "plan" if "plan" in _field_names(S) and not _fk_to(S, m.Plan) else None,
        "status": _first(S, "status"),
        "end": _first(S, "expires_at", "current_period_end", "ends_at", "end_date", "valid_until"),
        "created": _first(S, "created_at", "started_at", "start_date", "created"),
    }


def _plan_code_path(info):
    if info["plan_fk"]:
        return f"{info['plan_fk']}__code"
    return info["plan_char"]


def _active_subs(m, info, now):
    qs = m.Subscription.objects.all()
    if info["status"]:
        qs = qs.exclude(**{f"{info['status']}__in": ENDED})
    if info["end"]:
        qs = qs.filter(Q(**{f"{info['end']}__isnull": True}) | Q(**{f"{info['end']}__gt": now}))
    code = _plan_code_path(info)
    if code:
        qs = qs.exclude(**{code: "free"})
    return qs


def _paid_plan_by_user(m, now):
    """{user_id: plan_code} for users with an active paid subscription."""
    info = _sub_info(m)
    if not info or not info["user"]:
        return {}
    code = _plan_code_path(info)
    if not code:
        return {}
    out = {}
    for uid, c in _active_subs(m, info, now).values_list(info["user"], code):
        if uid is not None and c:
            out[uid] = str(c).lower()
    return out


# --------------------------------------------------------------------------
# Documents per user (Invoice -> Business -> owner)
# --------------------------------------------------------------------------


def _owner_path(m, Doc):
    biz = _fk_to(Doc, m.Business)
    owner = _fk_to(m.Business, m.User) if m.Business else None
    if biz and owner:
        return f"{biz}__{owner}"
    return _fk_to(Doc, m.User)


def _docs_by_user(m, user_ids):
    counts = {}
    for Doc in (m.Invoice, m.Receipt):
        if Doc is None:
            continue
        p = _owner_path(m, Doc)
        if not p:
            continue
        rows = Doc.objects.filter(**{f"{p}__in": list(user_ids)}).order_by().values(p).annotate(n=Count("pk"))
        for r in rows:
            counts[r[p]] = counts.get(r[p], 0) + r["n"]
    return counts


# --------------------------------------------------------------------------
# Revenue (successful transactions)
# --------------------------------------------------------------------------


def _tx_info(m):
    T = m.Transaction
    if T is None:
        return None
    return {
        "amount": _first(T, "amount"),
        "currency": _first(T, "currency"),
        "status": _first(T, "status"),
        "date": _first(T, "paid_at", "created_at"),
        "created": _first(T, "created_at", "paid_at"),
        "purpose": _first(T, "purpose"),
        "user": _fk_to(T, m.User),
        "plan_fk": _fk_to(T, m.Plan) if m.Plan else None,
    }


def _paid_tx(m, info):
    qs = m.Transaction.objects.all()
    if info["status"]:
        qs = qs.filter(**{info["status"]: "success"})
    return qs


def _is_past(value, now):
    """True if a date or datetime is before now."""
    if isinstance(value, datetime):
        return value < now
    if isinstance(value, date):
        return value < now.date()
    return False


def _range_start(rng, now):
    return now - {"7d": timedelta(days=7), "12m": timedelta(days=365)}.get(rng, timedelta(days=30))


# --------------------------------------------------------------------------
# Views
# --------------------------------------------------------------------------


@api_view(["GET"])
@permission_classes([IsAdminUser])
def stats(request):
    """Everything the admin Overview, Revenue and Subscriptions cards need."""
    m = M()
    now = timezone.now()
    rng = request.query_params.get("range", "30d")
    start = _range_start(rng, now)
    prev_start = start - (now - start)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    out = {"range": rng, "generated_at": now.isoformat(), "errors": []}

    def part(name, fn):
        try:
            out[name] = fn()
        except Exception as exc:  # keep the other numbers if one block fails
            out["errors"].append(f"{name}: {exc.__class__.__name__}: {exc}")

    U = m.User
    joined = _first(U, "date_joined", "created_at")

    def users():
        total = U.objects.count()
        new = U.objects.filter(**{f"{joined}__gte": start}).count() if joined else None
        suspended = U.objects.filter(is_active=False).count() if "is_active" in _field_names(U) else 0
        return {"total": total, "new_in_range": new, "suspended": suspended}

    part("users", users)

    def plans():
        paid = _paid_plan_by_user(m, now)
        by = {"free": 0, "business": 0, "pro": 0}
        for code in paid.values():
            by[code] = by.get(code, 0) + 1
        by["free"] = max(0, U.objects.count() - len(paid))
        info = _sub_info(m)
        new_paid = None
        if info and info["created"] and info["user"]:
            new_paid = (
                _active_subs(m, info, now)
                .filter(**{f"{info['created']}__gte": start})
                .order_by().values(info["user"]).distinct().count()
            )
        cancelled = 0
        if info and info["status"]:
            q = m.Subscription.objects.filter(**{f"{info['status']}__in": CANCELLED})
            upd = _first(m.Subscription, "updated_at", "cancelled_at", "canceled_at")
            if upd:
                q = q.filter(**{f"{upd}__gte": month_start})
            cancelled = q.count()
        return {
            "paid_subscribers": len(paid),
            "new_paid_in_range": new_paid,
            "cancelled_this_month": cancelled,
            "users_by_plan": by,
        }

    part("plans", plans)

    def revenue():
        info = _tx_info(m)
        if not info or not info["amount"] or not info["date"]:
            return None
        paid = _paid_tx(m, info)
        cur = info["currency"]
        # Main currency = the one with the most money in the last 12 months.
        main = None
        if cur:
            top = (
                paid.filter(**{f"{info['date']}__gte": now - timedelta(days=365)})
                .order_by().values(cur).annotate(s=Sum(info["amount"])).order_by("-s").first()
            )
            main = top[cur] if top else None
        in_main = paid.filter(**{cur: main}) if (cur and main) else paid
        amt, d = info["amount"], info["date"]
        in_range = _num(in_main.filter(**{f"{d}__gte": start}).aggregate(s=Sum(amt))["s"])
        prev = _num(in_main.filter(**{f"{d}__gte": prev_start, f"{d}__lt": start}).aggregate(s=Sum(amt))["s"])
        this_month = _num(in_main.filter(**{f"{d}__gte": month_start}).aggregate(s=Sum(amt))["s"])

        by_purpose = {}
        if info["purpose"]:
            for r in in_main.filter(**{f"{d}__gte": start}).order_by().values(info["purpose"]).annotate(s=Sum(amt)):
                by_purpose[r[info["purpose"]] or "other"] = _num(r["s"])

        # Last 12 months, oldest first, split into subscriptions vs everything else.
        first_month = (month_start - timedelta(days=330)).replace(day=1)
        rows = (
            in_main.filter(**{f"{d}__gte": first_month})
            .order_by()
            .annotate(month=TruncMonth(d))
            .values("month", *( [info["purpose"]] if info["purpose"] else [] ))
            .annotate(s=Sum(amt))
        )
        months = {}
        for r in rows:
            if r["month"] is None:
                continue
            key = r["month"].strftime("%Y-%m")
            slot = months.setdefault(key, {"subscriptions": 0, "other": 0})
            kind = r.get(info["purpose"]) if info["purpose"] else "subscription"
            slot["subscriptions" if kind == "subscription" else "other"] += _num(r["s"])
        by_month = []
        y, mo = first_month.year, first_month.month
        for _ in range(12):
            key = f"{y:04d}-{mo:02d}"
            v = months.get(key, {"subscriptions": 0, "other": 0})
            by_month.append({"month": key, "subscriptions": round(v["subscriptions"], 2), "other": round(v["other"], 2)})
            mo += 1
            if mo == 13:
                y, mo = y + 1, 1

        failed = 0
        if info["status"]:
            fq = m.Transaction.objects.filter(**{info["status"]: "failed"})
            if info["created"]:
                fq = fq.filter(**{f"{info['created']}__gte": start})
            failed = fq.count()

        others = []
        if cur:
            for r in paid.filter(**{f"{d}__gte": start}).exclude(**{cur: main}).order_by().values(cur).annotate(s=Sum(amt)):
                others.append({"currency": r[cur], "amount": _num(r["s"])})

        return {
            "currency": main or "NGN",  # plans are paid in naira (Paystack)
            "in_range": in_range,
            "previous_range": prev,
            "this_month": this_month,
            "by_purpose": by_purpose,
            "by_month": by_month,
            "failed_payments_in_range": failed,
            "other_currencies_in_range": others,
        }

    part("revenue", revenue)

    def documents():
        total = in_range = 0
        for Doc in (m.Invoice, m.Receipt):
            if Doc is None:
                continue
            total += Doc.objects.count()
            c = _first(Doc, "created_at", "issue_date")
            if c:
                in_range += Doc.objects.filter(**{f"{c}__gte": start}).count()
        return {"total": total, "in_range": in_range}

    part("documents", documents)

    def template_usage():
        counts, premium = {}, {}
        for Doc in (m.Invoice, m.Receipt):
            tf = _fk_to(Doc, m.Template) if (Doc and m.Template) else None
            if not tf:
                continue
            for r in Doc.objects.exclude(**{f"{tf}__isnull": True}).order_by().values(f"{tf}__name").annotate(n=Count("pk")):
                name = r[f"{tf}__name"] or "Untitled"
                counts[name] = counts.get(name, 0) + r["n"]
        if m.Template and "is_premium" in _field_names(m.Template):
            for name, prem in m.Template.objects.values_list("name", "is_premium"):
                premium[name] = bool(prem)
        total = sum(counts.values()) or 1
        rows = sorted(counts.items(), key=lambda kv: -kv[1])[:8]
        return [
            {"name": n, "count": c, "pct": round(c * 100 / total, 1), "premium": premium.get(n, False)}
            for n, c in rows
        ]

    part("template_usage", template_usage)

    def recent_signups():
        if not joined:
            return []
        users_ = list(U.objects.order_by(f"-{joined}")[:5])
        plans = _paid_plan_by_user(m, now)
        return [
            {
                "id": str(u.pk),
                "name": _user_name(u),
                "email": getattr(u, "email", ""),
                "plan": plans.get(u.pk, "free"),
                "joined": getattr(u, joined).isoformat() if getattr(u, joined, None) else None,
            }
            for u in users_
        ]

    part("recent_signups", recent_signups)
    return Response(out)


def _page(request, qs, size=20):
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except ValueError:
        page = 1
    count = qs.count()
    items = list(qs[(page - 1) * size : page * size])
    return items, {
        "count": count,
        "page": page,
        "next": page + 1 if page * size < count else None,
        "previous": page - 1 if page > 1 else None,
    }


@api_view(["GET"])
@permission_classes([IsAdminUser])
def users(request):
    """GET ?q=&plan=free|business|pro|suspended&page= -> users with plan and documents."""
    m = M()
    now = timezone.now()
    U = m.User
    have = _field_names(U)
    joined = _first(U, "date_joined", "created_at")
    qs = U.objects.all().order_by(f"-{joined}" if joined else "-pk")

    q = (request.query_params.get("q") or "").strip()
    if q:
        cond = Q(email__icontains=q) if "email" in have else Q()
        if "full_name" in have:
            cond |= Q(full_name__icontains=q)
        qs = qs.filter(cond)

    try:
        paid = _paid_plan_by_user(m, now)
    except Exception:  # plan lookup failed: everyone shows as Free
        paid = {}
    plan = (request.query_params.get("plan") or "").lower()
    if plan == "suspended" and "is_active" in have:
        qs = qs.filter(is_active=False)
    elif plan == "free":
        qs = qs.exclude(pk__in=list(paid.keys()))
    elif plan in ("business", "pro"):
        qs = qs.filter(pk__in=[uid for uid, c in paid.items() if c == plan])

    items, meta = _page(request, qs)
    try:
        docs = _docs_by_user(m, [u.pk for u in items])
    except Exception:  # document lookup failed: counts show as 0
        docs = {}
    results = [
        {
            "id": str(u.pk),
            "name": _user_name(u),
            "email": getattr(u, "email", ""),
            "plan": paid.get(u.pk, "free"),
            "docs": docs.get(u.pk, 0),
            "status": "active" if getattr(u, "is_active", True) else "suspended",
            "is_staff": bool(getattr(u, "is_staff", False)),
            "joined": getattr(u, joined).isoformat() if joined and getattr(u, joined, None) else None,
            "last_login": u.last_login.isoformat() if getattr(u, "last_login", None) else None,
        }
        for u in items
    ]
    return Response({**meta, "results": results})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def set_user_active(request, pk, action):
    """POST users/<id>/suspend/ or users/<id>/restore/."""
    U = get_user_model()
    not_found = Response(
        {"error": {"code": "not_found", "message": "User not found.", "details": None}}, status=404
    )
    if action not in ("suspend", "restore"):
        return not_found
    try:
        u = U.objects.get(pk=pk)
    except Exception:  # missing user or a badly formed id
        return not_found
    if u.pk == request.user.pk or getattr(u, "is_superuser", False):
        return Response(
            {"error": {"code": "not_allowed", "message": "You cannot suspend yourself or a superuser.", "details": None}},
            status=400,
        )
    u.is_active = action == "restore"
    u.save(update_fields=["is_active"])
    return Response({"id": str(u.pk), "status": "active" if u.is_active else "suspended"})


@api_view(["GET"])
@permission_classes([IsAdminUser])
def subscriptions(request):
    """GET ?status=active|past_due|cancelled&page= -> subscriptions, newest first."""
    m = M()
    S = m.Subscription
    if S is None:
        return Response({"count": 0, "page": 1, "next": None, "previous": None, "results": []})
    now = timezone.now()
    info = _sub_info(m)
    order = info["created"] or "pk"
    qs = S.objects.all().order_by(f"-{order}")
    status = (request.query_params.get("status") or "").lower()
    if status == "active":
        qs = _active_subs(m, info, now)
    elif status == "past_due" and info["status"]:
        qs = qs.filter(**{f"{info['status']}__in": PAST_DUE})
    elif status == "cancelled" and info["status"]:
        qs = qs.filter(**{f"{info['status']}__in": CANCELLED})
    if info["user"]:
        qs = qs.select_related(info["user"])
    items, meta = _page(request, qs)
    results = []
    for s in items:
        u = getattr(s, info["user"], None) if info["user"] else None
        p = getattr(s, info["plan_fk"], None) if info["plan_fk"] else None
        code = (getattr(p, "code", None) if p else getattr(s, info["plan_char"], None) if info["plan_char"] else None) or ""
        end = getattr(s, info["end"], None) if info["end"] else None
        raw = (getattr(s, info["status"], "") if info["status"] else "") or ""
        st = str(raw).lower()
        if st in PAST_DUE:
            st = "past_due"
        elif st in CANCELLED or (end and _is_past(end, now)):
            st = "cancelled"
        else:
            st = "active"
        results.append(
            {
                "id": str(s.pk),
                "name": _user_name(u) if u else "",
                "email": getattr(u, "email", "") if u else "",
                "plan": str(code).lower(),
                "price_usd": _num(getattr(p, "price_usd", None)) if p else None,
                "price_ngn": _num(getattr(p, "price_ngn", None)) if p else None,
                "renews": end.isoformat() if end else None,
                "status": st,
            }
        )
    return Response({**meta, "results": results})


@api_view(["GET"])
@permission_classes([IsAdminUser])
def transactions(request):
    """GET ?page= -> payments, newest first."""
    m = M()
    T = m.Transaction
    if T is None:
        return Response({"count": 0, "page": 1, "next": None, "previous": None, "results": []})
    info = _tx_info(m)
    qs = T.objects.all().order_by(f"-{info['created'] or 'pk'}")
    if info["user"]:
        qs = qs.select_related(info["user"])
    items, meta = _page(request, qs)
    results = []
    for t in items:
        u = getattr(t, info["user"], None) if info["user"] else None
        p = getattr(t, info["plan_fk"], None) if info["plan_fk"] else None
        when = getattr(t, info["date"], None) if info["date"] else None
        results.append(
            {
                "id": str(t.pk),
                "name": _user_name(u) if u else "",
                "email": getattr(u, "email", "") if u else "",
                "purpose": getattr(t, info["purpose"], "") if info["purpose"] else "",
                "plan": (getattr(p, "code", "") if p else "") or "",
                "plan_name": (getattr(p, "name", "") if p else "") or "",
                "amount": _num(getattr(t, info["amount"], 0)) if info["amount"] else 0,
                "currency": getattr(t, info["currency"], "") if info["currency"] else "",
                "status": getattr(t, info["status"], "") if info["status"] else "",
                "date": when.isoformat() if when else None,
            }
        )
    return Response({**meta, "results": results})


urlpatterns = [
    path("stats/", stats),
    path("users/", users),
    path("users/<str:pk>/<str:action>/", set_user_active),
    path("subscriptions/", subscriptions),
    path("transactions/", transactions),
]
