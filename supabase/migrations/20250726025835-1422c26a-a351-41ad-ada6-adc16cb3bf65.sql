-- Phase 1: Database Foundation & County Structure
-- =====================================================

-- Create US Counties master table
CREATE TABLE public.us_counties (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  fips_code TEXT NOT NULL UNIQUE, -- 5-digit FIPS code (state + county)
  state_code TEXT NOT NULL, -- 2-letter state abbreviation
  state_name TEXT NOT NULL,
  county_name TEXT NOT NULL,
  population INTEGER,
  coordinates JSONB, -- {lat, lng} for county center
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for fast lookups
CREATE INDEX idx_us_counties_state_code ON public.us_counties (state_code);
CREATE INDEX idx_us_counties_fips ON public.us_counties (fips_code);

-- Create Zip Code Quadrants table
CREATE TABLE public.zip_code_quadrants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  zip_code TEXT NOT NULL,
  county_fips TEXT NOT NULL,
  quadrant TEXT NOT NULL CHECK (quadrant IN ('NORTH', 'SOUTH', 'EAST', 'WEST', 'CENTER')),
  coordinates JSONB, -- {lat, lng}
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(zip_code, quadrant)
);

-- Create indexes for zip code quadrants
CREATE INDEX idx_zip_quadrants_zip ON public.zip_code_quadrants (zip_code);
CREATE INDEX idx_zip_quadrants_county ON public.zip_code_quadrants (county_fips);
CREATE INDEX idx_zip_quadrants_quadrant ON public.zip_code_quadrants (quadrant);

-- Enhance territories table to support county-based structure
ALTER TABLE public.territories 
ADD COLUMN county_fips TEXT,
ADD COLUMN state_code TEXT,
ADD COLUMN county_name TEXT,
ADD COLUMN territory_type TEXT DEFAULT 'custom' CHECK (territory_type IN ('county', 'quadrant', 'custom')),
ADD COLUMN parent_territory_id UUID REFERENCES public.territories(id),
ADD COLUMN coverage_area JSONB; -- For storing polygon boundaries

-- Create indexes for enhanced territories
CREATE INDEX idx_territories_county_fips ON public.territories (county_fips);
CREATE INDEX idx_territories_state_code ON public.territories (state_code);
CREATE INDEX idx_territories_type ON public.territories (territory_type);
CREATE INDEX idx_territories_parent ON public.territories (parent_territory_id);

-- Create installer territories junction table for many-to-many relationship
CREATE TABLE public.installer_territories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  installer_id UUID NOT NULL,
  territory_id UUID NOT NULL REFERENCES public.territories(id) ON DELETE CASCADE,
  is_primary BOOLEAN DEFAULT false,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(installer_id, territory_id)
);

-- Create indexes for installer territories
CREATE INDEX idx_installer_territories_installer ON public.installer_territories (installer_id);
CREATE INDEX idx_installer_territories_territory ON public.installer_territories (territory_id);
CREATE INDEX idx_installer_territories_primary ON public.installer_territories (installer_id, is_primary);

-- Enable RLS on new tables
ALTER TABLE public.us_counties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zip_code_quadrants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.installer_territories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for us_counties (read-only for all authenticated users)
CREATE POLICY "All users can view US counties" 
ON public.us_counties 
FOR SELECT 
USING (true);

-- RLS Policies for zip_code_quadrants (read-only for all authenticated users)
CREATE POLICY "All users can view zip code quadrants" 
ON public.zip_code_quadrants 
FOR SELECT 
USING (true);

-- RLS Policies for installer_territories
CREATE POLICY "Installers can view their own territory assignments" 
ON public.installer_territories 
FOR SELECT 
USING (installer_id = auth.uid());

CREATE POLICY "Installers can insert their own territory assignments" 
ON public.installer_territories 
FOR INSERT 
WITH CHECK (installer_id = auth.uid());

CREATE POLICY "Installers can update their own territory assignments" 
ON public.installer_territories 
FOR UPDATE 
USING (installer_id = auth.uid());

