
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Box, Menu, Plus, ShoppingBag, Sparkles, X, Upload, File, CheckCircle } from 'lucide-react';
import { supabase } from './lib/supabase';
import AdminDashboard from './AdminDashboard.jsx';

const demoProducts = [
  { id: 'demo-1', name: 'Orbit Desk Object', category: 'DESK OBJECTS', description: 'A sculptural little centrepiece for your everyday workspace.', price_paise: 79900, image_url: '', is_active: true },
  { id: 'demo-2', name: 'Arc Planter', category: 'HOME & LIVING', description: 'A clean-lined planter with a soft architectural silhouette.', price_paise: 59900, image_url: '', is_active: true },
  { id: 'demo-3', name: 'Forma Phone Stand', category: 'DESK OBJECTS', description: 'A minimal stand designed to keep your desk in flow.', price_paise: 44900, image_url: '', is_active: true }
];

const money = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [
  'stl', 'obj', '3mf', 'step',
  'stp', 'jpg', 'jpeg', 'png',
  'webp', 'pdf'
];

export default function App() {
  const [products, setProducts] = useState(demoProducts);
  const [cart, setCart] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedColours, setSelectedColours] = useState({});
  const availableColours = ['Red', 'Blue', 'Green', 'Black', 'Yellow', 'Pink', 'White', 'Brown', 'Cyan'];
  const [category, setCategory] = useState('ALL');
  const [page, setPage] = useState('shop');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [custom, setCustom] = useState({
    name: '',
    email: '',
    style: 'Choose from ready-made styles',
    dimensions: '',
    material: 'PLA',
    colour: '',
    quantity: '1',
    details: ''
  });

  useEffect(() => {
    if (!supabase) return;

    supabase.from('products')
      .select('id,name,description,category,price_paise,image_url,is_active,colour_parts')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error) setProducts(data || []);
      });
  }, []);

  const categories = useMemo(
    () => ['ALL', ...new Set(products.map(p => p.category).filter(Boolean))],
    [products]
  );

  const shown = category === 'ALL'
    ? products
    : products.filter(p => p.category === category);

  const openProduct = (product) => {
    setSelectedProduct(product);
    const parts = Array.isArray(product.colour_parts) ? product.colour_parts : [];
    setSelectedColours(Object.fromEntries(parts.map(part => [part, 'Black'])));
  };

  const add = (product) => {
    const parts = Array.isArray(product.colour_parts) ? product.colour_parts : [];
    const choices = Object.fromEntries(parts.map(part => [part, selectedColours[part] || 'Black']));
    setCart(items => [...items, { ...product, cartColourParts: choices, cartKey: `${product.id}-${Date.now()}-${Math.random()}` }]);
    setSelectedProduct(null);
    const summary = Object.entries(choices).map(([part, colour]) => `${part}: ${colour}`).join(', ');
    setNotice(`${product.name}${summary ? ` (${summary})` : ''} added to your bag`);
    setTimeout(() => setNotice(''), 2400);
  };

  const whatsapp = (message) => {
    const number = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '');

    if (!number) {
      alert('WhatsApp number is not configured. Please contact the website administrator.');
      return;
    }

    const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    window.location.assign(url);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setUploadError('');
    setSelectedFile(null);

    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setUploadError('This file type is not supported. Please select an image, PDF or supported 3D model.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError('Your file is larger than 15 MB. Please choose a smaller file.');
      e.target.value = '';
      return;
    }

    if (file.size === 0) {
      setUploadError('This file is empty. Please select another file.');
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const sendCustom = async (e) => {
    e.preventDefault();
    setUploadError('');

    if (!supabase) {
      setUploadError('File upload is not configured. Please try again later.');
      return;
    }

    setUploading(true);

    try {
      let uploadedPath = '';

      if (selectedFile) {
        const extension = selectedFile.name.split('.').pop()?.toLowerCase();
        const safeName = selectedFile.name
          .replace(/[^a-zA-Z0-9._-]/g, '_')
          .slice(-100);

        const uniqueId = globalThis.crypto?.randomUUID
          ? globalThis.crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

        uploadedPath = `custom-orders/${Date.now()}-${uniqueId}-${safeName}`;

        const { error } = await supabase.storage
          .from('custom-order-uploads')
          .upload(uploadedPath, selectedFile, {
            cacheControl: '3600',
            upsert: false,
            contentType: selectedFile.type || 'application/octet-stream'
          });

        if (error) throw error;
      }

      const message = [
        'akaar.lab custom order enquiry',
        '',
        `Name: ${custom.name}`,
        `Email: ${custom.email}`,
        `Style: ${custom.style}`,
        `Dimensions: ${custom.dimensions || 'Not specified'}`,
        `Material: ${custom.material}`,
        `Colour: ${custom.colour || 'Not specified'}`,
        `Quantity: ${custom.quantity}`,
        `Details: ${custom.details || 'Not specified'}`,
        '',
        selectedFile
          ? `Uploaded file: ${selectedFile.name}`
          : 'No file attached.',
        uploadedPath
          ? `Private Supabase file path: ${uploadedPath}`
          : ''
      ].filter(Boolean).join('\n');

      setUploading(false);
      whatsapp(message);

    } catch (error) {
      console.error('Custom order upload error:', error);
      setUploadError(
        error.message || 'Something went wrong while uploading. Please try again.'
      );
      setUploading(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="announcement">
        MADE TO INSPIRE. PRINTED TO LAST. <span>✳</span> CUSTOM ORDERS OPEN
      </div>

      <header className="header">
        <button
          className="icon-btn mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <button className="brand" onClick={() => setPage('shop')}>
          akaar<span>.</span>lab
        </button>

        <nav className={menuOpen ? 'nav open' : 'nav'}>
          <button
            className={page === 'shop' ? 'nav-active' : ''}
            onClick={() => { setPage('shop'); setMenuOpen(false); }}
          >
            Shop
          </button>
          <button
            className={page === 'custom' ? 'nav-active' : ''}
            onClick={() => { setPage('custom'); setMenuOpen(false); }}
          >
            Custom orders
          </button>
          <a href="#about" onClick={() => setMenuOpen(false)}>
            Our approach
          </a>
          <button onClick={() => { setPage('admin'); setMenuOpen(false); }}>
            Admin
          </button>
        </nav>

        <div className="header-actions">
          <button className="bag-btn" onClick={() => setPage('cart')}>
            <ShoppingBag size={17} /> Bag <span>{cart.length}</span>
          </button>
        </div>
      </header>

      {page === 'shop' && (
        <>
          <main>
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow">
                  <span className="eyebrow-dot" /> THE ART OF MAKING
                </div>
                <h1>Objects,<br /><em>reimagined.</em></h1>
                <p>Thoughtful 3D-printed pieces for the spaces you live, work and create in.</p>
                <div className="hero-actions">
                  <button
                    className="btn btn-light"
                    onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}
                  >
                    Explore collection <ArrowUpRight size={17} />
                  </button>
                  <button className="text-link" onClick={() => setPage('custom')}>
                    Create something custom <ArrowUpRight size={15} />
                  </button>
                </div>
              </div>

              <div className="hero-art benchy-art">
                <div className="benchy-glow" />
                <svg className="benchy-illustration" viewBox="0 0 620 470" role="img" aria-label="A white 3D-printed Benchy boat model">
                  <defs>
                    <linearGradient id="benchyHull" x1="0" y1="0" x2="0.8" y2="1">
                      <stop offset="0" stopColor="#ffffff" />
                      <stop offset="0.48" stopColor="#d9d9d5" />
                      <stop offset="1" stopColor="#777873" />
                    </linearGradient>
                    <linearGradient id="benchyCabin" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#f8f8f4" />
                      <stop offset="1" stopColor="#a8aaa5" />
                    </linearGradient>
                    <filter id="benchyShadow" x="-30%" y="-30%" width="160%" height="170%">
                      <feGaussianBlur stdDeviation="13" />
                    </filter>
                  </defs>
                  <ellipse cx="315" cy="382" rx="225" ry="28" fill="#000" opacity=".3" filter="url(#benchyShadow)" />
                  <path d="M78 278 Q93 265 127 269 L518 245 Q544 244 552 265 L529 322 Q509 374 438 389 L183 389 Q117 384 91 334 Z" fill="url(#benchyHull)" stroke="#ffffff" strokeWidth="4" />
                  <path d="M91 280 Q191 300 293 286 Q425 271 548 258" fill="none" stroke="#eeeeea" strokeWidth="8" opacity=".8" />
                  <path d="M105 300 Q250 319 520 279 M111 314 Q260 333 513 294 M120 329 Q285 347 500 309 M136 346 Q290 360 481 325 M160 363 Q305 373 457 344" fill="none" stroke="#858780" strokeWidth="3" opacity=".42" />
                  <path d="M201 266 L218 151 Q222 133 244 133 L363 133 Q385 133 390 154 L402 277 Z" fill="url(#benchyCabin)" stroke="#ffffff" strokeWidth="4" />
                  <path d="M224 173 L275 173 L274 226 L217 226 Z" fill="#542b2b" stroke="#ffffff" strokeWidth="5" />
                  <path d="M294 171 L368 171 L374 224 L294 224 Z" fill="#542b2b" stroke="#ffffff" strokeWidth="5" />
                  <path d="M220 141 L385 141 L399 158 L207 158 Z" fill="#eeeeea" stroke="#ffffff" strokeWidth="4" />
                  <path d="M263 131 L263 70 Q263 57 278 57 L309 57 Q324 57 324 72 L324 135 Z" fill="#d5d6d1" stroke="#ffffff" strokeWidth="4" />
                  <path d="M258 70 L329 70 L329 83 L258 83 Z" fill="#f4f4f0" />
                  <path d="M278 58 L278 45 Q278 38 286 38 L302 38 Q310 38 310 46 L310 58" fill="#9a9c96" stroke="#ffffff" strokeWidth="3" />
                  <path d="M87 273 L184 264 L200 283 L95 295 Z" fill="#eeeeea" stroke="#ffffff" strokeWidth="3" />
                  <path d="M403 269 L525 250" stroke="#eeeeea" strokeWidth="7" strokeLinecap="round" />
                  <circle cx="472" cy="309" r="17" fill="#777873" stroke="#ffffff" strokeWidth="5" />
                  <path d="M101 284 Q240 301 538 263" fill="none" stroke="#ffffff" strokeWidth="2" opacity=".65" />
                  <path d="M145 378 Q300 402 439 380" fill="none" stroke="#ffffff" strokeWidth="3" opacity=".6" />
                  <path d="M210 240 L382 240 M205 251 L389 251 M207 262 L393 262" stroke="#858780" strokeWidth="2" opacity=".32" />
                  <path d="M272 95 L315 95 M272 104 L315 104 M272 113 L315 113" stroke="#858780" strokeWidth="2" opacity=".4" />
                </svg>
                <div className="art-label"><Sparkles size={14} /> DESIGNED WITH INTENTION</div>
                <div className="art-index">01 / 03 · 3D PRINTING</div>
              </div>

              <div className="hero-bottom">
                <span>DESIGN-LED 3D PRINTING</span>
                <span>MADE IN INDIA ↓</span>
              </div>
            </section>

            <section className="intro-strip" id="about">
              <span className="eyebrow">A NEW WAY TO MAKE</span>
              <p>From a simple idea to a tangible object.<br /><strong>We make the things you imagine.</strong></p>
              <span className="intro-mark">A/01</span>
            </section>

            <section className="shop-section" id="shop">
              <div className="section-head">
                <div>
                  <div className="eyebrow">THE COLLECTION</div>
                  <h2>Made to <em>belong.</em></h2>
                </div>
                <p>Small details. Considered forms.<br />Everyday objects, made different.</p>
              </div>

              <div className="filters">
                {categories.map(c => (
                  <button
                    key={c}
                    className={category === c ? 'filter active' : 'filter'}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="product-grid">
                {shown.map((p, i) => (
                  <article className="product-card" key={p.id}>
                    <div className={`product-visual visual-${i % 3}`}>
                      <button className="product-image-button" onClick={() => openProduct(p)} aria-label={`View ${p.name} details`}>
                        {p.image_url
                          ? <img src={p.image_url} alt={p.name} />
                          : <div className="placeholder-object">
                              <div className="object-core" />
                              <span>AA / 0{i + 1}</span>
                            </div>}
                      </button>
                      <span className="product-tag">{p.category || 'A K A A R . L A B'}</span>
                      <button className="quick-add" onClick={() => openProduct(p)} aria-label={`View ${p.name} and choose options`}>
                        <Plus />
                      </button>
                    </div>
                    <button className="product-info product-info-button" onClick={() => openProduct(p)}>
                      <div><h3>{p.name}</h3><p>{p.description}</p></div>
                      <strong>{money(p.price_paise)}</strong>
                    </button>
                  </article>
                ))}
              </div>

              <div className="catalog-note">
                <Box size={17} /> Want a different size, colour or finish?
                <button onClick={() => setPage('custom')}>
                  Make it custom <ArrowUpRight size={14} />
                </button>
              </div>
            </section>

            <section className="custom-banner">
              <div>
                <div className="eyebrow">YOUR IDEA, OUR CRAFT</div>
                <h2>Have something<br /><em>in mind?</em></h2>
                <p>Choose a style, share your dimensions or upload a model. We'll review it and send you a quote.</p>
                <button className="btn btn-light" onClick={() => setPage('custom')}>
                  Start a custom request <ArrowUpRight size={17} />
                </button>
              </div>
              <div className="banner-mark">A<span>.</span>L</div>
            </section>
          </main>

          <footer>
            <button className="brand footer-brand" onClick={() => setPage('shop')}>
              akaar<span>.</span>lab
            </button>
            <span>OBJECTS, MADE POSSIBLE.</span>
            <span>© 2026 AKAAR.LAB</span>
          </footer>
        </>
      )}

      {page === 'custom' && (
        <main className="form-page">
          <div className="eyebrow">MADE AROUND YOUR IDEA</div>
          <h1 className="form-title">Let's make<br /><em>your idea real.</em></h1>
          <p className="form-lead">
            Tell us a little about what you're imagining. Our team will review the details and get back with a quotation.
          </p>

          <form className="custom-form" onSubmit={sendCustom}>
            <div className="form-grid">
              <label>
                Your name
                <input required value={custom.name} onChange={e => setCustom({ ...custom, name: e.target.value })} placeholder="Name" />
              </label>

              <label>
                Email address
                <input type="email" required value={custom.email} onChange={e => setCustom({ ...custom, email: e.target.value })} placeholder="you@example.com" />
              </label>

              <label className="full">
                Design option
                <select value={custom.style} onChange={e => setCustom({ ...custom, style: e.target.value })}>
                  <option>Choose from ready-made styles</option>
                  <option>Minimal / geometric</option>
                  <option>Organic / sculptural</option>
                  <option>Functional / practical</option>
                  <option>My own design</option>
                  <option>Help me create a new design</option>
                </select>
              </label>

              <label>
                Dimensions
                <input value={custom.dimensions} onChange={e => setCustom({ ...custom, dimensions: e.target.value })} placeholder="e.g. 120 × 80 × 60 mm" />
              </label>

              <label>
                Material
                <select value={custom.material} onChange={e => setCustom({ ...custom, material: e.target.value })}>
                  <option>PLA</option>
                  <option>PETG</option>
                  <option>ABS</option>
                  <option>TPU</option>
                  <option>Not sure — advise me</option>
                </select>
              </label>

              <label>
                Colour
                <input value={custom.colour} onChange={e => setCustom({ ...custom, colour: e.target.value })} placeholder="e.g. matte black" />
              </label>

              <label>
                Quantity
                <input type="number" min="1" value={custom.quantity} onChange={e => setCustom({ ...custom, quantity: e.target.value })} />
              </label>

              <label className="full">
                Describe your idea
                <textarea rows="5" value={custom.details} onChange={e => setCustom({ ...custom, details: e.target.value })} placeholder="What should it do? Any special details, finish or deadline?" />
              </label>

              <div className="full upload-field">
                <label htmlFor="custom-file" className="upload-heading">
                  Upload a 3D model or reference image (optional)
                </label>

                <label htmlFor="custom-file" className="upload-box">
                  <Upload size={25} />
                  <strong>Choose a file from your device</strong>
                  <span>STL, OBJ, 3MF, STEP, STP, JPG, PNG, WEBP or PDF</span>
                  <small>Maximum file size: 15 MB</small>
                </label>

                <input
                  id="custom-file"
                  className="file-input"
                  type="file"
                  accept=".stl,.obj,.3mf,.step,.stp,.jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleFileChange}
                />

                {selectedFile && (
                  <div className="selected-file">
                    <File size={19} />
                    <div>
                      <strong>{selectedFile.name}</strong>
                      <span>{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                    </div>
                    <button type="button" onClick={() => {
                      setSelectedFile(null);
                      document.getElementById('custom-file').value = '';
                    }}>
                      <X size={17} />
                    </button>
                  </div>
                )}

                {uploadError && <p className="upload-error">{uploadError}</p>}
              </div>
            </div>

            <p className="upload-note">
              Your file will be stored privately. This is a quotation request, not a confirmed purchase.
              We'll review your design and get back to you with pricing and estimated production time.
            </p>

            <button className="btn btn-dark submit-order" type="submit" disabled={uploading}>
              {uploading ? 'Uploading your file...' : 'Send enquiry on WhatsApp'}
              {uploading ? <span className="upload-spinner" /> : <ArrowUpRight size={17} />}
            </button>
          </form>
        </main>
      )}

      {page === 'admin' && <AdminDashboard onBack={() => setPage('shop')} />}

      {page === 'cart' && (
        <main className="form-page cart-page">
          <div className="eyebrow">YOUR SELECTION</div>
          <h1 className="form-title">Your <em>bag.</em></h1>

          {cart.length ? (
            <>
              <div className="cart-list">
                {cart.map((p, i) => (
                  <div className="cart-row" key={p.cartKey || `${p.id}-${i}`}>
                    <div><strong>{p.name}</strong><p>{p.description}</p><span className="cart-colour">{Object.keys(p.cartColourParts || {}).length ? Object.entries(p.cartColourParts).map(([part, colour]) => `${part}: ${colour}`).join(' · ') : 'Standard colour'}</span></div>
                    <strong>{money(p.price_paise)}</strong>
                    <button className="remove" onClick={() => setCart(items => items.filter((_, n) => n !== i))}>Remove</button>
                  </div>
                ))}
              </div>

              <div className="cart-total">
                <span>Subtotal</span>
                <strong>{money(cart.reduce((s, p) => s + Number(p.price_paise || 0), 0))}</strong>
              </div>

              <button className="btn btn-dark" onClick={() => whatsapp(`akaar.lab order enquiry\n${cart.map(p => `${p.name} | ${Object.entries(p.cartColourParts || {}).map(([part, colour]) => `${part}: ${colour}`).join(', ') || 'Standard colour'} — ${money(p.price_paise)}`).join('\n')}`)}>
                Continue on WhatsApp <ArrowUpRight size={17} />
              </button>
            </>
          ) : (
            <div className="empty-cart">
              <ShoppingBag size={28} />
              <p>Your bag is waiting for something good.</p>
              <button className="btn btn-dark" onClick={() => setPage('shop')}>Explore collection</button>
            </div>
          )}
        </main>
      )}

      {selectedProduct && (
        <div className="product-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedProduct(null); }}>
          <section className="product-modal" role="dialog" aria-modal="true" aria-label={`${selectedProduct.name} product details`}>
            <button className="product-modal-close" onClick={() => setSelectedProduct(null)} aria-label="Close product details"><X size={21} /></button>
            <div className="product-modal-image">
              {selectedProduct.image_url
                ? <img src={selectedProduct.image_url} alt={selectedProduct.name} />
                : <div className="modal-placeholder"><Box size={70} /><span>AKAAR.LAB</span></div>}
            </div>
            <div className="product-modal-details">
              <div className="eyebrow">{selectedProduct.category || 'AKAAR.LAB COLLECTION'}</div>
              <h2>{selectedProduct.name}</h2>
              <div className="product-modal-price">{money(selectedProduct.price_paise)}</div>
              <p className="product-modal-description">{selectedProduct.description || 'Thoughtfully designed and 3D printed by Akaar.lab.'}</p>
              <div className="modal-detail-line"><span>Product</span><strong>{selectedProduct.name}</strong></div>
              <div className="modal-detail-line"><span>Category</span><strong>{selectedProduct.category || '3D printed object'}</strong></div>
              {Array.isArray(selectedProduct.colour_parts) && selectedProduct.colour_parts.length >= 2 && (
                <div className="multi-colour-options">
                  {selectedProduct.colour_parts.map(part => (
                    <div className="colour-picker" key={part}>
                      <div className="colour-picker-heading"><span>{part}</span><strong>{selectedColours[part] || 'Black'}</strong></div>
                      <div className="colour-swatches">
                        {availableColours.map(colour => (
                          <button key={colour} type="button" className={`colour-option ${selectedColours[part] === colour ? 'selected' : ''}`} onClick={() => setSelectedColours(current => ({...current, [part]: colour}))} aria-label={`${part}: ${colour}`} aria-pressed={selectedColours[part] === colour}>
                            <span className={`colour-dot colour-${colour.toLowerCase()}`} />
                            <span>{colour}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button className="btn btn-light modal-add-button" onClick={() => add(selectedProduct)}><ShoppingBag size={17} /> Add to bag <ArrowUpRight size={17} /></button>
              <p className="modal-note">Choose a colour for each part. Your selections will be added to your bag.</p>
            </div>
          </section>
        </div>
      )}

      <div className="toast" role="status" aria-live="polite" data-show={!!notice}>{notice}</div>
    </div>
  );
}
