-- NWSDB Akkaraipattu Region — Staff & Hierarchy System
-- Supabase PostgreSQL schema + Row Level Security (Regional Manager only)

create extension if not exists pgcrypto;

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  node_id text not null,
  emp_no text not null unique,
  full_name text not null,
  designation text not null default '',
  grade text not null default '',
  phone text not null default '',
  whatsapp_number text,
  emergency_contact text,
  email text,
  nic text,
  home_address text,
  station text not null default '',
  employment_type text not null check (employment_type in ('Permanent', 'Contract', 'Casual', 'Trainee')),
  status text not null check (status in ('Active', 'Field Duty', 'On Leave', 'Acting')),
  joined_date date not null,
  pension_date date,
  shift_or_route text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_pension_after_joined check (pension_date is null or pension_date >= joined_date)
);

create index if not exists idx_staff_node_id on public.staff (node_id);
create index if not exists idx_staff_emp_no on public.staff (emp_no);
create unique index if not exists idx_staff_emp_no_lower on public.staff (lower(emp_no));

create or replace function public.set_staff_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_staff_updated_at on public.staff;
create trigger trg_staff_updated_at
before update on public.staff
for each row
execute function public.set_staff_updated_at();

grant usage on schema public to authenticated;
revoke all on public.staff from anon, public;
grant select, insert, update, delete on public.staff to authenticated;

alter table public.staff enable row level security;

-- Regional Manager (O&M) exclusive access policies.
-- Also disable public sign-ups in Supabase Auth -> Providers -> Email.

drop policy if exists "RM select staff" on public.staff;
create policy "RM select staff"
on public.staff
for select
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM insert staff" on public.staff;
create policy "RM insert staff"
on public.staff
for insert
to authenticated
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM update staff" on public.staff;
create policy "RM update staff"
on public.staff
for update
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM delete staff" on public.staff;
create policy "RM delete staff"
on public.staff
for delete
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);


-- ============================================================================
-- Editable Organizational Hierarchy (public.org_nodes)
-- ============================================================================

create table if not exists public.org_nodes (
  id text primary key,
  parent_id text references public.org_nodes(id) on update cascade on delete restrict,
  sort_order integer not null default 0,
  code text not null,
  title text not null,
  subtitle text,
  category text not null check (
    category in (
      'executive',
      'commercial',
      'laboratory',
      'it',
      'engineering',
      'social',
      'mechanical',
      'finance',
      'area_akkaraipattu',
      'area_kalmunai'
    )
  ),
  kind text not null check (
    kind in (
      'executive',
      'division_head',
      'supervisory',
      'administrative',
      'technical',
      'wss',
      'facility',
      'field_group'
    )
  ),
  approved_cadre integer not null default 0 check (approved_cadre >= 0),
  location text,
  responsibilities jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint org_nodes_not_self_parent check (parent_id is distinct from id),
  constraint org_nodes_only_root_null_parent check (
    (id = 'rm-om' and parent_id is null) or (id <> 'rm-om' and parent_id is not null)
  )
);

create index if not exists idx_org_nodes_parent_sort
  on public.org_nodes (parent_id, sort_order, id);

drop trigger if exists trg_org_nodes_updated_at on public.org_nodes;
create trigger trg_org_nodes_updated_at
before update on public.org_nodes
for each row
execute function public.set_staff_updated_at();

create or replace function public.prevent_org_node_cycle()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and old.id = 'rm-om' and new.parent_id is distinct from null then
    raise exception 'Root level rm-om cannot be moved under another parent.';
  end if;

  if new.id <> 'rm-om' and new.parent_id is null then
    raise exception 'Only root level rm-om may have a null parent.';
  end if;

  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'Circular hierarchy detected: a level cannot be its own parent.';
    end if;

    if exists (
      with recursive ancestors as (
        select id, parent_id
        from public.org_nodes
        where id = new.parent_id
        union all
        select n.id, n.parent_id
        from public.org_nodes n
        join ancestors a on a.parent_id = n.id
      )
      select 1 from ancestors where id = new.id
    ) then
      raise exception 'Circular hierarchy detected: cannot move a level under one of its descendants.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_org_nodes_prevent_cycle on public.org_nodes;
create trigger trg_org_nodes_prevent_cycle
before insert or update of parent_id on public.org_nodes
for each row
execute function public.prevent_org_node_cycle();

create or replace function public.prevent_root_org_node_delete()
returns trigger
language plpgsql
as $$
begin
  if old.id = 'rm-om' then
    raise exception 'Root level rm-om cannot be deleted.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_org_nodes_protect_root on public.org_nodes;
create trigger trg_org_nodes_protect_root
before delete on public.org_nodes
for each row
execute function public.prevent_root_org_node_delete();

revoke all on public.org_nodes from anon, public;
grant select, insert, update, delete on public.org_nodes to authenticated;

alter table public.org_nodes enable row level security;

