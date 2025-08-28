-- Add columns for hybrid boundary data storage
ALTER TABLE territories 
ADD COLUMN IF NOT EXISTS boundary_source TEXT,
ADD COLUMN IF NOT EXISTS boundary_confidence TEXT,
ADD COLUMN IF NOT EXISTS boundary_fetch_date TIMESTAMP WITH TIME ZONE;

-- Add index for better performance on boundary queries
CREATE INDEX IF NOT EXISTS idx_territories_boundary_source ON territories(boundary_source);
CREATE INDEX IF NOT EXISTS idx_territories_boundary_confidence ON territories(boundary_confidence);

-- Create a function to clean up expired boundary cache
CREATE OR REPLACE FUNCTION clean_expired_boundaries()
RETURNS void AS $$
BEGIN
  UPDATE territories 
  SET 
    coverage_area = NULL,
    boundary_source = NULL,
    boundary_confidence = NULL,
    boundary_fetch_date = NULL
  WHERE boundary_fetch_date < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;

-- Create a function to get boundary statistics
CREATE OR REPLACE FUNCTION get_boundary_stats()
RETURNS TABLE(
  source TEXT,
  confidence TEXT,
  count BIGINT,
  latest_fetch TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    t.boundary_source as source,
    t.boundary_confidence as confidence,
    COUNT(*) as count,
    MAX(t.boundary_fetch_date) as latest_fetch
  FROM territories t
  WHERE t.boundary_source IS NOT NULL
  GROUP BY t.boundary_source, t.boundary_confidence
  ORDER BY count DESC;
END;
$$ LANGUAGE plpgsql;