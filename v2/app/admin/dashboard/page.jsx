import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin");
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin");
  const [{ count: products }, { count: orders }] = await Promise.all([
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("orders").select("*", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  return (
    <main className="admin-shell">
      <header className="admin-top"><a className="footer-brand" href="/">MIA'S <i>CAKES & TREATS</i></a><span>ADMIN STUDIO</span></header>
      <section className="admin-welcome"><span className="section-kicker">YOUR BAKERY, YOUR WAY</span><h1>Good to see you.</h1><p>Manage your menu and keep track of customer requests.</p></section>
      <section className="admin-stats"><article><span>MENU ITEMS</span><strong>{products ?? 0}</strong></article><article><span>PENDING REQUESTS</span><strong>{orders ?? 0}</strong></article></section>
      <section className="admin-next"><h2>Your menu studio</h2><p>Add and manage products with unlimited sizes, flavours and price options.</p><a className="button button-dark" href="/admin/menu">Open menu studio <span>↗</span></a></section>
    </main>
  );
}