drop policy if exists "RM select org_nodes" on public.org_nodes;
create policy "RM select org_nodes"
on public.org_nodes
for select
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM insert org_nodes" on public.org_nodes;
create policy "RM insert org_nodes"
on public.org_nodes
for insert
to authenticated
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM update org_nodes" on public.org_nodes;
create policy "RM update org_nodes"
on public.org_nodes
for update
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
)
with check (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

drop policy if exists "RM delete org_nodes" on public.org_nodes;
create policy "RM delete org_nodes"
on public.org_nodes
for delete
to authenticated
using (
  lower(coalesce(auth.jwt() ->> 'email', '')) = lower('hahamdhi2005@gmail.com')
);

-- Idempotent seed of the 89 NWSDB Akkaraipattu Regional hierarchy levels
insert into public.org_nodes (id, parent_id, sort_order, code, title, subtitle, category, kind, approved_cadre, location, responsibilities)
values
  ('rm-om', null, 0, 'RM-AKP', 'REGIONAL MANAGER (O&M)', 'NWSDB Akkaraipattu Region Head', 'executive', 'executive', 1, 'Regional Support Centre — Akkaraipattu', '["Overall Operations & Maintenance leadership for Akkaraipattu Region","Regional budget oversight, NRW reduction & service continuity","Coordination across 9 functional divisions and 13+ WSS units"]'::jsonb),
  ('div-1-commercial', 'rm-om', 0, 'DIV-01', '1. COMMERCIAL OFFICER', 'Revenue, Billing & Customer Relations', 'commercial', 'division_head', 1, 'Regional Office — Akkaraipattu', '["Regional revenue collection, billing accuracy & arrears control","Customer grievance resolution & commercial policy compliance"]'::jsonb),
  ('comm-assistant', 'div-1-commercial', 0, 'COM-ASST', 'COMMERCIAL ASSISTANT', 'Billing & Field Commercial Coordination', 'commercial', 'supervisory', 1, 'Regional Office — Akkaraipattu', '["Supervise meter reading cycles & commercial clerical units","Verify new connection estimates & disconnection orders"]'::jsonb),
  ('comm-mri', 'comm-assistant', 0, 'COM-MRI', 'MRI', 'Meter Reading Inspector', 'commercial', 'supervisory', 2, 'Akkaraipattu & Kalmunai Zones', '["Inspect abnormal meter readings & defective consumer meters","Audit meter reader route coverage & spot billing"]'::jsonb),
  ('comm-meter-readers', 'comm-mri', 0, 'COM-MR', 'METER READERS', 'Field Meter Reading & Spot Billing Team', 'commercial', 'field_group', 10, 'All Regional Billing Routes', '["Monthly consumer meter reading & spot bill delivery","Report tampered, stuck, or leaking consumer meters"]'::jsonb),
  ('comm-admin-staff', 'comm-assistant', 1, 'COM-ADM', 'ADMINISTRATIVE STAFF', 'Commercial Clerical & Support Section', 'commercial', 'administrative', 1, 'Regional Office — Akkaraipattu', '["Manage commercial correspondence, HR records & customer files"]'::jsonb),
  ('comm-ma-cr', 'comm-admin-staff', 0, 'COM-MACR', 'MA (CR)', 'Management Assistant — Customer Relations', 'commercial', 'administrative', 2, 'Regional Office — Akkaraipattu', '["Handle new water connection applications & customer inquiries","Maintain consumer complaint register & SLA tracking"]'::jsonb),
  ('comm-ma-hr', 'comm-admin-staff', 1, 'COM-MAHR', 'MA (HR)', 'Management Assistant — Human Resources', 'commercial', 'administrative', 1, 'Regional Office — Akkaraipattu', '["Attendance, leave & personnel file administration for Commercial"]'::jsonb),
  ('comm-ma-rk', 'comm-admin-staff', 2, 'COM-MARK', 'MA (RK)', 'Management Assistant — Record Keeping', 'commercial', 'administrative', 2, 'Regional Office — Akkaraipattu', '["Billing ledgers, disconnection records & archival filing"]'::jsonb),
  ('comm-office-aid', 'comm-admin-staff', 3, 'COM-OA', 'OFFICE AID', 'Commercial Section Support Staff', 'commercial', 'field_group', 2, 'Regional Office — Akkaraipattu', '["Internal document dispatch, counter support & office upkeep"]'::jsonb),
  ('div-2-chemist', 'rm-om', 1, 'DIV-02', '2. CHEMIST', 'Regional Water Quality Control', 'laboratory', 'division_head', 1, 'Regional Water Quality Lab — Akkaraipattu', '["Ensure SLS 614 drinking water quality compliance across all WSS & WTP","Supervise chemical dosing optimization & bacteriological testing"]'::jsonb),
  ('lab-assistant', 'div-2-chemist', 0, 'LAB-ASST', 'LABORATORY ASSISTANT', 'Analytical Testing & Sampling Lead', 'laboratory', 'technical', 2, 'Regional Water Quality Lab', '["Conduct physical, chemical & microbiological water tests","Prepare daily lab test reports & chlorine residual logs"]'::jsonb),
  ('lab-attendant', 'lab-assistant', 0, 'LAB-ATT', 'LAB ATTENDANT', 'Field Sample Collection & Lab Prep', 'laboratory', 'field_group', 3, 'Regional Lab & WSS Sampling Points', '["Collect daily water samples from WTPs, reservoirs & distribution taps","Sterilize glassware & maintain lab reagents"]'::jsonb),
  ('lab-office-aid', 'lab-attendant', 0, 'LAB-OA', 'OFFICE AID', 'Laboratory Support Staff', 'laboratory', 'field_group', 1, 'Regional Water Quality Lab', '["Sample log dispatch, lab cleanliness & utility support"]'::jsonb),
  ('div-3-it', 'rm-om', 2, 'DIV-03', '3. SYSTEM ADMINISTRATOR - IT', 'Regional IT Infrastructure & Billing Systems', 'it', 'division_head', 1, 'IT Unit — Regional Office', '["Administer regional servers, billing databases & WAN connectivity","Cybersecurity, backups & digital workflow rollouts"]'::jsonb),
  ('it-sys-operator', 'div-3-it', 0, 'IT-SOP', 'SYSTEM OPERATOR', 'Billing Batch Processing & System Ops', 'it', 'technical', 2, 'IT Unit — Regional Office', '["Run billing cycles, upload handheld meter reader data & generate MIS"]'::jsonb),
  ('it-ma-co', 'it-sys-operator', 0, 'IT-MACO', 'MA (C/O)', 'Management Assistant — Computer Operator', 'it', 'administrative', 2, 'IT Unit — Regional Office', '["Data entry, digital record digitization & helpdesk logging"]'::jsonb),
  ('it-hw-tech', 'it-ma-co', 0, 'IT-HWT', 'HARDWARE TECHNICIAN', 'PC, Printer & Network Maintenance', 'it', 'technical', 2, 'Regional & Area Offices', '["Maintain workstations, printers, spot-billing handhelds & LANs"]'::jsonb),
  ('it-office-aid', 'it-hw-tech', 0, 'IT-OA', 'OFFICE AID', 'IT Unit Support Staff', 'it', 'field_group', 1, 'IT Unit — Regional Office', '["Equipment handling, stationery & IT office upkeep"]'::jsonb),
  ('div-4-eng-om', 'rm-om', 3, 'DIV-04', '4. ENGINEER (O&M)', 'Regional Operations & Maintenance Planning', 'engineering', 'division_head', 1, 'Regional Engineering Office — Akkaraipattu', '["Coordinate regional O&M capital works, NRW programs & technical approvals","Supervise engineering assistants, draughting & regional administration"]'::jsonb),
  ('eng-chief-clerk', 'div-4-eng-om', 0, 'ENG-CC', 'CHIEF CLERK', 'Regional Administration & Establishment Lead', 'engineering', 'supervisory', 1, 'Regional Office — Akkaraipattu', '["Lead regional clerical administration, establishment & correspondence"]'::jsonb),
  ('eng-cc-ma-wp', 'eng-chief-clerk', 0, 'ENG-MAWP', 'MA (W/P)', 'Management Assistant — Works & Projects', 'engineering', 'administrative', 2, 'Regional Office — Akkaraipattu', '["Tender files, contractor measurement bills & O&M work registers"]'::jsonb),
  ('eng-cc-ma-hr', 'eng-chief-clerk', 1, 'ENG-MAHR', 'MA (HR)', 'Management Assistant — Establishment & HR', 'engineering', 'administrative', 2, 'Regional Office — Akkaraipattu', '["Regional staff transfers, promotions, leave & personal files"]'::jsonb),
  ('eng-cc-messenger', 'eng-chief-clerk', 2, 'ENG-MSG', 'MESSENGER', 'Regional Dispatch & Mail Courier', 'engineering', 'field_group', 2, 'Regional Office — Akkaraipattu', '["Inter-office official mail delivery & bank/postal runs"]'::jsonb),
  ('eng-cc-office-aid', 'eng-chief-clerk', 3, 'ENG-CC-OA', 'OFFICE AID', 'General Administration Support Staff', 'engineering', 'field_group', 3, 'Regional Office — Akkaraipattu', '["Office hospitality, file movement & premises maintenance"]'::jsonb),
  ('eng-ea-om', 'div-4-eng-om', 1, 'ENG-EAOM', 'EA - O&M', 'Engineering Assistant — Operations & Maintenance', 'engineering', 'technical', 2, 'Regional Engineering Office', '["Field supervision of O&M rehabilitations, pipe extensions & estimates"]'::jsonb),
  ('eng-ma-stores', 'eng-ea-om', 0, 'ENG-MAST', 'MA - STORES', 'Management Assistant — Materials & Inventory', 'engineering', 'administrative', 2, 'Regional Engineering / Stores', '["Material requisitions, stock ledgers & pipe/fitting issue tracking"]'::jsonb),
  ('eng-stores-oa', 'eng-ma-stores', 0, 'ENG-ST-OA', 'OFFICE AID', 'Stores & Engineering Support Staff', 'engineering', 'field_group', 2, 'Regional Stores', '["Stores documentation support & material bin upkeep"]'::jsonb),
  ('eng-draughtsman', 'eng-ea-om', 1, 'ENG-DRT', 'DRAUGHTSMAN', 'CAD Mapping & Network As-Built Drawings', 'engineering', 'technical', 2, 'Drawing Office — Akkaraipattu', '["Prepare GIS/CAD pipeline layouts, BOQ drawings & scheme schematics"]'::jsonb),
  ('eng-ea-supply', 'div-4-eng-om', 2, 'ENG-EASUP', 'EA - SUPPLY', 'Engineering Assistant — Water Supply & Distribution', 'engineering', 'technical', 1, 'Regional Engineering Office', '["Monitor bulk water supply scheduling, pressure zones & WTP outputs"]'::jsonb),
  ('eng-supply-ma-hr', 'eng-ea-supply', 0, 'ENG-SUP-HR', 'MA (HR)', 'Management Assistant — Supply Section', 'engineering', 'administrative', 1, 'Regional Engineering Office', '["Shift roster coordination & supply unit administrative records"]'::jsonb),
  ('div-5-sociologist', 'rm-om', 4, 'DIV-05', '5. SOCIOLOGIST', 'Community Mobilization & Stakeholder Engagement', 'social', 'division_head', 1, 'Regional Office — Akkaraipattu', '["Community awareness on water conservation & hygiene","CBO coordination, school outreach & social impact assessments"]'::jsonb),
  ('div-6-mech', 'rm-om', 5, 'DIV-06', '6. MECHANICAL ENGINEER', 'Electromechanical Plants, Pumps & Fleet', 'mechanical', 'division_head', 1, 'Regional Mechanical Unit — Akkaraipattu', '["Maintenance of high-lift pumps, generators, dosing units & vehicles","Preventive mechanical maintenance across WTPs & WSS pump houses"]'::jsonb),
  ('mech-ea-vehicles', 'div-6-mech', 0, 'MEC-EA', 'EA - (MEC) (VEHICLES)', 'Engineering Assistant — Mechanical & Fleet', 'mechanical', 'technical', 1, 'Regional Mechanical & Transport Yard', '["Fleet scheduling, vehicle servicing, fuel audits & breakdown recovery"]'::jsonb),
  ('mech-ma-hr', 'mech-ea-vehicles', 0, 'MEC-MAHR', 'MA (HR)', 'Management Assistant — Transport & Fleet Log', 'mechanical', 'administrative', 1, 'Transport Office — Akkaraipattu', '["Driver duty rosters, running charts & vehicle insurance renewals"]'::jsonb),
  ('mech-drivers', 'mech-ma-hr', 0, 'MEC-DRV', 'DRIVERS', 'Regional Fleet, Bowser & Crew Transport Drivers', 'mechanical', 'field_group', 9, 'Regional & Area Transport Pool', '["Operate water bowsers, double cabs, lorries & inspection vehicles","Maintain daily logbooks & basic vehicle safety checks"]'::jsonb),
  ('div-7-accountant', 'rm-om', 6, 'DIV-07', '7. ACCOUNTANT', 'Regional Financial Management & Audit', 'finance', 'division_head', 1, 'Accounts Division — Regional Office', '["Regional accounting, payroll, supplier payments & budgetary control","Internal audit compliance & monthly financial reporting to HQ"]'::jsonb),
  ('acc-assistant', 'div-7-accountant', 0, 'ACC-ASST', 'ACCOUNTS ASSISTANT', 'Vouchers, Payroll & Ledger Supervision', 'finance', 'supervisory', 2, 'Accounts Division — Regional Office', '["Verify payment vouchers, overtime claims & monthly bank reconciliations"]'::jsonb),
  ('acc-cashier', 'acc-assistant', 0, 'ACC-CSH', 'CASHIER', 'Regional Cash Counter & Daily Banking', 'finance', 'administrative', 2, 'Regional & Collection Counters', '["Collect consumer water bill payments & new connection deposits","Daily cash balancing & treasury bank deposits"]'::jsonb),
  ('acc-ma-accounts', 'acc-assistant', 1, 'ACC-MA', 'MA (ACCOUNTS)', 'Management Assistant — Accounts & Payroll', 'finance', 'administrative', 4, 'Accounts Division — Regional Office', '["Process salaries, contractor bills, petty cash & utility settlements"]'::jsonb),
  ('acc-office-aid', 'acc-assistant', 2, 'ACC-OA', 'OFFICE AID', 'Accounts Division Support Staff', 'finance', 'field_group', 2, 'Accounts Division — Regional Office', '["Voucher movement, ledger archiving & counter assistance"]'::jsonb),
  ('div-8-ae-akp', 'rm-om', 7, 'DIV-08', '8. AREA ENGINEER - AKKARAIPATTU', 'Akkaraipattu Operational Area (8 WSS + WTP + Workshop/Store)', 'area_akkaraipattu', 'division_head', 1, 'Area Engineer Office — Akkaraipattu', '["Manage all WSS operations, Sagamam WTP, Regional Workshop & Store","Oversee OICs, emergency repairs, NRW & customer service delivery"]'::jsonb),
  ('akp-ea', 'div-8-ae-akp', 0, 'AKP-EA', 'EA', 'Engineering Assistant — Akkaraipattu Area', 'area_akkaraipattu', 'technical', 2, 'Area Engineer Office — Akkaraipattu', '["Field inspections, pipeline estimates & technical supervision of WSSs"]'::jsonb),
  ('akp-ma', 'akp-ea', 0, 'AKP-MA', 'MA', 'Management Assistant — Akkaraipattu Area', 'area_akkaraipattu', 'administrative', 2, 'Area Engineer Office — Akkaraipattu', '["Area correspondence, job cards, attendance & consumer logs"]'::jsonb),
  ('akp-oa', 'akp-ma', 0, 'AKP-OA', 'OFFICE AID', 'Akkaraipattu Area Office Support', 'area_akkaraipattu', 'field_group', 2, 'Area Engineer Office — Akkaraipattu', '["Area office dispatch, filing support & visitor coordination"]'::jsonb),
  ('akp-wss-akkaraipattu', 'div-8-ae-akp', 1, 'WSS-AKP', 'AKKARAIPATTU WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Akkaraipattu Town & Suburbs', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-akkaraipattu-oic', 'akp-wss-akkaraipattu', 0, 'WSS-AKP-OIC', 'OIC', 'Officer In Charge — AKKARAIPATTU WSS', 'area_akkaraipattu', 'supervisory', 1, 'Akkaraipattu Town & Suburbs', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-akkaraipattu-ops', 'akp-wss-akkaraipattu-oic', 0, 'WSS-AKP-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 8, 'Akkaraipattu Town & Suburbs', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-wss-addalaichenai', 'div-8-ae-akp', 2, 'WSS-ADD', 'ADDALAICHENAI WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Addalaichenai DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-addalaichenai-oic', 'akp-wss-addalaichenai', 0, 'WSS-ADD-OIC', 'OIC', 'Officer In Charge — ADDALAICHENAI WSS', 'area_akkaraipattu', 'supervisory', 1, 'Addalaichenai DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-addalaichenai-ops', 'akp-wss-addalaichenai-oic', 0, 'WSS-ADD-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 6, 'Addalaichenai DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-wss-oluvil', 'div-8-ae-akp', 3, 'WSS-OLV', 'OLUVIL WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Oluvil & University Zone', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-oluvil-oic', 'akp-wss-oluvil', 0, 'WSS-OLV-OIC', 'OIC', 'Officer In Charge — OLUVIL WSS', 'area_akkaraipattu', 'supervisory', 1, 'Oluvil & University Zone', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-oluvil-ops', 'akp-wss-oluvil-oic', 0, 'WSS-OLV-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 5, 'Oluvil & University Zone', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-regional-workshop', 'div-8-ae-akp', 4, 'AKP-RWK', 'REGIONAL WORKSHOP', 'Pump Overhaul, Welding & Fabrication Yard', 'area_akkaraipattu', 'facility', 6, 'Akkaraipattu Industrial Yard', '["Pump motor rewinding, valve fabrication & emergency mechanical repairs","Meter testing bench & heavy pipe welding support"]'::jsonb),
  ('akp-regional-store', 'div-8-ae-akp', 5, 'AKP-RST', 'REGIONAL STORE', 'Pipes, Fittings, Chemicals & Spare Parts Depot', 'area_akkaraipattu', 'facility', 5, 'Akkaraipattu Central Store', '["Receive, store & issue uPVC/DI pipes, valves, meters & alum/chlorine","Maintain stock cards, bin audits & emergency repair kits"]'::jsonb),
  ('akp-wss-nintavur', 'div-8-ae-akp', 6, 'WSS-NTV', 'NINTAVUR WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Nintavur DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-nintavur-oic', 'akp-wss-nintavur', 0, 'WSS-NTV-OIC', 'OIC', 'Officer In Charge — NINTAVUR WSS', 'area_akkaraipattu', 'supervisory', 1, 'Nintavur DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-nintavur-ops', 'akp-wss-nintavur-oic', 0, 'WSS-NTV-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 5, 'Nintavur DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-wss-irakkamam', 'div-8-ae-akp', 7, 'WSS-IRK', 'IRAKKAMAM WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Irakkamam DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-irakkamam-oic', 'akp-wss-irakkamam', 0, 'WSS-IRK-OIC', 'OIC', 'Officer In Charge — IRAKKAMAM WSS', 'area_akkaraipattu', 'supervisory', 1, 'Irakkamam DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-irakkamam-ops', 'akp-wss-irakkamam-oic', 0, 'WSS-IRK-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 5, 'Irakkamam DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-sagamam-wtp', 'div-8-ae-akp', 8, 'WTP-SGM', 'SAGAMAM WTP', 'Sagamam Water Treatment Plant', 'area_akkaraipattu', 'facility', 1, 'Sagamam Tank / Treatment Complex', '["Raw water intake, coagulation, sedimentation, filtration & chlorination","Bulk treated water transmission to regional distribution networks"]'::jsonb),
  ('akp-sagamam-wtp-ops', 'akp-sagamam-wtp', 0, 'WTP-SGM-OPS', 'OPERATIONAL STAFF', 'Treatment Plant Operators, Chemical Dosers & Shift Crew', 'area_akkaraipattu', 'field_group', 9, 'Sagamam Water Treatment Plant', '["24/7 treatment plant shift operations & filter backwashing","Alum/lime/chlorine dosing & hourly turbidity/residual monitoring"]'::jsonb),
  ('akp-wss-thirukkovil', 'div-8-ae-akp', 9, 'WSS-THK', 'THIRUKKOVIL WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Thirukkovil DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-thirukkovil-oic', 'akp-wss-thirukkovil', 0, 'WSS-THK-OIC', 'OIC', 'Officer In Charge — THIRUKKOVIL WSS', 'area_akkaraipattu', 'supervisory', 1, 'Thirukkovil DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-thirukkovil-ops', 'akp-wss-thirukkovil-oic', 0, 'WSS-THK-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 5, 'Thirukkovil DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('akp-wss-pottuvil', 'div-8-ae-akp', 10, 'WSS-PTV', 'POTTUVIL WSS', 'Water Supply Scheme', 'area_akkaraipattu', 'wss', 0, 'Pottuvil & Arugam Bay Zone', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('akp-wss-pottuvil-oic', 'akp-wss-pottuvil', 0, 'WSS-PTV-OIC', 'OIC', 'Officer In Charge — POTTUVIL WSS', 'area_akkaraipattu', 'supervisory', 1, 'Pottuvil & Arugam Bay Zone', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('akp-wss-pottuvil-ops', 'akp-wss-pottuvil-oic', 0, 'WSS-PTV-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_akkaraipattu', 'field_group', 6, 'Pottuvil & Arugam Bay Zone', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('div-9-ae-klm', 'rm-om', 8, 'DIV-09', '9. AREA ENGINEER - KALMUNAI', 'Kalmunai Operational Area (5 WSS Units)', 'area_kalmunai', 'division_head', 1, 'Area Engineer Office — Kalmunai', '["Manage all Kalmunai Area Water Supply Schemes & distribution networks","Oversee OICs, leak repairs, service connections & consumer supply"]'::jsonb),
  ('klm-ea', 'div-9-ae-klm', 0, 'KLM-EA', 'EA', 'Engineering Assistant — Kalmunai Area', 'area_kalmunai', 'technical', 2, 'Area Engineer Office — Kalmunai', '["Technical inspections, new main extensions & contractor supervision"]'::jsonb),
  ('klm-ma', 'klm-ea', 0, 'KLM-MA', 'MA', 'Management Assistant — Kalmunai Area', 'area_kalmunai', 'administrative', 2, 'Area Engineer Office — Kalmunai', '["Area correspondence, work orders & staff attendance tracking"]'::jsonb),
  ('klm-oa', 'klm-ma', 0, 'KLM-OA', 'OFFICE AID', 'Kalmunai Area Office Support', 'area_kalmunai', 'field_group', 2, 'Area Engineer Office — Kalmunai', '["Document dispatch, filing support & area office upkeep"]'::jsonb),
  ('klm-wss-kalmunai', 'div-9-ae-klm', 1, 'WSS-KLM', 'KALMUNAI WSS', 'Water Supply Scheme', 'area_kalmunai', 'wss', 0, 'Kalmunai Municipal Zone', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('klm-wss-kalmunai-oic', 'klm-wss-kalmunai', 0, 'WSS-KLM-OIC', 'OIC', 'Officer In Charge — KALMUNAI WSS', 'area_kalmunai', 'supervisory', 1, 'Kalmunai Municipal Zone', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('klm-wss-kalmunai-ops', 'klm-wss-kalmunai-oic', 0, 'WSS-KLM-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_kalmunai', 'field_group', 8, 'Kalmunai Municipal Zone', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('klm-wss-karaithivu', 'div-9-ae-klm', 2, 'WSS-KRT', 'KARAITHIVU WSS', 'Water Supply Scheme', 'area_kalmunai', 'wss', 0, 'Karaithivu DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('klm-wss-karaithivu-oic', 'klm-wss-karaithivu', 0, 'WSS-KRT-OIC', 'OIC', 'Officer In Charge — KARAITHIVU WSS', 'area_kalmunai', 'supervisory', 1, 'Karaithivu DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('klm-wss-karaithivu-ops', 'klm-wss-karaithivu-oic', 0, 'WSS-KRT-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_kalmunai', 'field_group', 5, 'Karaithivu DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('klm-wss-sainthamaruthu', 'div-9-ae-klm', 3, 'WSS-STM', 'SAINTHAMARUTHU WSS', 'Water Supply Scheme', 'area_kalmunai', 'wss', 0, 'Sainthamaruthu DS Division', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('klm-wss-sainthamaruthu-oic', 'klm-wss-sainthamaruthu', 0, 'WSS-STM-OIC', 'OIC', 'Officer In Charge — SAINTHAMARUTHU WSS', 'area_kalmunai', 'supervisory', 1, 'Sainthamaruthu DS Division', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('klm-wss-sainthamaruthu-ops', 'klm-wss-sainthamaruthu-oic', 0, 'WSS-STM-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_kalmunai', 'field_group', 5, 'Sainthamaruthu DS Division', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('klm-wss-maruthamunai', 'div-9-ae-klm', 4, 'WSS-MRM', 'MARUTHAMUNAI WSS', 'Water Supply Scheme', 'area_kalmunai', 'wss', 0, 'Maruthamunai Coastal Zone', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('klm-wss-maruthamunai-oic', 'klm-wss-maruthamunai', 0, 'WSS-MRM-OIC', 'OIC', 'Officer In Charge — MARUTHAMUNAI WSS', 'area_kalmunai', 'supervisory', 1, 'Maruthamunai Coastal Zone', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('klm-wss-maruthamunai-ops', 'klm-wss-maruthamunai-oic', 0, 'WSS-MRM-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_kalmunai', 'field_group', 5, 'Maruthamunai Coastal Zone', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb),
  ('klm-wss-central-camp', 'div-9-ae-klm', 5, 'WSS-CCP', 'CENTRAL CAMP WSS', 'Water Supply Scheme', 'area_kalmunai', 'wss', 0, 'Central Camp / Navithanveli Zone', '["24/7 potable water distribution & pressure management","Consumer service connections & leak rectification","Daily pumping, chlorination & reservoir monitoring"]'::jsonb),
  ('klm-wss-central-camp-oic', 'klm-wss-central-camp', 0, 'WSS-CCP-OIC', 'OIC', 'Officer In Charge — CENTRAL CAMP WSS', 'area_kalmunai', 'supervisory', 1, 'Central Camp / Navithanveli Zone', '["Supervise scheme operations, shift rosters & maintenance","Coordinate emergency burst repairs & water quality checks","Report daily production & NRW metrics to Area Engineer"]'::jsonb),
  ('klm-wss-central-camp-ops', 'klm-wss-central-camp-oic', 0, 'WSS-CCP-OPS', 'OPERATIONAL STAFF', 'Pump Operators, Pipe Fitters, Valve & Treatment Staff', 'area_kalmunai', 'field_group', 5, 'Central Camp / Navithanveli Zone', '["Pump house shift operation & intake monitoring","Valve regulation, pipeline maintenance & line repairs","New connection plumbing & meter installation support"]'::jsonb)
on conflict (id) do nothing;

-- Referential integrity from staff.node_id -> org_nodes.id
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'staff_node_id_fkey'
      and conrelid = 'public.staff'::regclass
  ) then
    alter table public.staff
      add constraint staff_node_id_fkey
      foreign key (node_id)
      references public.org_nodes(id)
      on update cascade
      on delete restrict;
  end if;
end
$$;

-- Atomic move / reparent / reorder RPC (RLS enforced via security invoker)
create or replace function public.move_org_node(
  p_node_id text,
  p_new_parent_id text,
  p_new_sort_order integer default null
)
returns void
language plpgsql
security invoker
as $$
declare
  v_old_parent_id text;
  v_siblings text[];
  v_count integer;
  v_target_idx integer;
  v_ordered text[];
begin
  if p_node_id = 'rm-om' then
    raise exception 'Root level rm-om cannot be moved.';
  end if;

  if p_new_parent_id is null or trim(p_new_parent_id) = '' then
    raise exception 'A destination parent level is required.';
  end if;

  select parent_id into v_old_parent_id
  from public.org_nodes
  where id = p_node_id
  for update;

  if not found then
    raise exception 'Level % was not found.', p_node_id;
  end if;

  perform 1
  from public.org_nodes
  where id = p_new_parent_id
  for update;

  if not found then
    raise exception 'Destination parent level % does not exist.', p_new_parent_id;
  end if;

  if p_new_parent_id is distinct from v_old_parent_id then
    update public.org_nodes
    set parent_id = p_new_parent_id
    where id = p_node_id;

    with ranked_old as (
      select id, (row_number() over (order by sort_order asc, id asc) - 1)::integer as new_order
      from public.org_nodes
      where parent_id = v_old_parent_id
    )
    update public.org_nodes n
    set sort_order = r.new_order
    from ranked_old r
    where n.id = r.id and n.sort_order is distinct from r.new_order;
  end if;

  select coalesce(array_agg(id order by sort_order asc, id asc), array[]::text[])
  into v_siblings
  from public.org_nodes
  where parent_id = p_new_parent_id
    and id <> p_node_id;

  v_count := coalesce(array_length(v_siblings, 1), 0);
  v_target_idx := least(greatest(coalesce(p_new_sort_order, v_count), 0), v_count);

  if v_count = 0 then
    v_ordered := array[p_node_id];
  elsif v_target_idx = 0 then
    v_ordered := array[p_node_id] || v_siblings;
  elsif v_target_idx >= v_count then
    v_ordered := v_siblings || array[p_node_id];
  else
    v_ordered := v_siblings[1:v_target_idx] || array[p_node_id] || v_siblings[(v_target_idx + 1):v_count];
  end if;

  with desired as (
    select u.id, (u.ord - 1)::integer as new_order
    from unnest(v_ordered) with ordinality as u(id, ord)
  )
  update public.org_nodes n
  set sort_order = d.new_order
  from desired d
  where n.id = d.id and n.sort_order is distinct from d.new_order;
end;
$$;

-- Atomic delete with optional reassignment of staff & direct child levels
create or replace function public.delete_org_node(
  p_node_id text,
  p_target_node_id text default null
)
returns void
language plpgsql
security invoker
as $$
declare
  v_old_parent_id text;
  v_staff_count integer;
  v_child_count integer;
  v_base_sort integer;
begin
  if p_node_id = 'rm-om' then
    raise exception 'Root level rm-om cannot be deleted.';
  end if;

  select parent_id into v_old_parent_id
  from public.org_nodes
  where id = p_node_id
  for update;

  if not found then
    raise exception 'Level % was not found.', p_node_id;
  end if;

  select count(*) into v_staff_count
  from public.staff
  where node_id = p_node_id;

  select count(*) into v_child_count
  from public.org_nodes
  where parent_id = p_node_id;

  if v_staff_count > 0 or v_child_count > 0 then
    if p_target_node_id is null or trim(p_target_node_id) = '' then
      raise exception 'This level still contains % staff record(s) and % sub-level(s). Choose a target level to reassign them first.', v_staff_count, v_child_count;
    end if;

    perform 1
    from public.org_nodes
    where id = p_target_node_id
    for update;

    if not found then
      raise exception 'Target reassignment level % does not exist.', p_target_node_id;
    end if;

    if exists (
      with recursive subtree as (
        select id from public.org_nodes where id = p_node_id
        union all
        select n.id from public.org_nodes n join subtree s on n.parent_id = s.id
      )
      select 1 from subtree where id = p_target_node_id
    ) then
      raise exception 'Target reassignment level cannot be the deleted level or one of its descendants.';
    end if;

    if v_staff_count > 0 then
      update public.staff
      set node_id = p_target_node_id
      where node_id = p_node_id;
    end if;

    if v_child_count > 0 then
      select coalesce(max(sort_order), -1) + 1 into v_base_sort
      from public.org_nodes
      where parent_id = p_target_node_id
        and id <> p_node_id;

      with child_ranked as (
        select id, (v_base_sort + row_number() over (order by sort_order asc, id asc) - 1)::integer as new_order
        from public.org_nodes
        where parent_id = p_node_id
      )
      update public.org_nodes n
      set parent_id = p_target_node_id,
          sort_order = c.new_order
      from child_ranked c
      where n.id = c.id;
    end if;
  end if;

  delete from public.org_nodes
  where id = p_node_id;

  if v_old_parent_id is not null then
    with ranked as (
      select id, (row_number() over (order by sort_order asc, id asc) - 1)::integer as new_order
      from public.org_nodes
      where parent_id = v_old_parent_id
    )
    update public.org_nodes n
    set sort_order = r.new_order
    from ranked r
    where n.id = r.id and n.sort_order is distinct from r.new_order;
  end if;
end;
$$;

revoke all on function public.move_org_node(text, text, integer) from anon, public;
grant execute on function public.move_org_node(text, text, integer) to authenticated;

revoke all on function public.delete_org_node(text, text) from anon, public;
grant execute on function public.delete_org_node(text, text) to authenticated;
