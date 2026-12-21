import { queryOptions } from "@tanstack/react-query";
import { getMonitor, getCamera } from "./cameras.functions";
import { getRecordings } from "./recordings.functions";
export const monitorQuery = (filter = "", page = 1) =>
  queryOptions({
    queryKey: ["monitor", filter, page],
    queryFn: () => getMonitor({ data: { filter, page } }),
    staleTime: 30000,
    retry: false,
  });

export const cameraQuery = (id: string) =>
  queryOptions({
    queryKey: ["monitor", "camera", id],
    queryFn: () => getCamera({ data: { id } }),
    staleTime: 30000,
    retry: false,
  });

export const recordingsQuery = (cameraId: string) =>
  queryOptions({
    queryKey: ["recordings", cameraId],
    queryFn: () => getRecordings({ data: { cameraId } }),
    staleTime: 30000,
    retry: false,
  });
