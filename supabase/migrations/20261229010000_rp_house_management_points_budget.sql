-- Track points budget, weekly investment cap (max 2/week), initial staff validation, and narrative staff adjustments
alter table public.rp_house_management
  add column if not exists invested_points smallint not null default 0 check (invested_points >= 0),
  add column if not exists debt_penalty_points smallint not null default 0 check (debt_penalty_points >= 0),
  add column if not exists weekly_invested_points smallint not null default 0 check (weekly_invested_points between 0 and 2),
  add column if not exists staff_bonus_points smallint not null default 0,
  add column if not exists initial_submitted boolean not null default false,
  add column if not exists initial_validated boolean not null default false;
