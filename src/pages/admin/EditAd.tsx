import { useParams } from "react-router";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { AdForm } from "@/components/admin/AdForm";

export default function EditAdPage() {
  const { id = "" } = useParams();
  const data = useLoader("adminAd", { id });
  if (!data) return <PageLoading />;
  const { clicks, cars, initial } = data;

  return (
    <>
      <Meta admin title="Edit ad" />
      <PageHeader title="Edit ad" subtitle={`${clicks.toLocaleString("en-IN")} clicks so far`} action={<Link href="/admin/ads" className="btn-outline">← All ads</Link>} />
      <AdForm cars={cars} initial={initial} />
    </>
  );
}