-- Create trigger for updated_at on new tables
CREATE TRIGGER update_us_counties_updated_at
BEFORE UPDATE ON public.us_counties
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_zip_quadrants_updated_at
BEFORE UPDATE ON public.zip_code_quadrants
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_installer_territories_updated_at
BEFORE UPDATE ON public.installer_territories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert sample data for major states and counties to start with
INSERT INTO public.us_counties (fips_code, state_code, state_name, county_name, population, coordinates) VALUES
-- California major counties
('06037', 'CA', 'California', 'Los Angeles County', 10014009, '{"lat": 34.0522, "lng": -118.2437}'),
('06073', 'CA', 'California', 'San Diego County', 3338330, '{"lat": 32.7157, "lng": -117.1611}'),
('06075', 'CA', 'California', 'San Francisco County', 873965, '{"lat": 37.7749, "lng": -122.4194}'),
('06001', 'CA', 'California', 'Alameda County', 1682353, '{"lat": 37.6017, "lng": -121.7195}'),
('06059', 'CA', 'California', 'Orange County', 3190400, '{"lat": 33.7175, "lng": -117.8311}'),

-- Texas major counties
('48201', 'TX', 'Texas', 'Harris County', 4731145, '{"lat": 29.7604, "lng": -95.3698}'),
('48113', 'TX', 'Texas', 'Dallas County', 2613539, '{"lat": 32.7767, "lng": -96.7970}'),
('48029', 'TX', 'Texas', 'Bexar County', 2009324, '{"lat": 29.4241, "lng": -98.4936}'),
('48453', 'TX', 'Texas', 'Travis County', 1290188, '{"lat": 30.2672, "lng": -97.7431}'),
('48439', 'TX', 'Texas', 'Tarrant County', 2110640, '{"lat": 32.7668, "lng": -97.1727}'),

-- Florida major counties
('12086', 'FL', 'Florida', 'Miami-Dade County', 2716940, '{"lat": 25.7617, "lng": -80.1918}'),
('12011', 'FL', 'Florida', 'Broward County', 1944375, '{"lat": 26.1224, "lng": -80.1373}'),
('12095', 'FL', 'Florida', 'Orange County', 1393452, '{"lat": 28.5383, "lng": -81.3792}'),
('12103', 'FL', 'Florida', 'Pinellas County', 959107, '{"lat": 27.7663, "lng": -82.6404}'),
('12057', 'FL', 'Florida', 'Hillsborough County', 1459762, '{"lat": 27.9506, "lng": -82.4572}'),

-- New York major counties
('36061', 'NY', 'New York', 'New York County (Manhattan)', 1694251, '{"lat": 40.7831, "lng": -73.9712}'),
('36047', 'NY', 'New York', 'Kings County (Brooklyn)', 2736074, '{"lat": 40.6782, "lng": -73.9442}'),
('36081', 'NY', 'New York', 'Queens County', 2405464, '{"lat": 40.7282, "lng": -73.7949}'),
('36005', 'NY', 'New York', 'Bronx County', 1472654, '{"lat": 40.8448, "lng": -73.8648}'),
('36085', 'NY', 'New York', 'Richmond County (Staten Island)', 495747, '{"lat": 40.5795, "lng": -74.1502}');

-- Create function to automatically assign zip codes to quadrants based on coordinates
CREATE OR REPLACE FUNCTION public.assign_zip_to_quadrant(
  zip_lat NUMERIC,
  zip_lng NUMERIC,
  county_lat NUMERIC,
  county_lng NUMERIC
) RETURNS TEXT AS $$
BEGIN
  -- Simple quadrant assignment based on relative position to county center
  IF zip_lat > county_lat AND zip_lng > county_lng THEN
    RETURN 'NORTH';
  ELSIF zip_lat > county_lat AND zip_lng <= county_lng THEN
    RETURN 'EAST';
  ELSIF zip_lat <= county_lat AND zip_lng > county_lng THEN
    RETURN 'WEST';
  ELSIF zip_lat <= county_lat AND zip_lng <= county_lng THEN
    RETURN 'SOUTH';
  ELSE
    RETURN 'CENTER';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;