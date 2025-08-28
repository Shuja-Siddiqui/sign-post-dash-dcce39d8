// Utility to create demo users - call this once to set up demo accounts
export const createDemoUsers = async () => {
  try {
    const response = await fetch('https://xzcyttshifqjpxigstxt.supabase.co/functions/v1/create-demo-users', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh6Y3l0dHNoaWZxanB4aWdzdHh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0MDQ0NTAsImV4cCI6MjA2ODk4MDQ1MH0.Up6xdJmbbikY61ItSLi2sK799YdrJ_RRFPDYtcupTRg`,
        'Content-Type': 'application/json'
      }
    });
    
    const result = await response.json();
    console.log('Demo users creation result:', result);
    return result;
  } catch (error) {
    console.error('Error creating demo users:', error);
    throw error;
  }
};