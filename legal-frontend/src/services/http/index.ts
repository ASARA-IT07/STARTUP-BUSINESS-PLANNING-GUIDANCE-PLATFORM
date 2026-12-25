import { assistant } from "@/services/http/assistant";
import {
  actions,
  business,
  deadlines,
  evidence,
  requirements,
} from "@/services/http/owner";
import { curator, knowledge, review } from "@/services/http/platform";
import type { Services } from "@/services/types";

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
