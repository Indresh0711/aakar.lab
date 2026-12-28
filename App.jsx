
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
                <img className="benchy-illustration benchy-photo" src="data:image/webp;base64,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" alt="White 3D-printed Benchy boat with visible layer lines, cabin, chimney and porthole" />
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
