# Admin API for the backend

The admin pages on the website (`/admin`) show real numbers once your Django
backend has these endpoints. Until then they show sample data marked
"Sample data".

The website itself does not use this folder. It is code for the backend.

## Install (about 2 minutes)

1. Copy `admin_api.py` into your Django project, next to the main `urls.py`
   (the folder that also has `settings.py`, for example `config/` or `core/`).

2. Open that `urls.py` and add one line **above** the existing `api/v1/` line:

   ```python
   from django.urls import include, path

   urlpatterns = [
       path("api/v1/admin/", include("config.admin_api")),  # <- add this; use your folder name instead of "config"
       # ... your existing lines, e.g. path("api/v1/", include(...)), path("admin/", admin.site.urls)
   ]
   ```

3. Commit and push the backend. Render redeploys it.

No database changes or migrations are needed.

## Check it works

Open `https://harq-api.onrender.com/api/v1/admin/stats/` in the browser.
You should see `"Authentication credentials were not provided"` (or a 401/403).
That means the endpoint exists. Signed in as staff, the website gets the numbers.

If a block of numbers cannot be worked out from your models, the response lists
it under `"errors"` and the rest still works. Send that text over and it can be fixed.

## Endpoints (staff only: `is_staff=True`)

| Method | Path | Gives |
| --- | --- | --- |
| GET | `/api/v1/admin/stats/?range=30d\|7d\|12m` | Users, plans, revenue, documents, template usage, recent sign ups |
| GET | `/api/v1/admin/users/?q=&plan=free\|business\|pro\|suspended&page=` | Users with plan, document count and status |
| POST | `/api/v1/admin/users/<id>/suspend/` and `/restore/` | Suspend or restore an account |
| GET | `/api/v1/admin/subscriptions/?status=active\|past_due\|cancelled&page=` | Subscriptions |
| GET | `/api/v1/admin/transactions/?page=` | Payments |

Ads and support tickets have no models in the backend yet, so those two admin
pages stay on sample data.
