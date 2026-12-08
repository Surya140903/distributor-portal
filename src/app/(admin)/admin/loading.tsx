import { LoadingSpinner } from "@/components/shared/loading";

export default function AdminLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <LoadingSpinner label="Loading command center…" />
    </div>
  );
}
