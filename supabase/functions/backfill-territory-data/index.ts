import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    console.log('Starting territory data backfill...');

    // Get all territories that need boundary data
    const { data: territories, error: territoriesError } = await supabaseClient
      .from('territories')
      .select('*')
      .or('coverage_area.is.null,boundary_source.is.null')

    if (territoriesError) {
      console.error('Failed to fetch territories:', territoriesError);
      throw territoriesError;
    }

    console.log(`Found ${territories?.length || 0} territories needing boundary data`);

    let updatedCount = 0;
    let errorCount = 0;

    // Process each territory
    for (const territory of territories || []) {
      try {
        if (territory.county_fips) {
          console.log(`Processing territory ${territory.name} with FIPS ${territory.county_fips}`);
          
          // Call the existing fetch-census-boundaries function
          const { data: boundaryData, error: boundaryError } = await supabaseClient.functions.invoke('fetch-census-boundaries', {
            body: {
              stateCodes: [],
              countyFips: [territory.county_fips],
              zipCodes: []
            }
          });

          if (boundaryError) {
            console.warn(`Failed to fetch boundary for ${territory.county_fips}:`, boundaryError);
            errorCount++;
            continue;
          }

          // Update territory with boundary data if we got it
          if (boundaryData?.counties && boundaryData.counties.length > 0) {
            const countyBoundary = boundaryData.counties[0];
            
            const { error: updateError } = await supabaseClient
              .from('territories')
              .update({
                coverage_area: countyBoundary,
                boundary_source: 'census_bureau',
                boundary_confidence: 'high',
                boundary_fetch_date: new Date().toISOString()
              })
              .eq('id', territory.id);

            if (updateError) {
              console.error(`Failed to update territory ${territory.id}:`, updateError);
              errorCount++;
            } else {
              console.log(`Successfully updated territory ${territory.name}`);
              updatedCount++;
            }
          } else {
            console.warn(`No boundary data returned for ${territory.county_fips}`);
            errorCount++;
          }
        }
      } catch (error) {
        console.error(`Error processing territory ${territory.id}:`, error);
        errorCount++;
      }
    }

    // Now backfill ZIP code coordinates
    console.log('Starting ZIP code coordinate backfill...');
    
    const { data: zipCodes, error: zipError } = await supabaseClient
      .from('zip_code_quadrants')
      .select('*')
      .limit(100); // Process in batches

    if (zipError) {
      console.error('Failed to fetch ZIP codes:', zipError);
    } else {
      console.log(`Processing ${zipCodes?.length || 0} ZIP codes for coordinate updates`);
      
      for (const zip of zipCodes || []) {
        try {
          // Call Census Bureau for ZIP code boundaries
          const { data: zipBoundaryData, error: zipBoundaryError } = await supabaseClient.functions.invoke('fetch-census-boundaries', {
            body: {
              stateCodes: [],
              countyFips: [],
              zipCodes: [zip.zip_code]
            }
          });

          if (!zipBoundaryError && zipBoundaryData?.zipCodes && zipBoundaryData.zipCodes.length > 0) {
            const zipBoundary = zipBoundaryData.zipCodes[0];
            
            // Extract coordinates from boundary centroid or use existing
            let coordinates = zip.coordinates;
            if (zipBoundary.geometry && zipBoundary.geometry.type === 'Point') {
              coordinates = {
                lat: zipBoundary.geometry.coordinates[1],
                lng: zipBoundary.geometry.coordinates[0]
              };
            } else if (zipBoundary.geometry && zipBoundary.geometry.type === 'Polygon') {
              // Calculate centroid of polygon
              const coords = zipBoundary.geometry.coordinates[0];
              const latSum = coords.reduce((sum: number, coord: number[]) => sum + coord[1], 0);
              const lngSum = coords.reduce((sum: number, coord: number[]) => sum + coord[0], 0);
              coordinates = {
                lat: latSum / coords.length,
                lng: lngSum / coords.length
              };
            }

            // Update ZIP code with better coordinates
            const { error: zipUpdateError } = await supabaseClient
              .from('zip_code_quadrants')
              .update({
                coordinates: coordinates
              })
              .eq('id', zip.id);

            if (!zipUpdateError) {
              console.log(`Updated coordinates for ZIP ${zip.zip_code}`);
            }
          }
        } catch (error) {
          console.warn(`Error processing ZIP ${zip.zip_code}:`, error);
        }
      }
    }

    const result = {
      success: true,
      territoriesProcessed: territories?.length || 0,
      territoriesUpdated: updatedCount,
      errors: errorCount,
      message: `Backfill completed. Updated ${updatedCount} territories, ${errorCount} errors.`
    };

    console.log('Backfill results:', result);

    return new Response(
      JSON.stringify(result),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Backfill error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message,
        message: 'Failed to backfill territory data'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
})