begin;
create table public.vton_combo_refs (
 combo_id uuid primary key references public.combo_kits(id) on delete cascade,
 shirt_image_url text not null check (shirt_image_url like 'https://%'),
 pant_image_url text not null check (pant_image_url like 'https://%'),
 check (shirt_image_url<>pant_image_url)
);
create table public.vton_jobs (
 job_id uuid primary key, session_id uuid not null references auth.users(id) on delete cascade,
 combo_id uuid not null references public.combo_kits(id) on delete cascade, provider_task_id text unique,
 status text not null default 'pending' check(status in ('pending','completed','failed')),
 result_url text, failure_code text, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '15 minutes',
 check((status='completed')=(result_url is not null))
);
create index vton_jobs_session_time on public.vton_jobs(session_id,created_at);
create index vton_jobs_created on public.vton_jobs(created_at);
alter table public.vton_jobs enable row level security;
alter table public.vton_combo_refs enable row level security;
revoke all on public.vton_jobs,public.vton_combo_refs from anon,authenticated;
grant select,insert,update,delete on public.vton_jobs to service_role;
grant select on public.vton_combo_refs to service_role;
create function public.reserve_vton_job(p_job uuid,p_session uuid,p_combo uuid) returns jsonb language plpgsql set search_path='' as $$
declare j public.vton_jobs%rowtype;
begin
 perform pg_advisory_xact_lock(871224901);
 select * into j from public.vton_jobs where job_id=p_job;
 if found then
  if j.session_id<>p_session or j.combo_id<>p_combo or j.expires_at<=now() then return jsonb_build_object('outcome','conflict'); end if;
  return jsonb_build_object('outcome','existing','status',j.status);
 end if;
 if (select count(*) from public.vton_jobs where session_id=p_session and created_at>now()-interval '10 minutes')>=3
 or (select count(*) from public.vton_jobs where created_at>now()-interval '24 hours')>=50
 then return jsonb_build_object('outcome','limited'); end if;
 insert into public.vton_jobs(job_id,session_id,combo_id) values(p_job,p_session,p_combo);
 return jsonb_build_object('outcome','created');
end$$;
revoke all on function public.reserve_vton_job(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_vton_job(uuid,uuid,uuid) to service_role;
commit;
