export const ManageSessionMessage = {
  FAILED_TO_LOAD_SESSIONS: "Error.FailedToLoadSessions",
  SESSION_NOT_FOUND: "Error.SessionNotFound",
  FAILED_TO_LOAD_SESSION_DETAIL: "Error.FailedToLoadSessionDetail",
  FAILED_TO_REVOKE_SESSION: "Error.FailedToRevokeSession",
  CANNOT_REVOKE_CURRENT_SESSION: "Error.CannotRevokeCurrentSession",
  SESSION_ALREADY_EXPIRED: "Error.SessionAlreadyExpired",
  SESSION_REVOKED: "Success.SessionRevoked",
} as const;
