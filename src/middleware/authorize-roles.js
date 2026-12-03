const { ForbiddenError } = require("../errors/app-error");

function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError());
    }

    return next();
  };
}

module.exports = { authorizeRoles };
