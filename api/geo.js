// GET /api/geo -> {"country": "NG"}
// The visitor's country, from Vercel's lookup of their IP address. The website
// uses it only to show plan prices in naira (Nigeria) or dollars (elsewhere).
// Nothing is stored.
export function GET(request) {
  const country = request.headers.get("x-vercel-ip-country") || "";
  return Response.json(
    { country },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
