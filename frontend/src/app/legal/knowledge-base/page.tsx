import { redirect } from "next/navigation";

// The address the old Legal prototype used.
export default function MovedPage() {
  redirect("/legal/knowledge");
}
