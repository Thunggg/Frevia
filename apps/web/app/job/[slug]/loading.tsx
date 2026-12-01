import { JobDetailSkeleton } from "@/app/(freelancer)/freelancer/jobs/[slug]/job-detail-skeleton";

export default function PublicJobDetailLoading() {
  return <JobDetailSkeleton embedded={false} />;
}
