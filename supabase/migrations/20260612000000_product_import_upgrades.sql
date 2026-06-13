-- 1. Create product_images table
create table if not exists public.product_images (
  id uuid default gen_random_uuid() primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  storage_path text,
  is_primary boolean default false,
  position integer default 0,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.product_images enable row level security;

-- Admin policies for product_images
create policy product_images_admin_all on public.product_images
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 2. Create product_import_logs table
create table if not exists public.product_import_logs (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references public.products(id) on delete cascade,
  source_url text not null,
  platform text not null,
  extraction_method text not null,
  ai_used boolean default false,
  status text not null,
  error_message text,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.product_import_logs enable row level security;

-- Admin policies for product_import_logs
create policy product_import_logs_admin_all on public.product_import_logs
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Create Storage Bucket
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- Storage policies
create policy "product_images_public_select" on storage.objects
  for select using (bucket_id = 'product-images');

create policy "product_images_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "product_images_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "product_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
