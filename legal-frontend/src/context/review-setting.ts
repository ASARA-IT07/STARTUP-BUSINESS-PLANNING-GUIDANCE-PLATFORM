"use client";

import { REVIEW_DEFAULT, REVIEW_KEY } from "@/config/features";
import { createSessionStore } from "@/context/session-store";

const useStoredReview = createSessionStore(REVIEW_KEY, REVIEW_DEFAULT);

export function useReviewSetting() {
  const [value, setValue] = useStoredReview();
  return { reviewOn: value === "on", setValue };
}
