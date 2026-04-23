create extension if not exists "pgcrypto";

create table if not exists public.workspaces (
  id text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  workspace_id text references public.workspaces(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.subscriptions (
  workspace_id text primary key references public.workspaces(id) on delete cascade,
  plan text not null default 'pro',
  status text not null default 'active',
  license_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.items (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  name text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.customers (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  name text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.orders (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.stock_movements (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  item_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.sync_events (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wallets (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.debts (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.invoices (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.budgets (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.goals (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.backups (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  device_id text,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.items enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.stock_movements enable row level security;
alter table public.sync_events enable row level security;
alter table public.wallets enable row level security;
alter table public.debts enable row level security;
alter table public.invoices enable row level security;
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.backups enable row level security;

create or replace function public.is_workspace_member(target_workspace_id text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and workspace_id = target_workspace_id
      and deleted_at is null
  );
$$;

create policy "workspace_select" on public.items for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.items for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.customers for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.customers for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.orders for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.orders for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.stock_movements for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.stock_movements for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.sync_events for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.sync_events for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.wallets for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.wallets for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.debts for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.debts for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.invoices for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.invoices for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.budgets for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.budgets for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace_select" on public.goals for select using (public.is_workspace_member(workspace_id));
create policy "workspace_write" on public.goals for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "backup_select" on public.backups for select using (public.is_workspace_member(workspace_id));
create policy "backup_write" on public.backups for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "profile_self" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "workspace_owner" on public.workspaces for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "subscription_member" on public.subscriptions for select using (public.is_workspace_member(workspace_id));
create policy "subscription_owner" on public.subscriptions for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
