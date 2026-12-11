import type { Field } from "./json-form";

export function nodeFields(n?: { name: string; location: string; ipAddress: string; totalCpu: number; totalRamMb: number; diskGb: number }): Field[] {
  return [
    { name: "name", label: "Node name", required: true, defaultValue: n?.name, placeholder: "sg-01" },
    { name: "location", label: "Location", required: true, defaultValue: n?.location, placeholder: "Singapore" },
    { name: "ipAddress", label: "IP address", required: true, defaultValue: n?.ipAddress, placeholder: "203.0.113.10" },
    { name: "totalCpu", label: "Total CPU (vCPU)", type: "number", required: true, defaultValue: n?.totalCpu ?? 2 },
    { name: "totalRamMb", label: "Total RAM (MB)", type: "number", required: true, defaultValue: n?.totalRamMb ?? 4096, },
    { name: "diskGb", label: "Disk (GB)", type: "number", required: true, defaultValue: n?.diskGb ?? 50 },
  ];
}
