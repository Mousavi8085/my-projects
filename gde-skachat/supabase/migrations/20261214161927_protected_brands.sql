
create table public.protected_brands (
  id bigint generated always as identity primary key,
  brand text not null,
  keywords text[] not null,
  domains text[] not null
);
alter table public.protected_brands enable row level security;

insert into public.protected_brands (brand, keywords, domains) values
('Сбербанк', array['сбер','sber','сбербанк','sberbank','сбербанконлайн','sberbankonline'], array['sberbank.ru','sber.ru','sberbank.com']),
('Альфа-Банк', array['альфабанк','alfabank','alfa','альфа'], array['alfabank.ru','alfa-bank.ru','alfabank.com']),
('Т-Банк', array['тбанк','tbank','тинькофф','tinkoff','tinkof','тинькоф'], array['tbank.ru','tinkoff.ru','t-bank.ru']),
('ВТБ', array['втб','vtb','втбонлайн','vtbonline'], array['vtb.ru','vtb.com']),
('Газпромбанк', array['газпромбанк','gazprombank','гпб','gpb'], array['gazprombank.ru','gpb.ru']),
('Райффайзенбанк', array['райффайзен','raiffeisen','raif','райф'], array['raiffeisen.ru']),
('Росбанк', array['росбанк','rosbank'], array['rosbank.ru']),
('Совкомбанк', array['совкомбанк','sovcombank','халва','halva'], array['sovcombank.ru','halvacard.ru']),
('Почта Банк', array['почтабанк','pochtabank'], array['pochtabank.ru']),
('Озон', array['озон','ozon','озонбанк','ozonbank'], array['ozon.ru','ozon.com','ozonbank.ru']),
('Wildberries', array['wildberries','вайлдберриз','валдберис','wb'], array['wildberries.ru','wb.ru','wildberries.com']),
('Госуслуги', array['госуслуги','gosuslugi','gosuslugi'], array['gosuslugi.ru']),
('ВКонтакте', array['вконтакте','vkontakte','vk','вк'], array['vk.com','vk.ru','vkontakte.ru']),
('MAX', array['max','макс'], array['max.ru']),
('Яндекс', array['яндекс','yandex'], array['yandex.ru','ya.ru','yandex.com']),
('МТС', array['мтс','mts'], array['mts.ru','mtsbank.ru']),
('МегаФон', array['мегафон','megafon'], array['megafon.ru']),
('Билайн', array['билайн','beeline'], array['beeline.ru']);

-- returns brand name when name/domain looks like a protected brand but the domain is not official
create or replace function public.brand_conflict(p_name text, p_domain text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  b record; kw text; ok boolean;
  dom text := lower(coalesce(p_domain, ''));
  nm text := lower(coalesce(p_name, ''));
  toks text[] := regexp_split_to_array(nm || ' ' || dom, '[^a-zа-яё0-9]+');
  compact text := regexp_replace(nm || ' ' || dom, '[^a-zа-яё0-9]', '', 'g');
  hit boolean;
begin
  for b in select * from public.protected_brands loop
    hit := false;
    foreach kw in array b.keywords loop
      if kw = any(toks) or (length(kw) >= 5 and position(kw in compact) > 0) then hit := true; exit; end if;
    end loop;
    if hit then
      ok := false;
      foreach kw in array b.domains loop
        if dom = kw or right(dom, length(kw) + 1) = '.' || kw then ok := true; exit; end if;
      end loop;
      if not ok then return b.brand; end if;
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.brand_conflict(text, text) from public, anon, authenticated;

create or replace function public.apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare br text;
begin
  new.updated_at := now();
  if not public.is_admin() and current_user <> 'service_role' then
    if tg_op = 'INSERT' then
      new.owner := auth.uid();
      new.verified := false;
    else
      new.owner := old.owner;
      new.verified := old.verified;
      if new.domain is distinct from old.domain then new.verified := false; end if;
      if new.status = 'pub' and old.status <> 'pub' then new.status := old.status; end if;
    end if;
    if new.status in ('pub','review') and not new.verified then new.status := 'draft'; end if;
    if tg_op = 'INSERT' or new.name is distinct from old.name or new.domain is distinct from old.domain then
      br := public.brand_conflict(new.name, new.domain);
      if br is not null then
        raise exception 'Защищённый бренд «%»', br using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.apps_guard() from public, anon, authenticated;
