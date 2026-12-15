-- What a teacher reads of a child's progress (lib/progress-summary.ts), kept beside the document it was read from and
-- written in the same save, so the school panel never opens the document. A school pupil's account holds one child of
-- its own (matemo.children, made at its first sign-in), so a pupil's progress is saved the way a parent's child's is.

alter table matemo.child_states add column summary jsonb not null default '{}'::jsonb;

drop function matemo.save_state(uuid, uuid, integer, jsonb);

create function matemo.save_state(p_user_id uuid, p_child_id uuid, p_base_version integer, p_state jsonb, p_summary jsonb)
returns table (saved boolean, version integer)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_version integer;
begin
  if not exists (select 1 from matemo.children c where c.id = p_child_id and c.user_id = p_user_id) then
    raise exception 'child_not_found' using errcode = 'P0002';
  end if;

  insert into matemo.child_states as s (child_id, state, summary, version, updated_at)
  values (p_child_id, p_state, p_summary, 1, now())
  on conflict (child_id) do update
    set state = excluded.state, summary = excluded.summary, version = s.version + 1, updated_at = now()
    where s.version = p_base_version
  returning s.version into v_version;

  if v_version is not null then
    return query select true, v_version;
  else
    return query select false, s.version from matemo.child_states s where s.child_id = p_child_id;
  end if;
end;
$$;

revoke all on all functions in schema matemo from public, anon, authenticated;
grant execute on all functions in schema matemo to service_role;
