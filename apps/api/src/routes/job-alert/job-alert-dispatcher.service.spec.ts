import { NotificationType } from '@prisma/client';
import {
  JobAlertDispatcherService,
  matchesJobAlertCriteria,
} from './job-alert-dispatcher.service';
import type { JobAlertRepository } from './job-alert.repo';
import type { AppNotificationService } from '../../shared/services/app-notification.service';
import type { EmailService } from '../../shared/services/email.service';

describe('JobAlertDispatcherService', () => {
  const repository = {
    findJobSnapshotForDispatch: jest.fn(),
    findActiveInstantAlerts: jest.fn(),
    findActiveDigestAlerts: jest.fn(),
    findMatchingJobs: jest.fn(),
    markAlertsSent: jest.fn(),
  };

  const notificationService = {
    send: jest.fn(),
  };

  const emailService = {
    sendJobAlertNotification: jest.fn(),
  };

  const dispatcher = new JobAlertDispatcherService(
    repository as unknown as JobAlertRepository,
    notificationService as unknown as AppNotificationService,
    emailService as unknown as EmailService,
  );

  const openJob = {
    id: 50,
    title: 'Senior React & NestJS Engineer',
    slug: 'senior-react-nestjs-engineer',
    description: 'Build a scalable SaaS marketplace.',
    clientId: 1,
    budgetMin: 1000,
    budgetMax: 2500,
    budgetType: 'FIXED_PRICE',
    createdAt: new Date('2026-12-20T00:00:00.000Z'),
    skills: ['React', 'NestJS', 'PostgreSQL'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    notificationService.send.mockResolvedValue({ id: 1 });
    emailService.sendJobAlertNotification.mockResolvedValue(undefined);
    repository.markAlertsSent.mockResolvedValue(undefined);
  });

  describe('matchesJobAlertCriteria', () => {
    it('matches by keyword in title or description case-insensitively', () => {
      expect(
        matchesJobAlertCriteria(
          { keywords: 'saas marketplace', skills: [] },
          openJob,
        ),
      ).toBe(true);
      expect(
        matchesJobAlertCriteria({ keywords: 'flutter', skills: [] }, openJob),
      ).toBe(false);
    });

    it('matches by skill tag case-insensitively', () => {
      expect(
        matchesJobAlertCriteria(
          { keywords: null, skills: ['nestjs'] },
          openJob,
        ),
      ).toBe(true);
      expect(
        matchesJobAlertCriteria({ keywords: null, skills: ['Rust'] }, openJob),
      ).toBe(false);
    });
  });

  describe('dispatchForOpenJob', () => {
    it('dispatches IN_APP and EMAIL notifications for matching INSTANT alerts and deduplicates per user', async () => {
      repository.findJobSnapshotForDispatch.mockResolvedValue(openJob);
      repository.findActiveInstantAlerts.mockResolvedValue([
        {
          id: 10,
          userId: 20,
          name: 'React Jobs',
          keywords: 'react',
          skills: [],
          frequency: 'INSTANT',
          channels: ['IN_APP'],
          isActive: true,
          lastSentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          user: {
            email: 'fl20@example.com',
            profile: { displayName: 'Freelancer 20' },
          },
        },
        {
          id: 11,
          userId: 20,
          name: 'NestJS Jobs',
          keywords: null,
          skills: ['NestJS'],
          frequency: 'INSTANT',
          channels: ['EMAIL'],
          isActive: true,
          lastSentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          user: {
            email: 'fl20@example.com',
            profile: { displayName: 'Freelancer 20' },
          },
        },
        {
          id: 12,
          userId: 30,
          name: 'Mobile Only',
          keywords: 'flutter',
          skills: ['Dart'],
          frequency: 'INSTANT',
          channels: ['IN_APP', 'EMAIL'],
          isActive: true,
          lastSentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          user: {
            email: 'fl30@example.com',
            profile: { displayName: 'Freelancer 30' },
          },
        },
      ]);

      const result = await dispatcher.dispatchForOpenJob(50);

      expect(result).toEqual({ notifiedUsers: 1, matchedAlerts: 2 });
      expect(notificationService.send).toHaveBeenCalledTimes(1);
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 20,
          type: NotificationType.JOB_ALERT,
          data: expect.objectContaining({
            href: '/freelancer/jobs/senior-react-nestjs-engineer',
            jobId: 50,
            alertId: 10,
          }),
        }),
      );
      expect(emailService.sendJobAlertNotification).toHaveBeenCalledTimes(1);
      expect(emailService.sendJobAlertNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'fl20@example.com',
          frequency: 'INSTANT',
        }),
      );
      expect(repository.markAlertsSent).toHaveBeenCalledWith(
        [10, 11],
        expect.any(Date),
      );
    });

    it('returns zero and does not throw when job is unavailable or repository fails', async () => {
      repository.findJobSnapshotForDispatch.mockResolvedValueOnce(null);
      expect(await dispatcher.dispatchForOpenJob(999)).toEqual({
        notifiedUsers: 0,
        matchedAlerts: 0,
      });

      repository.findJobSnapshotForDispatch.mockRejectedValueOnce(
        new Error('DB offline'),
      );
      expect(await dispatcher.dispatchForOpenJob(50)).toEqual({
        notifiedUsers: 0,
        matchedAlerts: 0,
      });
    });
  });

  describe('runDigestSweep', () => {
    it('sends due DAILY/WEEKLY digests with new matching jobs and skips alerts not yet due', async () => {
      const now = new Date('2026-12-20T12:00:00.000Z');
      const twoDaysAgo = new Date('2026-12-18T12:00:00.000Z');
      const twoHoursAgo = new Date('2026-12-20T10:00:00.000Z');

      repository.findActiveDigestAlerts.mockResolvedValue([
        {
          id: 21,
          userId: 40,
          name: 'Daily React',
          keywords: 'react',
          skills: ['React'],
          frequency: 'DAILY',
          channels: ['IN_APP', 'EMAIL'],
          isActive: true,
          lastSentAt: twoDaysAgo,
          createdAt: twoDaysAgo,
          updatedAt: twoDaysAgo,
          user: {
            email: 'fl40@example.com',
            profile: { displayName: 'Freelancer 40' },
          },
        },
        {
          id: 22,
          userId: 41,
          name: 'Fresh Daily',
          keywords: 'node',
          skills: [],
          frequency: 'DAILY',
          channels: ['IN_APP'],
          isActive: true,
          lastSentAt: twoHoursAgo,
          createdAt: twoDaysAgo,
          updatedAt: twoHoursAgo,
          user: {
            email: 'fl41@example.com',
            profile: { displayName: 'Freelancer 41' },
          },
        },
      ]);

      repository.findMatchingJobs.mockResolvedValueOnce([
        {
          id: 50,
          title: openJob.title,
          slug: openJob.slug,
          budgetMin: 1000,
          budgetMax: 2500,
          budgetType: 'FIXED_PRICE',
          createdAt: new Date('2026-12-19T12:00:00.000Z'),
        },
      ]);

      const result = await dispatcher.runDigestSweep(now);

      expect(result).toEqual({ processedAlerts: 2, sentAlerts: 1 });
      expect(repository.findMatchingJobs).toHaveBeenCalledTimes(1);
      expect(notificationService.send).toHaveBeenCalledTimes(1);
      expect(emailService.sendJobAlertNotification).toHaveBeenCalledTimes(1);
      expect(repository.markAlertsSent).toHaveBeenCalledWith([21], now);
    });
  });
});
