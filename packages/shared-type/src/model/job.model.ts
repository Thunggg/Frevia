import { z } from "zod";

import { BrowseJobMessage } from "../message/browse-job.message";
import { ManageJobMessage } from "../message/manage-job.message";
import { PaginationSchema } from "./forum-post.model";
import {
  JobCategoryBrowseItemSchema,
  JobCategoryRefSchema,
} from "./job-category.model";
import { JobSkillSchema } from "./job-skill.model";


export const JobStatusSchema = z.enum([
  "DRAFT",
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED",
  "EXPIRED",
  "CANCELLED",
]);

export const JobBudgetTypeSchema = z.enum(["FIXED_PRICE"]);

// SINGLE = chỉ tuyển 1 freelancer (nhận 1 người là các đề xuất còn lại bị từ chối).
// MULTIPLE = tuyển nhiều người theo positionsRequired, các đề xuất khác giữ nguyên trạng thái.
export const JobHiringTypeSchema = z.enum(["SINGLE", "MULTIPLE"]);

export const MIN_JOB_POSITIONS_REQUIRED = 1;
export const MIN_MULTIPLE_JOB_POSITIONS_REQUIRED = 2;
export const MAX_JOB_POSITIONS_REQUIRED = 50;

export const JobSchema = z.object({
  id: z.number(),

  slug: z.string(),

  clientId: z.number(),

  title: z.string().max(255),

  description: z.string().nullable(),

  budgetMin: z.coerce.number().nullable(),

  budgetMax: z.coerce.number().nullable(),

  budgetType: JobBudgetTypeSchema,

  deadline: z.date().nullable(),

  status: JobStatusSchema,

  expiryDate: z.date().nullable(),

  hiringType: JobHiringTypeSchema,

  positionsRequired: z.number().int(),

  positionsFilled: z.number().int(),

  createdAt: z.date(),

  updatedAt: z.date(),

  skills: z.array(JobSkillSchema).optional(),

  // Danh mục công việc gắn với job (quan hệ N-N qua JobJobCategory).
  jobCategories: z.array(JobCategoryRefSchema).optional(),

  proposalsCount: z.number().int().optional(),
});

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function preprocessEndOfDayDate(val: unknown): unknown {
  if (val === null || val === "") return undefined;
  if (typeof val === "string") {
    const match = DATE_ONLY_REGEX.exec(val.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      return new Date(year, month, day, 23, 59, 59, 999);
    }
  }
  return val;
}

