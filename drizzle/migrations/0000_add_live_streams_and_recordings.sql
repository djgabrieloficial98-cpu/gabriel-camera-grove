ALTER TABLE public.cameras ADD COLUMN stream_url text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.cameras.stream_url IS 'HTTPS HLS manifest supplied by a real RTSP converter; empty until configured.';

CREATE TABLE public.camera_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  camera_id uuid NOT NULL REFERENCES public.cameras(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  duration_seconds integer,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX camera_recordings_camera_created_idx ON public.camera_recordings (camera_id, created_at desc);
GRANT SELECT, INSERT ON public.camera_recordings TO authenticated;
GRANT ALL ON public.camera_recordings TO service_role;
ALTER TABLE public.camera_recordings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authorized owner reads recordings" ON public.camera_recordings
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.camera_access WHERE camera_access.email = lower((SELECT auth.jwt()) ->> 'email')));
CREATE POLICY "Authorized owner creates recordings" ON public.camera_recordings
FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.camera_access WHERE camera_access.email = lower((SELECT auth.jwt()) ->> 'email')));

CREATE POLICY "Authorized owner reads recording files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'camera-recordings' AND EXISTS (SELECT 1 FROM public.camera_access WHERE camera_access.email = lower((SELECT auth.jwt()) ->> 'email')));
CREATE POLICY "Authorized owner uploads recording files" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'camera-recordings' AND EXISTS (SELECT 1 FROM public.camera_access WHERE camera_access.email = lower((SELECT auth.jwt()) ->> 'email')));