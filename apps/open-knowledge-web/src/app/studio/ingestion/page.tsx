import { redirect } from "next/navigation";

export default function DeprecatedIngestionRedirectPage() {
  redirect("/studio");
}
