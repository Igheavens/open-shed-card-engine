import { products, matchesQuery } from './catalogue.mjs';

'use strict';

const photos = {
  phone: '1511707171634-5f897ff02aa9', phone2: '1512499617640-c74ae3a79d37',
  laptop: '1496181133206-80ce9b88a853', laptop2: '1517336714731-489689fd1ca8',
  perfume: '1541643600914-78b084683601', perfume2: '1523293182086-7651a899d37f',
  home: '1484101403633-562f891dc89a', home2: '1494438639946-1ebd1d20bf85',
  garden: '1416879595882-3373a0480b5b', garden2: '1466692476868-aef1dfb1e735'
};
const departments = [
  ['Phones','phone'], ['Laptops','laptop'], ['Perfumes','perfume'],
  ['Household','home'], ['Gardening','garden']
];
const money = new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const byId = id => document.getElementById(id);
const imageUrl = key => 'https://images.unsplash.com/photo-' + photos[key] + '?auto=format&fit=crop&w=720&q=80';
const format = amount => money.format(amount);
const panel = byId('panel');
const body = byId('panel-body');
const storageKey = 'field-and-found-bag-v1';
let bag = Object.create(null);
try {
  const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
  for (const {id} of products) {
    if (Number.isInteger(saved[id]) && saved[id] > 0) bag[id] = Math.min(saved[id], 99);
  }
} catch {}
let department = '';
let phoneFilter = 'all';
let query = '';
let noticeTimer;

function setDepartment(next) {
  department = next;
  phoneFilter = 'all';
  query = '';
  byId('query').value = '';
  render();
  byId('catalog').scrollIntoView();
}

byId('nav').innerHTML = ['All products', ...departments.map(([name]) => name)]
  .map((name,index) => '<button type="button" data-department="' + (index ? name : '') + '">' + name + '</button>').join('');
byId('departments').innerHTML = departments.map(([name,photo]) =>
  '<button type="button" class="department" data-department="' + name + '"><img alt="" loading="lazy" src="' + imageUrl(photo) + '"><span>' + name + '</span></button>'
).join('');

const makes = [...new Set(products.filter(product => product.make).map(product => product.make))].sort();
const phoneFilters = byId('phone-filters');
phoneFilters.innerHTML = '<span>Shop by make</span>' +
  [['all','All phones'], ...makes.map(make => [make,make]), ['accessories','Accessories']]
    .map(([value,label]) => '<button type="button" class="secondary" data-phone-filter="' + value + '">' + label + '</button>').join('');

function render() {
  phoneFilters.hidden = department !== 'Phones';
  for (const button of phoneFilters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.phoneFilter === phoneFilter));
  }
  const phoneMatches = product => phoneFilter === 'accessories' ? !product.make :
    phoneFilter === 'all' ? Boolean(product.make) : product.make === phoneFilter;
  const sort = byId('sort').value;
  const matches = products.filter(product =>
    (!department || product.department === department) &&
    (department !== 'Phones' || phoneMatches(product)) &&
    matchesQuery(product, query)
  );
  if (sort === 'low') matches.sort((a,b) => a.price - b.price);
  if (sort === 'high') matches.sort((a,b) => b.price - a.price);
  if (sort === 'name') matches.sort((a,b) => a.name.localeCompare(b.name));
  byId('catalog-title').textContent = query ? 'Search results' : department || 'Shop all products';
  byId('result-count').textContent = matches.length + (matches.length === 1 ? ' product' : ' products');
  for (const button of byId('nav').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.department === department && !query));
  }
  byId('products').innerHTML = matches.map(product =>
    '<article class="card">' + (product.photo ? '<button class="image-button" aria-label="View ' + product.name + '" data-view="' + product.id + '"><img alt="" loading="lazy" src="' + imageUrl(product.photo) + '"></button>' : '') +
    '<div class="card-body"><span class="category">' + product.department + '</span><button class="product-name" data-view="' + product.id + '">' + product.name + '</button><span class="price">' + format(product.price) + '</span><button class="secondary" data-add="' + product.id + '">Add to bag</button></div></article>'
  ).join('') || '<p class="empty">No products match. Try another search or <button class="secondary" data-department="">browse all products</button>.</p>';
}

function updateBag(id, delta) {
  const quantity = Math.min(99, (bag[id] || 0) + delta);
  if (quantity > 0) bag[id] = quantity;
  else delete bag[id];
  saveBag();
}

function saveBag() {
  byId('count').textContent = Object.values(bag).reduce((total,quantity) => total + quantity,0);
  try { localStorage.setItem(storageKey,JSON.stringify(bag)); } catch {}
}

function showPanel(title,html) {
  byId('panel-title').textContent = title;
  body.innerHTML = html;
  if (!panel.open) panel.showModal();
}

