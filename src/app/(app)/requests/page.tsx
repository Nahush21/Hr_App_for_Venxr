import { redirect } from "next/navigation";

// Leave and WFH now have their own tabs; keep old links working.
export default function RequestsPage() {
  redirect("/leave");
}
