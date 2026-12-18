// One emoji per seeded product (the "picture"). Original, copyright-free, no photos needed.
// Keys are product NAMES from data.js; a test makes sure none is missing.
export const PRODUCT_EMOJI = {
  // Fruits & Vegetables
  'Banana Robusta': '🍌', 'Red Apple': '🍎', Tomato: '🍅', Potato: '🥔', Onion: '🧅', 'Green Capsicum': '🫑',
  Cucumber: '🥒', Carrot: '🥕', 'Spinach Bunch': '🥬', Lemon: '🍋', 'Coriander Leaves': '🌿', Papaya: '🍈',
  Pomegranate: '🍓', Cauliflower: '🥦',
  // Dairy & Bread
  'Toned Milk': '🥛', 'Full Cream Milk': '🥛', 'Brown Bread': '🍞', 'White Sandwich Bread': '🥪', 'Farm Eggs': '🥚',
  'Salted Butter': '🧈', 'Plain Curd': '🥣', Paneer: '🧀', 'Cheese Slices': '🧀', 'Greek Yogurt': '🍨',
  'Pav Buns': '🍞', 'Multigrain Bread': '🥖', Buttermilk: '🥛', 'Cream Rusk': '🥐',
  // Snacks
  'Salted Potato Chips': '🍟', 'Masala Peanuts': '🥜', 'Cream Biscuits': '🍪', 'Choco Cookies': '🍪',
  'Instant Noodles': '🍜', 'Roasted Makhana': '🌰', 'Mixed Namkeen': '🥨', 'Popcorn Butter': '🍿',
  'Digestive Biscuits': '🍪', 'Dark Chocolate Bar': '🍫', 'Trail Mix': '🫘', 'Rice Crackers': '🍘',
  'Tortilla Chips': '🌮', 'Granola Bar': '🥧',
  // Beverages
  'Orange Juice': '🍊', 'Cola Drink': '🥤', 'Packaged Drinking Water': '💧', 'Green Tea Bags': '🍵',
  'Instant Coffee': '☕', 'Tea Leaves': '🫖', 'Coconut Water': '🥥', 'Lemon Soda': '🍹', 'Mango Drink': '🥭',
  'Energy Drink': '⚡', 'Cold Coffee': '🧋', 'Apple Juice': '🧃', 'Sparkling Water': '🫧',
  // Household
  'Dishwash Liquid': '🍽️', 'Laundry Detergent Powder': '🧺', 'Floor Cleaner': '🧹', 'Toilet Cleaner': '🚽',
  'Garbage Bags': '🗑️', 'Kitchen Towel Roll': '🧻', 'Sponge Scrub Pack': '🧽', 'Aluminium Foil': '🎞️',
  'Glass Cleaner': '🪟', 'Room Freshener': '🌸', 'Matchbox Pack': '🔥', 'Bathroom Cleaner': '🚿', 'Tissue Box': '📦',
  // Personal Care
  'Herbal Shampoo': '🧴', 'Body Soap': '🧼', Toothpaste: '🦷', 'Soft Toothbrush': '🪥', 'Face Wash': '🧖',
  'Body Lotion': '🤲', 'Hand Sanitizer': '🖐️', 'Roll-on Deodorant': '💨', 'Hair Oil': '💆', 'Razor Pack': '🪒',
  'Sunscreen Lotion': '☀️', 'Cotton Buds': '☁️',
};

// Tile background per category (soft pastel, matches the brand palette).
export const TILE_COLOR = {
  'fruits-vegetables': '#DCF5E3', 'dairy-bread': '#FFF1D6', snacks: '#FFE3DA',
  beverages: '#DDEEFF', household: '#E8E4FA', 'personal-care': '#FCE4F0',
};

// Picture for each category tile on the home page.
export const CATEGORY_EMOJI = {
  'fruits-vegetables': '🥕', 'dairy-bread': '🥛', snacks: '🍿',
  beverages: '🧃', household: '🧹', 'personal-care': '🧴',
};
