-- Run this in Supabase SQL editor after creating the tables.
-- Atomic pixel claiming: assigns only if pixel is unowned.

create or replace function public.claim_pixels(p_user_id uuid, p_pixels jsonb)
returns int
language plpgsql
security definer
as $$
declare
  p jsonb;
  x_i int;
  y_i int;
  c text;
  l text;
  claimed int := 0;
begin
  -- p_pixels is array of objects: [{x,y,color,link},...]
  for p in select * from jsonb_array_elements(p_pixels)
  loop
    x_i := (p->>'x')::int;
    y_i := (p->>'y')::int;
    c := coalesce(p->>'color', '#5b7cfa');
    l := nullif(p->>'link','');

    -- Insert if missing (unowned) or update only if currently unowned
    insert into public.pixels (x, y, owner_id, color, link, updated_at)
    values (x_i, y_i, p_user_id, c, l, now())
    on conflict (x, y) do update
      set owner_id = excluded.owner_id,
          color = excluded.color,
          link = excluded.link,
          updated_at = now()
      where public.pixels.owner_id is null;

    -- Rowcount tells if insert/update happened
    if found then
      claimed := claimed + 1;
    end if;
  end loop;

  return claimed;
end;
$$;

-- IMPORTANT: set function owner to postgres and prevent public execution if desired.
-- In Supabase you can restrict who can call it; webhook uses Service Role so it can call regardless.
