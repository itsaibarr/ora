-- entries
alter table entries enable row level security;
create policy "Users manage own entries" on entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- tasks
alter table tasks enable row level security;
create policy "Users manage own tasks" on tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- events
alter table events enable row level security;
create policy "Users manage own events" on events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ideas
alter table ideas enable row level security;
create policy "Users manage own ideas" on ideas for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- reflections
alter table reflections enable row level security;
create policy "Users manage own reflections" on reflections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
