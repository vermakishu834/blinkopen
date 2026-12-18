// Dummy catalogue: 6 categories, 80 generic products. Prices below are in RUPEES
// for readability; the seed converts them to paise. [name, weight, mrp, price]
export const categories = [
  { name: 'Fruits & Vegetables', slug: 'fruits-vegetables' },
  { name: 'Dairy & Bread', slug: 'dairy-bread' },
  { name: 'Snacks', slug: 'snacks' },
  { name: 'Beverages', slug: 'beverages' },
  { name: 'Household', slug: 'household' },
  { name: 'Personal Care', slug: 'personal-care' },
];

export const productsByCategory = {
  'fruits-vegetables': [
    ['Banana Robusta', '6 pcs', 60, 48], ['Red Apple', '4 pcs', 180, 149], ['Tomato', '500 g', 40, 32],
    ['Potato', '1 kg', 50, 42], ['Onion', '1 kg', 55, 45], ['Green Capsicum', '250 g', 40, 36],
    ['Cucumber', '500 g', 35, 28], ['Carrot', '500 g', 45, 38], ['Spinach Bunch', '250 g', 30, 25],
    ['Lemon', '6 pcs', 30, 24], ['Coriander Leaves', '100 g', 20, 18], ['Papaya', '1 pc', 70, 59],
    ['Pomegranate', '2 pcs', 150, 129], ['Cauliflower', '1 pc', 50, 40],
  ],
  'dairy-bread': [
    ['Toned Milk', '500 ml', 30, 28], ['Full Cream Milk', '1 L', 70, 66], ['Brown Bread', '400 g', 55, 48],
    ['White Sandwich Bread', '400 g', 45, 40], ['Farm Eggs', '6 pcs', 60, 54], ['Salted Butter', '100 g', 58, 56],
    ['Plain Curd', '400 g', 40, 36], ['Paneer', '200 g', 95, 82], ['Cheese Slices', '10 slices', 140, 119],
    ['Greek Yogurt', '100 g', 50, 45], ['Pav Buns', '6 pcs', 40, 35], ['Multigrain Bread', '400 g', 65, 55],
    ['Buttermilk', '200 ml', 15, 14], ['Cream Rusk', '200 g', 50, 42],
  ],
  snacks: [
    ['Salted Potato Chips', '90 g', 30, 25], ['Masala Peanuts', '150 g', 40, 34], ['Cream Biscuits', '120 g', 30, 27],
    ['Choco Cookies', '150 g', 50, 42], ['Instant Noodles', '70 g', 15, 14], ['Roasted Makhana', '60 g', 99, 79],
    ['Mixed Namkeen', '200 g', 60, 52], ['Popcorn Butter', '60 g', 40, 35], ['Digestive Biscuits', '250 g', 80, 68],
    ['Dark Chocolate Bar', '50 g', 90, 75], ['Trail Mix', '100 g', 120, 99], ['Rice Crackers', '80 g', 45, 38],
    ['Tortilla Chips', '100 g', 50, 42], ['Granola Bar', '35 g', 40, 35],
  ],
  beverages: [
    ['Orange Juice', '1 L', 120, 99], ['Cola Drink', '750 ml', 40, 38], ['Packaged Drinking Water', '1 L', 20, 20],
    ['Green Tea Bags', '25 bags', 160, 135], ['Instant Coffee', '50 g', 150, 128], ['Tea Leaves', '250 g', 130, 112],
    ['Coconut Water', '200 ml', 40, 35], ['Lemon Soda', '300 ml', 25, 22], ['Mango Drink', '600 ml', 45, 40],
    ['Energy Drink', '250 ml', 110, 99], ['Cold Coffee', '200 ml', 60, 52], ['Apple Juice', '1 L', 125, 105],
    ['Sparkling Water', '500 ml', 50, 45],
  ],
  household: [
    ['Dishwash Liquid', '500 ml', 110, 92], ['Laundry Detergent Powder', '1 kg', 140, 119], ['Floor Cleaner', '1 L', 190, 159],
    ['Toilet Cleaner', '500 ml', 100, 85], ['Garbage Bags', '30 pcs', 99, 82], ['Kitchen Towel Roll', '2 rolls', 120, 99],
    ['Sponge Scrub Pack', '3 pcs', 60, 49], ['Aluminium Foil', '9 m', 85, 72], ['Glass Cleaner', '500 ml', 130, 109],
    ['Room Freshener', '220 ml', 185, 155], ['Matchbox Pack', '10 pcs', 20, 18], ['Bathroom Cleaner', '500 ml', 105, 89],
    ['Tissue Box', '100 pulls', 70, 59],
  ],
  'personal-care': [
    ['Herbal Shampoo', '180 ml', 160, 135], ['Body Soap', '125 g', 45, 40], ['Toothpaste', '150 g', 95, 82],
    ['Soft Toothbrush', '2 pcs', 80, 65], ['Face Wash', '100 ml', 180, 149], ['Body Lotion', '200 ml', 210, 175],
    ['Hand Sanitizer', '100 ml', 60, 52], ['Roll-on Deodorant', '50 ml', 140, 119], ['Hair Oil', '200 ml', 130, 112],
    ['Razor Pack', '3 pcs', 100, 85], ['Sunscreen Lotion', '50 ml', 240, 199], ['Cotton Buds', '100 pcs', 50, 42],
  ],
};
