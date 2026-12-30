import { assistant } from "@/legal/services/http/assistant";
import {
  actions,
  business,
  deadlines,
  evidence,
  requirements,
} from "@/legal/services/http/owner";
import { curator, knowledge, review } from "@/legal/services/http/platform";
import type { Services } from "@/legal/services/types";

export const httpServices: Services = {
  curator,
  business,
  review,
  requirements,
  evidence,
  actions,
  deadlines,
  knowledge,
  assistant,
};
