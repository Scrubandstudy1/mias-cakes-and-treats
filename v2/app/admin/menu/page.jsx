"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MenuManager() {
  const [supabase] = useState(() => createClient());
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [variations, setVariations] = useState([{ label: "Standard", size: "", flavour: "", price: "" }]);
  const [newCategory, setNewCategory] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const [{ data: cats }, { data: items }] = await Promise.all([
      supabase.from("categories").select("id,name").order("sort_order"),
      supabase.from("products").select("id,name,description,is_active,product_variations(id,label,size,flavour,price,is_available)").order("created_at", { ascending: false }),
    ]);
    setCategories(cats || []);
    setProducts(items || []);
  }
  useEffect(() => { load(); }, []);

  function updateVariation(index, field, value) {
    setVariations(current => current.map((v, i) => i === index ? { ...v, [field]: value } : v));
  }

  async function addCategory(event) {
    event.preventDefault();
    const slug = newCategory.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const { error } = await supabase.from("categories").insert({ name: newCategory.trim(), slug });
    if (error) setMessage(error.message);
    else { setNewCategory(""); setMessage("Category added."); await load(); }
  }

  async function addProduct(event) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Date.now().toString(36);
      const { data: product, error } = await supabase.from("products").insert({
        name: name.trim(), slug, category_id: categoryId || null, description: description.trim() || null,
      }).select("id").single();
      if (error) throw error;
      const rows = variations.map(v => ({
        product_id: product.id, label: v.label.trim(), size: v.size.trim() || null,
        flavour: v.flavour.trim() || null, price: Number(v.price),
      }));
      const { error: variationError } = await supabase.from("product_variations").insert(rows);
      if (variationError) {
        await supabase.from("products").delete().eq("id", product.id);
        throw variationError;
      }
      setName(""); setDescription(""); setCategoryId("");
      setVariations([{ label: "Standard", size: "", flavour: "", price: "" }]);
      setMessage("Product saved to your menu."); await load();
    } catch (error) { setMessage(error.message || "Could not save this product."); }
    finally { setBusy(false); }
  }

  return (
    <main className="admin-shell">
      <header className="admin-top"><a className="footer-brand" href="/">MIA'S <i>CAKES & TREATS</i></a><a href="/admin/dashboard">← Dashboard</a></header>
      <section className="admin-welcome"><span className="section-kicker">MENU STUDIO</span><h1>Your menu, <em>your way.</em></h1><p>Add products and as many sizes, flavours and price options as you need.</p></section>
      <section className="menu-editor-grid">
        <div className="admin-panel">
          <h2>Add a category</h2>
          <form className="admin-form" onSubmit={addCategory}><label>Category name<input required value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="e.g. Celebration cakes" /></label><button className="button button-dark">Add category</button></form>
          <h2 className="panel-subheading">Add a product</h2>
          <form className="admin-form" onSubmit={addProduct}>
            <label>Product name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Vanilla celebration cake" /></label>
            <label>Category<select value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Choose a category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)} rows="3" /></label>
            <div className="variation-heading"><h3>Sizes, flavours & prices</h3><button type="button" className="small-add" onClick={()=>setVariations(v=>[...v,{label:"",size:"",flavour:"",price:""}])}>+ Add option</button></div>
            {variations.map((v,i)=><div className="variation-fields" key={i}>
              <label>Option label<input required value={v.label} onChange={e=>updateVariation(i,"label",e.target.value)} placeholder="e.g. 6 inch" /></label>
              <label>Size<input value={v.size} onChange={e=>updateVariation(i,"size",e.target.value)} placeholder="e.g. 6 inch" /></label>
              <label>Flavour<input value={v.flavour} onChange={e=>updateVariation(i,"flavour",e.target.value)} placeholder="e.g. Vanilla" /></label>
              <label>Price (K)<input type="number" min="0" step="0.01" required value={v.price} onChange={e=>updateVariation(i,"price",e.target.value)} /></label>
              {variations.length > 1 && <button type="button" className="remove-option" onClick={()=>setVariations(current=>current.filter((_,j)=>j!==i))}>Remove option</button>}
            </div>)}
            <button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Save product"} <span>↗</span></button>
          </form>
          {message && <p className="admin-message" role="status">{message}</p>}
        </div>
        <aside className="admin-panel menu-list"><h2>Current menu</h2>{products.length ? products.map(p=><article key={p.id}><strong>{p.name}</strong><span>{(p.product_variations || []).length} options</span>{(p.product_variations || []).map(v=><small key={v.id}>{v.label}{v.flavour ? " · "+v.flavour : ""} — K{Number(v.price).toFixed(2)}</small>)}</article>) : <p>Your products will appear here once you add them.</p>}</aside>
      </section>
    </main>
  );
}
