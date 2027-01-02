import { MOCK_DATA } from "@/legal/config/features";
import { httpServices } from "@/legal/services/http";
import { mockServices } from "@/legal/services/mock";
import type { Services } from "@/legal/services/types";

export const services: Services = MOCK_DATA ? mockServices : httpServices;
