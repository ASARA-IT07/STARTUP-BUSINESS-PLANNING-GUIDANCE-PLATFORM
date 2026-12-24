import { PageTitle } from "@/components/page-title";
import { DeadlineWorkspace } from "@/components/legal/deadline-workspace";

export default function DeadlinesPage() {
  return (
    <>
      <PageTitle
        title="Deadlines"
        description="Track statutory deadlines and internal preparation targets."
      />
      <DeadlineWorkspace />
    </>
  );
}
