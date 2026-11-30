import { JobDetailSkeleton } from "@/app/(freelancer)/freelancer/jobs/[slug]/job-detail-skeleton";

export default function ClientJobDetailLoading() {
  return <JobDetailSkeleton embedded={true} />;
}
