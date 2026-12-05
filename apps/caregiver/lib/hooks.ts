"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getCheckIns,
  getEscalations,
  getLocation,
  getPatient,
  getSchedules,
  listPatients,
} from "./api";

export function usePatients() {
  return useQuery({ queryKey: ["patients"], queryFn: listPatients });
}

export function useEscalations() {
  return useQuery({ queryKey: ["escalations"], queryFn: getEscalations });
}

export function usePatient(id?: string) {
  return useQuery({
    queryKey: ["patient", id],
    queryFn: () => getPatient(id!),
    enabled: Boolean(id),
  });
}

export function useSchedules(patientId?: string) {
  return useQuery({
    queryKey: ["schedules", patientId],
    queryFn: () => getSchedules(patientId!),
    enabled: Boolean(patientId),
  });
}

export function useCheckIns(patientId?: string) {
  return useQuery({
    queryKey: ["checkins", patientId],
    queryFn: () => getCheckIns(patientId!),
    enabled: Boolean(patientId),
  });
}

export function useLocation(patientId?: string) {
  return useQuery({
    queryKey: ["location", patientId],
    queryFn: () => getLocation(patientId!),
    enabled: Boolean(patientId),
  });
}
