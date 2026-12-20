import { Injectable } from '@nestjs/common';
import { JobCategoryStatus, JobStatus, Prisma } from '@prisma/client';
import {
  JobCategoryBrowseItemType,
  JobCategoryBrowseListResponseType,
  JobCategoryBrowseParsedQueryType,
  ViewJobCategoryDetailResponseType,
} from '@shared/types';

import { PrismaService } from '../../shared/services/prisma.service';
import { JobCategoryNotFoundException } from './job-categories.error';

// Danh mục hiển thị cho người dùng: chỉ ACTIVE và chưa bị soft-delete (BR-CAT-01, BR-CAT-18).
const VISIBLE_CATEGORY_WHERE = {
  status: JobCategoryStatus.ACTIVE,
  deletedAt: null,
} satisfies Prisma.JobCategoryWhereInput;

// Công việc được xem khi duyệt theo danh mục:
// job đang mở, chưa hết hạn đăng, chưa xoá và thuộc khách hàng hợp lệ.
function visibleJobWhere(now: Date): Prisma.JobWhereInput {
  return {
    status: JobStatus.OPEN,
    deletedAt: null,
    client: { isBanned: false, deletedAt: null },
    OR: [{ expiryDate: null }, { expiryDate: { gt: now } }],
  };
}

function buildJobCategorySelect(now: Date) {
  return {
    id: true,
    name: true,
    slug: true,
    description: true,
    _count: { select: { jobs: { where: { job: visibleJobWhere(now) } } } },
  } satisfies Prisma.JobCategorySelect;
}

const browseJobSelect = {
  id: true,
  slug: true,
  clientId: true,
  title: true,
  description: true,
  budgetMin: true,
  budgetMax: true,
  budgetType: true,
  deadline: true,
  status: true,
  expiryDate: true,
  hiringType: true,
  positionsRequired: true,
  positionsFilled: true,
  createdAt: true,
  updatedAt: true,
  skills: {
    where: { skill: { deletedAt: null } },
    select: {
      jobId: true,
      skillId: true,
      skill: { select: { name: true } },
    },
  },
  jobCategories: {
    where: { category: VISIBLE_CATEGORY_WHERE },
    select: { category: { select: { id: true, name: true, slug: true } } },
  },
  _count: {
    select: { proposals: true },
  },
} satisfies Prisma.JobSelect;

type JobCategoryRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  _count: { jobs: number };
};

type BrowseJobRow = Prisma.JobGetPayload<{ select: typeof browseJobSelect }>;

@Injectable()
export class JobCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // UC-46.06 — Danh sách danh mục đang hoạt động (phân trang + tìm kiếm).
  async listJobCategories(
    query: JobCategoryBrowseParsedQueryType,
  ): Promise<JobCategoryBrowseListResponseType> {
    const { page, limit } = query;
    const search = query.search?.trim();

    const where: Prisma.JobCategoryWhereInput = {
      ...VISIBLE_CATEGORY_WHERE,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const now = new Date();
    const [jobCategories, total] = await this.prisma.$transaction([
      this.prisma.jobCategory.findMany({
        where,
        select: buildJobCategorySelect(now),
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.jobCategory.count({ where }),
    ]);

    return {
      jobCategories: jobCategories.map((row) => this.toItem(row)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // UC-46.07 — Chi tiết danh mục kèm danh sách công việc đang mở thuộc danh mục.
  async getJobCategoryDetail(
    slug: string,
    page: number,
    limit: number,
    search?: string,
  ): Promise<ViewJobCategoryDetailResponseType> {
    const now = new Date();
    const category = await this.prisma.jobCategory.findFirst({
      where: { ...VISIBLE_CATEGORY_WHERE, slug },
      select: buildJobCategorySelect(now),
    });

    if (!category) {
      throw JobCategoryNotFoundException();
    }

    const trimmedSearch = search?.trim();
    const where: Prisma.JobWhereInput = {
      ...visibleJobWhere(now),
      jobCategories: { some: { categoryId: category.id } },
      ...(trimmedSearch
        ? {
            title: { contains: trimmedSearch, mode: 'insensitive' },
          }
        : {}),
    };

    const [jobs, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        select: browseJobSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      ...this.toItem(category),
      jobs: jobs.map((job) => this.normalizeJob(job)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  private toItem(row: JobCategoryRow): JobCategoryBrowseItemType {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      jobCount: row._count.jobs,
    };
  }

  private normalizeJob(
    job: BrowseJobRow,
  ): ViewJobCategoryDetailResponseType['jobs'][number] {
    const { _count, ...rest } = job;
    return {
      ...rest,
      budgetMin: job.budgetMin === null ? null : Number(job.budgetMin),
      budgetMax: job.budgetMax === null ? null : Number(job.budgetMax),
      jobCategories: job.jobCategories.map(({ category }) => category),
      proposalsCount: _count.proposals,
    };
  }
}
