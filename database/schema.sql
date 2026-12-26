-- Apply in an empty Supabase project. Demo site is browser-local and does not run this migration.
create type public.civic_status as enum ('Reported','Assigned','In progress','Awaiting verification','Resolved','Disputed');
create table public.departments (id uuid primary key default gen_random_uuid(), name text unique not null);
create table public.profiles (id uuid primary key references auth.users on delete cascade, display_name text, department_id uuid references public.departments, role text not null default 'citizen' check(role in ('citizen','authority','admin')));
create table public.complaints (
 id uuid primary key default gen_random_uuid(), reporter_id uuid not null references auth.users,
 department_id uuid references public.departments, title text not null check(length(title)<=120),
 description text not null check(length(description)<=1200), category text not null check(category in ('Pothole','Garbage','Water leakage','Drainage','Streetlight','Other')),
 place text not null, latitude double precision not null check(latitude between -90 and 90), longitude double precision not null check(longitude between -180 and 180),
 severity int not null check(severity between 1 and 5), impact int not null check(impact between 1 and 5),
 status public.civic_status not null default 'Reported', created_at timestamptz not null default now());
create table public.evidence (id uuid primary key default gen_random_uuid(), complaint_id uuid not null references public.complaints on delete cascade, submitted_by uuid not null references auth.users, object_path text not null, kind text not null check(kind in ('before','after')), created_at timestamptz not null default now());
create table public.confirmations (complaint_id uuid references public.complaints on delete cascade, citizen_id uuid references auth.users, decision text not null check(decision in ('duplicate','resolved','disputed')), feedback text, created_at timestamptz default now(), primary key(complaint_id,citizen_id,decision));
create table public.status_history (id bigint generated always as identity primary key, complaint_id uuid references public.complaints on delete cascade, actor_id uuid references auth.users, status public.civic_status not null, created_at timestamptz default now());
create table public.ai_reviews (id uuid primary key default gen_random_uuid(), complaint_id uuid references public.complaints on delete cascade, analysis jsonb not null, reviewed_by uuid references auth.users, created_at timestamptz default now());
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.complaints enable row level security;
alter table public.evidence enable row level security;
alter table public.confirmations enable row level security;
alter table public.status_history enable row level security;
alter table public.ai_reviews enable row level security;
create policy "authenticated department reads" on public.departments for select to authenticated using (true);
create policy "own profile" on public.profiles for select to authenticated using (id=auth.uid());
-- Scope raw reports to reporter and assigned staff; publish redacted aggregates separately.
create policy "own or assigned reports" on public.complaints for select to authenticated using (
 reporter_id=auth.uid() or exists(select 1 from public.profiles p where p.id=auth.uid() and (p.role='admin' or(p.role='authority' and p.department_id=complaints.department_id))));
create policy "citizen creates initial complaint" on public.complaints for insert to authenticated with check (reporter_id=auth.uid() and status='Reported' and department_id is null);
create policy "own evidence reads" on public.evidence for select to authenticated using (exists(select 1 from public.complaints c where c.id=complaint_id));
create policy "history reads" on public.status_history for select to authenticated using (exists(select 1 from public.complaints c where c.id=complaint_id));
create policy "own confirmations" on public.confirmations for select to authenticated using (citizen_id=auth.uid());
create policy "own review reads" on public.ai_reviews for select to authenticated using(exists(select 1 from public.complaints c where c.id=complaint_id));
-- Deliberately no direct client update permissions, authority role writes, public storage,
-- or status history writes. Implement trusted server RPCs for role-scoped transitions
-- and append-only audit records before enabling a shared deployment.
create index complaints_category_idx on public.complaints(category,status);
create index complaints_department_idx on public.complaints(department_id);
insert into public.departments(name) values ('Roads & infrastructure'),('Sanitation'),('Water services'),('Drainage services'),('Electrical services'),('General services');
