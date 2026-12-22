# Signatures: server changes needed

The website now lets a business owner add their signature (upload a photo
or draw it) and choose to print a space for the customer to sign:

- **Settings → Signatures**: the signature itself, a name to print under
  it, and the default on/off for both.
- **Invoice and receipt pages → Signatures**: two switches to change that
  for one document ("Add my signature", "Add a space for the customer to
  sign").

The website part is already live. It stays **hidden until the API sends a
`signature_url` key** on the business object, so nothing breaks before
these changes ship. Once they ship, it all appears by itself.

Five things to do: business fields, document fields, serializers, one
endpoint, and the templates.

## 1. Business model

```python
class Business(models.Model):
    # ...existing fields...
    # Same storage as the logo (Cloudinary). Keep PNG: the website sends a
    # PNG with a see-through background, and JPEG would lose it.
    signature = models.ImageField(upload_to="signatures/", blank=True, null=True)
    signature_name = models.CharField(max_length=100, blank=True, default="")  # e.g. "Ada Okafor, Director"
    show_signature = models.BooleanField(default=True)            # print the owner's signature
    show_customer_signature = models.BooleanField(default=False)  # print "Customer signature" + "Date" lines
```

Then `makemigrations` and `migrate`.

## 2. Business serializer

Add four fields. **`signature_url` must always be in the response** (null
when there is no signature). The website uses it to know the server
supports signatures.

```python
class BusinessSerializer(serializers.ModelSerializer):
    signature_url = serializers.SerializerMethodField()

    def get_signature_url(self, obj):
        # Build it exactly like logo_url.
        if not obj.signature:
            return None
        url = obj.signature.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request and url.startswith("/") else url

    class Meta:
        model = Business
        fields = [
            # ...existing fields...
            "signature_url", "signature_name", "show_signature", "show_customer_signature",
        ]
        read_only_fields = [
            # ...existing read-only fields...
            "signature_url",
        ]
```

`signature_name`, `show_signature` and `show_customer_signature` are saved
with the normal `PATCH /api/v1/businesses/{id}/` that Settings already
sends.

## 2b. Invoice and receipt fields (the switches on each document)

Add the same two switches to the `Invoice` and `Receipt` models. They are
**nullable**: `null` means "follow the business setting", `true`/`false`
means the user changed it on that document.

```python
class Invoice(models.Model):  # and the same on Receipt
    # ...existing fields...
    show_signature = models.BooleanField(null=True, blank=True, default=None)
    show_customer_signature = models.BooleanField(null=True, blank=True, default=None)
```

Add `"show_signature", "show_customer_signature"` (writable, `allow_null=True`)
to the invoice and receipt serializers, so they are:

- returned by `GET /invoices/{id}/` and `GET /receipts/{id}/` (the website
  only shows the switches on a saved document when these keys are there),
- accepted by create and update (`POST` / `PATCH`),
- accepted by the live previews `POST /documents/preview/` and
  `POST /documents/receipt-preview/` (same body as create).

The website sends both keys on every create, update and preview, as
`true`, `false` or `null`.

To work out what to print, use this helper when rendering any invoice or
receipt (saved, or a preview from the request body), and pass its result to
the template:

```python
def signature_context(business, doc_show_signature=None, doc_show_customer_signature=None):
    own = business.show_signature if doc_show_signature is None else doc_show_signature
    cust = business.show_customer_signature if doc_show_customer_signature is None else doc_show_customer_signature
    return {
        "sig_owner": bool(own and business.signature),
        "sig_customer": bool(cust),
        # Same kind of link that already works for the logo in your PDFs
        # (absolute URL or file path).
        "sig_src": business.signature.url if business.signature else "",
        "sig_name": business.signature_name,
    }

# Saved document:  context.update(signature_context(business, doc.show_signature, doc.show_customer_signature))
# Preview:         context.update(signature_context(business, data.get("show_signature"), data.get("show_customer_signature")))
```

## 3. Endpoint: `POST` / `DELETE /api/v1/businesses/{id}/signature/`

Copy the logo endpoint (`/businesses/{id}/logo/`): same permissions, same
read-only-plan check, same error format.

- **POST**: multipart form, file field **`signature`**. The website has
  already turned it into a PNG of at most 600 x 200 px and 2 MB, cropped to
  the ink. Reply `200` with the business object (including the new
  `signature_url`).
- **DELETE**: remove the file. Reply `204`.

```python
from PIL import Image
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

MAX_SIGNATURE_BYTES = 2 * 1024 * 1024

class BusinessViewSet(...):
    @action(detail=True, methods=["post", "delete"], url_path="signature",
            parser_classes=[MultiPartParser])
    def signature(self, request, pk=None):
        business = self.get_object()
        # ...same read-only-plan check as the logo endpoint...

        if request.method == "DELETE":
            if business.signature:
                business.signature.delete(save=False)
            business.signature = None
            business.save(update_fields=["signature"])
            return Response(status=204)

        f = request.FILES.get("signature")
        if not f:
            raise ValidationError({"signature": ["No file was submitted."]})
        if f.size > MAX_SIGNATURE_BYTES:
            raise ValidationError({"signature": ["The picture is too large (2 MB at most)."]})
        try:
            Image.open(f).verify()
            f.seek(0)
        except Exception:
            raise ValidationError({"signature": ["That file is not a picture."]})

        if business.signature:
            business.signature.delete(save=False)
        business.signature.save(f"signature-{business.pk}.png", f, save=False)
        business.save(update_fields=["signature"])
        return Response(self.get_serializer(business).data)
```

## 4. Templates: print the signatures

Add the block below to **every invoice and receipt template**, near the
bottom (after the totals and notes, before the footer). The live previews
(`/documents/preview/`, `/documents/receipt-preview/`,
`/invoices/{id}/preview/`, `/receipts/{id}/preview/`) and the PDFs use the
same HTML, so they all get it. It uses the values from
`signature_context()` in section 2b.

It is built with a table rather than flexbox, so it works in any PDF engine
(WeasyPrint, xhtml2pdf, wkhtmltopdf).

Save it as `documents/_signatures.html` and add
`{% include "documents/_signatures.html" %}` to each template:

```django
{% if sig_owner or sig_customer %}
<table class="sig-block" role="presentation">
  <colgroup><col style="width:38%"><col style="width:10%"><col style="width:32%"><col style="width:4%"><col style="width:16%"></colgroup>
  <tr>
    <td class="sig-ink">{% if sig_owner %}<img src="{{ sig_src }}" alt="Signature">{% endif %}</td>
    <td></td>
    <td class="sig-ink"></td>
    <td></td>
    <td class="sig-ink"></td>
  </tr>
  <tr>
    {% if sig_owner %}
      <td class="sig-line">Authorised signature{% if sig_name %}<span class="sig-name">{{ sig_name }}</span>{% endif %}</td>
    {% else %}<td></td>{% endif %}
    <td></td>
    {% if sig_customer %}
      <td class="sig-line">Customer signature</td><td></td><td class="sig-line">Date</td>
    {% else %}<td></td><td></td><td></td>{% endif %}
  </tr>
</table>
{% endif %}
```

And this CSS in each template's `<style>` (or a shared stylesheet):

```css
.sig-block { width: 100%; margin-top: 40px; border-collapse: collapse; table-layout: fixed; page-break-inside: avoid; break-inside: avoid; }
.sig-block td { padding: 0; vertical-align: bottom; font-size: 11px; color: #4b5563; }
.sig-block .sig-ink { height: 64px; }
.sig-block .sig-ink img { display: block; max-height: 60px; max-width: 220px; }
.sig-block .sig-line { border-top: 1px solid #111827; padding-top: 6px; vertical-align: top; }
.sig-block .sig-name { display: block; margin-top: 2px; font-size: 12px; font-weight: bold; color: #111827; }
```

## Check when done

- [ ] `GET /api/v1/businesses/` includes `signature_url` (null), `signature_name`, `show_signature`, `show_customer_signature`.
- [ ] Upload a PNG with `POST .../signature/`: reply 200, `signature_url` set, and the link opens.
- [ ] `PATCH /businesses/{id}/` saves the three settings.
- [ ] `GET /invoices/{id}/` and `GET /receipts/{id}/` include `show_signature` and `show_customer_signature` (null on old documents).
- [ ] The invoice preview, invoice PDF, receipt preview and receipt PDF show the signature, the name under it, and the customer lines when switched on.
- [ ] Switching one off on an invoice page hides it on that invoice only. `null` follows Settings.
- [ ] `DELETE .../signature/`: reply 204, `signature_url` back to null, and the signature is gone from new previews.
- [ ] A read-only business gets the same error as for a logo upload.

Then open hartechinvoice.com: **Settings → Signatures** should be there, and
a **Signatures** box at the bottom of the invoice and receipt pages.
