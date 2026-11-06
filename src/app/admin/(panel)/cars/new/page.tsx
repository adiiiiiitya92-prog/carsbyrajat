import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { CarForm } from "@/components/admin/CarForm";

export const metadata = { title: "Add car" };

export default async function NewCarPage() {
  await requireUser();
  return (
    <>
      <Link href="/admin/cars" className="text-sm font-semibold text-ink-500 hover:text-ink-900">← All cars</Link>
      <div className="mt-3">
        <PageHeader title="Add a new car" subtitle="Fill the details, add photos and publish — it appears on the website instantly." />
      </div>
      <CarForm />
    </>
  );
}
