import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  try {
    const { customer, items } = await req.json();
    if (!customer?.name?.trim() || !/^\+?[0-9۰-۹٠-٩\s-]{8,20}$/.test(customer?.phone || "")) {
      return Response.json({ error: "نام و شماره تماس معتبر الزامی است" }, { status: 400, headers: cors });
    }
    if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
      return Response.json({ error: "سبد خرید معتبر نیست" }, { status: 400, headers: cors });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(url, key);

    const quantities = new Map<string, number>();
    for (const item of items) {
      if (!item?.product_id || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        return Response.json({ error: "تعداد یا شناسه محصول نامعتبر است" }, { status: 400, headers: cors });
      }
      quantities.set(item.product_id, (quantities.get(item.product_id) || 0) + item.quantity);
    }

    const ids = [...quantities.keys()];
    const { data: products, error: productError } = await db
      .from("products").select("id,name,price,stock,active").in("id", ids);
    if (productError || !products || products.length !== ids.length) {
      return Response.json({ error: "یک یا چند محصول پیدا نشد" }, { status: 400, headers: cors });
    }

    let total = 0;
    const rows = [];
    for (const p of products) {
      const quantity = quantities.get(p.id)!;
      if (!p.active || p.stock < quantity) {
        return Response.json({ error: `موجودی «${p.name}» کافی نیست` }, { status: 409, headers: cors });
      }
      total += Number(p.price) * quantity;
      rows.push({ product_id: p.id, product_name: p.name, unit_price: p.price, quantity, line_total: Number(p.price) * quantity });
    }

    const { data: order, error: orderError } = await db.from("orders").insert({
      customer_name: customer.name.trim(),
      customer_phone: customer.phone.trim(),
      address: (customer.address || "").trim(),
      note: (customer.note || "").trim(),
      total_amount: total,
    }).select("id,order_number,total_amount,created_at").single();
    if (orderError) throw orderError;

    const orderRows = rows.map((r) => ({ ...r, order_id: order.id }));
    const { error: itemsError } = await db.from("order_items").insert(orderRows);
    if (itemsError) {
      await db.from("orders").delete().eq("id", order.id);
      throw itemsError;
    }

    for (const row of rows) {
      const p = products.find((x) => x.id === row.product_id)!;
      const { error } = await db.from("products").update({ stock: p.stock - row.quantity }).eq("id", p.id);
      if (error) throw error;
    }

    return Response.json({ order }, { status: 201, headers: cors });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "ثبت سفارش انجام نشد؛ دوباره تلاش کنید" }, { status: 500, headers: cors });
  }
});
