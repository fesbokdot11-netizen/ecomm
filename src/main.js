import { createClient } from '@supabase/supabase-js';
import { Modal } from 'bootstrap';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './style.css';

const config = {
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_ANON_KEY,
};
const supabase = config.url && config.key ? createClient(config.url, config.key) : null;
const money = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount ?? 0);
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const categories = ['All finds', 'Home', 'Accessories', 'Wellness', 'Food'];
const productImageBucket = 'product-images';
const productImageTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const maxProductImageSize = 5 * 1024 * 1024;
const adminSections = [
  { id: 'sellers', label: 'Seller applications' },
  { id: 'products', label: 'All products' },
  { id: 'orders', label: 'All orders' },
  { id: 'accounts', label: 'Marketplace accounts' },
];
const demoProducts = [
  { id: 'p1', name: 'Sunday Ceramic Mug', category: 'Home', price: 28, stock: 12, pre_order: false, description: 'Hand-thrown stoneware for slow mornings.', seller_name: 'Studio Sunday', image_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p2', name: 'Everyday Market Tote', category: 'Accessories', price: 34, stock: 8, pre_order: false, description: 'A sturdy, roomy carryall made from recycled cotton.', seller_name: 'Common Thread', image_url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p3', name: 'Wildflower Candle', category: 'Wellness', price: 22, stock: 0, pre_order: true, description: 'Small-batch soy wax with notes of garden blooms.', seller_name: 'Soft Light Co.', image_url: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p4', name: 'Sunday Pantry Granola', category: 'Food', price: 16, stock: 24, pre_order: false, description: 'Toasted oats, maple, and a little sea salt.', seller_name: 'Sunday Pantry', image_url: 'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p5', name: 'Linen Table Runner', category: 'Home', price: 48, stock: 6, pre_order: false, description: 'Soft, naturally textured linen for everyday tables.', seller_name: 'Field & Form', image_url: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p6', name: 'Pebble Catchall Dish', category: 'Home', price: 19, stock: 15, pre_order: false, description: 'A little home for rings, keys, and small treasures.', seller_name: 'Studio Sunday', image_url: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p7', name: 'Botanical Hand Balm', category: 'Wellness', price: 14, stock: 18, pre_order: false, description: 'A pocket-sized blend of shea butter and calendula.', seller_name: 'Kindred Botanics', image_url: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85', active: true },
  { id: 'p8', name: 'Weekend Picnic Set', category: 'Accessories', price: 64, stock: 0, pre_order: true, description: 'Made-to-order essentials for long afternoons outside.', seller_name: 'Common Thread', image_url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85', active: true },
];
const readDemo = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(`marketday:${key}`)) ?? fallback; }
  catch { return fallback; }
};
const saveDemo = (key, value) => localStorage.setItem(`marketday:${key}`, JSON.stringify(value));
const state = {
  products: [],
  profile: null,
  session: null,
  orders: [],
  profiles: [],
  cart: readDemo('cart', {}),
  category: 'All finds',
  query: '',
  view: 'shop',
  busy: false,
};

function seedDemo() {
  if (!localStorage.getItem('marketday:products')) saveDemo('products', demoProducts);
  if (!localStorage.getItem('marketday:profiles')) {
    saveDemo('profiles', [
      { id: 'demo-seller', display_name: 'Studio Sunday', email: 'seller@marketday.demo', role: 'seller', seller_status: 'approved' },
      { id: 'demo-pending', display_name: 'New Maker', email: 'maker@marketday.demo', role: 'seller', seller_status: 'pending' },
      { id: 'demo-admin', display_name: 'Marketday Admin', email: 'admin@marketday.demo', role: 'admin', seller_status: 'approved' },
    ]);
  }
  if (!localStorage.getItem('marketday:orders')) saveDemo('orders', []);
}

function notice(message, type = 'success') {
  const host = document.querySelector('#toast-host');
  if (!host) return;
  const toast = document.createElement('div');
  toast.className = `app-toast ${type === 'error' ? 'toast-error' : ''}`;
  toast.textContent = message;
  host.append(toast);
  window.setTimeout(() => toast.remove(), 3400);
}

