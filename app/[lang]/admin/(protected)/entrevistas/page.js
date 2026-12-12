import InterviewsListPage from '@/components/admin/InterviewsListPage'
import { getAllInterviewsAdmin, getInterviewStats, getInterviewMetrics } from '@/lib/actions/lists'
import { getCurrentRole } from '@/lib/actions/content'

export default async function InterviewsAdminPage() {
  const [interviews, stats, topInterviews, currentUserRole] = await Promise.all([
    getAllInterviewsAdmin(),
    getInterviewStats(),
    getInterviewMetrics(3),
    getCurrentRole(),
  ])

  return (
    <InterviewsListPage
      interviews={interviews}
      stats={stats}
      topInterviews={topInterviews}
      currentUserRole={currentUserRole}
    />
  )
}
