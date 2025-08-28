-- Create a function to sync status from accepted_jobs to available_jobs
CREATE OR REPLACE FUNCTION sync_job_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the available_jobs status when accepted_jobs status changes
  IF NEW.available_job_id IS NOT NULL THEN
    UPDATE available_jobs 
    SET status = CASE 
      WHEN NEW.status = 'completed' THEN 'completed'
      WHEN NEW.status = 'in_progress' THEN 'in_progress'
      WHEN NEW.status = 'scheduled' THEN 'claimed'
      WHEN NEW.status = 'pending' THEN 'claimed'
      ELSE 'claimed'
    END,
    updated_at = now()
    WHERE id = NEW.available_job_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to automatically sync status
CREATE TRIGGER sync_job_status_trigger
  AFTER UPDATE ON accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION sync_job_status();

-- Also create trigger for INSERT to mark job as claimed when accepted
CREATE TRIGGER sync_job_status_insert_trigger
  AFTER INSERT ON accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION sync_job_status();