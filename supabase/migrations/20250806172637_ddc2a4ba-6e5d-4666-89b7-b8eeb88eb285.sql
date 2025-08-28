-- Remove duplicate territories with null county_fips
DELETE FROM territories 
WHERE county_fips IS NULL 
  AND EXISTS (
    SELECT 1 FROM territories t2 
    WHERE t2.county_name = territories.county_name 
    AND t2.state_code = territories.state_code 
    AND t2.county_fips IS NOT NULL
  );

-- Clean up any remaining territories with null county_fips but valid county_name
UPDATE territories 
SET county_fips = uc.fips_code 
FROM us_counties uc 
WHERE territories.county_fips IS NULL 
  AND territories.county_name = uc.county_name 
  AND territories.state_code = uc.state_code;