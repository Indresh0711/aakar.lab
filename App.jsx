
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
                <img className="benchy-illustration benchy-photo" src="data:image/webp;base64,UklGRvQaAABXRUJQVlA4IOgaAADQ4ACdASrhAXkBPj0ei0QiIaETzG0AIAPEtLduep3w+y9v7Pau+8lYyY4tLmgE+8t8Am8NFGbi1D815sGlFZCZXP4v8/+4Pbd/d7i/L0e5/q8Fn+m2tZ/4P1Afb3Vi/SP92Qk63XqT5caC7ZrUp0qI+cL1J8uNBds1qU6VEO3sb7nZ5mTdsm4dR25YEHBx5oOdrynPWPFUyJuTHJYmUe3ma7/431kTxoRvjOGkQ0b++MBtLF9j2N9zs8zXf/G+52eZruxAaJ/DnzxmC6ErNCi2XsPjfc7PM13/xvudnma3jAhDi8sKQ6pW8aTGHX2Svk22UA1WNvCAJ5mu/+N9f/OrjL2O3/cn0STtur2qfIA2xa6leXH3LEwmeHUyACcMcSwBcJMpgQMkKRNVDaHCAJ5mu/+LFtEtZHWCYAZEF1aCFdSnT0v6QnOuaGbKzYrTIs23ehz8Cq1P7dcE32r06FKNxv5a99gJHwBW9shwgCeZrv/jchTaM6YVZCTilLUOK7/Uh+P5gdNBEp7FJmQMsBC5X7oz7axxo5rvOnPn58VWP/RJAu+05p/6voQss1S9/8b7nZ5mu/+LnbLhga6SjzErWyrISMFfgHmYuZxIhuVr1Sn2uMn4jOtQHpRtkONmYl/sDg4BQmFrkxS4kgqd1sgzbzNd/8b7keTSRmoh4sOnnecdRJnuvzM3zUI0NCxeFfgt0rhCmb/DdiR60hGfOmMpVbUKXL1W8zXf/G+52d7nzQ9okNi060qBsTA89rUHQVBIjhR2UZ5Zn38EPmE6JoJ0F0vZS0Ch4KOYJ3UDk2jfc7PM13/xp2537lbWHN4kf8LapoKhsx+F04/uK1dYCc6lNge7n/dqaRqG18QwAbODDDphYG+RTXGdvjfc7PMS3kOIb4NyXzhmFSBSwD2r7IrlAqQhCY6W+xZ3h/v/V6/oYXqVv6yf/Rui+fQtFGigIs3Dtghs+VimQ4u7FLMmkiQ6zHxcP/N8I4aM19g08dYQe2TzNd/7mh2PmA73rp95Vy5n/GDOMVzM/VzzUTaA2cdcQWleMCJwPlAAQaI9Vrw7/bco408Qh8Q2Z4Luret65KA+NPfJgiWf+RHr/8qxoU6lmPjfVwAwb0cgHTbvI36WovcctxqPG9DjrP562o6TxVl32aeuYHvXYbU+sUu8m3/fZkvX+/cdU/PtAx+h0WYTI/5K62n/weevcyw01/LFwAgoHlKntPdBHoM0BTWeIxNyTGNr7KBVRX7L48/Ui2sR4DbiCohx0ZiwEXoigDj0oEjfAcvdVvkGsDYe2vvxPrivdHsIa1cNsPHzKv/+l43mf00DFjIOFARxi8VdyuoHNFi8GgT4Zkxo6MnBcMn/8ItI4HtA66Wb47Zzp3LZpr8QeSu0z7X7sCBNk1Jd6qPTALukYvWupkuvI+cPNpIm2RudU010zIOc7eTUIygPLIfAVp6xt+HIlTyBj0uNlz07nEcht4c63i2oATCVo3T+E8BkwJ/wI0QMYi0l4CjI2/MdXXvOV8K0oiiuO/LoXTl8fi7PFfBj/pNCacJ3t2R+lg2nmHnLgKDOZMgIaZuN/TVg2mTEdOFF89N3DSbqpp8M0c/LAfTJAxuDi4mVC8xJy8dGMwKXv4fd9GgDKCB4qO4vG5m8/RA0ijXngUfR4gvb4+Pk4dhHPamkGrAW2xG0e/fJ9OZ7zTpTgblkbvUMCOcZ2Lz6l38RhNwydebIOqOzE+DB+A4xVVJbh8fpNcQikpLwJ1UkI9h29ZbAiFAEFwrPzRmdQKtny7prvjJT40JuRvvv88pqnZohhxlfc+/EfUZLci0bzR4tQQuLoYxouod5KwVqHBu3NeQ9BYAUy0CsS3F1clH6Zf6t03KbCy0VZwYAepPnAGbnSyzc4WH+2LtbYP1U2tvRM5j+yBUh0+vQL1o25Xxvv/6TgseW+SBo4N/cQzFgfIiGyjoEFMhtyoQcFSUtQ9AKO7xs5h9HUV2/Lx4hipvMZvf1cfSqjF+S/sIOJbJ3vySD4s9mCNOhZUHFlUvrK6MRCm62RWvW+z3Y3L9LHy6rkVfd5AbgWbVcPN5vtS4XQkfMizmcV2dojMLJssf7R6woRAE0WAUJirYNhHP2bbfDpdX8VJQwjK9wmwsRIEtyOHKr5D51rUEyiKG+Dp6sdkvvDQA0ksHr8QhzSZxFeufCTrDWxwy0VOm1sC55LHnxUeiiB1/IcSs56hHAcKGQNCXs5CrxJuvSj051CdU/WcHSmaPJoyDmDdX3wPsjDzduVEEODiiMOVKFjgOqeE72Jtop3xyKrEtgbsjQCw+/3UgqMQAPun6nk5AI4bPHvqZrjnb/yzarr7/eHvGDrXmitPnfMERa4F4EX4NsaaoJn3kQbx4cp7kurcFVj41QkcdU7VBNBpDoo3sdY7IAAP7/i4havUK8L71B61e4u2AG+Q6Q3pKWTxmknAHDVq1atWrWJgVpTvxICbTZpQADuhacnTabYti2LYti2LYti2LYogACvEgDbBPD7dshQtAvpfjs/9+nh0Vq/W4GK2teeo+Rs31UzFE5X2+8IHa2C+FGOp/zJ5qFZLXtAgzyD7ot/W5hfLyy9bVFcAAAAApq266sk9wnUfUOYNYX57+hU5/DJz03UNHTLAfOiWrerW6kvvdZuE/GD/frhHWEu3IiujLbt8iuAAAADL4sIYEVuj3t4oXShqNw3cxqVcJuKHd5Kc/tp8OpTYj/EjKjpdZbc9CLVzLfgWmzhpu7/HpWAQAAAGQm2j1Q4kcZsswPLOlKhdpi2fq6v86ghH9Au2QBykf7sg7ngzlgOmpFfQ77Dgkep9P/cT4rVIxYQ/sN32qvtfZ1KJz2vkPXhxaCPlraMfQ1JJYXaTrGzu17gAAJOKo/wbGqqFOTd8NPJffb2Qo/US8twfX0PIoKfm9CO4iJkKXOrcO6XhKobEMCuMZ6EmGzNtOYjb4TQKcTTbjqTX66XpEpR04i2laiNqkF4DDQrQzeAW0Njs32hFatKeBZyqmMEQpzW9palzAZlsObgANZoedAa52BaMrqtMUhr1CGQFmuhQoDekr9CRWqZolDNpEtHTVXrxOiH8WLWhJXdfeJd7XP7qaTTDv6yI7S9kCxSnmeOSDcL4KVufv1GsRJRvz94+b1mL5FMAbMxi6s5OjCJjALJyaQgJ+VgfDuap5LThhb8dJbDm4ArD5N/d4p+icqcMO96wUWvEFE8LPMgj4ABIpl6nTnMMTKoHtVndPQCqPHTY4w2I0M7plazMNVv+5EJKIpsNJMVoK+7Lh7i5NEDxtXtiXYswqf4mbiFSqR8KiwaVDYkMUkwodLUbDSHyG0sBhpvKHQKhLiCARa9iGhRx0vwlSI/W3w6WY147UpQyPcoiV0EIhlaPguKsUL4ai/ilFKFIFklOrYXVwTmoLKC53CSTUBWj8PjOj99vvrUhB9bfnrAtAWIjrk7gg7gx9Ia+WGMHZeEz8maJMAAC+Wvh7UJahjIfWNdI5BAL/Egl1O17hA7gnGOHHKB8DyDurYPiaY7QFAx+0HV9QQjN8xEimq5ju7hukBb1PbmyOxd8N/YGhrRPGvaNF04+9tHT1dHv11ICOEurIDq7H/0+Wkea28ZZQz8Ko6iKO5q23WjGfHq1XvIJL7bZX3dJuhPtSr0bHFsdQF69y/XlZbTpUmDagbC1h/NnzzArzXA/1V4gpoZL902wrTgvzyPS66nj0B1qandBYk9OSWBskWXB6VZMLi0yzc3SMuyV6ToM5qXBUkUwIAAHsHEeTV3loRACyoUvnQ/GmS/pBCPq2ADTiJCSgEXFTndRsgXnSO73fG/VKmlC+TWWxUoUUjBw0bdDCcLBG5cpPow5hFr+EtbImS12EYUJ6u3IWk5kIOTG61uWSQG/BvoCUISq12Sg8FwESZw3D5XouSxbi9Y7/08WYH4g+682fRc76NVSqoNS72LBSLsGJWIP4beySnQEBQXPXX1PlnUEm3+gyrwWIq/tm4LFWUKjGpMYMi0W53REogT2fpCedMsfU3TfyC2XVjhUfOv/7E0AADbIQDTGM/YywBBppwS3FDhNWKh/r/oBJaajSa3RSyZqclOQ6ViEXVXcPOhe814b/M/rodcBrNLrlmpU0HZzdO5v072SWkdrF8yMU4oPOlBQWOp1V1OFtLnN87/WJ27tlVLaARm7EjwM4pVEwDuwJRZA5j+IxX8mDysBVx9DfgGNeWQSNwKripaOcGT18DWz7u1M7DdZTpepMAEYAAYmuSfcDIUarZJ6o5OwQWjTxJ0aArtfPu97USb+WFvFTDB/+z7fgnEG1Megp8YHtaSVbzu03gK95jPIRgV4MXgBH/H7bMHFZligxeiCTP/zcIR6v+NfG7k1nOqAzugUqpQ0N7NR0aN+WFAhgWbncrAC8fUWHo5Wpfc6L62xUXyB0ZXjIx1iuVqgf+sj4YhPAZugCOxmhrvB5hsWj9qKxdV4Nh5/Ft3l21AgjyKq1wSfixJL91890A9Zy0M5aZI+GfGMwNR1joSMMim3XAA3iSevi0DlaKSGOWAuh2W6Yd73GURYznRCcruBCe1rpwKNZCkTDwsR/z/zP1a8eOic/Mvm9PokAbxtefU3kRqgnbrn9vTv/04wQFqrqbWjMEAGyiT9EU3oJgwP8NFI3UTFxDmmZrnUfPiAfacfxg113QysZpDZMBgm6I0ajNo1wgJsZJ8ndykzOtzR33X0mDeok+ft/Vj+7Elq+0AH3un3MEEbnkUipQwdemJK4PJ07FY9XUnYd+gnbJj2+cA3tIApaYZta5GSa9a+SIO6dnDF0MC2/3oK8gpKrY4al8uKHvSTnQhlRGWrLiLyDpJ+ZuDBfz9ZmtkCFchgW0UuRayRSo8Dm4iv3SDNJypHEm2q57pqg3UH+NUSSf2DRwQ9AdVYnGvxxFPoX+CJGQ6a4LFUoDCJFesmSu+MJ6PlskDdm286GnxQYzF+/q6pqGpkzw2YrTWqIQ1/qfeFVOIi1aVH3qVFMINzEKQVoVq2oVhyCLydJUoYkgonbRai7Rru9cGkQNVjg4RVResipO07eBywlEGH+9RMQGQ5In//OICvndKTCUAeM9uNfABc+caBGGh1gF905j/ZiNjv4ffnsTxdf5fg7Qxu3q+COVqy00di5DhKycnbXfTUM79vvfFDIPTz2nCNM4Htg5EIbd/dXsJyu9INkOhoTot6rRDdRVkI92LrWKZiEimedaGucyWRysYqRhNLrHlgViWSAYaewfr5I4LNeZ3r11cNz/zdUQ8wrGP1R4sKdU+Vm7MfALn5gcBzJ8zYSBOgN9uocrkr8NJnpPOc1e7m+xaIKU/aI5RuUR/dKcnVtpgi2JKXWn6w+goNo+c/RlTFKdzVsEc0SeaVPk73jxk+FFQ74nfofZEP6bgJsXXLxfoHCYlaP87cU0P9FVK1GQ8P2kEaXT8LHgAiUg3vNt1viFH3y2HKPaOYlIRVfJatO8Dal7q1Bn0YRhfD4SqInAJnCvT+DsWr4UpJzHLMhL9hY6Bn4YwFSqjs3Sc1PJFGx8BrxrdiAHn7G/3QBSE1aIKa0Yt53dMymKGUhd5BT+NGJh2PMhgssZE1TW/Eo+dTq6L5nvD2u2Y4jR2AENkgkbdj01AiIUvOHqZffJyE0q/02o7WfYBUMppy93eMe+5kDnq6ObkX17dy8OIIpj/2ZFBa0rmgXQcqy+pIm+T4apE4f4DIzYnoWxDDk1kC1Mwa0lD6NSBv5dwCqZJsYPlwAwvrbhn65i+RCIS7nYuaAU4pXqGFQt5JSkYJIgwgFZ2E718TKi3x9agDzJBGDWQfHNKP5Ukl+j3dHK9xz3s2yIo1nfr7bRtcBWecFzxGqjOHgk7c7GGshcBrbqKG6wwMmRpPbnROhRzeQm11i4MM8XMl84C7s0UtAOWoNfBcP3o7jgeClW38ezNabwXC+DyQ3RFYx3qA8r5zduWLcOJiJ2tBrBsEalR2I7796yRKJfddmhsD7mzHdwT/tCK/cnuN4wW3MFSuE4ucY8dOcTMd4DWNJsNEXirEq4IBbNYzEls5+F3uiIWc07eNj0xKUcqiDM/E5RZGFLEYxGX5qTscdee48D4zuqgLrCtLzVf1AG8X/VFspCEH5Yr3U/oDQBTh0+M+bxD9OvU9XDTrHVsuVZMc7CdOjD22fLXWBMwQewpbu+bEXFpzWmqur/tkWJ3yb1oT4jbetL/ajCNX4BzXIWGW0sGm+CESHzX98rcZe5kGtGHt9dVz+f7PR5VQhFIU2DcoHmoxfhSKhsCbHJDqPVGfPWZ2i4D2htiGD0mHx2oYF8uR8uyhuOLeGWAXcJ/NgFC4tbGHgAPo8uRgrNRkw8puC8X7rjjjp2/eX5CyMydrmss7PDEDQLhy3yjwgPyuFDXoXol+LDPrXadZPDuJuH/RAL5iw+s0UpXFydZT50TkwfKE4U5gVQu9I+9d3AnZ0LpAwX1IMbuoXWHCGFyGKQdvvvtAn5rug+TzUkV22c2KXGwbXVBQZvbJyNOLl3TdsfyfU3hIo8Vac7Fu2UuV2RaSuRLgmK1eMRKss6lboo2xZVB2lEaf3gEeVBnzSh+aOJl9PLPKfBBlm7htw1j2QVwTGdexgRouCFSoF/QT8IpkCvRiiCcJkyLO+c42EoPYiIKHKgx4D5yay2Peer4JbXgkbMHW0HX4DMyj91jv2ab44VRMlO+8xyEio+OlZZ2jyeaarAgQp+dRRd23G+jXJi7UXqJKIJ4rxxPeP0tOX83lBodl3h2WCLVvt7SAD4ojOEI8ajkF/vti+1cLwxf4RNLjKkMUiu+Qx3701gQr9ARmE4uREKlZnZg/f4nMtq7UUwIEjcNHxKgazIC8ZjAUAMzuI+u+nFV3uKynsR388OiXQwibP55Ew6rTYsfydHScudobnKMsoSFJPyhk8bvUW2mtCnAjFKVQ8/PEZqtdZ1DYgFpbXZKcLOyRyGS0Qi8nzTB/a1uM/DLFKd29Pqkxf0k5CTlwuUjLcgmB6Voc9SJljGz1t7PZIe5VAPraokk4I8w3EcMkXNb2kS4GfZ08O+Cn/vRKsqki78BiM8ClkEUoRh8qdberuC9WbQIAJmlecc15V0+oM7wZ8rTZbPTmlyiNCvL2wld3y3OF+7MfU9OdwjapY7lkfKhG4j+UYpSIDqe0X/zGch85Oi/UHtIvJa42aqO1LkdLZ6ch1tqK8Mw+eoFfIxjmZX5+wPzrUb/zX69oYaN7+ZTBU45jmYNEN0IYq7Z2/sNUR20Ajb5j7hgBZhU5shGMW5PIrVIIPebEGYAoN7xqXdIbvDkhbgztxq9T4qbb2SmpP1PnlRoLQZKUAjW5ZlB2PKxwMOvBmsJPP+4RERckvooxovpP3mVwmgcaRr+kUXnNWfc8tGtwBm7f4eIX969RkahUGkRQOV1/dugjDkI0X3uhYAecIGOcGbKtaYw4DwVQ2Xg6/sms4D8bk8ehLEWx4hBSCca8oa3dlGGMd/HGZcbhDzY5ntW3Qt85zP1I0WMD7QAciF8hKVIvK+ZY0ELnQvZnGhXchRR1o21fcPixA5DGnXBC1WstxPgoxt4mGDp0igYZi3PDESv3Xire/LrtN21MffBIhoOjFnnzm4JkzLhg48InrIicVjTTxZvJ7xxer0m8Q0mjEiHBYSWaY6TiNLm+1NZp5OM0L+gSLrQrMdrRdmgZPKsimKzwuZfQ8MGjs0tnGxG45bRzZt4GrJBLSm09yvAbyBmavz6S06rhD9QBS7GF/4I8i9gw6HvUX5yu+cEFcPvgHFKYRKZSOx5gHCYHJa2KkpYxhaUlAkX0Lkzyi5xqzDUXFFQBf0XDJm/3rROLeGRNCmQ+9xELmbh+dNsrYNMtC40ngL6f69eQ7w5+5Efx1O8fKD5Q+s9NWz92d/hB9QyeZ/XVTeuj8nub/onydmRRw3wsGaOfy2S6s+v/x6iUl59Dh+Eaiv2pMv0+ErxVyO0gyx+R4Ao42myDWzBYTKUFprOwVt8/DlHhMHnJOAOwxIq2iTJislILLVXBMzIVLzRWSVUAG4nFXLisDWqCfNEFBwyQZpytZth9OQE0oil7aUGbHjNobsrTyHecG+Szw9TJ6VYVY7dHgvt3AN+nfTb0jNoxDdkw/04drQbGlmjxX/h7cyobwL3ddwG91M8hAp6MoALkOZlYV+63oxpZRw9dwaU7qLWzdgMOOpZ0bTi4Nw4YMHq0mUxR21jFD1z7dRnmRNUnStIOQ90t0efzMCRBXwPmF7T4aPEwyzCTzVpbT1f/c8J9Wt5jD0f+aw4RMP/wo7nn0i7vYzEw7jKlkcxYZq54KiNLCZrVjtpNb22ysUZR9dOX8EJe1wx9CO4nHt1VWHV1rKDCgXmBWBlwNHNNkEt2CNXFBTQjkebp1E2VW5KLqmnGqeDtdJ6dmN5yKTvoSZ3chjgWrztwGHS0CFz7gZhy1xC8i5sBBLuuR19swF4wgtY0+AgpwNhryisHLQ6kn9O7DiobSevMgxggosO6sIOw151rVirPBqUtgOXL+cjYeLCcJleBMUWNsLI9D+7cu8YHlxCEpJ0xNHz+hJ22PDR04Xmq1u9g0nxYBuuJDEG8N1iRV7DZHYEdg9XZQvuHeJSFLsap2WOa4SREGTjcBLQTswFQ+HKEkHPVJWx/5LW3f/K8y7ic7wZphxX4we3sM6Tbtjqi2YiAUVlfFs23pAvUbsfzSpP/WRheMnJY/9/A5tcDR+jdFSrPMLcXnl8FeHchVCQDFDOAkz7dOWHSRcA1w1fY1wpyZuo7960iBqYRLmVZeIJfNrLPC7YMpovGZJUMoHE/rLMLFIk7FaO2R0WPGg95SDGNziS781pCvYTAWzQq38wk+sI5KTMA/XEXvGVKV54OikgukPpuepbnyy2NQD/rz1F0AGWx9XG1J8hxe6eZ7gw/QJm+BqvCxxl0ukrfKtrkxWo4W//qUrxRYdpX0DQ7O5e2WkD2a3xy38PJDCLWEGnY53EWCwYU5ovyPewpY1yty7K7YXAcf5htRuWjdyIGaDvkEoHgGd2FDkHt8dqOQZoOgZJ8z77888mVQgUV5D3YwTOtQu05xkH9QCfh8NP/H+P45QUyA8pjh7HNXyc5Q5xhR1a37pg8HDRTdZhafOtSeOanD9dTXKhZ5xVBCiU1lxADjNpCYbyVvGiNcwKIrKN5vKsI+QKurQx7G6aQy8QAA==" alt="White 3D-printed Benchy boat with visible layer lines, cabin, chimney and porthole" />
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
