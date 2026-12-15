
select cron.schedule('appstore-monitor-hourly', '7 * * * *', $$
  select net.http_post(
    url := 'https://tfakhjzwxsvbcfuiqhrg.supabase.co/functions/v1/appstore-monitor',
    headers := '{"Content-Type":"application/json","apikey":"sb_publishable_7l563GFjobOZUWgx_ABTbw_E9lm4M3J"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
$$);
