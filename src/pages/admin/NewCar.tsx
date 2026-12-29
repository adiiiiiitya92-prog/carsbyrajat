import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { CarForm } from "@/components/admin/CarForm";

export default function NewCarPage() {
  // Checks the person may add cars (no access → back to the dashboard with a message).
  if (!useLoader("adminCarNew")) return <PageLoading />;

  return (
    <>
      <Meta admin title="Add car" />
      <Link href="/admin/cars" className="text-sm font-semibold text-ink-500 hover:text-ink-900">← All cars</Link>
      <div className="mt-3">
        <PageHeader title="Add a new car" subtitle="Fill the details, add photos and publish — it appears on the website instantly." />
      </div>
      <CarForm />
    </>
  );
}
