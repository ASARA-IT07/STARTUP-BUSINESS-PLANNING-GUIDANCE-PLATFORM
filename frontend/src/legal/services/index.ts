import { httpServices } from "@/legal/services/http";
import { mockServices } from "@/legal/services/mock";
import type { Services } from "@/legal/services/types";

export const services: Services =
  process.env.NEXT_PUBLIC_LEGAL_API_MODE === "http"
    ? httpServices
    : mockServices;
