import { httpServices } from "@/services/http";
import { mockServices } from "@/services/mock";
import type { Services } from "@/services/types";

export const services: Services =
  process.env.NEXT_PUBLIC_API_MODE === "http" ? httpServices : mockServices;
