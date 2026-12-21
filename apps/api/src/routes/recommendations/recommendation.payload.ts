import type { FreelancerDocument, JobDocument } from './recommendation.repo';

/**
 * Dựng payload CV/JD cho AI service (4 Freelance Sections + Hybrid Ranking).
 * Dùng chung cho luồng retrieval/stateless và indexing pgvector để đồng bộ schema.
 */
export function buildCvPayload(
  cv: FreelancerDocument,
): Record<string, unknown> {
  return {
    title: cv.title ?? undefined,
    summary: cv.bio ?? undefined,
    skills: (cv.skills ?? []).map((skill) => ({
      name: skill.name,
      proficiency_level: skill.proficiencyLevel,
    })),
    experience: (cv.experiences ?? []).map((experience) => ({
      title: experience.title,
      company: experience.company,
      description: experience.description,
      start_date: experience.startDate,
      end_date: experience.endDate,
      is_current: experience.isCurrent,
    })),
    projects: (cv.portfolioItems ?? []).map((item) => ({
      name: item.title,
      description: item.description,
      technologies: item.technologies ?? [],
    })),
    languages: cv.languages ?? [],
    certifications: cv.certifications ?? [],
    education: (cv.educations ?? []).map((education) => ({
      degree: education.degree,
      school: education.school,
    })),
    legacy_experience: cv.legacyExperience ?? [],
  };
}

export function buildJobPayload(job: JobDocument): Record<string, unknown> {
  return {
    title: job.title,
    summary: job.description,
    categories: job.categories ?? [],
    required_skills: (job.skills ?? []).map((name) => ({ name })),
    budget:
      job.budgetMin === null && job.budgetMax === null
        ? undefined
        : { min: job.budgetMin, max: job.budgetMax },
  };
}

export function buildCvText(cv: FreelancerDocument): string {
  const parts = [
    cv.title,
    cv.bio,
    (cv.skills ?? []).map((skill) => skill.name).join(', '),
    (cv.experiences ?? [])
      .map((experience) =>
        [experience.title, experience.company, experience.description]
          .filter(Boolean)
          .join(' '),
      )
      .join('\n'),
    (cv.portfolioItems ?? [])
      .map((item) =>
        [item.title, (item.technologies ?? []).join(', '), item.description]
          .filter(Boolean)
          .join(' '),
      )
      .join('\n'),
    (cv.languages ?? []).join(', '),
    (cv.certifications ?? []).join(', '),
    (cv.legacyExperience ?? []).join('\n'),
  ];

  return (
    parts.filter((part) => Boolean(part && part.trim())).join('\n') || 'cv'
  );
}

export function buildJobText(job: JobDocument): string {
  return [
    job.title,
    (job.categories ?? []).join(', '),
    job.description,
    (job.skills ?? []).join(', '),
  ]
    .filter((part) => Boolean(part && part.trim()))
    .join('\n');
}
