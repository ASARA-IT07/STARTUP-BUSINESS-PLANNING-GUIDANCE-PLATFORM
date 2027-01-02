import { backendRequest } from "@/lib/backend-api";
import { loadProgress } from "@/lib/onboarding/progress";
import { TEST_VALUES } from "@/legal/config/features";
import type { AccountService } from "@/legal/services/account.service";
import { request } from "@/legal/services/http/client";
import { isRole } from "@/legal/types/auth";

export const account: AccountService = {
  async getRoles() {
    const me = await request<{ roles: string[] }>("/me", { role: null });
    return me.roles.filter(isRole);
  },
};

// The questionnaire keeps its answers in this browser, and the Legal server decides
// what applies from the answers it has. So the browser's copy is saved on the server
// first, through the address made for it. Remove this once the questionnaire saves
// there itself.
export async function shareAnswers() {
  if (TEST_VALUES) return;
  const local = loadProgress();
  if (!local) return;
  const { answers, currentId, completed = false } = local;
  const path = "/onboarding/progress";
  try {
    const saved = await backendRequest<typeof local>(path).catch(() => null);
    const same =
      saved?.completed === completed && sameAnswers(saved.answers, answers);
    if (same) return;
    await backendRequest(path, {
      method: "PUT",
      body: JSON.stringify({ answers, currentId, completed }),
    });
  } catch {
    // Legal still opens; it says which details it does not know.
  }
}

function sameAnswers(a: object, b: object) {
  const text = (answers: object) =>
    JSON.stringify(
      Object.entries(answers).sort(([x], [y]) => x.localeCompare(y)),
    );
  return text(a) === text(b);
}