export const CreateJobBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .nonempty(ManageJobMessage.TITLE_REQUIRED)
      .min(10, ManageJobMessage.TITLE_TOO_SHORT)
      .max(255, ManageJobMessage.TITLE_TOO_LONG),

    description: z.preprocess(
      (val) => (val === null || val === "" ? undefined : val),
      z
        .string({
          error: ManageJobMessage.DESCRIPTION_REQUIRED,
        })
        .trim()
        .min(20, ManageJobMessage.DESCRIPTION_TOO_SHORT)
        .max(5000, ManageJobMessage.DESCRIPTION_TOO_LONG),
    ),

    budgetMin: z.preprocess(
      (val) => (val === null || val === "" ? undefined : val),
      z.coerce
        .number({
          error: ManageJobMessage.BUDGET_MIN_REQUIRED,
        })
        .min(10, ManageJobMessage.BUDGET_MIN_TOO_LOW),
    ),

    budgetMax: z.preprocess(
      (val) => (val === null || val === "" ? undefined : val),
      z.coerce
        .number({
          error: ManageJobMessage.BUDGET_MAX_REQUIRED,
        })
        .min(10, ManageJobMessage.BUDGET_MAX_TOO_LOW),
    ),

    budgetType: JobBudgetTypeSchema,

    deadline: z.preprocess(
      preprocessEndOfDayDate,
      z.coerce.date({
        error: ManageJobMessage.DEADLINE_REQUIRED,
      }),
    ),

    expiryDate: z.preprocess(
      preprocessEndOfDayDate,
      z.coerce.date({
        error: ManageJobMessage.EXPIRY_DATE_REQUIRED,
      }),
    ),

    skills: z
      .array(z.number().int().positive(ManageJobMessage.SKILL_NAME_REQUIRED))
      .min(1, ManageJobMessage.SKILLS_REQUIRED)
      .max(10, ManageJobMessage.SKILLS_MAX_EXCEEDED),

    // Danh mục công việc gắn vào job (BR-CAT-03, BR-J53): mỗi job chỉ thuộc duy nhất 1 danh mục.
    jobCategories: z.preprocess(
      (val) => (val === null || val === "" ? undefined : val),
      z
        .array(z.number().int().positive(ManageJobMessage.JOB_CATEGORY_INVALID), {
          error: ManageJobMessage.JOB_CATEGORY_REQUIRED,
        })
        .min(1, ManageJobMessage.JOB_CATEGORY_REQUIRED)
        .max(1, ManageJobMessage.JOB_CATEGORY_ONLY_ONE),
    ),

    // Kiểu tuyển dụng + số lượng cần tuyển (positionsFilled do hệ thống quản lý).
    hiringType: JobHiringTypeSchema.optional().default("SINGLE"),

    positionsRequired: z.preprocess(
      (val) => (val === "" || val === null ? NaN : val),
      z.coerce
        .number({ error: ManageJobMessage.POSITIONS_REQUIRED_INVALID })
        .int(ManageJobMessage.POSITIONS_REQUIRED_INVALID)
        .min(
          MIN_JOB_POSITIONS_REQUIRED,
          ManageJobMessage.POSITIONS_REQUIRED_INVALID,
        )
        .max(
          MAX_JOB_POSITIONS_REQUIRED,
          ManageJobMessage.POSITIONS_REQUIRED_INVALID,
        )
        .optional()
        .default(MIN_JOB_POSITIONS_REQUIRED),
    ),
  })
  .strict()
  .superRefine((data, ctx) => {
    const now = new Date();

    // SINGLE chỉ tuyển đúng 1 người; muốn tuyển nhiều phải chọn MULTIPLE.
    if (data.hiringType === "SINGLE" && data.positionsRequired !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["positionsRequired"],
        message: ManageJobMessage.POSITIONS_REQUIRED_MUST_BE_ONE_FOR_SINGLE,
      });
    }

    // MULTIPLE tuyển từ 2 người trở lên.
    if (
      data.hiringType === "MULTIPLE" &&
      data.positionsRequired != null &&
      data.positionsRequired < 2
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["positionsRequired"],
        message:
          ManageJobMessage.POSITIONS_REQUIRED_MUST_BE_GREATER_THAN_ONE_FOR_MULTIPLE,
      });
    }

    if (
      data.budgetMin != null &&
      data.budgetMax != null &&
      data.budgetMin > data.budgetMax
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["budgetMax"],
        message: ManageJobMessage.BUDGET_MAX_MUST_BE_GREATER_THAN_BUDGET_MIN,
      });
    }

    if (data.expiryDate && data.expiryDate <= now) {
      ctx.addIssue({
        code: "custom",
        path: ["expiryDate"],
        message: ManageJobMessage.EXPIRY_DATE_MUST_BE_IN_FUTURE,
      });
    }

    if (data.deadline && data.deadline <= now) {
      ctx.addIssue({
        code: "custom",
        path: ["deadline"],
        message: ManageJobMessage.DEADLINE_MUST_BE_IN_FUTURE,
      });
    }

    if (data.deadline && data.expiryDate && data.expiryDate >= data.deadline) {
      ctx.addIssue({
        code: "custom",
        path: ["expiryDate"],
        message: ManageJobMessage.EXPIRY_DATE_MUST_BE_BEFORE_DEADLINE,
      });
    }
  });

export const UpdateJobBodySchema = CreateJobBodySchema;

export const ChangeJobStatusBodySchema = z
  .object({
    status: JobStatusSchema,
  })
  .strict();

