import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { AdForm } from "@/components/admin/AdForm";

export default function NewAdPage() {
  const data = useLoader("adminAdNew");
  if (!data) return <PageLoading />;

  return (
    <>
      <Meta admin title="New ad" />
      <PageHeader title="New ad" subtitle="Promote an offer or a car on the website." action={<Link href="/admin/ads" className="btn-outline">← All ads</Link>} />
      <AdForm cars={data.cars} />
    </>
  );
}
