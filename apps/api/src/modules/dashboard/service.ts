import { prisma } from '../../prisma/db.js';

const applicationStatuses = ['interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'] as const;

/**
 * Dashboard counts only use each user's own rows and project the fields needed
 * for the summary. The profile response is included so the dashboard can load
 * its header and metrics with one request.
 */
export async function getDashboardOverview(userId: string) {
  const [profile, preference, education, resumes, savedJobs, applications, interviews, roadmaps, userSkills, skillAssessments] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.education.findMany({ where: { userId }, select: { id: true } }),
    prisma.resume.findMany({ where: { userId, deletedAt: null }, select: { id: true, status: true } }),
    prisma.savedJob.findMany({ where: { userId }, select: { id: true } }),
    prisma.application.findMany({ where: { userId }, select: { id: true, status: true } }),
    prisma.interviewSession.findMany({ where: { userId }, select: { id: true, status: true } }),
    prisma.roadmap.findMany({ where: { userId }, select: { id: true, status: true } }),
    prisma.userSkill.findMany({ where: { userId }, select: { skillId: true } }),
    prisma.skillAssessment.findMany({ where: { userId, skillId: { not: null } }, select: { skillId: true } }),
  ]);
  const skillsOnProfile = new Set([...userSkills.map((skill) => skill.skillId), ...skillAssessments.flatMap((assessment) => assessment.skillId ? [assessment.skillId] : [])]).size;
  const activeRoadmapIds = roadmaps.filter((roadmap) => roadmap.status === 'active').map((roadmap) => roadmap.id);
  const roadmapTasks = activeRoadmapIds.length ? await prisma.roadmapTask.findMany({
    where: { milestone: { roadmapId: { in: activeRoadmapIds } } },
    select: { progress: { select: { status: true } } },
  }) : [];
  const roadmapTasksCompleted = roadmapTasks.filter((task) => task.progress?.status === 'completed').length;

  return {
    profile,
    preference,
    education,
    metrics: {
      resumesReady: resumes.filter((resume) => resume.status === 'ready').length,
      savedJobs: savedJobs.length,
      applications: applications.length,
      applicationStatusCounts: Object.fromEntries(applicationStatuses.map((status) => [
        status,
        applications.filter((application) => application.status === status).length,
      ])),
      interviewSessions: interviews.length,
      completedInterviews: interviews.filter((session) => session.status === 'completed').length,
      skillsOnProfile,
      activeRoadmaps: roadmaps.filter((roadmap) => roadmap.status === 'active').length,
      roadmapProgress: {
        completed: roadmapTasksCompleted,
        total: roadmapTasks.length,
        percent: roadmapTasks.length ? Math.round((roadmapTasksCompleted / roadmapTasks.length) * 100) : null,
      },
    },
  };
}
