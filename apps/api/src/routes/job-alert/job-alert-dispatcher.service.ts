import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { NotificationType } from '@prisma/client';

import { AppNotificationService } from '../../shared/services/app-notification.service';
import { EmailService } from '../../shared/services/email.service';
import { JobAlertRepository } from './job-alert.repo';

const DIGEST_SWEEP_INTERVAL_MS = 60 * 60 * 1000; // 1 giờ quét 1 lần
const INITIAL_DIGEST_DELAY_MS = 45 * 1000;
const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;
const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export function matchesJobAlertCriteria(
  alert: { keywords?: string | null; skills: string[] },
  job: { title: string; description?: string | null; skills: string[] },
): boolean {
  const keyword = alert.keywords?.trim().toLowerCase() ?? '';
  const alertSkills = (alert.skills ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (!keyword && alertSkills.length === 0) {
    return false;
  }

  const keywordMatched =
    keyword.length > 0 &&
    (job.title.toLowerCase().includes(keyword) ||
      (job.description ?? '').toLowerCase().includes(keyword));

  if (keywordMatched) {
    return true;
  }

  if (alertSkills.length === 0 || job.skills.length === 0) {
    return false;
  }

  const jobSkillSet = new Set(job.skills.map((s) => s.trim().toLowerCase()));
  return alertSkills.some((skill) => jobSkillSet.has(skill));
}

@Injectable()
export class JobAlertDispatcherService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(JobAlertDispatcherService.name);
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private intervalTimer: ReturnType<typeof setInterval> | null = null;
  private isSweeping = false;

  constructor(
    private readonly jobAlertRepository: JobAlertRepository,
    @Optional() private readonly notificationService?: AppNotificationService,
    @Optional() private readonly emailService?: EmailService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    this.initialTimer = setTimeout(() => {
      void this.runDigestSweep();
    }, INITIAL_DIGEST_DELAY_MS);
    this.initialTimer.unref?.();

    this.intervalTimer = setInterval(() => {
      void this.runDigestSweep();
    }, DIGEST_SWEEP_INTERVAL_MS);
    this.intervalTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer);
      this.initialTimer = null;
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
  }

  /**
   * Khi Client tạo / đăng / mở lại một job ở trạng thái OPEN,
   * quét toàn bộ alert INSTANT đang bật và gửi thông báo IN_APP / EMAIL tức thì.
   */
  async dispatchForOpenJob(
    jobId: number,
  ): Promise<{ notifiedUsers: number; matchedAlerts: number }> {
    try {
      const job =
        await this.jobAlertRepository.findJobSnapshotForDispatch(jobId);
      if (!job) {
        return { notifiedUsers: 0, matchedAlerts: 0 };
      }

      const activeAlerts =
        await this.jobAlertRepository.findActiveInstantAlerts(job.clientId);
      if (activeAlerts.length === 0) {
        return { notifiedUsers: 0, matchedAlerts: 0 };
      }

      const matchedAlerts = activeAlerts.filter((alert) =>
        matchesJobAlertCriteria(
          { keywords: alert.keywords, skills: alert.skills },
          job,
        ),
      );
      if (matchedAlerts.length === 0) {
        return { notifiedUsers: 0, matchedAlerts: 0 };
      }

      // Gom theo từng user để mỗi freelancer chỉ nhận tối đa 1 thông báo / 1 email cho cùng 1 job
      const byUser = new Map<
        number,
        {
          email: string;
          displayName?: string | null;
          primaryAlertId: number;
          primaryAlertName?: string | null;
          channels: Set<string>;
          alertIds: number[];
        }
      >();

      for (const alert of matchedAlerts) {
        const existing = byUser.get(alert.userId);
        if (existing) {
          alert.channels.forEach((c) => existing.channels.add(c));
          existing.alertIds.push(alert.id);
        } else {
          byUser.set(alert.userId, {
            email: alert.user.email,
            displayName: alert.user.profile?.displayName ?? null,
            primaryAlertId: alert.id,
            primaryAlertName: alert.name ?? null,
            channels: new Set(alert.channels),
            alertIds: [alert.id],
          });
        }
      }

      const sentAt = new Date();
      const dispatchedAlertIds: number[] = [];

      await Promise.all(
        Array.from(byUser.entries()).map(async ([userId, target]) => {
          const tasks: Promise<unknown>[] = [];

          if (target.channels.has('IN_APP') && this.notificationService) {
            tasks.push(
              this.notificationService.send({
                userId,
                type: NotificationType.JOB_ALERT,
                title: 'New job matches your alert',
                message: target.primaryAlertName
                  ? `"${job.title}" matches your alert "${target.primaryAlertName}".`
                  : `"${job.title}" matches your job alert.`,
                data: {
                  href: `/freelancer/jobs/${job.slug}`,
                  jobId: job.id,
                  jobSlug: job.slug,
                  jobTitle: job.title,
                  alertId: target.primaryAlertId,
                },
              }),
            );
          }

          if (
            target.channels.has('EMAIL') &&
            this.emailService &&
            target.email
          ) {
            tasks.push(
              this.emailService.sendJobAlertNotification({
                email: target.email,
                displayName: target.displayName,
                alertName: target.primaryAlertName,
                frequency: 'INSTANT',
                jobs: [
                  {
                    title: job.title,
                    slug: job.slug,
                    budgetMin: job.budgetMin,
                    budgetMax: job.budgetMax,
                  },
                ],
              }),
            );
          }

          await Promise.allSettled(tasks);
          dispatchedAlertIds.push(...target.alertIds);
        }),
      );

      await this.jobAlertRepository.markAlertsSent(dispatchedAlertIds, sentAt);
      this.logger.log(
        `Instant job alert dispatched for job #${job.id}: ${byUser.size} freelancer(s), ${matchedAlerts.length} alert(s).`,
      );

      return {
        notifiedUsers: byUser.size,
        matchedAlerts: matchedAlerts.length,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to dispatch instant job alerts for job #${jobId}: ${(error as Error).message}`,
      );
      return { notifiedUsers: 0, matchedAlerts: 0 };
    }
  }

  /**
   * Quét định kỳ các alert DAILY (24h) và WEEKLY (7 ngày), gom tối đa 5 job mới phù hợp để gửi digest.
   */
  async runDigestSweep(
    now = new Date(),
  ): Promise<{ processedAlerts: number; sentAlerts: number }> {
    if (this.isSweeping) {
      return { processedAlerts: 0, sentAlerts: 0 };
    }
    this.isSweeping = true;

    try {
      const alerts = await this.jobAlertRepository.findActiveDigestAlerts();
      let sentAlerts = 0;

      for (const alert of alerts) {
        const intervalMs =
          alert.frequency === 'WEEKLY' ? WEEKLY_INTERVAL_MS : DAILY_INTERVAL_MS;
        const lastRef = alert.lastSentAt ?? alert.createdAt;
        if (now.getTime() - lastRef.getTime() < intervalMs) {
          continue;
        }

        const jobs = await this.jobAlertRepository.findMatchingJobs(
          alert.userId,
          alert.keywords ?? null,
          alert.skills,
          5,
          lastRef,
        );
        if (jobs.length === 0) {
          continue;
        }

        const tasks: Promise<unknown>[] = [];
        const alertLabel = alert.name?.trim() || alert.keywords?.trim() || null;

        if (alert.channels.includes('IN_APP') && this.notificationService) {
          const singleJob = jobs.length === 1 ? jobs[0] : null;
          tasks.push(
            this.notificationService.send({
              userId: alert.userId,
              type: NotificationType.JOB_ALERT,
              title:
                alert.frequency === 'WEEKLY'
                  ? 'Weekly job alert digest'
                  : 'Daily job alert digest',
              message: singleJob
                ? `"${singleJob.title}" matches your job alert${alertLabel ? ` "${alertLabel}"` : ''}.`
                : `${jobs.length} new jobs match your alert${alertLabel ? ` "${alertLabel}"` : ''}.`,
              data: {
                href: singleJob
                  ? `/freelancer/jobs/${singleJob.slug}`
                  : '/freelancer/job-alerts',
                alertId: alert.id,
                jobCount: jobs.length,
                ...(singleJob
                  ? { jobId: singleJob.id, jobSlug: singleJob.slug }
                  : {}),
              },
            }),
          );
        }

        if (
          alert.channels.includes('EMAIL') &&
          this.emailService &&
          alert.user.email
        ) {
          tasks.push(
            this.emailService.sendJobAlertNotification({
              email: alert.user.email,
              displayName: alert.user.profile?.displayName ?? null,
              alertName: alertLabel,
              frequency: alert.frequency === 'WEEKLY' ? 'WEEKLY' : 'DAILY',
              jobs: jobs.map((j) => ({
                title: j.title,
                slug: j.slug,
                budgetMin: j.budgetMin,
                budgetMax: j.budgetMax,
              })),
            }),
          );
        }

        await Promise.allSettled(tasks);
        await this.jobAlertRepository.markAlertsSent([alert.id], now);
        sentAlerts += 1;
      }

      if (sentAlerts > 0) {
        this.logger.log(
          `Job alert digest sweep sent ${sentAlerts}/${alerts.length} alert(s).`,
        );
      }

      return { processedAlerts: alerts.length, sentAlerts };
    } catch (error) {
      this.logger.warn(
        `Job alert digest sweep failed: ${(error as Error).message}`,
      );
      return { processedAlerts: 0, sentAlerts: 0 };
    } finally {
      this.isSweeping = false;
    }
  }
}
