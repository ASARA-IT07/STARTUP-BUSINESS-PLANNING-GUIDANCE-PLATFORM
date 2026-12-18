import { PageTitle } from "@/components/page-title";
import { BusinessProfileForm } from "@/components/legal/business-profile-form";

export default function BusinessProfilePage() {
  return (
    <>
      <PageTitle
        title="Business Profile"
        description="Manage the business details used to organize your legal workspace."
      />
      <BusinessProfileForm />
    </>
  );
}
