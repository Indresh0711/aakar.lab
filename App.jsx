
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Box, Menu, Plus, ShoppingBag, Sparkles, X } from 'lucide-react';
import { supabase } from './lib/supabase';

const demoProducts = [
  { id: 'demo-1', name: 'Orbit Desk Object', category: 'DESK OBJECTS', description: 'A sculptural little centrepiece for your everyday workspace.', price_paise: 79900, image_url: '', is_active: true },
  { id: 'demo-2', name: 'Arc Planter', category: 'HOME & LIVING', description: 'A clean-lined planter with a soft architectural silhouette.', price_paise: 59900, image_url: '', is_active: true },
  { id: 'demo-3', name: 'Forma Phone Stand', category: 'DESK OBJECTS', description: 'A minimal stand designed to keep your desk in flow.', price_paise: 44900, image_url: '', is_active: true }
];

const money = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export default function App() {
  const [products, setProducts] = useState(demoProducts);
  const [cart, setCart] = useState([]);
  const [category, setCategory] = useState('ALL');
  const [page, setPage] = useState('shop');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [custom, setCustom] = useState({ name: '', email: '', style: 'Choose from ready-made styles', dimensions: '', material: 'PLA', colour: '', quantity: '1', details: '' });

  useEffect(() => {
    if (!supabase) return;
    supabase.from('products').select('id,name,description,category,price_paise,image_url,is_active')
      .eq('is_active', true).order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data?.length) setProducts(data);
      });
  }, []);

  const categories = useMemo(() => ['ALL', ...new Set(products.map(p => p.category).filter(Boolean))], [products]);
  const shown = category === 'ALL' ? products : products.filter(p => p.category === category);

  const add = (product) => {
    setCart(items => [...items, product]);
    setNotice(`${product.name} added to your bag`);
    setTimeout(() => setNotice(''), 2400);
  };

  const whatsapp = (message) => {
    const number = import.meta.env.VITE_WHATSAPP_NUMBER || '';
    const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const sendCustom = (e) => {
    e.preventDefault();
    whatsapp(`akaar.lab custom order enquiry\nName: ${custom.name}\nEmail: ${custom.email}\nStyle: ${custom.style}\nDimensions: ${custom.dimensions}\nMaterial: ${custom.material}\nColour: ${custom.colour}\nQuantity: ${custom.quantity}\nDetails: ${custom.details}`);
  };

  return <div className="app-shell">
    <div className="announcement">MADE TO INSPIRE. PRINTED TO LAST. <span>✳</span> CUSTOM ORDERS OPEN</div>

    <header className="header">
      <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X/> : <Menu/>}</button>

      <button className="brand" onClick={() => setPage('shop')}>akaar<span>.</span>lab</button>

      <nav className={menuOpen ? 'nav open' : 'nav'}>
        <button className={page === 'shop' ? 'nav-active' : ''} onClick={() => {setPage('shop');setMenuOpen(false)}}>Shop</button>
        <button className={page === 'custom' ? 'nav-active' : ''} onClick={() => {setPage('custom');setMenuOpen(false)}}>Custom orders</button>
        <a href="#about" onClick={() => setMenuOpen(false)}>Our approach</a>
      </nav>

      <div className="header-actions">
        <button className="bag-btn" onClick={() => setPage('cart')}><ShoppingBag size={17}/> Bag <span>{cart.length}</span></button>
      </div>
    </header>

    {page === 'shop' && <>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot"/> THE ART OF MAKING</div>
            <h1>Objects,<br/><em>reimagined.</em></h1>
            <p>Thoughtful 3D-printed pieces for the spaces you live, work and create in.</p>
            <div className="hero-actions">
              <button className="btn btn-light" onClick={() => document.getElementById('shop')?.scrollIntoView({behavior:'smooth'})}>Explore collection <ArrowUpRight size={17}/></button>
              <button className="text-link" onClick={() => setPage('custom')}>Create something custom <ArrowUpRight size={15}/></button>
            </div>
          </div>

          <div className="hero-art">
            <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
            <div className="hero-shape shape-a"/><div className="hero-shape shape-b"/><div className="hero-shape shape-c"/>
            <div className="art-label"><Sparkles size={14}/> DESIGNED WITH INTENTION</div>
            <div className="art-index">01 / 03</div>
          </div>

          <div className="hero-bottom"><span>DESIGN-LED 3D PRINTING</span><span>MADE IN INDIA ↓</span></div>
        </section>

        <section className="intro-strip" id="about">
          <span className="eyebrow">A NEW WAY TO MAKE</span>
          <p>From a simple idea to a tangible object.<br/><strong>We make the things you imagine.</strong></p>
          <span className="intro-mark">A/01</span>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-head">
            <div><div className="eyebrow">THE COLLECTION</div><h2>Made to <em>belong.</em></h2></div>
            <p>Small details. Considered forms.<br/>Everyday objects, made different.</p>
          </div>

          <div className="filters">{categories.map(c => <button key={c} className={category===c?'filter active':'filter'} onClick={() => setCategory(c)}>{c}</button>)}</div>

          <div className="product-grid">
            {shown.map((p, i) => <article className="product-card" key={p.id}>
              <div className={`product-visual visual-${i%3}`}>
                {p.image_url ? <img src={p.image_url} alt={p.name}/> : <div className="placeholder-object"><div className="object-core"/><span>AA / 0{i+1}</span></div>}
                <span className="product-tag">{p.category || 'A K A A R . L A B'}</span>
                <button className="quick-add" onClick={() => add(p)} aria-label={`Add ${p.name}`}><Plus/></button>
              </div>
              <div className="product-info"><div><h3>{p.name}</h3><p>{p.description}</p></div><strong>{money(p.price_paise)}</strong></div>
            </article>)}
          </div>

          <div className="catalog-note"><Box size={17}/> Want a different size, colour or finish? <button onClick={() => setPage('custom')}>Make it custom <ArrowUpRight size={14}/></button></div>
        </section>

        <section className="custom-banner">
          <div><div className="eyebrow">YOUR IDEA, OUR CRAFT</div><h2>Have something<br/><em>in mind?</em></h2><p>Choose a style, share your dimensions or upload a model in the next step. We'll review it and send you a quote.</p><button className="btn btn-light" onClick={() => setPage('custom')}>Start a custom request <ArrowUpRight size={17}/></button></div>
          <div className="banner-mark">A<span>.</span>L</div>
        </section>
      </main>

      <footer>
        <button className="brand footer-brand" onClick={() => setPage('shop')}>akaar<span>.</span>lab</button>
        <span>OBJECTS, MADE POSSIBLE.</span>
        <span>© 2026 AKAAR.LAB</span>
      </footer>
    </>}

    {page === 'custom' && <main className="form-page">
      <div className="eyebrow">MADE AROUND YOUR IDEA</div>
      <h1 className="form-title">Let's make<br/><em>your idea real.</em></h1>
      <p className="form-lead">Tell us a little about what you're imagining. Our team will review the details and get back with a quotation.</p>

      <form className="custom-form" onSubmit={sendCustom}>
        <div className="form-grid">
          <label>Your name<input required value={custom.name} onChange={e=>setCustom({...custom,name:e.target.value})} placeholder="Name"/></label>
          <label>Email address<input type="email" required value={custom.email} onChange={e=>setCustom({...custom,email:e.target.value})} placeholder="you@example.com"/></label>

          <label className="full">Design option<select value={custom.style} onChange={e=>setCustom({...custom,style:e.target.value})}>
            <option>Choose from ready-made styles</option>
            <option>Minimal / geometric</option>
            <option>Organic / sculptural</option>
            <option>Functional / practical</option>
            <option>My own design</option>
            <option>Help me create a new design</option>
          </select></label>

          <label>Dimensions<input value={custom.dimensions} onChange={e=>setCustom({...custom,dimensions:e.target.value})} placeholder="e.g. 120 × 80 × 60 mm"/></label>

          <label>Material<select value={custom.material} onChange={e=>setCustom({...custom,material:e.target.value})}>
            <option>PLA</option><option>PETG</option><option>ABS</option><option>TPU</option><option>Not sure — advise me</option>
          </select></label>

          <label>Colour<input value={custom.colour} onChange={e=>setCustom({...custom,colour:e.target.value})} placeholder="e.g. matte black"/></label>
          <label>Quantity<input type="number" min="1" value={custom.quantity} onChange={e=>setCustom({...custom,quantity:e.target.value})}/></label>

          <label className="full">Describe your idea<textarea rows="5" value={custom.details} onChange={e=>setCustom({...custom,details:e.target.value})} placeholder="What should it do? Any special details, finish or deadline?"/></label>
        </div>

        <p className="upload-note">Need to share an STL, OBJ, 3MF, STEP file or reference image? We'll add secure file upload in the next setup step.</p>
        <button className="btn btn-dark" type="submit">Send enquiry on WhatsApp <ArrowUpRight size={17}/></button>
      </form>
    </main>}

    {page === 'cart' && <main className="form-page cart-page">
      <div className="eyebrow">YOUR SELECTION</div>
      <h1 className="form-title">Your <em>bag.</em></h1>

      {cart.length ? <>
        <div className="cart-list">
          {cart.map((p,i)=><div className="cart-row" key={`${p.id}-${i}`}>
            <div><strong>{p.name}</strong><p>{p.description}</p></div>
            <strong>{money(p.price_paise)}</strong>
            <button className="remove" onClick={()=>setCart(items=>items.filter((_,n)=>n!==i))}>Remove</button>
          </div>)}
        </div>

        <div className="cart-total"><span>Subtotal</span><strong>{money(cart.reduce((s,p)=>s+Number(p.price_paise||0),0))}</strong></div>

        <button className="btn btn-dark" onClick={()=>whatsapp(`akaar.lab order enquiry\n${cart.map(p=>`${p.name} — ${money(p.price_paise)}`).join('\n')}`)}>Continue on WhatsApp <ArrowUpRight size={17}/></button>
      </> : <div className="empty-cart">
        <ShoppingBag size={28}/>
        <p>Your bag is waiting for something good.</p>
        <button className="btn btn-dark" onClick={()=>setPage('shop')}>Explore collection</button>
      </div>}
    </main>}

    <div className="toast" role="status" aria-live="polite" data-show={!!notice}>{notice}</div>
  </div>;
}

