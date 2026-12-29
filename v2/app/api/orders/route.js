import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

export async function POST(request) {
  try {
    const body = await request.json();
    const supabase = await createClient();

    const { data, error } = await supabase.rpc("submit_order_request", {
      p_customer_name: body.customer_name,
      p_customer_phone: body.customer_phone,
      p_customer_email: body.customer_email || null,
      p_requested_date: body.requested_date,
      p_requested_time: body.requested_time || null,
      p_customer_notes: body.customer_notes || null,
      p_items: body.items,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, order: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "We couldn't submit your request. Please check your details and try again." },
      { status: 400 },
    );
  }
}
