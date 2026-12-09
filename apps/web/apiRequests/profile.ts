import {
  FreelancerProfileDetailType,
  UpdateFreelancerProfileType,
  FreelancerSkillType,
  AddFreelancerSkillType,
  PortfolioItemType,
  AddPortfolioType,
  UpdatePortfolioType,
  CvUploadResponseType,
  ApiError,
  ProfileRevisionSubmissionType,
  CvAnalyzeResponseType,
  CvAnalysisDraftType,
  CvAnalysisConfirmType,
  CvAnalysisConfirmResultType,
  CvAnalysisDiscardResultType,
} from "@shared/types";
import { ApiFail, http } from "@/lib/http";

export const profileApiRequest = {
  getProfileDetail: (id: number, by?: "user") =>
    http.get<FreelancerProfileDetailType>(
      by === "user" ? `/profiles/${id}?by=user` : `/profiles/${id}`,
    ),

  updateProfile: (id: number, body: UpdateFreelancerProfileType) =>
    http.put<ProfileRevisionSubmissionType>(`/profiles/${id}`, body),

  async uploadCv(id: number, file: File) {
    const formData = new FormData();
    formData.set("file", file);
    const response = await fetch(`/api/backend/profiles/${id}/cv`, {
      method: "POST",
      body: formData,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const fallbackError: ApiError = payload && typeof payload === "object"
        ? (payload as ApiError)
        : {
            success: false,
            timestamp: new Date().toISOString(),
            error: {
              code: `HTTP_${response.status}`,
              message:
                response.status === 413
                  ? "The CV must be 10 MB or smaller."
                  : `Upload failed (HTTP ${response.status}).`,
            },
          };
      throw new ApiFail(fallbackError, response.status);
    }
    return payload as { success: true; data: CvUploadResponseType };
  },

  deleteCv: (id: number) =>
    http.delete<{ message: string }>(`/profiles/${id}/cv`),

  analyzeCv: (id: number) =>
    http.post<CvAnalyzeResponseType>(`/profiles/${id}/cv/analyze`, {}),

  analyzeCvAsync: (id: number) =>
    http.post<{
      jobId: string;
      status: string;
      deduplicated?: boolean;
      resumed?: boolean;
    }>(`/profiles/${id}/cv/analyze?mode=async`, {}),

  getActiveCvAnalysisJob: (id: number) =>
    http.get<{
      jobId: string | null;
      status?: string;
      step?: string;
      progress?: number;
    }>(`/profiles/${id}/cv/analyze/active`),

  getCvAnalysis: (id: number, jobId?: string | null) =>
    http.get<CvAnalysisDraftType>(
      `/profiles/${id}/cv/analysis${jobId ? `?jobId=${encodeURIComponent(jobId)}` : ""}`,
    ),

  confirmCvAnalysis: (
    id: number,
    analysisId: number,
    body: CvAnalysisConfirmType,
  ) =>
    http.post<CvAnalysisConfirmResultType>(
      `/profiles/${id}/cv/analysis/${analysisId}/confirm`,
      body,
    ),

  discardCvAnalysis: (id: number, analysisId: number) =>
    http.post<CvAnalysisDiscardResultType>(
      `/profiles/${id}/cv/analysis/${analysisId}/discard`,
      {},
    ),

  getSkills: (id: number) =>
    http.get<FreelancerSkillType[]>(`/profiles/${id}/skills`),

  searchSkillSuggestions: (search: string) =>
    http.get<Array<{ id: number; name: string }>>(
      `/profiles/skills/suggestions?search=${encodeURIComponent(search)}`,
    ),

  addSkill: (id: number, body: AddFreelancerSkillType) =>
    http.post<FreelancerSkillType>(`/profiles/${id}/skills`, body),

  deleteSkill: (skillId: number) =>
    http.delete<{ message: string }>(`/profiles/skills/${skillId}`),

  getPortfoliosList: (id: number) =>
    http.get<PortfolioItemType[]>(`/profiles/${id}/portfolios`),

  addPortfolio: (id: number, body: AddPortfolioType) =>
    http.post<PortfolioItemType>(`/profiles/${id}/portfolios`, body),

  getPortfolioDetail: (portfolioId: number) =>
    http.get<PortfolioItemType>(`/profiles/portfolios/${portfolioId}`),

  updatePortfolio: (portfolioId: number, body: UpdatePortfolioType) =>
    http.put<PortfolioItemType>(`/profiles/portfolios/${portfolioId}`, body),

  deletePortfolio: (portfolioId: number) =>
    http.delete<{ message: string }>(`/profiles/portfolios/${portfolioId}`),
};
