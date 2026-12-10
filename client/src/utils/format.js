export const CATEGORY_LABELS = {
  all: 'All',
  perfume: 'Perfumes',
  attar: 'Attar',
  solid_perfume: 'Solid Perfume',
  car_freshener: 'Car Freshener'
};

export const CATEGORY_OPTIONS = [
  { value: 'perfume', label: 'Perfumes' },
  { value: 'attar', label: 'Attar' },
  { value: 'solid_perfume', label: 'Solid Perfume' },
  { value: 'car_freshener', label: 'Car Freshener' }
];

export const OCCASION_OPTIONS = [
  'Wedding',
  'Office Wear',
  'Daily Wear',
  'Evening & Date',
  'Gifting',
  'Festive',
  'Daily Drive'
];

export const BADGE_PRESETS = [
  '',
  'New Arrival',
  'Bestseller',
  'Signature',
  'Pure Oil',
  'Travel Ready',
  'Limited Edition'
];

export function parseOccasions(raw) {
  return String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getIngredientPhotoForNote(noteText = '', fallbackTier = 'top') {
  const txt = String(noteText || '').toLowerCase();
  if (/(blueberry|berry|red fruits)/.test(txt)) {
    return {
      photo: '/images/catalog/inset-blueberry.jpg',
      tag: 'Wild Berries'
    };
  }
  if (/(rose|peony|jasmine|floral|iris|heliotrope|blossom|tea|lily|lavender|geranium|violet|osmanthus|ylang)/.test(txt)) {
    return {
      photo: '/images/gallery-floral-notes.jpg',
      tag: 'Floral Blossom'
    };
  }
  if (/(bergamot|lemon|citrus|orange|mandarin|grapefruit|pepper|cardamom|salt|rain|petitgrain|apple|pear|pineapple|mint|cinnamon|nutmeg|aquatic|marine|herbs|green)/.test(txt)) {
    return {
      photo: '/images/notes-citrus-spice.jpg',
      tag: 'Citrus, Crisp & Spice'
    };
  }
  if (/(oud|agarwood|amber|saffron|kesar|vanilla|honey|tonka|benzoin|labdanum|ambergris|caramel|sugar|coconut)/.test(txt)) {
    return {
      photo: '/images/catalog/inset-saffron-sandal.jpg',
      tag: 'Saffron, Amber & Oud'
    };
  }
  if (/(sandalwood|cedar|vetiver|cypress|moss|oakmoss|wood|sage|musk|patchouli|birch|guaiac|driftwood)/.test(txt)) {
    return {
      photo: '/images/gallery-botanical-woods.jpg',
      tag: 'Woods & Musk'
    };
  }
  if (fallbackTier === 'top') {
    return { photo: '/images/notes-citrus-spice.jpg', tag: 'Fresh Opening' };
  }
  if (fallbackTier === 'heart') {
    return { photo: '/images/gallery-floral-notes.jpg', tag: 'Heart Accord' };
  }
  return { photo: '/images/gallery-botanical-woods.jpg', tag: 'Deep Base' };
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function getCategoryLabel(cat) {
  return CATEGORY_LABELS[cat] || cat;
}

export const ALL_ORDER_STATUSES = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'on_hold', label: 'On hold' },
  { key: 'cancelled', label: 'Cancelled' }
];

export const ORDER_STATUS_STEPS = [
  { key: 'confirmed', label: 'Order Confirmed', desc: 'Your order is received and accepted.' },
  { key: 'packed', label: 'Packed at Studio', desc: 'Hand-packed with protective cushioning.' },
  { key: 'shipped', label: 'Dispatched', desc: 'Handed over to our delivery partner.' },
  { key: 'out_for_delivery', label: 'Out for Delivery', desc: 'Arriving soon at your delivery address.' },
  { key: 'delivered', label: 'Delivered', desc: 'Delivered safely to your doorstep.' }
];

export function mapStatusToStepIndex(status) {
  switch (status) {
    case 'placed':
    case 'confirmed':
    case 'accepted':
      return 0;
    case 'packed':
      return 1;
    case 'shipped':
    case 'in_transit':
      return 2;
    case 'out_for_delivery':
      return 3;
    case 'delivered':
      return 4;
    default:
      return 0;
  }
}

export function getOrderStatusLabel(status) {
  const found = ALL_ORDER_STATUSES.find((s) => s.key === status);
  if (found) return found.label;
  if (status === 'in_transit') return 'In transit';
  return status || 'Placed';
}
