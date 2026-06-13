-- Migration: Category system database design
-- Creates categories table and updates products table with category FKs and metadata.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  icon text,
  image_url text,
  parent_id uuid references public.categories(id) on delete cascade,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- RLS
alter table public.categories enable row level security;

create policy categories_read_all on public.categories
  for select to public using (true);

create policy categories_admin_insert on public.categories
  for insert to authenticated with check (public.is_admin());

create policy categories_admin_update on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy categories_admin_delete on public.categories
  for delete to authenticated using (public.is_admin());

-- Update products table with rating, review count, stock status, and category FKs
alter table public.products 
  add column if not exists category_id uuid references public.categories(id) on delete set null,
  add column if not exists subcategory_id uuid references public.categories(id) on delete set null,
  add column if not exists rating numeric not null default 0,
  add column if not exists review_count int not null default 0,
  add column if not exists stock_status text not null default 'in_stock';

-- Seed parent categories
insert into public.categories (id, name, slug, description, icon, sort_order)
values
  ('a1111111-1111-1111-1111-111111111111', 'Electronics', 'electronics', 'Phones, laptops, smart home, and tech gadgets.', 'Cpu', 10),
  ('a2222222-2222-2222-2222-222222222222', 'Fashion & Clothing', 'fashion-clothing', 'Apparel, footwear, and accessories for everyone.', 'TShirt', 20),
  ('a3333333-3333-3333-3333-333333333333', 'Home & Kitchen', 'home-kitchen', 'Furniture, bedding, kitchen tools, and appliances.', 'House', 30),
  ('a4444444-4444-4444-4444-444444444444', 'Beauty & Personal Care', 'beauty-personal-care', 'Makeup, skincare, and grooming accessories.', 'Sparkles', 40),
  ('a5555555-5555-5555-5555-555555555555', 'Health & Wellness', 'health-wellness', 'Fitness equipment, vitamins, and healthcare tools.', 'Heartbeat', 50),
  ('a6666666-6666-6666-6666-666666666666', 'Sports & Outdoors', 'sports-outdoors', 'Camping gear, cycling, hiking, and fitness equipment.', 'Bicycle', 60),
  ('a7777777-7777-7777-7777-777777777777', 'Automotive', 'automotive', 'Car accessories, maintenance tools, and electronics.', 'Car', 70),
  ('a8888888-8888-8888-8888-888888888888', 'Pet Supplies', 'pet-supplies', 'Food, toys, and grooming gear for dogs, cats, and pets.', 'PawPrint', 80),
  ('a9999999-9999-9999-9999-999999999999', 'Baby Products', 'baby-products', 'Strollers, diapers, baby clothing, and nursery gear.', 'Baby', 90),
  ('b1111111-1111-1111-1111-111111111111', 'Toys & Games', 'toys-games', 'Board games, action figures, and educational toys.', 'GameController', 100),
  ('b2222222-2222-2222-2222-222222222222', 'Books & Media', 'books-media', 'Novels, audiobooks, e-books, and learning guides.', 'BookOpen', 110),
  ('b3333333-3333-3333-3333-333333333333', 'Office & School', 'office-school', 'Supplies, art materials, furniture, and printers.', 'Briefcase', 120),
  ('b4444444-4444-4444-4444-b44444444444', 'Tools & Home Improvement', 'tools-home-improvement', 'Hand tools, hardware, electrical, and plumbing.', 'Wrench', 130),
  ('b5555555-5555-5555-5555-b55555555555', 'Garden & Outdoor Living', 'garden-outdoor-living', 'Plants, seeds, tools, and patio furniture.', 'Flower', 140),
  ('b6666666-6666-6666-6666-b66666666666', 'Jewelry & Accessories', 'jewelry-accessories', 'Rings, necklaces, watches, and designer sunglasses.', 'Gemstone', 150),
  ('b7777777-7777-7777-7777-b77777777777', 'Travel & Luggage', 'travel-luggage', 'Suitcases, backpacks, and accessories for travel.', 'Suitcase', 160),
  ('b8888888-8888-8888-8888-b88888888888', 'Arts, Crafts & Sewing', 'arts-crafts-sewing', 'Fabrics, sewing machines, paint, and DIY craft kits.', 'PaintBrush', 170),
  ('b9999999-9999-9999-9999-b99999999999', 'Musical Instruments', 'musical-instruments', 'Guitars, keyboards, drums, and accessories.', 'MusicNotes', 180),
  ('c1111111-1111-1111-1111-c11111111111', 'Collectibles & Hobbies', 'collectibles-hobbies', 'Trading cards, model kits, antiques, and memorabilia.', 'Compass', 190),
  ('c2222222-2222-2222-2222-c22222222222', 'Party & Event Supplies', 'party-event-supplies', 'Balloons, birthday kits, wedding details, and decors.', 'Confetti', 200),
  ('c3333333-3333-3333-3333-c33333333333', 'Seasonal Products', 'seasonal-products', 'Holidays, Halloween, Christmas, and summer essentials.', 'Calendar', 210),
  ('c4444444-4444-4444-4444-c44444444444', 'Gift Ideas', 'gift-ideas', 'Customized presents and collections for everyone.', 'Gift', 220)
