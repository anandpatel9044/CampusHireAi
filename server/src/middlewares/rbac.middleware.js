/**
 * Enforces role-based access control (RBAC) after `verifyToken` populates `req.user`.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have permission to perform this action',
      });
      return;
    }

    next();
  };
};