export const ViewListJobFilterSchema = z
  .object({
    page: z.coerce
      .number()
      .int(BrowseJobMessage.INVALID_PAGE)
      .min(1, BrowseJobMessage.INVALID_PAGE)
      .default(1),

    limit: z.coerce
      .number()
      .int(BrowseJobMessage.INVALID_LIMIT)
      .min(1, BrowseJobMessage.INVALID_LIMIT)
      .max(100, BrowseJobMessage.INVALID_LIMIT)
      .default(10),

    search: z
      .string()
      .trim()
      .max(255)
      .optional()
      .transform((value) => value || undefined),

    status: JobStatusSchema.optional(),

    budgetType: JobBudgetTypeSchema.optional(),

    hiringType: JobHiringTypeSchema.optional(),

    budgetMin: z.coerce.number().min(0).optional(),

    budgetMax: z.coerce.number().min(0).optional(),

    createdAfter: z.coerce.date().optional(),

    skill: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .transform((value) => value || undefined),

    // Lọc theo danh mục công việc (slug). Dùng cho flow tìm kiếm/lọc job (UC-46.07 A.2).
    category: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .transform((value) => value || undefined),

    clientId: z.coerce.number().int().positive().optional(),

    sortBy: z
      .enum([
        "createdAt",
        "updatedAt",
        "title",
        "budgetMin",
        "budgetMax",
        "deadline",
        "expiryDate",
      ])
      .default("createdAt"),

    order: z.enum(["asc", "desc"]).default("desc"),
  })
  .superRefine((data, ctx) => {
    if (
      data.budgetMin !== undefined &&
      data.budgetMax !== undefined &&
      data.budgetMin > data.budgetMax
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["budgetMax"],
        message: ManageJobMessage.BUDGET_MAX_MUST_BE_GREATER_THAN_BUDGET_MIN,
      });
    }
  });

export const JobPaginationSchema = z.object({
  page: z.number(),

  limit: z.number(),

  total: z.number(),

  totalPages: z.number(),
});

export const ViewListJobResponseSchema = z.object({
  data: z.array(JobSchema),

  pagination: JobPaginationSchema,
});

export const ViewJobDetailResSchema = JobSchema.extend({
  skills: z.array(JobSkillSchema),
});

// UC-46.07 — View Job Category Detail (Freelancer):
// chi tiết danh mục kèm danh sách công việc đang mở thuộc danh mục (có phân trang).
export const ViewJobCategoryDetailResponseSchema =
  JobCategoryBrowseItemSchema.extend({
    jobs: z.array(ViewJobDetailResSchema),
    pagination: PaginationSchema,
  });

export const UpdateJobResponseSchema = JobSchema;

export const ChangeJobStatusResponseSchema = JobSchema;

export type JobStatusType = z.infer<typeof JobStatusSchema>;

export type JobBudgetType = z.infer<typeof JobBudgetTypeSchema>;

export type JobHiringType = z.infer<typeof JobHiringTypeSchema>;

export type JobType = z.infer<typeof JobSchema>;

/** Data before Zod coerces numbers and dates from an HTTP request. */
export type CreateJobBodyInputType = z.input<typeof CreateJobBodySchema>;

/** Validated data consumed by the service and repository layers. */
export type CreateJobBodyType = z.output<typeof CreateJobBodySchema>;

export type UpdateJobBodyInputType = z.input<typeof UpdateJobBodySchema>;

export type UpdateJobBodyType = z.output<typeof UpdateJobBodySchema>;

export type ChangeJobStatusBodyType = z.infer<typeof ChangeJobStatusBodySchema>;

export type ViewListJobFilterType = z.input<typeof ViewListJobFilterSchema>;

export type ViewListJobParsedFilterType = z.output<
  typeof ViewListJobFilterSchema
>;

export type ViewListJobResponseType = z.infer<typeof ViewListJobResponseSchema>;

export type ViewJobDetailResType = z.infer<typeof ViewJobDetailResSchema>;

export type ViewJobCategoryDetailResponseType = z.infer<
  typeof ViewJobCategoryDetailResponseSchema
>;

export type UpdateJobResponseType = z.infer<typeof UpdateJobResponseSchema>;

export type ChangeJobStatusResponseType = z.infer<
  typeof ChangeJobStatusResponseSchema
>;

export const PublishJobResponseSchema = JobSchema;
export const CloseJobResponseSchema = JobSchema;
export const ReopenJobResponseSchema = JobSchema;

export type PublishJobResponseType = z.infer<typeof PublishJobResponseSchema>;
export type CloseJobResponseType = z.infer<typeof CloseJobResponseSchema>;
export type ReopenJobResponseType = z.infer<typeof ReopenJobResponseSchema>;
