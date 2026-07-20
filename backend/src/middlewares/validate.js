const { BadRequestError } = require('../utils/errorResponse');

/**
 * Express middleware to validate request using Joi
 * @param {object} schemas - Object containing Joi schemas for body, query, or params
 */
const validate = (schemas) => {
  return (req, res, next) => {
    const keys = Object.keys(schemas);
    
    for (const key of keys) {
      if (!req[key]) continue;
      
      const { error, value } = schemas[key].validate(req[key], {
        abortEarly: false,
        stripUnknown: true,
        errors: { wrap: { label: '' } }
      });
      
      if (error) {
        const errorMessages = error.details.map(detail => detail.message).join(', ');
        return next(new BadRequestError(errorMessages));
      }
      
      // Override with validated & sanitized value
      req[key] = value;
    }
    
    next();
  };
};

module.exports = validate;
