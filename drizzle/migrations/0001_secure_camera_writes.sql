REVOKE INSERT, UPDATE ON public.cameras FROM authenticated;
GRANT INSERT(name,channel,host,port,username,rtsp_url,model), UPDATE(name,channel,host,port,username,rtsp_url,model) ON public.cameras TO authenticated;
CREATE FUNCTION public.save_camera_secure(camera_data jsonb, camera_password text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE saved_id uuid;
BEGIN
IF camera_data->>'id' IS NOT NULL THEN
UPDATE public.cameras SET name=camera_data->>'name',channel=(camera_data->>'channel')::integer,host=camera_data->>'host',port=(camera_data->>'port')::integer,username=camera_data->>'username',rtsp_url=camera_data->>'rtsp_url',model=camera_data->>'model',status='offline',last_checked_at=NULL WHERE id=(camera_data->>'id')::uuid RETURNING id INTO saved_id;
IF saved_id IS NULL THEN RAISE EXCEPTION 'Camera not found'; END IF;
ELSE
INSERT INTO public.cameras(name,channel,host,port,username,rtsp_url,model) VALUES(camera_data->>'name',(camera_data->>'channel')::integer,camera_data->>'host',(camera_data->>'port')::integer,camera_data->>'username',camera_data->>'rtsp_url',camera_data->>'model') RETURNING id INTO saved_id;
END IF;
IF camera_password IS NOT NULL THEN INSERT INTO public.camera_credentials(camera_id,password_ciphertext) VALUES(saved_id,camera_password) ON CONFLICT(camera_id) DO UPDATE SET password_ciphertext=excluded.password_ciphertext; END IF;
RETURN saved_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_camera_secure(jsonb,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_camera_secure(jsonb,text) TO service_role;