on conflict (id) do update set
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  icon = excluded.icon,
  sort_order = excluded.sort_order;

-- Seed subcategories
insert into public.categories (name, slug, parent_id, sort_order)
values
  -- Electronics subcategories
  ('Smartphones', 'smartphones', 'a1111111-1111-1111-1111-111111111111', 1),
  ('Laptops', 'laptops', 'a1111111-1111-1111-1111-111111111111', 2),
  ('Tablets', 'tablets', 'a1111111-1111-1111-1111-111111111111', 3),
  ('Smartwatches', 'smartwatches', 'a1111111-1111-1111-1111-111111111111', 4),
  ('Headphones & Earbuds', 'headphones-earbuds', 'a1111111-1111-1111-1111-111111111111', 5),
  ('Cameras', 'cameras', 'a1111111-1111-1111-1111-111111111111', 6),
  ('Gaming', 'gaming', 'a1111111-1111-1111-1111-111111111111', 7),
  ('Computer Accessories', 'computer-accessories', 'a1111111-1111-1111-1111-111111111111', 8),
  ('Smart Home Devices', 'smart-home-devices', 'a1111111-1111-1111-1111-111111111111', 9),

  -- Fashion & Clothing subcategories
  ('Men''s Clothing', 'mens-clothing', 'a2222222-2222-2222-2222-222222222222', 1),
  ('Women''s Clothing', 'womens-clothing', 'a2222222-2222-2222-2222-222222222222', 2),
  ('Kids & Baby Clothing', 'kids-baby-clothing', 'a2222222-2222-2222-2222-222222222222', 3),
  ('Shoes', 'shoes', 'a2222222-2222-2222-2222-222222222222', 4),
  ('Jackets & Coats', 'jackets-coats', 'a2222222-2222-2222-2222-222222222222', 5),
  ('Sportswear', 'sportswear', 'a2222222-2222-2222-2222-222222222222', 6),
  ('Accessories', 'fashion-accessories', 'a2222222-2222-2222-2222-222222222222', 7),

  -- Home & Kitchen subcategories
  ('Furniture', 'furniture', 'a3333333-3333-3333-3333-333333333333', 1),
  ('Kitchen Appliances', 'kitchen-appliances', 'a3333333-3333-3333-3333-333333333333', 2),
  ('Cookware', 'cookware', 'a3333333-3333-3333-3333-333333333333', 3),
  ('Bedding', 'bedding', 'a3333333-3333-3333-3333-333333333333', 4),
  ('Home Decor', 'home-decor', 'a3333333-3333-3333-3333-333333333333', 5),
  ('Storage & Organization', 'storage-organization', 'a3333333-3333-3333-3333-333333333333', 6),
  ('Cleaning Supplies', 'cleaning-supplies', 'a3333333-3333-3333-3333-333333333333', 7),

  -- Beauty & Personal Care subcategories
  ('Makeup', 'makeup', 'a4444444-4444-4444-4444-444444444444', 1),
  ('Skincare', 'skincare', 'a4444444-4444-4444-4444-444444444444', 2),
  ('Hair Care', 'hair-care', 'a4444444-4444-4444-4444-444444444444', 3),
  ('Grooming', 'grooming', 'a4444444-4444-4444-4444-444444444444', 4),
  ('Fragrances', 'fragrances', 'a4444444-4444-4444-4444-444444444444', 5),

  -- Health & Wellness subcategories
  ('Fitness Equipment', 'health-fitness-equipment', 'a5555555-5555-5555-5555-555555555555', 1),
  ('Vitamins & Supplements', 'vitamins-supplements', 'a5555555-5555-5555-5555-555555555555', 2),
  ('Health Devices', 'health-devices', 'a5555555-5555-5555-5555-555555555555', 3),
  ('Wellness Products', 'wellness-products', 'a5555555-5555-5555-5555-555555555555', 4),

  -- Sports & Outdoors subcategories
  ('Camping', 'camping', 'a6666666-6666-6666-6666-666666666666', 1),
  ('Hiking', 'hiking', 'a6666666-6666-6666-6666-666666666666', 2),
  ('Cycling', 'cycling', 'a6666666-6666-6666-6666-666666666666', 3),
  ('Fitness', 'sports-fitness', 'a6666666-6666-6666-6666-666666666666', 4),
  ('Fishing', 'fishing', 'a6666666-6666-6666-6666-666666666666', 5),
  ('Outdoor Equipment', 'outdoor-equipment', 'a6666666-6666-6666-6666-666666666666', 6),

  -- Automotive subcategories
  ('Car Accessories', 'car-accessories', 'a7777777-7777-7777-7777-777777777777', 1),
  ('Interior Accessories', 'interior-accessories', 'a7777777-7777-7777-7777-777777777777', 2),
  ('Exterior Accessories', 'exterior-accessories', 'a7777777-7777-7777-7777-777777777777', 3),
  ('Electronics', 'automotive-electronics', 'a7777777-7777-7777-7777-777777777777', 4),
  ('Maintenance Tools', 'maintenance-tools', 'a7777777-7777-7777-7777-777777777777', 5),

  -- Pet Supplies subcategories
  ('Dog Supplies', 'dog-supplies', 'a8888888-8888-8888-8888-888888888888', 1),
  ('Cat Supplies', 'cat-supplies', 'a8888888-8888-8888-8888-888888888888', 2),
  ('Pet Food', 'pet-food', 'a8888888-8888-8888-8888-888888888888', 3),
  ('Pet Toys', 'pet-toys', 'a8888888-8888-8888-8888-888888888888', 4),
  ('Grooming', 'pet-grooming', 'a8888888-8888-8888-8888-888888888888', 5),

  -- Baby Products subcategories
  ('Strollers', 'strollers', 'a9999999-9999-9999-9999-999999999999', 1),
  ('Diapers', 'diapers', 'a9999999-9999-9999-9999-999999999999', 2),
  ('Baby Clothing', 'baby-clothing', 'a9999999-9999-9999-9999-999999999999', 3),
  ('Feeding', 'feeding', 'a9999999-9999-9999-9999-999999999999', 4),
  ('Nursery', 'nursery', 'a9999999-9999-9999-9999-999999999999', 5),

  -- Toys & Games subcategories
  ('Educational Toys', 'educational-toys', 'b1111111-1111-1111-1111-111111111111', 1),
  ('Board Games', 'board-games', 'b1111111-1111-1111-1111-111111111111', 2),
  ('Action Figures', 'action-figures', 'b1111111-1111-1111-1111-111111111111', 3),
  ('Outdoor Toys', 'outdoor-toys', 'b1111111-1111-1111-1111-111111111111', 4),

  -- Books & Media subcategories
  ('Books', 'books', 'b2222222-2222-2222-2222-222222222222', 1),
  ('E-books', 'e-books', 'b2222222-2222-2222-2222-222222222222', 2),
  ('Audiobooks', 'audiobooks', 'b2222222-2222-2222-2222-222222222222', 3),
  ('Educational Materials', 'educational-materials', 'b2222222-2222-2222-2222-222222222222', 4),

  -- Office & School subcategories
  ('Office Supplies', 'office-supplies', 'b3333333-3333-3333-3333-333333333333', 1),
  ('School Supplies', 'school-supplies', 'b3333333-3333-3333-3333-333333333333', 2),
  ('Art Supplies', 'art-supplies', 'b3333333-3333-3333-3333-333333333333', 3),
  ('Printers', 'printers', 'b3333333-3333-3333-3333-333333333333', 4),
  ('Furniture', 'office-furniture', 'b3333333-3333-3333-3333-333333333333', 5),

  -- Tools & Home Improvement subcategories
  ('Power Tools', 'power-tools', 'b4444444-4444-4444-4444-b44444444444', 1),
  ('Hand Tools', 'hand-tools', 'b4444444-4444-4444-4444-b44444444444', 2),
  ('Hardware', 'hardware', 'b4444444-4444-4444-4444-b44444444444', 3),
  ('Plumbing', 'plumbing', 'b4444444-4444-4444-4444-b44444444444', 4),
  ('Electrical', 'electrical', 'b4444444-4444-4444-4444-b44444444444', 5),

  -- Garden & Outdoor Living subcategories
  ('Gardening Tools', 'gardening-tools', 'b5555555-5555-5555-5555-b55555555555', 1),
  ('Plants & Seeds', 'plants-seeds', 'b5555555-5555-5555-5555-b55555555555', 2),
  ('Outdoor Furniture', 'outdoor-furniture', 'b5555555-5555-5555-5555-b55555555555', 3),
  ('BBQ Equipment', 'bbq-equipment', 'b5555555-5555-5555-5555-b55555555555', 4),

  -- Jewelry & Accessories subcategories
  ('Necklaces', 'necklaces', 'b6666666-6666-6666-6666-b66666666666', 1),
  ('Rings', 'rings', 'b6666666-6666-6666-6666-b66666666666', 2),
  ('Bracelets', 'bracelets', 'b6666666-6666-6666-6666-b66666666666', 3),
  ('Watches', 'watches', 'b6666666-6666-6666-6666-b66666666666', 4),
  ('Sunglasses', 'sunglasses', 'b6666666-6666-6666-6666-b66666666666', 5),

  -- Travel & Luggage subcategories
  ('Suitcases', 'suitcases', 'b7777777-7777-7777-7777-b77777777777', 1),
  ('Backpacks', 'backpacks', 'b7777777-7777-7777-7777-b77777777777', 2),
  ('Travel Accessories', 'travel-accessories', 'b7777777-7777-7777-7777-b77777777777', 3),

  -- Arts, Crafts & Sewing subcategories
  ('Sewing Supplies', 'sewing-supplies', 'b8888888-8888-8888-8888-b88888888888', 1),
  ('Fabrics', 'fabrics', 'b8888888-8888-8888-8888-b88888888888', 2),
  ('Painting Supplies', 'painting-supplies', 'b8888888-8888-8888-8888-b88888888888', 3),
  ('DIY Kits', 'diy-kits', 'b8888888-8888-8888-8888-b88888888888', 4),

  -- Musical Instruments subcategories
  ('Guitars', 'guitars', 'b9999999-9999-9999-9999-b99999999999', 1),
  ('Keyboards', 'keyboards', 'b9999999-9999-9999-9999-b99999999999', 2),
  ('Drums', 'drums', 'b9999999-9999-9999-9999-b99999999999', 3),
  ('Accessories', 'music-accessories', 'b9999999-9999-9999-9999-b99999999999', 4),

  -- Collectibles & Hobbies subcategories
  ('Trading Cards', 'trading-cards', 'c1111111-1111-1111-1111-c11111111111', 1),
  ('Model Kits', 'model-kits', 'c1111111-1111-1111-1111-c11111111111', 2),
  ('Memorabilia', 'memorabilia', 'c1111111-1111-1111-1111-c11111111111', 3),
  ('Antiques', 'antiques', 'c1111111-1111-1111-1111-c11111111111', 4),

  -- Party & Event Supplies subcategories
  ('Birthday Supplies', 'birthday-supplies', 'c2222222-2222-2222-2222-c22222222222', 1),
  ('Wedding Supplies', 'wedding-supplies', 'c2222222-2222-2222-2222-c22222222222', 2),
  ('Decorations', 'party-decorations', 'c2222222-2222-2222-2222-c22222222222', 3),

  -- Seasonal Products subcategories
  ('Christmas', 'christmas', 'c3333333-3333-3333-3333-c33333333333', 1),
  ('Halloween', 'halloween', 'c3333333-3333-3333-3333-c33333333333', 2),
  ('Valentine''s Day', 'valentines-day', 'c3333333-3333-3333-3333-c33333333333', 3),
  ('Easter', 'easter', 'c3333333-3333-3333-3333-c33333333333', 4),
  ('Summer Essentials', 'summer-essentials', 'c3333333-3333-3333-3333-c33333333333', 5),

  -- Gift Ideas subcategories
  ('Gifts for Men', 'gifts-for-men', 'c4444444-4444-4444-4444-c44444444444', 1),
  ('Gifts for Women', 'gifts-for-women', 'c4444444-4444-4444-4444-c44444444444', 2),
  ('Gifts for Kids', 'gifts-for-kids', 'c4444444-4444-4444-4444-c44444444444', 3),
  ('Personalized Gifts', 'personalized-gifts', 'c4444444-4444-4444-4444-c44444444444', 4)
on conflict (slug) do nothing;

-- Backfill: Map old string categories to new Electronics (Tech, Gaming, Software), Home (Home), Fashion (Fashion), and Travel (Travel) parent categories
update public.products set category_id = 'a1111111-1111-1111-1111-111111111111', subcategory_id = (select id from public.categories where slug = 'computer-accessories' limit 1) where category = 'Tech';
update public.products set category_id = 'a1111111-1111-1111-1111-111111111111', subcategory_id = (select id from public.categories where slug = 'gaming' limit 1) where category = 'Gaming';
update public.products set category_id = 'a1111111-1111-1111-1111-111111111111', subcategory_id = (select id from public.categories where slug = 'software' limit 1) where category = 'Software';
update public.products set category_id = 'a3333333-3333-3333-3333-333333333333', subcategory_id = (select id from public.categories where slug = 'furniture' limit 1) where category = 'Home';
update public.products set category_id = 'a2222222-2222-2222-2222-222222222222', subcategory_id = (select id from public.categories where slug = 'mens-clothing' limit 1) where category = 'Fashion';
update public.products set category_id = 'b7777777-7777-7777-7777-b77777777777', subcategory_id = (select id from public.categories where slug = 'suitcases' limit 1) where category = 'Travel';
