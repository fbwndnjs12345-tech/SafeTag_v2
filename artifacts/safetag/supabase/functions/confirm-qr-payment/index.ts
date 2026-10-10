import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Internal SafeTag checkout has been retired. Orders and payments are handled
// through Naver SmartStore; QR registration instructions are sent by email.
Deno.serve((_req: Request) => {
  return new Response(
    JSON.stringify({
      error: "INTERNAL_CHECKOUT_RETIRED",
      message: "SafeTag orders and payments are handled through Naver SmartStore. No payment was processed by this endpoint.",
    }),
    {
      status: 410,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    },
  );
});
