import React, { useEffect, useState } from 'react';
import { ArrowLeft, LogOut, Plus, Pencil, Trash2, Upload, X, RefreshCw } from 'lucide-react';
import { supabase } from './lib/supabase';

const emptyProduct = {
  name: '', description: '', category: 'DESK OBJECTS',
  price: '', stock: '0', image_url: '', is_active: true,
  multi_colour: false, colour_parts_text: 'Main Body, Other Part'
};

const slugify = (value) => value.toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function AdminDashboard({ onBack }) {
  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [imageFile, setImageFile] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (!supabase) {
        if (alive) { setError('Supabase is not configured. Check the Vercel environment variables.'); setChecking(false); }
        return;
      }
      const { data: { session: current } } = await supabase.auth.getSession();
      if (current && alive) await verifyAdmin(current);
      else if (alive) setChecking(false);
    };
    check();
    const { data: listener } = supabase?.auth.onAuthStateChange(async (_event, next) => {
      if (!alive) return;
      if (next) await verifyAdmin(next);
      else { setSession(null); setAuthorized(false); setProducts([]); setChecking(false); }
    }) || { data: { subscription: null } };
    return () => { alive = false; listener?.subscription?.unsubscribe(); };
  }, []);

  const verifyAdmin = async (current) => {
    setChecking(true);
    setError('');
    const { data, error: adminError } = await supabase.rpc('is_admin');
    if (adminError || data !== true) {
      setSession(current);
      setAuthorized(false);
      setError(adminError?.message || 'This account does not have administrator access.');
      setChecking(false);
      return;
    }
    setSession(current);
    setAuthorized(true);
    setChecking(false);
    loadProducts();
  };

  const loadProducts = async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase.from('products')
      .select('id,name,slug,description,category,price_paise,stock,image_url,is_active,colour_parts,created_at')
      .order('created_at', { ascending: false });
    if (loadError) setError(loadError.message);
    else setProducts(data || []);
    setLoading(false);
  };

  const login = async (event) => {
    event.preventDefault();
    setError('');
    setChecking(true);
    const adminEmail = import.meta.env.VITE_ADMIN_EMAIL;
    if (!adminEmail) {
      setError('Admin login is not configured. Add VITE_ADMIN_EMAIL in Vercel Environment Variables, then redeploy.');
      setChecking(false);
      return;
    }
    const { data, error: loginError } = await supabase.auth.signInWithPassword({ email: adminEmail.trim(), password });
    if (loginError) { setError(loginError.message); setChecking(false); return; }
    await verifyAdmin(data.session);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null); setAuthorized(false); setProducts([]);
  };

  const startNew = () => {
    setEditing(null); setForm(emptyProduct); setImageFile(null); setError('');
  };

  const editProduct = (product) => {
    setEditing(product.id);
    setForm({
      name: product.name || '', description: product.description || '',
      category: product.category || 'DESK OBJECTS',
      price: String((Number(product.price_paise || 0) / 100)),
      stock: String(product.stock ?? 0), image_url: product.image_url || '',
      is_active: product.is_active !== false,
      multi_colour: Array.isArray(product.colour_parts) && product.colour_parts.length >= 2,
      colour_parts_text: Array.isArray(product.colour_parts) ? product.colour_parts.join(', ') : 'Main Body, Other Part'
    });
    setImageFile(null); setError('');
    document.getElementById('admin-editor')?.scrollIntoView({ behavior: 'smooth' });
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setSaving(true); setError('');
    try {
      let imageUrl = form.image_url;
      if (imageFile) {
        const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = 'products/' + crypto.randomUUID() + '.' + ext;
        const { error: uploadError } = await supabase.storage.from('product-images')
          .upload(path, imageFile, { upsert: false, contentType: imageFile.type || 'image/jpeg' });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from('product-images').getPublicUrl(path);
        imageUrl = data.publicUrl;
      }
      const payload = {
        name: form.name.trim(),
        slug: slugify(form.name),
        description: form.description.trim(),
        category: form.category.trim(),
        price_paise: Math.round(Number(form.price) * 100),
        stock: Math.max(0, Math.floor(Number(form.stock) || 0)),
        image_url: imageUrl || null,
        is_active: !!form.is_active,
        colour_parts: form.multi_colour
          ? [...new Set(form.colour_parts_text.split(',').map(part => part.trim()).filter(Boolean))]
          : null,
        updated_at: new Date().toISOString()
      };
      if (!payload.name || !payload.slug) throw new Error('Please enter a product name.');
      if (form.multi_colour && payload.colour_parts.length < 2) throw new Error('Add at least two colour sections, separated by commas (for example: Main Body, Other Part).');
      if (!Number.isFinite(payload.price_paise) || payload.price_paise < 0) throw new Error('Enter a valid price.');
      const query = editing
        ? supabase.from('products').update(payload).eq('id', editing)
        : supabase.from('products').insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setNotice(editing ? 'Product updated.' : 'Product added.');
      startNew(); await loadProducts();
    } catch (saveError) { setError(saveError.message || 'Could not save product.'); }
    finally { setSaving(false); }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm('Delete "' + product.name + '"? This cannot be undone.')) return;
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice('Product deleted.'); await loadProducts(); if (editing === product.id) startNew(); }
  };

  if (checking) return <main className="admin-page"><p className="admin-muted">Checking administrator access…</p></main>;

  if (!authorized) return (
    <main className="admin-page">
      <button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Back to store</button>
      <section className="admin-login">
        <div className="eyebrow">AK AAR.LAB / STORE MANAGEMENT</div>
        <h1>Admin <em>sign in.</em></h1>
        <p>Enter the store administrator password to continue.</p>
        <form onSubmit={login}>
          <label>Admin password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password"/></label>
          {error && <p className="admin-error">{error}</p>}
          <button className="btn btn-light" type="submit">Sign in <ArrowLeft size={16}/></button>
        </form>
      </section>
    </main>
  );

  return (
    <main className="admin-page">
      <div className="admin-top">
        <div><div className="eyebrow">STORE MANAGEMENT</div><h1>Admin <em>dashboard.</em></h1><p>Manage the products shown in your Akaar.lab store.</p></div>
        <div className="admin-top-actions"><button className="admin-back" onClick={onBack}><ArrowLeft size={16}/> Store</button><button className="admin-back" onClick={logout}><LogOut size={16}/> Sign out</button></div>
      </div>
      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-notice">{notice}</p>}
      <section className="admin-panel" id="admin-editor">
        <div className="admin-panel-head"><h2>{editing ? 'Edit product' : 'Add a product'}</h2>{editing && <button className="admin-back" onClick={startNew}><X size={15}/> Cancel edit</button>}</div>
        <form className="admin-form" onSubmit={saveProduct}>
          <label>Product name *<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="e.g. Arc Planter"/></label>
          <label>Price (₹) *<input required type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({...form,price:e.target.value})}/></label>
          <label>Category<input required value={form.category} onChange={e => setForm({...form,category:e.target.value})}/></label>
          <label>Stock quantity<input type="number" min="0" step="1" value={form.stock} onChange={e => setForm({...form,stock:e.target.value})}/></label>
          <label className="admin-full">Description<textarea rows="3" value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label>
          <label className="admin-full">Product photograph<input type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] || null)}/><small>Upload to the public product-images bucket. {imageFile?.name || ''}</small></label>
          <label className="admin-check"><input type="checkbox" checked={form.multi_colour} onChange={e => setForm({...form,multi_colour:e.target.checked})}/> This product has multiple separately coloured parts</label>
          {form.multi_colour && <label className="admin-full">Colour section names (separate with commas)<input value={form.colour_parts_text} onChange={e => setForm({...form,colour_parts_text:e.target.value})} placeholder="Main Body, Other Part"/><small>Example: Main Body, Handle, Base. Customers will choose a colour for each section.</small></label>}
          <label className="admin-check"><input type="checkbox" checked={form.is_active} onChange={e => setForm({...form,is_active:e.target.checked})}/> Visible in store</label>
          <div className="admin-full admin-form-actions"><button className="btn btn-light" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add product'} <Plus size={16}/></button></div>
        </form>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-head"><h2>Your products ({products.length})</h2><button className="admin-back" onClick={loadProducts}><RefreshCw size={15}/> Refresh</button></div>
        {loading ? <p className="admin-muted">Loading products…</p> : products.length === 0 ? <p className="admin-muted">No products yet. Add your first product above.</p> : (
          <div className="admin-products">{products.map(product => (
            <article className="admin-product" key={product.id}>
              {product.image_url ? <img src={product.image_url} alt=""/> : <div className="admin-product-placeholder">A/L</div>}
              <div className="admin-product-copy"><strong>{product.name}</strong><span>{product.category} · ₹{(Number(product.price_paise || 0)/100).toLocaleString('en-IN')} · Stock {product.stock ?? 0}</span><small>{product.is_active ? 'Visible' : 'Hidden'}</small></div>
              <div className="admin-product-actions"><button onClick={() => editProduct(product)} aria-label="Edit product"><Pencil size={16}/></button><button onClick={() => deleteProduct(product)} aria-label="Delete product"><Trash2 size={16}/></button></div>
            </article>
          ))}</div>
        )}
      </section>
      <p className="admin-footnote">Product access is also enforced by Supabase Row Level Security. Keep your service-role key private.</p>
    </main>
  );
}
