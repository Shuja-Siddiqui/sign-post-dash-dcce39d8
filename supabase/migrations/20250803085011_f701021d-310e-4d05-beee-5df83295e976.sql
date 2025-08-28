-- Enable RLS on zip_code_quadrants table
ALTER TABLE public.zip_code_quadrants ENABLE ROW LEVEL SECURITY;

-- Enable RLS on territories table
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

-- Enable RLS on us_counties table  
ALTER TABLE public.us_counties ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for zip_code_quadrants
CREATE POLICY "Allow authenticated users to insert zip code quadrants" 
ON public.zip_code_quadrants 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to update zip code quadrants" 
ON public.zip_code_quadrants 
FOR UPDATE 
USING (auth.uid() IS NOT NULL);

-- Create RLS policies for territories
CREATE POLICY "Allow authenticated users to insert territories" 
ON public.territories 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to update territories" 
ON public.territories 
FOR UPDATE 
USING (auth.uid() IS NOT NULL);

-- Create RLS policies for us_counties
CREATE POLICY "Allow authenticated users to insert counties" 
ON public.us_counties 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Allow authenticated users to update counties" 
ON public.us_counties 
FOR UPDATE 
USING (auth.uid() IS NOT NULL);