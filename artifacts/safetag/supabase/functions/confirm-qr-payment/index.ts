import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "jsr:@supabase/supabase-js@2"

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
const tossSecretKey = Deno.env.get("TOSS_SECRET_KEY") ?? ""
const allowedOrigins = new Set(["https://safetag.kr","https://www.safetag.kr","http://localhost:5173","http://127.0.0.1:5173"])

function json(body: unknown, status=200, origin?: string) {
  const headers = new Headers({"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"})
  if (origin && allowedOrigins.has(origin)) { headers.set("access-control-allow-origin", origin); headers.set("vary","Origin") }
  return new Response(JSON.stringify(body), {status, headers})
}

Deno.serve(async req => {
  const origin=req.headers.get("origin") ?? undefined
  if (req.method==="OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return json({error:"forbidden"},403)
    const r=json({},204,origin); r.headers.set("access-control-allow-methods","POST, OPTIONS"); r.headers.set("access-control-allow-headers","content-type, apikey, authorization"); return r
  }
  if (req.method!=="POST" || !origin || !allowedOrigins.has(origin)) return json({error:"forbidden"},403,origin)
  if (!supabaseUrl || !serviceRoleKey || !tossSecretKey) return json({error:"payment_service_not_configured"},503,origin)

  const auth=req.headers.get("authorization") ?? ""
  if (!auth.toLowerCase().startsWith("bearer ")) return json({error:"auth_required"},401,origin)
  const userClient=createClient(supabaseUrl, Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "", {global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error:userError}=await userClient.auth.getUser()
  if (userError || !user) return json({error:"auth_required"},401,origin)

  let body: any
  try { body=await req.json() } catch { return json({error:"invalid_json"},400,origin) }
  const orderId=typeof body?.orderId==="string" ? body.orderId : ""
  const paymentKey=typeof body?.paymentKey==="string" ? body.paymentKey : ""
  const amount=Number(body?.amount)
  if (!orderId || !paymentKey || !Number.isInteger(amount) || amount<=0) return json({error:"invalid_request"},400,origin)

  const admin=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:checkout,error:checkoutError}=await admin.rpc("get_qr_order_checkout_for_payment",{p_order_id:orderId,p_user_id:user.id})
  if (checkoutError || !checkout) return json({error:"order_not_found"},404,origin)
  if (Number(checkout.total_amount)!==amount) return json({error:"payment_amount_mismatch"},400,origin)

  const expectedAuth=btoa(unescape(encodeURIComponent(tossSecretKey+":")))
  const response=await fetch("https://api.tosspayments.com/v1/payments/confirm",{method:"POST",headers:{"Authorization":`Basic ${expectedAuth}`,"Content-Type":"application/json"},body:JSON.stringify({paymentKey,orderId:checkout.order_number,amount})})
  const result=await response.json()
  if (!response.ok) { console.error("Toss payment confirmation failed",response.status,result); return json({error:"payment_confirmation_failed",message:result?.message ?? "결제 승인에 실패했습니다."},400,origin) }

  const {data:recorded,error:recordError}=await admin.rpc("record_qr_payment_for_user",{p_order_id:orderId,p_user_id:user.id,p_payment_key:paymentKey,p_payment_method:result?.method ?? null,p_amount:amount})
  if (recordError) { console.error("payment record failed",recordError); return json({error:"payment_record_failed"},500,origin) }
  return json({ok:true,order:recorded},200,origin)
})