function showProduct(id) {
  const product = products.find(item => item.id === id);
  showPanel(product.name,(product.photo ? '<img class="details-image" alt="" src="' + imageUrl(product.photo) + '">' : '') + '<p class="category">' + product.department + '</p><p>' + product.description + '</p><p class="price">' + format(product.price) + '</p><div class="checkout-actions"><button class="primary" data-add="' + id + '">Add to bag</button><button class="secondary" data-bag>View bag (' + byId('count').textContent + ')</button></div>');
}

function summary() {
  const items = products.filter(product => bag[product.id]);
  const subtotal = items.reduce((total,product) => total + product.price * bag[product.id],0);
  const delivery = subtotal >= 75 || !items.length ? 0 : 4.95;
  return {items, subtotal, delivery};
}

function totals(subtotal,delivery) {
  return '<div class="totals"><p>Subtotal <span>' + format(subtotal) + '</span></p><p>Demo delivery <span>' + (delivery ? format(delivery) : 'Free') + '</span></p><p><strong>Total</strong><strong>' + format(subtotal + delivery) + '</strong></p></div>';
}

function showBag() {
  const {items,subtotal,delivery} = summary();
  if (!items.length) {
    showPanel('Your bag','<p>Your bag is empty.</p><button class="primary" data-close>Continue shopping</button>');
    return;
  }
  showPanel('Your bag',items.map(product => {
    const id = product.id;
    return '<div class="line-item"><div><strong>' + product.name + '</strong><span>' + format(product.price * bag[id]) + '</span></div><div class="quantity"><button class="secondary" data-step="-1" data-item="' + id + '" aria-label="Decrease quantity of ' + product.name + '">−</button><span>' + bag[id] + '</span><button class="secondary" data-step="1" data-item="' + id + '" aria-label="Increase quantity of ' + product.name + '"' + (bag[id] >= 99 ? ' disabled' : '') + '>+</button><button class="secondary" data-remove="' + id + '" aria-label="Remove ' + product.name + '">✕</button></div></div>';
  }).join('') + totals(subtotal,delivery) + '<button class="primary" data-checkout>Demo checkout</button>');
}

function showCheckout() {
  const {items,subtotal,delivery} = summary();
  if (!items.length) return showBag();
  showPanel('Demo checkout','<p>Review your sample order. No payment or delivery details are needed.</p><ul>' + items.map(product => '<li>' + bag[product.id] + ' × ' + product.name + '</li>').join('') + '</ul>' + totals(subtotal,delivery) + '<div class="checkout-actions"><button class="primary" data-confirm>Place demo order</button><button class="secondary" data-bag>Back to bag</button></div>');
}

byId('search').addEventListener('submit',event => {
  event.preventDefault();
  query = byId('query').value.trim().toLowerCase();
  department = '';
  render();
  byId('catalog').scrollIntoView();
});
byId('sort').addEventListener('change',render);
byId('bag').addEventListener('click',showBag);
document.addEventListener('click',event => {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if ('department' in data) setDepartment(data.department);
  if (data.phoneFilter) {
    phoneFilter = data.phoneFilter;
    render();
  }
  if (data.view) showProduct(data.view);
  if (data.add) {
    const product = products.find(item => item.id === data.add);
    const atLimit = bag[data.add] >= 99;
    updateBag(data.add,1);
    if (panel.open) {
      const viewBag = body.querySelector('[data-bag]');
      viewBag.textContent = 'View bag (' + byId('count').textContent + ')';
      let status = body.querySelector('[role="status"]');
      if (!status) {
        status = document.createElement('p');
        status.setAttribute('role','status');
        body.append(status);
      }
      status.textContent = atLimit ? 'Maximum quantity reached' : product.name + ' added to your bag';
    } else {
      const notice = byId('notice');
      notice.textContent = atLimit ? 'Maximum quantity reached' : product.name + ' added to your bag';
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.textContent = ''; },2500);
    }
  }
  if (data.step) {
    updateBag(data.item,Number(data.step));
    showBag();
    (body.querySelector('[data-item="' + data.item + '"][data-step="' + data.step + '"]:enabled') || body.querySelector('button') || panel.querySelector('button')).focus();
  }
  if (data.remove) {
    updateBag(data.remove,-bag[data.remove]);
    showBag();
    body.querySelector('button').focus();
  }
  if ('bag' in data) showBag();
  if ('checkout' in data) showCheckout();
  if ('confirm' in data && summary().items.length) {
    bag = Object.create(null);
    saveBag();
    showPanel('Demo order complete','<p>Your sample order is complete. No payment was taken.</p><button class="primary" data-close>Continue shopping</button>');
  }
  if ('close' in data) panel.close();
});

saveBag();
render();