window.addEventListener('popstate', () => {
  if (state.profile?.role !== 'admin') return;
  const section = window.location.hash.match(/^#admin\/(sellers|products|orders|accounts)$/)?.[1];
  state.view = section ? `admin-${section}` : window.location.hash === '#admin' ? 'admin-sellers' : 'shop';
  render();
});

function openModal(title, body, footer = '') {
  document.querySelector('#modal-root').innerHTML = `
    <div class="modal fade" id="app-modal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
        <div class="modal-header"><h2 class="modal-title fs-5">${title}</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
        <div class="modal-body">${body}</div>${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div></div>
    </div>`;
  const modalElement = document.querySelector('#app-modal');
  const modal = new Modal(modalElement);
  modal.show();
  modalElement.addEventListener('hidden.bs.modal', () => modalElement.remove(), { once: true });
  return modal;
}

function setDemoUser(profile) {
  state.profile = profile;
  state.session = profile ? { user: { id: profile.id, email: profile.email } } : null;
  localStorage.setItem('marketday:session', JSON.stringify(profile));
}

async function loadData() {
  if (!supabase) {
    seedDemo();
    state.products = readDemo('products', demoProducts);
    state.profiles = readDemo('profiles', []);
    state.orders = readDemo('orders', []);
    const savedUser = readDemo('session', null);
    state.profile = savedUser;
    state.session = savedUser ? { user: { id: savedUser.id, email: savedUser.email } } : null;
    return;
  }
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  state.session = session;
  if (session) {
    const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
    if (error) throw error;
    state.profile = profile;
  }
  const { data: products, error: productError } = await supabase.from('products').select('*').eq('active', true).order('created_at', { ascending: false });
  if (productError) throw productError;
  const { data: sellers, error: sellerError } = await supabase.from('seller_directory').select('id, display_name');
  if (sellerError) throw sellerError;
  const sellerNames = new Map(sellers.map((seller) => [seller.id, seller.display_name]));
  state.products = products.map((product) => ({ ...product, seller_name: sellerNames.get(product.seller_id) || 'Independent shop' }));
  if (state.profile?.role === 'customer') await loadCart();
  else state.cart = {};
  if (state.profile?.role === 'admin') {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    state.profiles = data;
  }
  if (state.profile) await loadOrders();
}

async function loadCart() {
  const { data, error } = await supabase.from('cart_items').select('product_id, quantity').eq('user_id', state.profile.id);
  if (error) throw error;
  const cart = Object.fromEntries((data || []).map((item) => [item.product_id, item.quantity]));
  const localCart = readDemo('cart', {});
  const pendingItems = Object.entries(localCart).map(([productId, quantity]) => ({
    user_id: state.profile.id,
    product_id: productId,
    quantity: Math.max(cart[productId] || 0, quantity),
  }));
  if (pendingItems.length) {
    const { error: saveError } = await supabase.from('cart_items').upsert(pendingItems, { onConflict: 'user_id,product_id' });
    if (saveError) throw saveError;
    for (const item of pendingItems) cart[item.product_id] = item.quantity;
    localStorage.removeItem('marketday:cart');
  }
  state.cart = cart;
}

async function loadOrders() {
  if (!state.profile) return;
  if (!supabase) {
    state.orders = readDemo('orders', []);
    return;
  }
  const query = supabase.from('orders')
    .select('*, order_items(id, product_id, quantity, unit_price, products(name, seller_id))')
    .order('created_at', { ascending: false });
  if (state.profile.role === 'customer') query.eq('customer_id', state.profile.id);
  const { data, error } = await query;
  if (error) throw error;
  state.orders = data || [];
}

function render() {
  const profile = state.profile;
  const cartCount = Object.values(state.cart).reduce((sum, quantity) => sum + quantity, 0);
  document.querySelector('#app').innerHTML = `
    <div id="toast-host" aria-live="polite"></div><div id="modal-root"></div>
    <header class="site-header">
      <a class="brand" href="#" data-action="home" aria-label="Marketday home"><span class="brand-mark">m</span>marketday<span class="brand-period">.</span></a>
      <nav class="main-nav" aria-label="Main navigation">
        <a href="#shop" data-action="home" class="${state.view === 'shop' ? 'active' : ''}">Shop</a>
        ${profile?.role === 'customer' ? `<a href="#orders" data-action="orders-view" class="${state.view === 'orders' ? 'active' : ''}">My orders</a>` : ''}
        ${profile?.role === 'seller' ? `<a href="#seller" data-action="dashboard" class="${state.view === 'dashboard' ? 'active' : ''}">My shop</a><a href="#seller-orders" data-action="seller-orders" class="${state.view === 'seller-orders' ? 'active' : ''}">Orders</a>` : ''}
        ${profile?.role === 'admin' ? `<a href="#admin" data-action="dashboard" class="${state.view === 'dashboard' || state.view.startsWith('admin-') ? 'active' : ''}">Admin</a>` : ''}
      </nav>
      <div class="header-actions">
        ${profile?.role !== 'seller' ? `<button class="icon-button cart-button" data-action="cart" aria-label="Open shopping bag">Bag <span class="cart-count">${cartCount}</span></button>` : ''}
        ${profile
          ? `<button class="account-button" data-action="account"><span class="avatar">${escapeHtml((profile.display_name || profile.email || 'U').charAt(0).toUpperCase())}</span><span class="account-name">${escapeHtml(profile.display_name || profile.email)}</span></button><button class="text-button" data-action="signout">Sign out</button>`
          : `<button class="text-button login-button" data-action="auth">Log in</button><button class="button button-dark header-join" data-action="auth" data-mode="signup">Join us</button>`}
      </div>
    </header>
    ${!supabase ? '<div class="demo-banner"><span></span> Preview mode — connect Supabase to enable live accounts and orders <button data-action="demo-account">Try a demo account</button></div>' : ''}
    <main>${renderCurrentView()}</main>
    <footer class="site-footer"><a class="brand" href="#" data-action="home"><span class="brand-mark">m</span>marketday<span class="brand-period">.</span></a><span>Good things, found here.</span><span>Made for little shops & big ideas.</span></footer>`;
  bindEvents();
}

function renderCurrentView() {
  if (state.view === 'dashboard' || state.view.startsWith('admin-')) return renderDashboard();
  if (state.view === 'seller-orders' && state.profile?.role === 'seller') return renderSellerOrders();
  if (state.view === 'orders' && state.profile?.role === 'customer') return renderOrders();
  return renderShop();
}

function renderShop() {
  const visible = state.products.filter((product) => {
    const matchesCategory = state.category === 'All finds' || product.category === state.category;
    const text = `${product.name} ${product.description} ${product.seller_name}`.toLowerCase();
    return product.active !== false && matchesCategory && text.includes(state.query.toLowerCase());
  });
  return `
    <section class="hero">
      <div class="hero-copy"><p class="eyebrow"><span class="eyebrow-line"></span> A marketplace for independent makers</p>
        <h1>Find your next<br /><em>favorite thing.</em></h1>
        <p class="hero-description">Thoughtful goods from the small shops and creative people making the everyday feel special.</p>
        <a class="button button-dark hero-cta" href="#discover" data-action="discover">Explore the finds <span aria-hidden="true">↗</span></a>
      </div>
      <div class="hero-art" role="img" aria-label="A curated collection of home and lifestyle goods">
        <div class="hero-sun"></div><div class="hero-note">little things,<br />made with care</div>
        <img src="https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1200&q=90" alt="Sunlit shelf with thoughtfully made home goods" />
        <div class="hero-sticker"><span>GOOD<br />FINDS</span><span class="sticker-star">✳</span></div>
      </div>
      <div class="hero-index"><span>01</span><span class="index-rule"></span><span>MADE TO BE FOUND</span></div>
    </section>
    <section class="shop-section" id="discover">
      <div class="section-heading"><div><p class="eyebrow"><span class="eyebrow-line"></span> THE GOOD STUFF</p><h2>Small shops. <em>Big heart.</em></h2></div>
        <label class="search-box"><span aria-hidden="true">⌕</span><input id="product-search" type="search" value="${escapeHtml(state.query)}" placeholder="Find something lovely" aria-label="Search products" /></label>
      </div>
      <div class="category-row" aria-label="Filter products by category">${categories.map((category) => `<button class="category-chip ${state.category === category ? 'selected' : ''}" data-action="category" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}<span class="results-count">${visible.length} FINDS</span></div>
      <div class="product-grid">${visible.length ? visible.map(renderProduct).join('') : '<div class="empty-state"><span>✳</span><h3>No finds just yet</h3><p>Try another search or category.</p></div>'}</div>
      <div class="seller-banner"><div class="seller-banner-icon">✳</div><div><p class="eyebrow">YOUR LITTLE SHOP, OUT IN THE WORLD</p><h2>Have something <em>good?</em></h2><p>Set up your shop and share your work with people who are looking for it.</p></div><button class="button button-outline" data-action="sell">Open a shop <span>↗</span></button></div>
    </section>`;
}

function renderProduct(product) {
  const soldOut = Number(product.stock) < 1;
  const canPreorder = product.pre_order;
  const canAddToBag = state.profile?.role !== 'seller';
  return `<article class="product-card">
    <div class="product-image-wrap"><img class="product-image" src="${escapeHtml(product.image_url || 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80')}" alt="${escapeHtml(product.name)}" loading="lazy" />
      <span class="product-label">${soldOut && canPreorder ? 'MADE TO ORDER' : soldOut ? 'SOLD OUT' : escapeHtml(product.category || 'A GOOD FIND')}</span>
      ${canAddToBag && (!soldOut || canPreorder) ? `<button class="quick-add" data-action="add-cart" data-id="${escapeHtml(product.id)}" aria-label="Add ${escapeHtml(product.name)} to bag">+</button>` : ''}
    </div>
    <div class="product-info"><div><h3>${escapeHtml(product.name)}</h3><p class="product-maker">by ${escapeHtml(product.seller_name || 'Independent maker')}</p></div><span class="product-price">${money(product.price)}</span></div>
    ${soldOut && canPreorder ? '<p class="stock-note">Available to pre-order</p>' : ''}
  </article>`;
}

function renderOrders() {
  const orders = state.orders || [];
  return `<section class="dashboard-wrap"><div class="dashboard-heading"><div><p class="eyebrow"><span class="eyebrow-line"></span> YOUR MARKETDAY</p><h1>Your <em>orders.</em></h1><p>Every good find, all in one place.</p></div><button class="button button-outline" data-action="home">Back to shop</button></div>
    ${orders.length ? `<div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>ORDER</th><th>PLACED</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th></tr></thead><tbody>${orders.map((order) => `<tr><td>#${escapeHtml(String(order.id).slice(0, 8).toUpperCase())}</td><td>${formatDate(order.created_at)}</td><td>${order.order_items?.map((item) => `${escapeHtml(item.products?.name || 'Product')} × ${item.quantity}`).join(', ') || 'Order items'}</td><td>${money(order.total)}</td><td><span class="status-pill status-${escapeHtml(order.status)}">${escapeHtml(order.status)}</span>${order.is_preorder ? '<span class="preorder-tag">PRE-ORDER</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state"><span>✳</span><h3>No orders to track yet</h3><p>Your next favorite thing is waiting.</p><button class="button button-dark" data-action="home">Explore the shop</button></div>'}
  </section>`;
}

function renderDashboard() {
  if (state.profile?.role === 'admin') return renderAdmin();
  if (state.profile?.role === 'seller') return renderSeller();
  return '<section class="dashboard-wrap"><div class="empty-state"><h3>Seller account required</h3><p>Apply to open a shop, or browse the marketplace.</p><button class="button button-dark" data-action="sell">Apply to sell</button></div></section>';
}

function renderSeller() {
  const seller = state.profile;
  if (seller.seller_status !== 'approved') return `<section class="dashboard-wrap"><div class="dashboard-heading"><div><p class="eyebrow">SELLER APPLICATION</p><h1>Your shop is <em>${escapeHtml(seller.seller_status || 'pending')}.</em></h1><p>${seller.seller_status === 'rejected' ? 'Your application was not approved. Contact the marketplace team if you have questions.' : 'Thanks for applying! An admin needs to approve your seller account before you can list products.'}</p></div><span class="status-pill status-${escapeHtml(seller.seller_status || 'pending')}">${escapeHtml(seller.seller_status || 'pending')}</span></div></section>`;
  const products = state.products.filter((product) => product.seller_id === seller.id || product.seller_id === 'demo-seller' && !supabase);
  return `<section class="dashboard-wrap"><div class="dashboard-heading"><div><p class="eyebrow"><span class="eyebrow-line"></span> SELLER STUDIO</p><h1>Your <em>little shop.</em></h1><p>Add products, keep an eye on stock, and manage your listings.</p></div><button class="button button-dark" data-action="product-form">＋ Add a product</button></div>
    <div class="metric-row"><div class="metric-card"><span>LISTED PRODUCTS</span><strong>${products.length}</strong></div><div class="metric-card"><span>ORDERS TO FULFILL</span><strong>${state.orders.filter((order) => order.status === 'pending' || order.status === 'confirmed').length}</strong></div><div class="metric-card"><span>SHOP STATUS</span><strong class="metric-status">Open <span>●</span></strong></div></div>
    <h2 class="subheading">Your listings <span>${products.length} PRODUCTS</span></h2>
    ${products.length ? `<div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>PRODUCT</th><th>PRICE</th><th>STOCK</th><th>TYPE</th><th>ACTIONS</th></tr></thead><tbody>${products.map((product) => `<tr><td><div class="table-product"><img src="${escapeHtml(product.image_url || '')}" alt="" /><span>${escapeHtml(product.name)}</span></div></td><td>${money(product.price)}</td><td>${product.stock}</td><td>${product.pre_order ? 'Pre-order' : 'In stock'}</td><td><button class="table-action" data-action="edit-product" data-id="${escapeHtml(product.id)}">Edit</button><button class="table-action danger" data-action="delete-product" data-id="${escapeHtml(product.id)}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state compact-empty"><p>Your first listing is one click away.</p></div>'}
  </section>`;
}

function renderSellerOrders() {
  const orders = state.orders.filter((order) => order.order_items?.some((item) => item.products?.seller_id === state.profile.id) || !supabase && order.order_items?.some((item) => item.products?.seller_id === 'demo-seller'));
  return `<section class="dashboard-wrap"><div class="dashboard-heading"><div><p class="eyebrow"><span class="eyebrow-line"></span> SELLER STUDIO</p><h1>Your <em>orders.</em></h1><p>Track and fulfill orders for your shop.</p></div></div>
    ${orders.length ? `<h2 class="subheading">Orders to fulfill <span>${orders.length} ORDERS</span></h2><div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>ORDER</th><th>PLACED</th><th>ITEMS</th><th>STATUS</th><th>UPDATE</th></tr></thead><tbody>${orders.map((order) => `<tr><td>#${String(order.id).slice(0, 8).toUpperCase()}</td><td>${formatDate(order.created_at)}</td><td>${order.order_items.map((item) => `${escapeHtml(item.products?.name || 'Product')} × ${item.quantity}`).join(', ')}</td><td><span class="status-pill status-${escapeHtml(order.status)}">${escapeHtml(order.status)}</span></td><td><select class="form-select form-select-sm status-select" data-action="order-status" data-id="${escapeHtml(order.id)}"><option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option><option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Confirmed</option><option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option><option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Completed</option></select></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state compact-empty"><p>New customer orders for your shop will appear here.</p></div>'}
  </section>`;
}

function renderAdmin() {
  const section = state.view.startsWith('admin-') ? state.view.slice('admin-'.length) : 'sellers';
  const pending = state.profiles.filter((profile) => profile.role === 'seller' && profile.seller_status === 'pending');
  const page = {
    sellers: renderAdminApplications(pending),
    products: renderAdminProducts(),
    orders: renderAdminOrders(),
    accounts: renderAdminAccounts(),
  }[section] || renderAdminApplications(pending);
  return `<section class="dashboard-wrap"><div class="dashboard-heading"><div><p class="eyebrow"><span class="eyebrow-line"></span> MARKETPLACE CONTROL</p><h1>Admin <em>studio.</em></h1><p>Manage seller applications, products, orders, and accounts.</p></div><span class="admin-badge">ADMINISTRATOR</span></div>
    <nav class="admin-section-nav" aria-label="Admin pages">${adminSections.map(({ id, label }) => `<a href="#admin/${id}" data-action="admin-view" data-view="${id}" class="${section === id ? 'active' : ''}" ${section === id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    ${page}
  </section>`;
}

function renderAdminApplications(pending) {
  return `<h2 class="subheading">Seller applications <span>${pending.length} WAITING FOR REVIEW</span></h2>
    ${pending.length ? `<div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>SELLER</th><th>EMAIL</th><th>APPLIED</th><th>DECISION</th></tr></thead><tbody>${pending.map((profile) => `<tr><td>${escapeHtml(profile.display_name)}</td><td>${escapeHtml(profile.email || '—')}</td><td>${formatDate(profile.created_at)}</td><td><button class="table-action approve" data-action="seller-review" data-id="${escapeHtml(profile.id)}" data-status="approved">Approve</button><button class="table-action danger" data-action="seller-review" data-id="${escapeHtml(profile.id)}" data-status="rejected">Decline</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state compact-empty"><p>All caught up — no applications to review.</p></div>'}`;
}

function renderAdminProducts() {
  return `<h2 class="subheading">All products <span>${state.products.length} LISTINGS <button class="table-action" data-action="product-form">＋ Add product</button></span></h2>
    <div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>PRODUCT</th><th>SELLER</th><th>PRICE</th><th>STOCK</th><th>ACTIONS</th></tr></thead><tbody>${state.products.map((product) => `<tr><td><div class="table-product"><img src="${escapeHtml(product.image_url || '')}" alt="" /><span>${escapeHtml(product.name)}</span></div></td><td>${escapeHtml(product.seller_name || 'Seller')}</td><td>${money(product.price)}</td><td>${product.stock}</td><td><button class="table-action" data-action="edit-product" data-id="${escapeHtml(product.id)}">Edit</button><button class="table-action danger" data-action="delete-product" data-id="${escapeHtml(product.id)}">Remove</button></td></tr>`).join('')}</tbody></table></div>`;
}

function renderAdminOrders() {
  return `<h2 class="subheading">All orders <span>${state.orders.length} ORDERS</span></h2>${state.orders.length ? `<div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>ORDER</th><th>PLACED</th><th>TOTAL</th><th>STATUS</th><th>UPDATE</th></tr></thead><tbody>${state.orders.map((order) => `<tr><td>#${String(order.id).slice(0, 8).toUpperCase()}</td><td>${formatDate(order.created_at)}</td><td>${money(order.total)}</td><td><span class="status-pill status-${escapeHtml(order.status)}">${escapeHtml(order.status)}</span></td><td><select class="form-select form-select-sm status-select" data-action="order-status" data-id="${escapeHtml(order.id)}"><option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option><option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Confirmed</option><option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option><option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Completed</option><option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Cancelled</option></select></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state compact-empty"><p>Orders will appear here when customers check out.</p></div>'}`;
}

function renderAdminAccounts() {
  return `<h2 class="subheading">Marketplace accounts <span>${state.profiles.length} ACCOUNTS</span></h2><div class="table-responsive"><table class="table dashboard-table"><thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>SELLER STATUS</th><th>CHANGE ROLE</th></tr></thead><tbody>${state.profiles.map((profile) => `<tr><td>${escapeHtml(profile.display_name || '—')}</td><td>${escapeHtml(profile.email || '—')}</td><td>${escapeHtml(profile.role)}</td><td>${escapeHtml(profile.seller_status || '—')}</td><td><select class="form-select form-select-sm role-select" data-action="role-change" data-id="${escapeHtml(profile.id)}"><option value="customer" ${profile.role === 'customer' ? 'selected' : ''}>Customer</option><option value="seller" ${profile.role === 'seller' ? 'selected' : ''}>Seller</option><option value="admin" ${profile.role === 'admin' ? 'selected' : ''}>Admin</option></select></td></tr>`).join('')}</tbody></table></div>`;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function bindEvents() {
  document.querySelectorAll('[data-action]').forEach((element) => {
    element.addEventListener('click', (event) => {
      if (element.matches('select')) return;
      event.preventDefault();
      handleAction(element.dataset.action, element);
    });
  });
  document.querySelectorAll('select[data-action]').forEach((element) => {
    element.addEventListener('change', () => handleAction(element.dataset.action, element));
  });
  const search = document.querySelector('#product-search');
  if (search) search.addEventListener('input', () => {
    const position = search.selectionStart;
    state.query = search.value;
    render();
    const replacement = document.querySelector('#product-search');
    replacement.focus();
    replacement.setSelectionRange(position, position);
  });
}

async function handleAction(action, element) {
  try {
    if (action === 'home' || action === 'discover') { state.view = 'shop'; render(); if (action === 'discover') document.querySelector('#discover')?.scrollIntoView({ behavior: 'smooth' }); }
    if (action === 'category') { state.category = element.dataset.category; render(); document.querySelector('#discover')?.scrollIntoView({ behavior: 'smooth' }); }
    if (action === 'auth') showAuth(element.dataset.mode || 'login');
    if (action === 'sell') state.profile ? (state.profile.role === 'seller' ? (state.view = 'dashboard', render()) : notice('Sign up for a seller account to open a shop.', 'error')) : showAuth('signup', 'seller');
    if (action === 'dashboard') {
      state.view = state.profile?.role === 'admin' ? 'admin-sellers' : 'dashboard';
      if (state.profile?.role === 'admin') window.history.pushState(null, '', '#admin/sellers');
      render();
    }
    if (action === 'admin-view' && state.profile?.role === 'admin') {
      const section = adminSections.find(({ id }) => id === element.dataset.view);
      if (section) {
        state.view = `admin-${section.id}`;
        window.history.pushState(null, '', `#admin/${section.id}`);
        render();
      }
    }
    if (action === 'orders-view' && state.profile?.role === 'customer') { await loadOrders(); state.view = 'orders'; render(); }
    if (action === 'seller-orders' && state.profile?.role === 'seller') { await loadOrders(); state.view = 'seller-orders'; render(); }
    if (action === 'cart') showCart();
    if (action === 'add-cart') await addToCart(element.dataset.id);
    if (action === 'account') notice(`${state.profile.display_name || state.profile.email} · ${state.profile.role}`);
    if (action === 'signout') await signOut();
    if (action === 'demo-account') showDemoAccounts();
    if (action === 'product-form') showProductForm();
    if (action === 'edit-product') showProductForm(state.products.find((product) => String(product.id) === String(element.dataset.id)));
    if (action === 'delete-product') await deleteProduct(element.dataset.id);
    if (action === 'seller-review') await reviewSeller(element.dataset.id, element.dataset.status);
    if (action === 'order-status') await updateOrder(element.dataset.id, element.value);
    if (action === 'role-change') await changeRole(element.dataset.id, element.value);
    if (action === 'checkout') await checkout();
  } catch (error) {
    console.error(error);
    notice(error.message || 'Something went wrong. Please try again.', 'error');
  }
}

function showAuth(mode = 'login', role = 'customer') {
  const isSignup = mode === 'signup';
  const form = `<form id="auth-form" class="app-form">
    ${isSignup ? `<label>Your name<input name="display_name" required autocomplete="name" placeholder="Alex Morgan" /></label>` : ''}
    <label>Email address<input name="email" type="email" required autocomplete="email" placeholder="you@example.com" /></label>
    <label>Password<input name="password" type="password" required minlength="6" autocomplete="${isSignup ? 'new-password' : 'current-password'}" placeholder="At least 6 characters" /></label>
    ${isSignup ? `<label>I want to<select name="role"><option value="customer" ${role === 'customer' ? 'selected' : ''}>Shop as a customer</option><option value="seller" ${role === 'seller' ? 'selected' : ''}>Apply to sell</option></select></label>` : ''}
    <p class="form-message">${isSignup ? 'Seller accounts need admin approval before listing products.' : 'Welcome back to Marketday.'}</p>
    <button class="button button-dark form-submit" type="submit">${isSignup ? 'Create account' : 'Log in'} <span>↗</span></button>
    <p class="switch-auth">${isSignup ? 'Already have an account?' : 'New to Marketday?'} <button type="button" data-action="switch-auth" data-mode="${isSignup ? 'login' : 'signup'}">${isSignup ? 'Log in' : 'Join us'}</button></p>
  </form>`;
  const modal = openModal(isSignup ? 'Make yourself at home.' : 'Good to have you back.', form);
  document.querySelector('#auth-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const submit = event.currentTarget.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      if (supabase) {
        if (isSignup) {
          const { data: result, error } = await supabase.auth.signUp({ email: data.email, password: data.password, options: { data: { display_name: data.display_name, role: data.role } } });
          if (error) throw error;
          if (!result.session) {
            modal.hide();
            return notice(data.role === 'seller' ? 'Check your email to confirm your account. Your seller application will then be reviewed.' : 'Check your email to confirm your account.');
          }
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
          if (error) throw error;
        }
        await loadData();
      } else {
        const users = readDemo('users', []);
        if (isSignup) {
          if (users.some((user) => user.email === data.email)) throw new Error('An account with that email already exists.');
          const account = { id: `demo-${Date.now()}`, email: data.email, password: data.password, display_name: data.display_name, role: data.role, seller_status: data.role === 'seller' ? 'pending' : 'approved' };
          saveDemo('users', [...users, account]);
          const { password, ...profile } = account;
          setDemoUser(profile);
          if (data.role === 'seller') saveDemo('profiles', [...readDemo('profiles', []), profile]);
        } else {
          const account = users.find((user) => user.email === data.email && user.password === data.password);
          if (!account) throw new Error('Email or password is incorrect. Try a demo account to explore.');
          const { password, ...profile } = account;
          setDemoUser(profile);
        }
        await loadData();
      }
      modal.hide();
      state.view = 'shop';
      render();
      notice(isSignup && state.profile.role === 'seller' ? 'Application submitted! An admin will review your shop.' : 'You’re all set. Welcome to Marketday!');
    } catch (error) {
      submit.disabled = false;
      notice(error.message || 'Unable to save your account.', 'error');
    }
  });
  document.querySelector('[data-action="switch-auth"]')?.addEventListener('click', (event) => {
    const nextMode = event.currentTarget.dataset.mode;
    modal.hide();
    window.setTimeout(() => showAuth(nextMode), 180);
  });
}

function showDemoAccounts() {
  openModal('Take a look around.', `<p class="modal-intro">Choose a role to preview the marketplace. No password needed.</p>
    <div class="demo-account-list">
      <button data-demo-role="customer"><span class="demo-role-icon">♡</span><span><strong>Customer</strong><small>Browse, order & track purchases</small></span><span>↗</span></button>
      <button data-demo-role="seller"><span class="demo-role-icon">✳</span><span><strong>Seller</strong><small>Manage a shop & fulfill orders</small></span><span>↗</span></button>
      <button data-demo-role="admin"><span class="demo-role-icon">⌘</span><span><strong>Admin</strong><small>Review sellers & manage marketplace</small></span><span>↗</span></button>
    </div>`);
  document.querySelectorAll('[data-demo-role]').forEach((button) => button.addEventListener('click', () => {
    const role = button.dataset.demoRole;
    if (role === 'customer') setDemoUser({ id: 'demo-customer', display_name: 'Jamie Customer', email: 'customer@marketday.demo', role: 'customer', seller_status: 'approved' });
    else {
      const profile = readDemo('profiles', []).find((item) => item.role === role && (role !== 'seller' || item.seller_status === 'approved'));
      setDemoUser(profile);
    }
    state.view = role === 'customer' ? 'shop' : 'dashboard';
    document.querySelector('#app-modal')?.querySelector('.btn-close')?.click();
    render();
    notice(`Previewing as ${role}.`);
  }));
}

async function addToCart(id) {
  const product = state.products.find((item) => String(item.id) === String(id));
  if (!product) return;
  if (product.stock < 1 && !product.pre_order) return notice('This product is sold out.', 'error');
  const quantity = (state.cart[id] || 0) + 1;
  if (supabase && state.profile?.role === 'customer') {
    const { error } = await supabase.from('cart_items').upsert(
      { user_id: state.profile.id, product_id: id, quantity },
      { onConflict: 'user_id,product_id' },
    );
    if (error) throw error;
  } else saveDemo('cart', { ...state.cart, [id]: quantity });
  state.cart[id] = quantity;
  render();
  notice(`${product.name} added to your bag.`);
}

async function changeCartQuantity(id, delta) {
  const quantity = (state.cart[id] || 0) + delta;
  if (supabase && state.profile?.role === 'customer') {
    const query = quantity > 0
      ? supabase.from('cart_items').upsert(
        { user_id: state.profile.id, product_id: id, quantity },
        { onConflict: 'user_id,product_id' },
      )
      : supabase.from('cart_items').delete().eq('user_id', state.profile.id).eq('product_id', id);
    const { error } = await query;
    if (error) throw error;
  }
  if (quantity > 0) state.cart[id] = quantity;
  else delete state.cart[id];
  if (!supabase || state.profile?.role !== 'customer') saveDemo('cart', state.cart);
  render();
  showCart();
}

function showCart() {
  const entries = Object.entries(state.cart).map(([id, quantity]) => ({ product: state.products.find((item) => String(item.id) === String(id)), quantity })).filter((item) => item.product);
  const total = entries.reduce((sum, entry) => sum + Number(entry.product.price) * entry.quantity, 0);
  const body = entries.length ? `<div class="cart-items">${entries.map(({ product, quantity }) => `<div class="cart-item"><img src="${escapeHtml(product.image_url || '')}" alt="" /><div><strong>${escapeHtml(product.name)}</strong><small>${money(product.price)}${product.stock < 1 && product.pre_order ? ' · Pre-order' : ''}</small><div class="quantity-control"><button data-cart-change="${escapeHtml(product.id)}" data-delta="-1" aria-label="Decrease quantity">−</button><span>${quantity}</span><button data-cart-change="${escapeHtml(product.id)}" data-delta="1" aria-label="Increase quantity">+</button></div></div><strong>${money(product.price * quantity)}</strong></div>`).join('')}</div>
    <div class="cart-total"><span>Subtotal</span><strong>${money(total)}</strong></div><p class="form-message">Shipping and taxes are calculated by each shop.</p>`
    : '<div class="empty-cart"><span>♡</span><h3>Your bag is taking a breather.</h3><p>Fill it with something lovely.</p></div>';
  const footer = entries.length ? `<button class="button button-dark form-submit" data-action="checkout">Continue to checkout <span>↗</span></button>` : '';
  openModal('Your bag.', body, footer);
  document.querySelectorAll('[data-cart-change]').forEach((button) => button.addEventListener('click', async () => {
    document.querySelector('#app-modal')?.querySelector('.btn-close')?.click();
    try { await changeCartQuantity(button.dataset.cartChange, Number(button.dataset.delta)); }
    catch (error) { notice(error.message || 'Unable to update your bag.', 'error'); }
  }));
  document.querySelector('[data-action="checkout"]')?.addEventListener('click', () => handleAction('checkout', document.querySelector('[data-action="checkout"]')));
}

async function checkout() {
  if (!state.profile) {
    document.querySelector('#app-modal')?.querySelector('.btn-close')?.click();
    return showAuth('login');
  }
  if (state.profile.role !== 'customer') throw new Error('Please sign in with a customer account to place an order.');
  const lines = Object.entries(state.cart).map(([id, quantity]) => ({ product_id: id, quantity }));
  if (!lines.length) return;
  if (supabase) {
    const { error } = await supabase.rpc('place_order', { items: lines });
    if (error) throw error;
  } else {
    const products = readDemo('products', demoProducts);
    for (const line of lines) {
      const product = products.find((item) => String(item.id) === String(line.product_id));
      if (!product || !product.active) throw new Error('A product in your bag is no longer available.');
      if (product.stock < line.quantity && !product.pre_order) throw new Error(`${product.name} does not have enough stock.`);
    }
    let orderItems = [];
    let total = 0;
    let isPreorder = false;
    for (const line of lines) {
      const product = products.find((item) => String(item.id) === String(line.product_id));
      if (product.stock >= line.quantity) product.stock -= line.quantity;
      else isPreorder = true;
      total += Number(product.price) * line.quantity;
      orderItems.push({ id: `item-${Date.now()}-${line.product_id}`, product_id: product.id, quantity: line.quantity, unit_price: product.price, products: { name: product.name, seller_id: product.seller_id || 'demo-seller' } });
    }
    const order = { id: `demo-order-${Date.now()}`, customer_id: state.profile.id, total, status: 'pending', is_preorder: isPreorder, created_at: new Date().toISOString(), order_items: orderItems };
    saveDemo('products', products);
    saveDemo('orders', [order, ...readDemo('orders', [])]);
    state.products = products;
    state.orders = readDemo('orders', []);
  }
  state.cart = {};
  if (!supabase) saveDemo('cart', state.cart);
  await loadOrders();
  document.querySelector('#app-modal')?.querySelector('.btn-close')?.click();
  state.view = 'orders';
  render();
  notice('Order placed! You can track its progress here.');
}

function showProductForm(product = null) {
  const editing = Boolean(product);
  const isAdmin = state.profile?.role === 'admin';
  const approvedSellers = state.profiles.filter((profile) => profile.role === 'seller' && profile.seller_status === 'approved');
  const body = `<form id="product-form" class="app-form">
    <label>Product name<input name="name" required maxlength="120" value="${escapeHtml(product?.name || '')}" placeholder="A lovely product" /></label>
    ${isAdmin ? `<label>Seller<select name="seller_id" required>${approvedSellers.map((seller) => `<option value="${escapeHtml(seller.id)}" ${seller.id === product?.seller_id ? 'selected' : ''}>${escapeHtml(seller.display_name)}</option>`).join('')}</select></label>` : ''}
    <div class="form-grid"><label>Price (USD)<input name="price" type="number" min="0.01" step="0.01" required value="${product?.price || ''}" placeholder="24.00" /></label><label>Stock<input name="stock" type="number" min="0" step="1" required value="${product?.stock ?? 1}" /></label></div>
    <label>Category<select name="category" required>${categories.slice(1).map((category) => `<option ${product?.category === category ? 'selected' : ''}>${category}</option>`).join('')}</select></label>
    <label>Description<textarea name="description" rows="3" maxlength="1000" placeholder="What makes it special?">${escapeHtml(product?.description || '')}</textarea></label>
    <label>Upload image<input name="image_file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" ${supabase ? '' : 'disabled'} /></label>
    <p class="form-message">${supabase ? 'JPEG, PNG, WebP, or GIF. Maximum file size: 5 MB.' : 'Connect Supabase to upload images. You can still use an image URL in preview mode.'}</p>
    <div class="product-image-preview" id="product-image-preview">${product?.image_url ? `<img src="${escapeHtml(product.image_url)}" alt="Product image preview" />` : '<span>Choose an image to preview it.</span>'}</div>
    <label>Image URL (optional)<input name="image_url" type="url" value="${escapeHtml(product?.image_url || '')}" placeholder="https://…" /></label>
    <label class="checkbox-label"><input name="pre_order" type="checkbox" ${product?.pre_order ? 'checked' : ''} /> Allow customers to pre-order when out of stock</label>
    <button class="button button-dark form-submit" type="submit">${editing ? 'Save changes' : 'Add product'} <span>↗</span></button>
  </form>`;
  const modal = openModal(editing ? 'Edit your listing.' : 'Add a good find.', body);
  const form = document.querySelector('#product-form');
  const imageInput = form.querySelector('[name="image_file"]');
  const imageUrlInput = form.querySelector('[name="image_url"]');
  let previewObjectUrl = null;
  const updatePreview = (src) => {
    const preview = document.querySelector('#product-image-preview');
    preview.innerHTML = src ? `<img src="${escapeHtml(src)}" alt="Product image preview" />` : '<span>Choose an image to preview it.</span>';
  };
  imageInput.addEventListener('change', () => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    const file = imageInput.files[0];
    previewObjectUrl = file ? URL.createObjectURL(file) : null;
    updatePreview(previewObjectUrl || imageUrlInput.value.trim());
  });
  imageUrlInput.addEventListener('input', () => {
    if (!imageInput.files.length) updatePreview(imageUrlInput.value.trim());
  });
  document.querySelector('#app-modal').addEventListener('hidden.bs.modal', () => {
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  }, { once: true });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = event.currentTarget.querySelector('[type=submit]');
    submit.disabled = true;
    let uploadedImagePath = null;
    try {
      const formData = new FormData(event.currentTarget);
      const imageFile = formData.get('image_file');
      const record = Object.fromEntries(formData);
      delete record.image_file;
      record.price = Number(record.price);
      record.stock = Number(record.stock);
      record.pre_order = formData.has('pre_order');
      record.active = true;
      record.image_url = String(record.image_url || '').trim() || null;
      if (imageFile instanceof File && imageFile.size > 0) {
        const extension = productImageTypes[imageFile.type];
        if (!extension) throw new Error('Choose a JPEG, PNG, WebP, or GIF image.');
        if (imageFile.size > maxProductImageSize) throw new Error('Product images must be 5 MB or smaller.');
        if (!supabase) throw new Error('Connect Supabase before uploading product images.');
        const path = `${state.profile.id}/${crypto.randomUUID()}.${extension}`;
        const { data: uploaded, error: uploadError } = await supabase.storage
          .from(productImageBucket)
          .upload(path, imageFile, { cacheControl: '3600', contentType: imageFile.type, upsert: false });
        if (uploadError) throw uploadError;
        uploadedImagePath = uploaded.path;
        record.image_url = supabase.storage.from(productImageBucket).getPublicUrl(uploaded.path).data.publicUrl;
      }
      if (supabase) {
        const query = editing
          ? supabase.from('products').update(record).eq('id', product.id)
          : supabase.from('products').insert({ ...record, seller_id: isAdmin ? record.seller_id : state.profile.id });
        const { error } = await query;
        if (error) throw error;
        uploadedImagePath = null;
        await loadData();
      } else {
        const all = readDemo('products', demoProducts);
        if (editing) Object.assign(all.find((item) => String(item.id) === String(product.id)), record);
        else {
          const owner = isAdmin ? state.profiles.find((profile) => profile.id === record.seller_id) : state.profile;
          all.unshift({ ...record, id: `demo-product-${Date.now()}`, seller_id: owner?.id, seller_name: owner?.display_name || state.profile.display_name });
        }
        saveDemo('products', all);
        state.products = all;
      }
      modal.hide();
      render();
      notice(editing ? 'Listing updated.' : 'Your product is live!');
    } catch (error) {
      let message = error.message || 'Unable to save the product.';
      if (uploadedImagePath) {
        try {
          const { error: cleanupError } = await supabase.storage.from(productImageBucket).remove([uploadedImagePath]);
          if (cleanupError) {
            console.error(cleanupError);
            message += ` The uploaded image could not be removed: ${cleanupError.message}`;
          }
        } catch (cleanupError) {
          console.error(cleanupError);
          message += ` The uploaded image could not be removed: ${cleanupError.message || 'Storage cleanup failed.'}`;
        }
      }
      submit.disabled = false;
      notice(message, 'error');
    }
  });
}

async function deleteProduct(id) {
  if (!window.confirm('Remove this product from the marketplace?')) return;
  if (supabase) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw error;
    await loadData();
  } else {
    state.products = state.products.filter((item) => String(item.id) !== String(id));
    saveDemo('products', state.products);
  }
  render();
  notice('Product removed.');
}

async function reviewSeller(id, status) {
  if (supabase) {
    const { error } = await supabase.from('profiles').update({ seller_status: status }).eq('id', id);
    if (error) throw error;
    await loadData();
  } else {
    const profiles = readDemo('profiles', []);
    const profile = profiles.find((item) => item.id === id);
    if (profile) profile.seller_status = status;
    saveDemo('profiles', profiles);
    state.profiles = profiles;
  }
  render();
  notice(`Seller application ${status}.`);
}

async function updateOrder(id, status) {
  if (supabase) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) throw error;
    await loadOrders();
  } else {
    const orders = readDemo('orders', []);
    const order = orders.find((item) => String(item.id) === String(id));
    if (order) order.status = status;
    saveDemo('orders', orders);
    state.orders = orders;
  }
  render();
  notice('Order status updated.');
}

async function changeRole(id, role) {
  if (!supabase) return notice('Role updates are available in a connected Supabase project.', 'error');
  const update = { role, seller_status: role === 'seller' ? 'pending' : null };
  const { error } = await supabase.from('profiles').update(update).eq('id', id);
  if (error) throw error;
  await loadData();
  render();
  notice('Account role updated.');
}

async function signOut() {
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } else setDemoUser(null);
  state.profile = null;
  state.session = null;
  state.orders = [];
  state.cart = {};
  localStorage.removeItem('marketday:cart');
  state.view = 'shop';
  render();
  notice('You’ve signed out.');
}

async function start() {
  document.querySelector('#app').innerHTML = '<div class="loading-screen"><span class="brand-mark">m</span><p>Finding the good stuff…</p></div>';
  try {
    await loadData();
    const adminSection = window.location.hash.match(/^#admin\/(sellers|products|orders|accounts)$/)?.[1];
    if (state.profile?.role === 'admin' && (adminSection || window.location.hash === '#admin')) {
      state.view = `admin-${adminSection || 'sellers'}`;
    }
    if (supabase) supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(async () => {
        try {
          state.session = session;
          if (!session) { state.profile = null; state.orders = []; }
          await loadData();
          render();
        } catch (error) { console.error(error); notice(error.message, 'error'); }
      }, 0);
    });
    render();
  } catch (error) {
    console.error(error);
    document.querySelector('#app').innerHTML = `<div class="setup-screen"><span class="brand-mark">m</span><h1>Almost there.</h1><p>${escapeHtml(error.message)}</p><p>Check your Supabase configuration and database setup.</p></div>`;
  }
}

start();
