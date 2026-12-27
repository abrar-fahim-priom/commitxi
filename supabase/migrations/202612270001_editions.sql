begin;
create table public.editions(id uuid primary key, owner_id uuid not null references auth.users(id) on delete cascade, creator text not null, subject text not null, verified boolean not null, visibility text not null default 'private' check (visibility in ('private','unlisted','public')), card jsonb not null, design jsonb not null, created_at timestamptz not null default now());
alter table public.editions enable row level security;
revoke all on public.editions from anon, authenticated;
grant select,insert,update,delete on public.editions to service_role;
create index editions_owner on public.editions(owner_id,created_at desc);
create index editions_showcase on public.editions(creator) where visibility='public';
insert into storage.buckets(id,name,public,file_size_limit) values ('editions','editions',false,4194304);
commit;
