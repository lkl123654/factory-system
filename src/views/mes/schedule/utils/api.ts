import { http } from "@/utils/http";
import type { ApiResult, ScheduleForm, ScheduleWeek } from "./types";

export const getScheduleWeek = (start?: string) =>
  http.request<ApiResult<ScheduleWeek>>("get", "/mes/schedule/week", {
    params: start ? { start } : {}
  });

export const saveSchedule = (data: ScheduleForm) =>
  http.request<ApiResult<unknown>>("post", "/mes/schedule/save", { data });

export const deleteSchedule = (id: number) =>
  http.request<ApiResult<unknown>>("post", "/mes/schedule/delete", {
    data: { id }
  });
