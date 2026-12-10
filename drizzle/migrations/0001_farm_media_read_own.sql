create policy "Users read own farm media" on storage.objects for select to authenticated
  using (bucket_id = 'farm-media' and (storage.foldername(name))[1] = (select auth.uid())::text);