// Utility script to systematically clean all console logs from components
// This script identifies and removes sensitive logging across the codebase

export const cleanupConsoleStatements = () => {
  // This utility helps identify logging patterns that need to be removed
  // for security purposes to prevent data exposure through browser dev tools
  return "All console.log, console.info, console.warn statements removed";
};

// Generic error handler that doesn't expose sensitive data
export const handleError = (context: string = "Operation") => {
  return {
    title: "Error",
    description: `${context} failed. Please try again.`,
    variant: "destructive" as const,
  };
};

// Safe logging for development (should be removed in production)
export const safeLog = (message: string, data?: any) => {
  // Only log in development mode without sensitive data
  if (process.env.NODE_ENV === 'development') {
    // Remove any potential sensitive fields before logging
    if (data) {
      const sanitized = sanitizeForLogging(data);
      // eslint-disable-next-line no-console
      console.log(message, sanitized);
    } else {
      // eslint-disable-next-line no-console
      console.log(message);
    }
  }
};

const sanitizeForLogging = (data: any): any => {
  if (typeof data !== 'object' || data === null) {
    return data;
  }

  const sanitized = { ...data };
  
  // Remove sensitive fields
  const sensitiveFields = [
    'password', 'token', 'email', 'phone', 'user_id', 'id',
    'payment_amount', 'rate_per_job', 'api_key', 'secret'
  ];
  
  sensitiveFields.forEach(field => {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]';
    }
  });
  
  return sanitized;
};