import { useParams, useSearchParams } from "react-router";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { carTitle, timeAgo } from "@/lib/format";
import { PageHeader, Pill } from "@/components/admin/ui";
import { CarForm } from "@/components/admin/CarForm";

export default function EditCarPage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const created = params.get("created");
  const data = useLoader("adminCar", { id });
  if (!data) return <PageLoading />;
  const { car } = data;

  return (
    <>
      <Meta admin title="Edit car" />
      <Link href="/admin/cars" className="text-sm font-semibold text-ink-500 hover:text-ink-900">← All cars</Link>
      <div className="mt-3">
        <PageHeader
          title={carTitle(car)}
          subtitle={`Updated ${timeAgo(car.updatedAt)} · ${car.views} views · ${car._count.enquiries} enquiries`}
          action={
            <span className="flex items-center gap-2">
              <Pill value={car.status} />
              {car._count.enquiries > 0 && (
                <Link href={`/admin/leads?car=${car.id}`} className="btn-outline !py-2">View enquiries</Link>
              )}
            </span>
          }
        />
      </div>
      {created && (
        <p role="status" className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Car published! It is now live on the website.{" "}
          {car.status !== "HIDDEN" && <a href={`/cars/${car.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">View it ↗</a>}
        </p>
      )}
      <CarForm initial={{ ...car, images: car.images }} />
    </>
  );
}
